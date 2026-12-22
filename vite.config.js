import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        about: resolve(__dirname, 'about.html'),
        contact: resolve(__dirname, 'contact.html'),
        dash: resolve(__dirname, 'project4.html'),          // rename to match your exact filename
        project: resolve(__dirname, 'project2.html'), // rename to match your exact filename
      },
    },
  },
});
