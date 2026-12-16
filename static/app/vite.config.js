import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so assets load from the Forge-hosted resource path; output to build/ (manifest resource path).
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'build' } });
