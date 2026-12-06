import { definePackageConfig } from '@hrms/vitest-config';
import react from '@vitejs/plugin-react';

export default definePackageConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
