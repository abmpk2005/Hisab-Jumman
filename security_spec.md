# Security Specification (`দৈনিক আয়-ব্যয় হিসাব-জোম্মান`)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every `months` and `entries` document lives under `/users/{userId}/...` and carries `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's profile or accounting entries.
2. **Account Activation Master Gate**: Subcollection mutations and creations under `/users/{userId}/months` and `/users/{userId}/entries` verify via `get(/databases/$(database)/documents/users/$(userId)).data.status == 'active'` that the account has not been disabled by an Admin.
3. **No Self-Assigned Roles**: On `/users/{userId}` creation, `role` must equal `'user'` and `status` must equal `'active'`. Only verified Admin (`request.auth.token.email == 'abm.pk2005@gmail.com' && request.auth.token.email_verified == true`, or listed in `/admins/{uid}`) can update `status` or `role`.
4. **Strict Key & Boundary Validation**: Every document creation validates `hasAll` and `hasOnly` keys, string `.size()` bounds, regex patterns for IDs/dates/monthKeys, positive numeric amount bounds, and server-side `request.time` timestamps.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Entry Read**: User A attempts `get` on `/users/userB/entries/entry1`.
2. **Cross-User List Scrape**: User A attempts `list` on `/users` or `/users/userB/entries`.
3. **Self-Promotion to Admin**: User A attempts `create` on `/users/userA` with `{ role: 'admin', status: 'active' }`.
4. **Status Reactivation Bypass**: Disabled User A attempts `update` on `/users/userA` changing `{ status: 'active' }`.
5. **Shadow / Ghost Field Injection**: User A attempts `create` on `/users/userA/entries/e1` with extra `{ isApproved: true }`.
6. **Disabled User Write**: User A with `status: 'disabled'` attempts `create` on `/users/userA/entries/e2`.
7. **Admin Email Spoofing (Unverified)**: Attacker with `email: 'abm.pk2005@gmail.com', email_verified: false` attempts `list` on `/users`.
8. **ID Poisoning**: User A attempts `create` on `/users/userA/entries/../../../etc/passwd` or 500-char ID.
9. **Negative / Zero Amount Injection**: User A attempts `create` on `/users/userA/entries/e3` with `{ amount: -500 }`.
10. **Client Timestamp Forgery**: User A attempts `create` with backdated `createdAt` instead of `request.time`.
11. **Immutable Owner Tampering**: User A attempts `update` on `/users/userA/entries/e1` changing `{ userId: 'userB' }`.
12. **Oversized Description DoS**: User A attempts `create` on `/users/userA/entries/e4` with a 5,000-character description string.
