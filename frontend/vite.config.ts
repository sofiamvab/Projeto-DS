import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // o client do Keycloak só aceita este endereço
    // O front chama /api no próprio endereço e o Vite repassa para o backend,
    // então o backend não precisa liberar CORS em desenvolvimento.
    // API_URL troca o destino (ex.: backend rodando em outra porta).
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:3000',
    },
  },
  test: {
    environment: 'node',
  },
});
