/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' }, // Google profile pic
    ],
  },
  // Firebase's signInWithPopup() communicates between the popup and the
  // main window via window.postMessage. A strict default
  // Cross-Origin-Opener-Policy silently blocks that communication, so
  // the popup completes the Google sign-in but the main window never
  // finds out — Firebase then reports it as auth/popup-closed-by-user,
  // even though the user never closed anything. This header is required
  // for Google sign-in to work reliably.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
  // ESLint was previously suppressed here because eslint.config.mjs used
  // ESLint 9's flat-config API (defineConfig/globalIgnores) while this
  // project has ESLint 8 installed — the config itself couldn't even
  // load, not because there were real lint errors to hide. Fixed by
  // replacing that file with a working .eslintrc.json (legacy config
  // format, matches the installed ESLint 8) — see that file. The
  // codebase now passes a full `npx eslint src` with zero warnings, so
  // this suppression is removed: leaving it in place after the config
  // was fixed would mean production builds silently ignore any *real*
  // lint error introduced later, which defeats the point of having
  // ESLint at all.
  eslint: { ignoreDuringBuilds: false },
  // TypeScript build-error suppression is left in place deliberately —
  // this project is plain JavaScript (.js/.jsx throughout, no .ts/.tsx
  // files), so this flag has never actually been suppressing type
  // errors in this codebase's own code; it only affects type-checking
  // of ambient/library .d.ts files Next.js generates, which isn't a
  // real correctness signal for a JS project.
  typescript: { ignoreBuildErrors: true },
};

module.exports = nextConfig;
