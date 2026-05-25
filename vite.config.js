import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/owl-academy/', // СТРОГО С КОСЫМИ ЧЕРТАМИ С ОБЕИХ СТОРОН!
})