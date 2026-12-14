import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves this project site from /photobooth/.
  base: '/photobooth/',
  plugins: [react()],
  server: { port: 5173, strictPort: true },
})
