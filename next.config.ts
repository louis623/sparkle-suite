import type { NextConfig } from "next";
import { writeClientScriptManifest } from './lib/monitoring/build-script-manifest'

const nextConfig: NextConfig = {
  // These two non-secret values are needed by the global error boundary too.
  env: {
    CLIENT_ERROR_ALERTS: process.env.CLIENT_ERROR_ALERTS === 'on' ? 'on' : '',
    VERCEL_GIT_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA || '',
  },
  // Keep disposable checkouts isolated from unrelated parent lockfiles.
  turbopack: { root: __dirname },
  compiler: {
    runAfterProductionCompile: async ({ distDir, projectDir }) => {
      writeClientScriptManifest(distDir, projectDir)
    },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'bqhzfkgkjyuhlsozpylf.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'pukemqiwlyqmyytxkdmo.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  serverExternalPackages: ['@resvg/resvg-js', 'puppeteer-core', '@sparticuz/chromium'],
  outputFileTracingIncludes: {
    '/api/public/client-error': ['./lib/monitoring/generated/client-scripts.json'],
    '/*': ['./lib/amethyst/generated/homepage-server.cjs', './lib/amethyst/legacy/assets/**/*', './public/amethyst/compiled/*.js'],
    // Server-rendered email shells read with readFileSync (official notice + Weekly Fizz).
    '/api/**/*': [
      './brand-assets/email/official-notices/*.html',
      './brand-assets/email/weekly-fizz-report/weekly-fizz-report.resend-template.html',
    ],
    '/api/workspace/card-qr/flyer': [
      './lib/workspace/card-qr/fonts/**/*',
      './public/amethyst/skins/**/flyer/plate.webp',
    ],
    '/api/workspace/card-qr/card': [
      './lib/workspace/card-qr/fonts/card/**/*',
      './lib/workspace/card-qr/card-plates/**/*',
    ],
    '/api/workspace/card-qr/{postcard,checkout,cart}': [
      './lib/workspace/card-qr/card-plates/**/*',
      './lib/workspace/card-qr/fonts/card/**/*',
      './lib/workspace/card-qr/postcard-stills/*.webp',
      './public/brand/sparkle-suite-logo-transparent.png',
      './lib/workspace/card-qr/fonts/card/{DMSans*,PlayfairDisplay*,Interopsz*,Gelasio*,Arimo*,Bitter*,Archivo*,Pacifico-Regular}.ttf',
      './lib/workspace/card-qr/fonts/{baskervville,cormorant-garamond,great-vibes,italiana,lato,source-sans-3}/**/*.ttf',
      './public/amethyst/skins/{midnight-rose,gilded-autumn,gobble-and-fizz,fall-owl,silver-bells,christmas-jewelry-workshop,starlight-christmas-hollow,pearl-rose,rose-champagne}/hero-poster.webp',
      './public/amethyst/skins/pie-please/hero-poster-v4.webp',
      './public/amethyst/skins/{halloween-pumpkin-cat,halloween-pumpkin-witch}/hero-desktop.webp',
      './public/amethyst/skins/halloween-pumpkin-witch/witch.webp',
      './public/amethyst/skins/gnome-garden/{forest,gnome}.webp',
      './public/amethyst/skins/neon-butterfly/kelly-studio-desktop.webp',
      './public/amethyst/skins/sunset-beach/hero-approved.png',
    ],
    '/api/nic-nac/site-settings': ['./node_modules/@sparticuz/chromium/bin/**/*'],
    '/api/nic-nac/site-settings/look-preview': ['./node_modules/@sparticuz/chromium/bin/**/*'],
    '/api/internal/look-previews/queue': ['./node_modules/@sparticuz/chromium/bin/**/*'],
  },
  async redirects() {
    return [
      // /demo -> /#watch and /learn -> / live in proxy.ts. A config redirect
      // runs before the proxy and would also apply on rep hosts, which must
      // return 404 for both.
    ]
  },
  async headers() {
    return [
      {
        source: '/onboarding/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
          {
            key: 'Cache-Control',
            value: 'private, no-store, max-age=0',
          },
          {
            key: 'Referrer-Policy',
            value: 'no-referrer',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
          },
        ],
      },
      {
        source: '/onboarding/:path*',
        headers: [
          {
            key: 'Referrer-Policy',
            value: 'no-referrer',
          },
        ],
      },
      {
        // The signed-in theme preview must not send a referrer. The app-wide
        // policy is applied on the edge after the route header, so this path
        // sets no-referrer the same way onboarding does.
        source: '/nic-nac/site-preview',
        headers: [
          {
            key: 'Referrer-Policy',
            value: 'no-referrer',
          },
          {
            key: 'Cache-Control',
            value: 'no-store, private',
          },
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      },
    ]
  },
};

export default nextConfig;
