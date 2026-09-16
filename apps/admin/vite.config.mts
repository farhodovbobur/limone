import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const app = fileURLToPath(new URL('.', import.meta.url));
const contract = fileURLToPath(new URL('../../src', import.meta.url));

export default defineConfig({
  resolve: {
    alias: { '@contract': contract },
    dedupe: ['zod'],
  },
  server: {
    port: 4200,
    host: true,
    fs: { allow: [app, contract] },
  },
  preview: {
    port: 4200,
    host: true,
  },
  plugins: [react(), tailwindcss()],
});
