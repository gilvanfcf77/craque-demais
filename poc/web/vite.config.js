import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  server: {
    host: true, // reachable from a phone on the same network
    proxy: { '/api': 'http://localhost:3001' },
  },
});
