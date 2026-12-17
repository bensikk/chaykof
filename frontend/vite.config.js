import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Запити до /api і /uploads Vite пересилає на бекенд.
// Тому фронтенд однаково працює і з localhost, і з телефона за IP комп'ютера.
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': BACKEND_URL,
      '/uploads': BACKEND_URL,
    },
  },
})
