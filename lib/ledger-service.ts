import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BackupPayload,
  BLUEPRINT_LIMITS,
  LedgerEntry,
  MonthLedgerConfig,
  UserProfile,
  UserRole,
  UserStatus,
} from './types';
import { detectDuplicateEntry, roundMoney } from './accounting';

export const BOOTSTRAP_ADMIN_EMAIL = 'abm.pk2005@gmail.com';

export function isBootstrapAdmin(user: User | null | undefined): boolean {
  return Boolean(
    user?.email &&
      user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL &&
      user.emailVerified === true,
  );
}

function timestampToIso(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return undefined;
}

const pendingOverridesByEmail = new Map<string, { name?: string; phone?: string }>();
const inFlightEnsureProfile = new Map<string, Promise<UserProfile>>();

export function setPendingRegistrationOverrides(
  authEmail: string,
  overrides: { name?: string; phone?: string },
): void {
  if (!authEmail) return;
  pendingOverridesByEmail.set(authEmail.trim().toLowerCase(), overrides);
}

export function clearPendingRegistrationOverrides(authEmail: string): void {
  if (!authEmail) return;
  pendingOverridesByEmail.delete(authEmail.trim().toLowerCase());
}

export async function ensureUserProfile(
  user: User,
  overrides?: { name?: string; phone?: string },
): Promise<UserProfile> {
  const existingPromise = inFlightEnsureProfile.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async (): Promise<UserProfile> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const emailKey = (user.email ?? '').trim().toLowerCase();
    const pending = emailKey ? pendingOverridesByEmail.get(emailKey) : undefined;
    const mergedOverrides = {
      name: overrides?.name ?? pending?.name,
      phone: overrides?.phone ?? pending?.phone,
    };

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        if (emailKey) pendingOverridesByEmail.delete(emailKey);
        return {
          uid: String(data.uid ?? user.uid),
          name: String(data.name ?? user.displayName ?? 'ব্যবহারকারী'),
          email: String(data.email ?? user.email ?? ''),
          phone: String(data.phone ?? ''),
          role: (data.role === 'admin' ? 'admin' : 'user') as UserRole,
          status: (data.status === 'disabled' ? 'disabled' : 'active') as UserStatus,
          defaultOpeningCash: Number(data.defaultOpeningCash ?? 0),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      }

      const cleanName =
        (mergedOverrides.name ?? user.displayName ?? 'নতুন ব্যবহারকারী')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.MAX_NAME_LENGTH) || 'নতুন ব্যবহারকারী';
      const cleanEmail = (user.email ?? '').trim().slice(0, BLUEPRINT_LIMITS.MAX_EMAIL_LENGTH);
      const cleanPhone = (mergedOverrides.phone ?? '')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH);

      await setDoc(ref, {
        uid: user.uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'user',
        status: 'active',
        defaultOpeningCash: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (emailKey) pendingOverridesByEmail.delete(emailKey);

      return {
        uid: user.uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'user',
        status: 'active',
        defaultOpeningCash: 0,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightEnsureProfile.delete(user.uid);
    }
  })();

  inFlightEnsureProfile.set(user.uid, task);
  return task;
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        uid: String(data.uid ?? uid),
        name: String(data.name ?? 'ব্যবহারকারী'),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        role: data.role === 'admin' ? 'admin' : 'user',
        status: data.status === 'disabled' ? 'disabled' : 'active',
        defaultOpeningCash: Number(data.defaultOpeningCash ?? 0),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      });
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Error surfaced via onError handler
      }
    },
  );
}

