import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Deployed at https://mateorumac.com/apps/mealmate/, not at a domain root.
  base: '/apps/mealmate/',
  plugins: [react(), tailwindcss()],
})
