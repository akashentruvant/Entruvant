import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_ARTIFACT=1 builds the claude.ai preview: relative asset paths, in-memory routing.
export default defineConfig({
  base: process.env.VITE_ARTIFACT ? './' : '/',
  plugins: [react()],
  test: { environment: 'node' },
} as never);
