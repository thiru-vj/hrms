import type { NextConfig } from 'next';

/**
 * Workspace packages consumed as TypeScript source. Listed up front (including the
 * ones that do not exist yet) so wiring them in later needs no config change.
 */
const workspacePackages = [
  '@hrms/ui-web',
  '@hrms/ui-tokens',
  '@hrms/app-core',
  '@hrms/domain',
  '@hrms/data-access',
  '@hrms/validation',
  '@hrms/shared-utils',
  '@hrms/adapter-mock',
  '@hrms/adapter-rest',
  '@hrms/mock-data',
];

/** Baseline security headers. A strict CSP is added with the deployment work (B41). */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  transpilePackages: workspacePackages,
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: securityHeaders }]);
  },
  redirects() {
    // Docs and guards refer to the 403 page as `/403`; the route itself lives at `/forbidden`.
    return Promise.resolve([{ source: '/403', destination: '/forbidden', permanent: false }]);
  },
};

export default nextConfig;
