import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <p className="text-4xl font-bold text-[#0f3d2e]">৪০৪</p>
        <h1 className="text-xl font-bold text-slate-900">পৃষ্ঠাটি পাওয়া যায়নি</h1>
        <p className="text-sm text-slate-600">
          আপনি যে ঠিকানায় যেতে চাচ্ছেন তা খুঁজে পাওয়া যায়নি। মূল হিসাব খাতায় ফিরে যান।
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 transition-colors"
        >
          মূল পাতায় ফিরে যান
        </Link>
      </div>
    </div>
  );
}
