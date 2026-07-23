import { defineConfig } from 'vite';

// Base relativa: dentro l'app i file sono serviti da file:// (Android) o da
// capacitor:// (iOS), non dalla radice di un dominio.
export default defineConfig({
  base: './',
  build: { outDir: 'dist' },
});
