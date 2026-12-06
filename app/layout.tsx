import type { Metadata, Viewport } from 'next';
import { Hind_Siliguri, Noto_Sans_Bengali, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const hindSiliguri = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['500', '600', '700'],
  variable: '--font-hind-siliguri',
  display: 'swap',
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-bengali',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0f3d2e',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
  description:
    'সম্পূর্ণ বাংলা দৈনিক ও মাসিক আয়-ব্যয় হিসাব, স্বয়ংক্রিয় ক্যাশ সমন্বয়, Excel/PDF রিপোর্ট এবং নিরাপদ ক্লাউড ও অফলাইন অ্যাকাউন্টিং অ্যাপ।',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'হিসাব-জোম্মান',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
    description:
      'সম্পূর্ণ বাংলা দৈনিক ও মাসিক আয়-ব্যয় হিসাব, স্বয়ংক্রিয় ক্যাশ সমন্বয়, Excel/PDF রিপোর্ট এবং নিরাপদ ক্লাউড ও অফলাইন অ্যাকাউন্টিং অ্যাপ।',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
    description:
      'সম্পূর্ণ বাংলা দৈনিক ও মাসিক আয়-ব্যয় হিসাব, স্বয়ংক্রিয় ক্যাশ সমন্বয়, Excel/PDF রিপোর্ট এবং নিরাপদ ক্লাউড ও অফলাইন অ্যাকাউন্টিং অ্যাপ।',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="bn"
      className={`${hindSiliguri.variable} ${notoBengali.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#f6f8f7] text-slate-900 antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
