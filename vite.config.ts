import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base ('./') ensures built assets resolve cleanly on GitHub Pages
// regardless of repository name (e.g. https://<user>.github.io/<repo-name>/).
export default defineConfig({
  base: './',
  plugins: [react()],
});
