import { fileURLToPath } from 'node:url';
import { definePackageConfig } from '@hrms/vitest-config';
import react from '@vitejs/plugin-react';

export default definePackageConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
