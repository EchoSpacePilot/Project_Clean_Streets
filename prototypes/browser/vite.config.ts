import { defineConfig } from 'vite'

export default defineConfig({
  worker: { format: 'es' },
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/aachen-photos-*/**', '**/aachen-reports*.json'],
    },
  },
})
