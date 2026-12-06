import { definePackageConfig } from '@hrms/vitest-config';

// jsdom only for rendering hooks/components in tests; the package itself has no DOM code.
export default definePackageConfig({ test: { environment: 'jsdom' } });
