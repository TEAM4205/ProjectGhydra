import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Spotify solo acepta 127.0.0.1 (no localhost) como redirect URI de desarrollo
  server: { host: '127.0.0.1' },
})
