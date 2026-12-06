'use client';

import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { auth, googleProvider } from '@/lib/firebase';
import { normalizeLoginIdentifier } from '@/lib/bengali';
import {
  clearPendingRegistrationOverrides,
  ensureUserProfile,
  setPendingRegistrationOverrides,
} from '@/lib/ledger-service';
import { BLUEPRINT_LIMITS } from '@/lib/types';
import firebaseConfig from '@/firebase-applet-config.json';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

type AuthMode = 'login' | 'register' | 'forgot';

interface MappedAuthError {
  message: string;
  needsEmailProviderHelp?: boolean;
  needsAuthorizedDomainHelp?: boolean;
}

function mapFirebaseAuthError(err: unknown): MappedAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  const rawMsg = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        message: 'মোবাইল/ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে পুনরায় যাচাই করুন।',
      };
    case 'auth/email-already-in-use':
      return {
        message: 'এই মোবাইল নম্বর বা ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।',
      };
    case 'auth/weak-password':
      return {
        message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      };
    case 'auth/invalid-email':
      return {
        message: 'সঠিক ইমেইল বা ১১ ডিজিটের মোবাইল নম্বর লিখুন।',
      };
    case 'auth/too-many-requests':
      return {
        message: 'অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      };
    case 'auth/user-disabled':
      return {
        message: 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
      };
    case 'auth/popup-closed-by-user':
      return {
        message: 'Google লগইন পপআপটি বন্ধ করা হয়েছে। পুনরায় চেষ্টা করুন।',
      };
    case 'auth/cancelled-popup-request':
      return {
        message: 'আগের লগইন পপআপটি বাতিল হয়েছে। অনুগ্রহ করে আবার "Google দিয়ে লগইন করুন" চাপুন।',
      };
    case 'auth/popup-blocked':
      return {
        message: 'ব্রাউজার Google লগইন পপআপ ব্লক করেছে। ব্রাউজারের পপআপ অনুমতি (Allow Pop-ups) চালু করে আবার চেষ্টা করুন, অথবা নতুন ট্যাবে অ্যাপটি খুলুন।',
      };
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return {
        message: `এই ডোমেইনটি (${host || 'বর্তমান ঠিকানা'}) Firebase-এ অনুমোদিত নয়। Firebase Console > Authentication > Settings > Authorized domains-এ ডোমেইনটি যোগ করুন।`,
        needsAuthorizedDomainHelp: true,
      };
    }
    case 'auth/network-request-failed':
      return {
        message: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। আপনার ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      };
    case 'auth/operation-not-allowed':
      return {
        message: 'Firebase Console-এ এখনও Email/Password লগইন চালু করা হয়নি। নিচের ধাপ অনুসরণ করে চালু করুন অথবা এখনই "Google দিয়ে লগইন করুন" ব্যবহার করুন।',
        needsEmailProviderHelp: true,
      };
    default:
      if (rawMsg.includes('permission-denied') || rawMsg.includes('PERMISSION_DENIED')) {
        return {
          message: 'লগইন সম্পন্ন হলেও প্রোফাইল সংরক্ষণে অনুমতি সমস্যা হয়েছে। পেজটি রিলোড করে আবার চেষ্টা করুন।',
        };
      }
      return {
        message: `লগইন বা নিবন্ধন সম্পন্ন করা যায়নি${code ? ` (${code})` : ''}। অনুগ্রহ করে আবার চেষ্টা করুন।`,
      };
  }
}

