/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // In development the frontend runs on Vite's port; forwarding /api to the
    // Go server keeps requests same-origin, as they are in production.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx'],
      reporter: [
        ['text', { skipFull: false }],
        ['text', { file: 'coverage.txt', skipFull: false }],
        'html',
      ],
    },
  },
})