export function subscribeUserEntries(
  uid: string,
  onData: (entries: LedgerEntry[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/entries`;
  const q = query(
    collection(db, 'users', uid, 'entries'),
    where('userId', '==', uid),
    limit(1500),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: LedgerEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? uid),
          date: String(data.date ?? ''),
          monthKey: String(data.monthKey ?? ''),
          day: Number(data.day ?? 1),
          type: data.type === 'expense' ? 'expense' : 'income',
          serialNo: Number(data.serialNo ?? 1),
          description: String(data.description ?? ''),
          amount: Number(data.amount ?? 0),
          note: String(data.note ?? ''),
          clientRequestId: String(data.clientRequestId ?? d.id),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    },
  );
}

export function subscribeUserMonths(
  uid: string,
  onData: (months: MonthLedgerConfig[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/months`;
  const q = query(
    collection(db, 'users', uid, 'months'),
    where('userId', '==', uid),
    limit(120),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: MonthLedgerConfig[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          userId: String(data.userId ?? uid),
          monthKey: String(data.monthKey ?? d.id),
          year: Number(data.year ?? 2026),
          month: Number(data.month ?? 1),
          openingCash: Number(data.openingCash ?? 0),
          carryForwardEnabled: Boolean(data.carryForwardEnabled ?? true),
          note: String(data.note ?? ''),
          createdAt: timestampToIso(data.createdAt),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Handled by caller
      }
    },
  );
}

export async function createLedgerEntry(
  uid: string,
  entry: Omit<LedgerEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const docId = entry.clientRequestId;
  const path = `users/${uid}/entries/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'entries', docId), {
      userId: uid,
      date: entry.date,
      monthKey: entry.monthKey,
      day: Math.trunc(entry.day),
      type: entry.type,
      serialNo: Math.trunc(entry.serialNo),
      description: entry.description.slice(0, BLUEPRINT_LIMITS.MAX_DESCRIPTION_LENGTH),
      amount: roundMoney(entry.amount),
      note: entry.note.slice(0, BLUEPRINT_LIMITS.MAX_NOTE_LENGTH),
      clientRequestId: docId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLedgerEntry(
  uid: string,
  entryId: string,
  updates: Pick<
    LedgerEntry,
    'date' | 'monthKey' | 'day' | 'type' | 'serialNo' | 'description' | 'amount' | 'note'
  >,
): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
      date: updates.date,
      monthKey: updates.monthKey,
      day: Math.trunc(updates.day),
      type: updates.type,
      serialNo: Math.trunc(updates.serialNo),
      description: updates.description.slice(0, BLUEPRINT_LIMITS.MAX_DESCRIPTION_LENGTH),
      amount: roundMoney(updates.amount),
      note: updates.note.slice(0, BLUEPRINT_LIMITS.MAX_NOTE_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLedgerEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMonthLedgerConfig(
  uid: string,
  config: Omit<MonthLedgerConfig, 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/months/${config.monthKey}`;
  const ref = doc(db, 'users', uid, 'months', config.monthKey);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        openingCash: roundMoney(config.openingCash),
        carryForwardEnabled: config.carryForwardEnabled,
        note: config.note.slice(0, BLUEPRINT_LIMITS.MAX_MONTH_NOTE_LENGTH),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        monthKey: config.monthKey,
        year: Math.trunc(config.year),
        month: Math.trunc(config.month),
        openingCash: roundMoney(config.openingCash),
        carryForwardEnabled: config.carryForwardEnabled,
        note: config.note.slice(0, BLUEPRINT_LIMITS.MAX_MONTH_NOTE_LENGTH),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { name: string; phone: string; defaultOpeningCash: number },
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: updates.name.trim().slice(0, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
      phone: updates.phone.trim().slice(0, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
      defaultOpeningCash: Math.max(0, roundMoney(updates.defaultOpeningCash)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function importBackupToFirestore(
  uid: string,
  payload: BackupPayload,
  existingEntries: LedgerEntry[],
  existingMonths: MonthLedgerConfig[],
): Promise<{ importedEntries: number; skippedDuplicates: number }> {
  const existingMonthKeys = new Set(existingMonths.map((m) => m.monthKey));
  const runningEntries = existingEntries.slice();
  let importedEntries = 0;
  let skippedDuplicates = 0;

  try {
    let batch = writeBatch(db);
    let opCount = 0;

    const commitAndReset = async () => {
      if (opCount > 0) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }
    };

    for (const m of payload.months) {
      const mRef = doc(db, 'users', uid, 'months', m.monthKey);
      if (existingMonthKeys.has(m.monthKey)) {
        batch.update(mRef, {
          openingCash: roundMoney(m.openingCash),
          carryForwardEnabled: m.carryForwardEnabled,
          note: m.note.slice(0, BLUEPRINT_LIMITS.MAX_MONTH_NOTE_LENGTH),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(mRef, {
          userId: uid,
          monthKey: m.monthKey,
          year: Math.trunc(m.year),
          month: Math.trunc(m.month),
          openingCash: roundMoney(m.openingCash),
          carryForwardEnabled: m.carryForwardEnabled,
          note: m.note.slice(0, BLUEPRINT_LIMITS.MAX_MONTH_NOTE_LENGTH),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      opCount++;
      if (opCount >= 200) await commitAndReset();
    }

    for (const item of payload.entries) {
      const dup = detectDuplicateEntry(runningEntries, {
        date: item.date,
        type: item.type,
        description: item.description,
        amount: item.amount,
      });
      if (dup) {
        skippedDuplicates++;
        continue;
      }
      const entryId = item.clientRequestId;
      const eRef = doc(db, 'users', uid, 'entries', entryId);
      batch.set(eRef, {
        userId: uid,
        date: item.date,
        monthKey: item.monthKey,
        day: Math.trunc(item.day),
        type: item.type,
        serialNo: Math.trunc(item.serialNo),
        description: item.description.slice(0, BLUEPRINT_LIMITS.MAX_DESCRIPTION_LENGTH),
        amount: roundMoney(item.amount),
        note: item.note.slice(0, BLUEPRINT_LIMITS.MAX_NOTE_LENGTH),
        clientRequestId: entryId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      runningEntries.push({
        id: entryId,
        userId: uid,
        ...item,
      });
      importedEntries++;
      opCount++;
      if (opCount >= 200) await commitAndReset();
    }

    await commitAndReset();
    return { importedEntries, skippedDuplicates };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/backup`);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        name: String(data.name ?? 'ব্যবহারকারী'),
        email: String(data.email ?? ''),
        phone: String(data.phone ?? ''),
        role: data.role === 'admin' ? 'admin' : 'user',
        status: data.status === 'disabled' ? 'disabled' : 'active',
        defaultOpeningCash: Number(data.defaultOpeningCash ?? 0),
        createdAt: timestampToIso(data.createdAt),
        updatedAt: timestampToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserStatusByAdmin(
  targetUid: string,
  status: UserStatus,
  role: UserRole,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status,
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
