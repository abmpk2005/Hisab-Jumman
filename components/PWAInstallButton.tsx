'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '@/hooks/use-pwa-install';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-20 lg:bottom-6 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>অফলাইন মোড — ফোনের সংরক্ষিত হিসাব চালু আছে</span>
    </div>
  );
}

export function PWAInstallButton({
  variant = 'sidebar',
}: {
  variant?: 'sidebar' | 'toolbar' | 'card' | 'inline';
}) {
  const { isInstallable, isInstalled, isIOS, inIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          <CheckCircle2 className="w-4 h-4" />
          <span>অ্যাপটি ইতিমধ্যে আপনার ডিভাইসে ইনস্টল করা আছে</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold text-[#0f3d2e] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>অ্যাপ ডাউনলোড / ইনস্টল</span>
        </button>
      )}

      {variant === 'toolbar' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0f3d2e] text-xs font-semibold hover:bg-emerald-100 whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>অ্যাপ ইনস্টল</span>
        </button>
      )}

      {variant === 'card' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>ফোন বা কম্পিউটারে অ্যাপ ইনস্টল করুন</span>
        </button>
      )}

      {variant === 'inline' && (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>ফোন বা কম্পিউটারে অ্যাপ ডাউনলোড / ইনস্টল করুন</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  অ্যাপ ডাউনলোড ও ইনস্টল নির্দেশিকা
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Android মোবাইল, iPhone এবং কম্পিউটার—সব ডিভাইসেই অ্যাপ হিসেবে ইনস্টল করা যাবে।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inIframe && currentOrigin && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                <p className="text-xs text-amber-900 font-semibold leading-relaxed">
                  আপনি এখন প্রিভিউ ফ্রেমের ভেতর আছেন। সরাসরি অ্যাপ ইনস্টল করতে প্রথমে নিচের বাটনে চাপ দিয়ে মূল ট্যাবে অ্যাপটি খুলুন:
                </p>
                <a
                  href={currentOrigin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0f3d2e] text-white text-xs font-semibold hover:bg-emerald-900 inline-flex items-center justify-center gap-2"
                >
                  <span>নতুন ট্যাবে অ্যাপ খুলুন</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              {isIOS ? (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-700" />
                    <span>iPhone / iPad (Safari ব্রাউজার)</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Safari ব্রাউজারের নিচে <strong>Share (তীর চিহ্ন)</strong> বাটনে ট্যাপ করুন।</li>
                    <li>নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।</li>
                    <li>উপরে <strong>Add</strong> চাপলে হোম স্ক্রিনে অ্যাপ আইকন চলে আসবে।</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-emerald-700" />
                      <span>Android মোবাইল (Chrome ব্রাউজার)</span>
                    </p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Chrome-এর উপরে ডানদিকের <strong>⋮ (তিন ডট)</strong> মেনুতে ট্যাপ করুন।</li>
                      <li><strong>Add to Home screen</strong> অথবা <strong>Install app</strong> চাপুন।</li>
                      <li><strong>Install</strong> নিশ্চিত করলে ফোনে মূল অ্যাপ হিসেবে ইনস্টল হয়ে যাবে।</li>
                    </ol>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Laptop className="w-4 h-4 text-emerald-700" />
                      <span>কম্পিউটার / ল্যাপটপ (Chrome বা Edge)</span>
                    </p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>ঠিকানা বারের (Address bar) ডানদিকে থাকা <strong>Install</strong> আইকনে ক্লিক করুন।</li>
                      <li>অথবা ব্রাউজারের <strong>⋮ মেনু &gt; Cast, save, and share &gt; Install page as app</strong> চাপুন।</li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
