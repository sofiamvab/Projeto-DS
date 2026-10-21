import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { iniciarLogin } from './auth/keycloak';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const raiz = createRoot(document.getElementById('root')!);

// Primeiro o login (redireciona para o Keycloak se preciso), depois a aplicação.
iniciarLogin()
  .then(() =>
    raiz.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </StrictMode>,
    ),
  )
  .catch(() =>
    raiz.render(
      <p className="carregando">
        Não foi possível falar com o Keycloak. Confira se ele está rodando e as
        variáveis VITE_KEYCLOAK_* do frontend/.env.local.
      </p>,
    ),
  );
