'use client';

import React, { useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { NextImageOrPlain } from './QrImageHelper';

function getAppUrls() {
  if (typeof window === 'undefined') {
    return { currentOrigin: '', publicCandidate: '', isDevPreview: false };
  }
  const currentOrigin = window.location.origin;
  const isDevPreview = currentOrigin.includes('://ais-dev-');
  const publicCandidate = isDevPreview
    ? currentOrigin.replace('://ais-dev-', '://ais-pre-')
    : currentOrigin;
  return { currentOrigin, publicCandidate, isDevPreview };
}

export function ShareDistributeButton({
  variant = 'sidebar',
}: {
  variant?: 'sidebar' | 'card';
}) {
  const [open, setOpen] = useState(false);
  const [urlMode, setUrlMode] = useState<'current' | 'public'>('current');
  const [currentOrigin, setCurrentOrigin] = useState('');
  const [publicCandidate, setPublicCandidate] = useState('');
  const [isDevPreview, setIsDevPreview] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const generateQr = async (targetUrl: string) => {
    if (!targetUrl) {
      setQrDataUrl('');
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(targetUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f3d2e',
          light: '#ffffff',
        },
      });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl('');
    }
  };

  const handleOpen = async () => {
    const info = getAppUrls();
    setCurrentOrigin(info.currentOrigin);
    setPublicCandidate(info.publicCandidate);
    setIsDevPreview(info.isDevPreview);
    setUrlMode(info.isDevPreview ? 'current' : 'public');
    setCopied(false);
    setOpen(true);
    await generateQr(info.currentOrigin);
  };

  const activeUrl = urlMode === 'public' ? publicCandidate : currentOrigin;

  const handleSwitchMode = async (nextMode: 'current' | 'public') => {
    setUrlMode(nextMode);
    setCopied(false);
    await generateQr(nextMode === 'public' ? publicCandidate : currentOrigin);
  };

  const handleCopy = async () => {
    if (!activeUrl) return;
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const whatsappHref = activeUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `দৈনিক আয়-ব্যয় হিসাব-জোম্মান অ্যাপ ব্যবহার করতে নিচের লিংকে ঢুকুন এবং "অ্যাপ ইনস্টল" চাপুন:\n${activeUrl}`,
      )}`
    : '#';

  return (
    <>
      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleOpen}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200/80 flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Share2 className="w-4 h-4 shrink-0 text-[#0f3d2e]" />
          <span>অ্যাপ শেয়ার / বিতরণ</span>
        </button>
      )}

      {variant === 'card' && (
        <button
          type="button"
          onClick={handleOpen}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
        >
          <Share2 className="w-4 h-4 text-[#0f3d2e]" />
          <span>অন্যদের পাঠাতে শেয়ার লিংক ও APK নিয়ম দেখুন</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-lg w-full space-y-5 shadow-xl my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  অ্যাপ সবার মাঝে ছড়িয়ে দিন
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  প্রত্যেকে নিজ নিজ মোবাইলে আলাদা অ্যাকাউন্ট ও নিজস্ব স্টোরেজসহ ব্যবহার করতে পারবেন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isDevPreview && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1.5 leading-relaxed">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>অ্যাপটি এখনো পাবলিক (Share / Deploy) করা হয়নি</span>
                </p>
                <p>
                  অন্যদের কাছে পাঠানোর আগে AI Studio-এর উপরে ডানদিকের <strong>Share</strong> বা <strong>Deploy</strong> বাটনে চাপ দিয়ে অ্যাপটি পাবলিক করুন। তা না করলে পাবলিক শেয়ার লিংকে <strong>404 এরর</strong> দেখাবে।
                </p>
              </div>
            )}

            {/* Method 1: Share Link */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0f3d2e]">
                  ১. অ্যাপ লিংক ({urlMode === 'public' ? 'পাবলিক লিংক' : 'বর্তমান লিংক'})
                </p>
                {isDevPreview && (
                  <div className="inline-flex rounded-lg bg-white border border-emerald-200 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('current')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        urlMode === 'current'
                          ? 'bg-[#0f3d2e] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      নিজের লিংক
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('public')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        urlMode === 'public'
                          ? 'bg-[#0f3d2e] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      পাবলিক লিংক
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="শেয়ার লিংক"
                  value={activeUrl}
                  className="flex-1 min-h-[40px] px-3 py-1.5 bg-white border border-emerald-200 rounded-lg text-xs text-slate-700 font-mono"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0f3d2e] text-white text-xs font-semibold hover:bg-emerald-900 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp-এ শেয়ার করুন</span>
                </a>
              </div>
            </div>

            {/* Method 2: QR Code */}
            {qrDataUrl && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-4">
                <div className="bg-white p-2 rounded-xl border border-slate-200 shrink-0">
                  <NextImageOrPlain src={qrDataUrl} alt="হিসাব-জোম্মান অ্যাপ QR কোড" />
                </div>
                <div className="space-y-2 text-center sm:text-left">
                  <p className="text-xs font-bold text-slate-900 flex items-center justify-center sm:justify-start gap-1.5">
                    <QrCode className="w-4 h-4 text-[#0f3d2e]" />
                    <span>QR কোড স্ক্যান করে ইনস্টল</span>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    দোকানে বা অফিসে প্রিন্ট করে রাখলে অথবা স্ক্যান করলে সরাসরি সবার ফোনে অ্যাপ খুলে যাবে।
                  </p>
                  <a
                    href={qrDataUrl}
                    download="hisab-jomman-qr.png"
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>QR কোড ডাউনলোড (PNG)</span>
                  </a>
                </div>
              </div>
            )}

            {/* Method 3: Android APK Packaging */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs text-slate-700 leading-relaxed">
              <p className="font-bold text-amber-900 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>২. যদি সত্যিকারের Android (.apk) ফাইল বানিয়ে সবাইকে দিতে চান:</span>
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  প্রথমে অ্যাপটি <strong>Share / Deploy</strong> করে পাবলিক লিংক চালু করুন এবং উপরের <strong>কপি</strong> বাটনে চাপ দিন।
                </li>
                <li>
                  <a
                    href="https://www.pwabuilder.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-emerald-800 hover:underline inline-flex items-center gap-1"
                  >
                    <span>PWABuilder.com</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>{' '}
                  ওয়েবসাইটে গিয়ে পাবলিক লিংকটি দিয়ে <strong>Start</strong> চাপুন।
                </li>
                <li>
                  <strong>Package for stores &gt; Android</strong> থেকে ডাউনলোড করলেই আপনার ফোনে <strong>.apk ফাইল</strong> চলে আসবে—সেটি WhatsApp বা ShareIt দিয়ে সবাইকে দিতে পারবেন।
                </li>
              </ol>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}
    </>
  );
}
