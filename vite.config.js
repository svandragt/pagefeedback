import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  root: 'dashboard',
  base: '/dashboard/',
  plugins: [svelte()],
  build: { outDir: '../public/dashboard', emptyOutDir: true }
})
