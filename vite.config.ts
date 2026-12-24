import { defineConfig } from 'vite';

// In dev, the game is served by Vite and API calls to /api are proxied to the
// leaderboard server. In production a single Node server serves both.
export default defineConfig({
  // Relative asset URLs let one build run at any path, e.g. /lanepusher/. The
  // page's own address must end in a slash for them to resolve.
  base: './',
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
