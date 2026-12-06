'use client';

import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { Check, KeyRound, Save, Smartphone, UserCheck } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { BLUEPRINT_LIMITS, UserProfile } from '@/lib/types';
import { parseBengaliNumber, toBengaliDigits } from '@/lib/bengali';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareDistributeButton } from './ShareDistributeButton';

export default function ProfileSettingsView({
  profile,
  isPreviewMode,
  onSaveProfile,
}: {
  profile: UserProfile;
  isPreviewMode: boolean;
  onSaveProfile: (updates: {
    name: string;
    phone: string;
    defaultOpeningCash: number;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [defaultOpeningRaw, setDefaultOpeningRaw] = useState(String(profile.defaultOpeningCash));
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const hasPasswordProvider =
    !isPreviewMode &&
    Boolean(auth.currentUser?.providerData.some((p) => p.providerId === 'password'));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileBusy) return;
    setProfileMsg('');
    setProfileErr('');

    const cleanName = name.trim();
    if (!cleanName || cleanName.length > BLUEPRINT_LIMITS.MAX_NAME_LENGTH) {
      setProfileErr('সঠিক নাম লিখুন (১ থেকে ১০০ অক্ষরের মধ্যে)।');
      return;
    }

    const parsedOpening = parseBengaliNumber(defaultOpeningRaw || '0', {
      allowZero: true,
      allowNegative: false,
    });
    if (parsedOpening === null) {
      setProfileErr('সঠিক প্রারম্ভিক ক্যাশ লিখুন।');
      return;
    }

    setProfileBusy(true);
    try {
      await onSaveProfile({
        name: cleanName,
        phone: phone.trim().slice(0, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
        defaultOpeningCash: parsedOpening,
      });
      setProfileMsg('প্রোফাইল তথ্য সফলভাবে হালনাগাদ হয়েছে।');
    } catch {
      setProfileErr('প্রোফাইল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwBusy || isPreviewMode) return;
    setPwMsg('');
    setPwErr('');

    if (newPw.length < 6) {
      setPwErr('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (newPw !== confirmPw) {
      setPwErr('নতুন পাসওয়ার্ড দুটি মিলছে না।');
      return;
    }

    const user = auth.currentUser;
    if (!user || !user.email) {
      setPwErr('ব্যবহারকারী পাওয়া যায়নি।');
      return;
    }

    setPwBusy(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPw);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।');
    } catch {
      setPwErr('বর্তমান পাসওয়ার্ড সঠিক নয় অথবা নিরাপত্তা যাচাই ব্যর্থ হয়েছে।');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">প্রোফাইল ও সেটিংস</h1>
        <p className="text-sm text-slate-500 mt-1">
          আপনার হিসাব খাতার নাম, যোগাযোগের নম্বর এবং নিরাপত্তা পাসওয়ার্ড পরিচালনা করুন।
        </p>
      </div>

      {/* Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <UserCheck className="w-5 h-5 text-emerald-700" />
          <h2 className="text-base font-bold text-slate-900">ব্যক্তিগত ও খাতার তথ্য</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              নাম / প্রতিষ্ঠানের নাম
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              মোবাইল নম্বর
            </label>
            <input
              id="prof-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="০১৭১১-২২৩৩৪৪"
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-email" className="block text-sm font-medium text-slate-700 mb-1.5">
              অ্যাকাউন্ট ইমেইল / আইডি
            </label>
            <input
              id="prof-email"
              type="text"
              disabled
              value={profile.email}
              className="w-full min-h-[44px] px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="prof-opening" className="block text-sm font-medium text-slate-700 mb-1.5">
              প্রাথমিক প্রারম্ভিক ক্যাশ (৳)
            </label>
            <input
              id="prof-opening"
              type="text"
              value={defaultOpeningRaw}
              onChange={(e) => setDefaultOpeningRaw(e.target.value)}
              placeholder={toBengaliDigits(0)}
              className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-semibold tabular-nums"
            />
          </div>
        </div>

        {profileMsg && (
          <p className="text-sm text-emerald-700 font-medium inline-flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            {profileMsg}
          </p>
        )}
        {profileErr && <p className="text-sm text-rose-700 font-medium">{profileErr}</p>}

        <div className="pt-2">
          <button
            type="submit"
            disabled={profileBusy}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{profileBusy ? 'সংরক্ষণ হচ্ছে...' : 'প্রোফাইল সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>

      {/* Password Change Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <KeyRound className="w-5 h-5 text-emerald-700" />
          <h2 className="text-base font-bold text-slate-900">পাসওয়ার্ড পরিবর্তন</h2>
        </div>

        {!hasPasswordProvider ? (
          <p className="text-sm text-slate-600">
            আপনি Google অ্যাকাউন্টের মাধ্যমে লগইন করেছেন অথবা প্রিভিউ মোডে আছেন; পাসওয়ার্ড আপনার Google অ্যাকাউন্ট থেকে পরিচালিত হয়।
          </p>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label htmlFor="pw-cur" className="block text-sm font-medium text-slate-700 mb-1.5">
                বর্তমান পাসওয়ার্ড
              </label>
              <input
                id="pw-cur"
                type="password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pw-new" className="block text-sm font-medium text-slate-700 mb-1.5">
                  নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                </label>
                <input
                  id="pw-new"
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                  required
                />
              </div>
              <div>
                <label htmlFor="pw-conf" className="block text-sm font-medium text-slate-700 mb-1.5">
                  নতুন পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <input
                  id="pw-conf"
                  type="password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                  required
                />
              </div>
            </div>

            {pwMsg && <p className="text-sm text-emerald-700 font-medium">{pwMsg}</p>}
            {pwErr && <p className="text-sm text-rose-700 font-medium">{pwErr}</p>}

            <button
              type="submit"
              disabled={pwBusy}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {pwBusy ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
            </button>
          </form>
        )}
      </div>

      {/* App Install Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <Smartphone className="w-5 h-5 text-emerald-700" />
          <h2 className="text-base font-bold text-slate-900">অ্যাপ ডাউনলোড ও অফলাইন ব্যবহার</h2>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          এই অ্যাপটি আপনার Android মোবাইল, iPhone অথবা কম্পিউটারে সরাসরি ইনস্টল করে সাধারণ অ্যাপের মতো ব্যবহার করতে পারবেন এবং ইন্টারনেট না থাকলেও আপনার সংরক্ষিত হিসাব দেখা ও লেখা যাবে।
        </p>
        <div className="pt-1 flex flex-wrap gap-3 items-center">
          <PWAInstallButton variant="card" />
          <ShareDistributeButton variant="card" />
        </div>
      </div>
    </div>
  );
}
