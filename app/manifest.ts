import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
    short_name: 'হিসাব-জোম্মান',
    description:
      'সম্পূর্ণ বাংলা দৈনিক ও মাসিক আয়-ব্যয় হিসাব, স্বয়ংক্রিয় ক্যাশ সমন্বয় ও অফলাইন অ্যাকাউন্টিং অ্যাপ।',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f6f8f7',
    theme_color: '#0f3d2e',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