export default function AuthScreen({
  onAuthComplete,
}: {
  onAuthComplete?: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [phoneExtra, setPhoneExtra] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showEmailHelp, setShowEmailHelp] = useState(false);
  const [showDomainHelp, setShowDomainHelp] = useState(false);
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const applyMappedError = (err: unknown) => {
    const mapped = mapFirebaseAuthError(err);
    setErrorMsg(mapped.message);
    if (mapped.needsEmailProviderHelp) setShowEmailHelp(true);
    if (mapped.needsAuthorizedDomainHelp) setShowDomainHelp(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg('');
    setSuccessMsg('');
    setShowEmailHelp(false);
    setShowDomainHelp(false);

    const parsedId = normalizeLoginIdentifier(identifier);

    if (mode === 'forgot') {
      if (parsedId.kind === 'invalid') {
        setErrorMsg('পাসওয়ার্ড পুনরুদ্ধারের জন্য সঠিক ইমেইল লিখুন।');
        return;
      }
      if (parsedId.kind === 'phone') {
        setErrorMsg(
          'মোবাইল নম্বরের অ্যাকাউন্টের পাসওয়ার্ড রিসেট ইমেইলে পাঠানো যায় না। অনুগ্রহ করে নিবন্ধিত ইমেইল লিখুন অথবা অ্যাডমিনের সহায়তা নিন।',
        );
        return;
      }
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, parsedId.authEmail);
        setSuccessMsg(
          'আপনার ইমেইলে পাসওয়ার্ড পরিবর্তনের লিংক পাঠানো হয়েছে। ইনবক্স বা স্প্যাম ফোল্ডার দেখুন।',
        );
      } catch (err) {
        applyMappedError(err);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (parsedId.kind === 'invalid') {
      setErrorMsg('সঠিক ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর (যেমন: ০১৭১১-২২৩৩৪৪) লিখুন।');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    if (mode === 'register') {
      const cleanName = name.trim();
      if (!cleanName) {
        setErrorMsg('অনুগ্রহ করে আপনার নাম লিখুন।');
        return;
      }
      if (cleanName.length > BLUEPRINT_LIMITS.MAX_NAME_LENGTH) {
        setErrorMsg('নাম সর্বোচ্চ ১০০ অক্ষরের মধ্যে হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('দুটি পাসওয়ার্ড মিলছে না। অনুগ্রহ করে একই পাসওয়ার্ড দিন।');
        return;
      }

      const phoneToSave =
        parsedId.kind === 'phone'
          ? parsedId.phone
          : normalizeLoginIdentifier(phoneExtra).phone || phoneExtra.trim();

      setBusy(true);
      setPendingRegistrationOverrides(parsedId.authEmail, {
        name: cleanName,
        phone: phoneToSave,
      });
      try {
        const cred = await createUserWithEmailAndPassword(auth, parsedId.authEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await ensureUserProfile(cred.user, { name: cleanName, phone: phoneToSave });
        if (parsedId.kind === 'email') {
          try {
            await sendEmailVerification(cred.user);
          } catch {
            // Non-blocking
          }
        }
        onAuthComplete?.();
      } catch (err) {
        clearPendingRegistrationOverrides(parsedId.authEmail);
        applyMappedError(err);
      } finally {
        setBusy(false);
      }
      return;
    }

    // Login
    setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, parsedId.authEmail, password);
      await ensureUserProfile(cred.user);
      onAuthComplete?.();
    } catch (err) {
      applyMappedError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setErrorMsg('');
    setSuccessMsg('');
    setShowEmailHelp(false);
    setShowDomainHelp(false);
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(cred.user);
      onAuthComplete?.();
    } catch (err) {
      applyMappedError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Brand & Ledger Summary Panel */}
        <div className="lg:col-span-6 bg-[#0f3d2e] text-white rounded-2xl p-7 sm:p-10 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5 text-emerald-200 text-sm font-medium">
              <BookOpenCheck className="w-5 h-5" />
              <span>নিরাপদ ব্যক্তিগত ও ব্যবসায়িক খাতা</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-snug text-balance">
                দৈনিক আয়-ব্যয় হিসাব-জোম্মান
              </h1>
              <p className="text-emerald-100/90 text-base leading-relaxed">
                প্রতিদিনের আয় ও ব্যয়ের নির্ভুল হিসাব রাখুন। আগের দিনের ক্যাশ স্বয়ংক্রিয়ভাবে পরের দিনে এবং মাস শেষে পরবর্তী মাসে সমন্বয় হবে।
              </p>
            </div>

            <div className="pt-4 border-t border-emerald-800/70 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-white">সম্পূর্ণ ব্যক্তিগত ও সুরক্ষিত</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">
                    প্রত্যেক ব্যবহারকারীর হিসাব সম্পূর্ণ আলাদা এবং নিজস্ব ডিভাইস ও ক্লাউডে নিরাপদে সংরক্ষিত থাকে।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm text-white">স্বয়ংক্রিয় হিসাব, PDF ও Excel</p>
                  <p className="text-xs text-emerald-200/80 mt-0.5">
                    বাংলা ও ইংরেজি সংখ্যায় এন্ট্রি, ২৮/২৯/৩০/৩১ দিনের সঠিক ক্যালেন্ডার এবং এক ক্লিকে প্রিন্ট ও ডাউনলোড।
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-emerald-300/80 pt-8">
            মুদ্রা: বাংলাদেশি টাকা (৳) · মোবাইল ও ডেস্কটপ উপযোগী
          </p>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-9 flex flex-col justify-center">
          {mode !== 'forgot' && (
            <div className="mb-5">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-sm"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-200" />
                <span>Google দিয়ে সরাসরি প্রবেশ করুন (১ ক্লিকে)</span>
              </button>
              <p className="text-xs text-slate-500 text-center mt-2">
                কোনো বাড়তি সেটআপ ছাড়াই আপনার Gmail অ্যাকাউন্ট দিয়ে এখনই শুরু করুন।
              </p>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  অথবা মোবাইল / ইমেইল ও পাসওয়ার্ড দিয়ে
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-5" role="tablist" aria-label="লগইন বিকল্প">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 min-h-[44px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                লগইন করুন
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 min-h-[44px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                নতুন অ্যাকাউন্ট
              </button>
            </div>
          )}

          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              {mode === 'login' && 'মোবাইল বা ইমেইল দিয়ে লগইন'}
              {mode === 'register' && 'নতুন হিসাব অ্যাকাউন্ট খুলুন'}
              {mode === 'forgot' && 'পাসওয়ার্ড পুনরুদ্ধার করুন'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {mode === 'login' && 'আপনার নিবন্ধিত মোবাইল নম্বর/ইমেইল এবং পাসওয়ার্ড দিন।'}
              {mode === 'register' && 'নাম, মোবাইল নম্বর/ইমেইল ও পাসওয়ার্ড দিয়ে নিবন্ধন করুন।'}
              {mode === 'forgot' && 'নিবন্ধিত ইমেইল দিন, পাসওয়ার্ড রিসেট লিংক পাঠানো হবে।'}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
              <p className="leading-relaxed">{successMsg}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  আপনার নাম
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: মোঃ জোম্মান আলী"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-identifier" className="block text-sm font-medium text-slate-700 mb-1.5">
                {mode === 'forgot' ? 'ইমেইল ঠিকানা' : 'মোবাইল নম্বর অথবা ইমেইল'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={mode === 'forgot' ? 'name@example.com' : '০১৭১১-২২৩৩৪৪ অথবা name@example.com'}
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  required
                />
              </div>
            </div>

            {mode === 'register' && identifier.includes('@') && (
              <div>
                <label htmlFor="auth-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                  মোবাইল নম্বর (ঐচ্ছিক)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-phone"
                    type="text"
                    value={phoneExtra}
                    onChange={(e) => setPhoneExtra(e.target.value)}
                    placeholder="০১৭১১-২২৩৩৪৪"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                    পাসওয়ার্ড
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
                    >
                      পাসওয়ার্ড ভুলে গেছেন?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                    className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="পুনরায় পাসওয়ার্ড দিন"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {mode === 'login' && <LogIn className="w-4 h-4" />}
              {mode === 'register' && <UserPlus className="w-4 h-4" />}
              {mode === 'forgot' && <KeyRound className="w-4 h-4" />}
              <span>
                {busy
                  ? 'অপেক্ষা করুন...'
                  : mode === 'login'
                    ? 'লগইন করুন'
                    : mode === 'register'
                      ? 'অ্যাকাউন্ট তৈরি করুন'
                      : 'রিসেট লিংক পাঠান'}
              </span>
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="w-full min-h-[44px] text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                লগইন স্ক্রিনে ফিরে যান
              </button>
            )}
          </form>

          {mode !== 'forgot' && (
            <>
              {(showEmailHelp || showDomainHelp || showTroubleshoot) && (
                <div className="mt-4 p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-slate-800 space-y-2.5">
                  <p className="font-bold text-amber-900">
                    {showDomainHelp
                      ? 'ডোমেইন অনুমোদন নির্দেশিকা (Firebase Console)'
                      : 'মোবাইল/ইমেইল ও পাসওয়ার্ড লগইন চালুর নিয়ম'}
                  </p>
                  {showDomainHelp ? (
                    <ol className="list-decimal list-inside space-y-1 text-slate-700 leading-relaxed">
                      <li>নিচের লিংকে গিয়ে Authentication &gt; Settings খুলুন।</li>
                      <li>
                        <strong>Authorized domains</strong> অংশে ক্লিক করে{' '}
                        <code className="px-1 py-0.5 bg-white rounded border border-amber-200">
                          {typeof window !== 'undefined' ? window.location.hostname : ''}
                        </code>{' '}
                        যোগ করে Save করুন।
                      </li>
                    </ol>
                  ) : (
                    <ol className="list-decimal list-inside space-y-1 text-slate-700 leading-relaxed">
                      <li>
                        <strong>এখনই লগইন করতে:</strong> উপরের সবুজ <strong>&ldquo;Google দিয়ে সরাসরি প্রবেশ করুন&rdquo;</strong> বাটনে চাপ দিন (কোনো সেটআপ লাগবে না)।
                      </li>
                      <li>
                        <strong>ইমেইল/মোবাইল + পাসওয়ার্ড চালু করতে:</strong> নিচের নীল লিংকে ক্লিক করে পেজটি খুলুন।
                      </li>
                      <li>
                        সেখানে <strong>Email/Password</strong> অপশনে ক্লিক করে <strong>Enable</strong> চালু করুন ও <strong>Save</strong> চাপুন।
                      </li>
                    </ol>
                  )}
                  <a
                    href={
                      showDomainHelp
                        ? `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`
                        : `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 hover:underline pt-0.5"
                  >
                    <span>এখানে ক্লিক করে সেটিংস পেজ খুলুন</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <div className="mt-4 text-center space-y-2">
                <div>
                  <button
                    type="button"
                    onClick={() => setShowTroubleshoot((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>
                      {showTroubleshoot ? 'সহায়তা নির্দেশিকা লুকান' : 'মোবাইল/ইমেইল পাসওয়ার্ড কাজ না করলে দেখুন'}
                    </span>
                  </button>
                </div>
                <div>
                  <PWAInstallButton variant="inline" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <OfflineIndicator />
    </div>
  );
}
