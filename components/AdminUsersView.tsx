'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, Shield, UserCheck, UserX } from 'lucide-react';
import { UserProfile, UserRole, UserStatus } from '@/lib/types';
import { toBengaliDigits } from '@/lib/bengali';

export default function AdminUsersView({
  currentUid,
  users,
  loading,
  onRefresh,
  onToggleUserStatus,
}: {
  currentUid: string;
  users: UserProfile[];
  loading: boolean;
  onRefresh: () => void;
  onToggleUserStatus: (uid: string, nextStatus: UserStatus, role: UserRole) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    onRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q)
    );
  });

  const handleToggle = async (u: UserProfile) => {
    if (busyUid) return;
    setBusyUid(u.uid);
    try {
      const nextStatus: UserStatus = u.status === 'active' ? 'disabled' : 'active';
      await onToggleUserStatus(u.uid, nextStatus, u.role);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-800" />
            ব্যবহারকারী পরিচালনা (Admin)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            মোট নিবন্ধিত ব্যবহারকারী: {toBengaliDigits(users.length)} জন · প্রয়োজন অনুযায়ী অ্যাকাউন্ট সক্রিয় বা নিষ্ক্রিয় করুন।
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          তালিকা রিফ্রেশ
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <input
          type="text"
          aria-label="ব্যবহারকারী খুঁজুন"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম, ইমেইল বা মোবাইল নম্বর দিয়ে খুঁজুন..."
          className="w-full max-w-md min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">নাম</th>
                <th className="py-3 px-4">মোবাইল / ইমেইল</th>
                <th className="py-3 px-4">ভূমিকা</th>
                <th className="py-3 px-4">অবস্থা</th>
                <th className="py-3 px-4 text-right">নিয়ন্ত্রণ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((u) => {
                const isSelf = u.uid === currentUid;
                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{u.name}</td>
                    <td className="py-3 px-4 text-slate-600">
                      <p>{u.phone || '—'}</p>
                      <p className="text-xs text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {u.role === 'admin' ? 'অ্যাডমিন' : 'ব্যবহারকারী'}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span className={u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}>
                        {u.status === 'active' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">নিজস্ব অ্যাকাউন্ট</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => handleToggle(u)}
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                            u.status === 'active'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              নিষ্ক্রিয় করুন
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              সক্রিয় করুন
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    কোনো ব্যবহারকারী পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
