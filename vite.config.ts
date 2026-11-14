import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { devvit } from '@devvit/start/vite';

export default defineConfig(({ command }) => {
  if (command === 'serve') {
    return {
      root: 'src/client',
      server: {
        port: 3001,
        strictPort: true,
      },
      plugins: [react(), tailwindcss()],
    };
  }
  return {
    plugins: [react(), tailwindcss(), devvit()],
  };
});
