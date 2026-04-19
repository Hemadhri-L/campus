import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/landing-build/', // Use absolute path from public root
  build: {
    outDir: '../landing-build', // Output to public/landing-build
    emptyOutDir: true,          // Clean the folder before build
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
          gsap: ['gsap']
        }
      }
    }
  }
});
