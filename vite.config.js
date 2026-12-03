import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le site est servi sous /AMC/ sur GitHub Pages
export default defineConfig({
  base: '/AMC/',
  plugins: [react()],
})
