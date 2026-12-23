import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  async headers() {
    const cache = (value: string) => [{ key: 'Cache-Control', value }];
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      { source: '/img/:path*', headers: cache('public, max-age=2592000, stale-while-revalidate=31536000') },
      { source: '/video/:path*', headers: cache('public, max-age=2592000, stale-while-revalidate=31536000') },
      { source: '/(favicon.ico|apple-touch-icon.png|site.webmanifest)', headers: cache('public, max-age=604800') },
    ];
  },
  /* las direcciones de la web anterior siguen funcionando */
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/fe.html', destination: '/fe', permanent: true },
      // los diseños se hacen ahora desde Instagram
      { source: '/panel/disenos', destination: '/panel/instagram', permanent: false },
    ];
  },
};

export default config;
