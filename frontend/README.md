# Frontend

React 19 + TypeScript com Vite, React Router, TanStack Query e `keycloak-js`. Visual de [`docs/referencias/mockup-abas.html`](../docs/referencias/mockup-abas.html); telas e perfis da seção 7 do [`docs/ESCOPO.md`](../docs/ESCOPO.md).

## Rodar

Precisa do backend rodando (`backend/README.md`).

```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:5173
```

**Com login de verdade:** suba o Keycloak local ([`docs/keycloak/README.md`](../docs/keycloak/README.md)) e deixe `VITE_AUTH_DEV=false`. Entre com `admin.teste`, `gestor.teste` ou `consulta.teste` (senha `senha123`).

**Sem Keycloak:** `VITE_AUTH_DEV=true` no `.env.local` e `AUTH_DEV_USUARIO=admin` (ou `gestor`/`consulta`) no `backend/.env`. Quem decide o usuário é o backend.

O Vite repassa `/api` para `http://localhost:3000`. Para outro endereço: `API_URL=http://localhost:3001 npm run dev`.

## Comandos

```bash
npm run dev       # servidor de desenvolvimento
npm run lint      # ESLint + Prettier (corrige o que for automático)
npm test          # testes (Vitest)
npm run build     # checa os tipos e gera dist/
```

## Variáveis (`.env.local`)

| Variável | Uso |
| --- | --- |
| `VITE_KEYCLOAK_URL` | endereço do Keycloak, ex.: `http://localhost:8080` |
| `VITE_KEYCLOAK_REALM` | `estoque-cin` |
| `VITE_KEYCLOAK_CLIENT_ID` | `estoque-frontend` |
| `VITE_AUTH_DEV` | `true` pula o login (só desenvolvimento) |

Variáveis `VITE_*` vão para o navegador: nunca coloque segredos nelas.

## Estrutura

```text
src/auth/          login (keycloak.ts) e usuário logado (useUsuario)
src/api/cliente.ts api('/rota'): põe o token e converte erros em ErroApi
src/navegacao/     telas, perfis e quem vê cada uma (telas.ts)
src/layout/        menu lateral e área da página
src/componentes/   Cabecalho, Tabela, Etiqueta (reutilizáveis)
src/paginas/       um arquivo por tela
```

## Como implementar uma tela

1. Crie o componente em `src/paginas/` (ex.: `Estoques.tsx`).
2. Busque dados com TanStack Query e o cliente da API:

   ```tsx
   const { data } = useQuery({
     queryKey: ['estoques'],
     queryFn: () => api<Estoque[]>('/estoques'),
   });
   ```

3. Use `Cabecalho`, `Tabela` e `Etiqueta` para manter o visual do mockup.
4. Em `src/App.tsx`, troque o `EmConstrucao` daquela rota pelo seu componente.

Quem vê cada tela está em `src/navegacao/telas.ts`. Esconder o menu não é proteção: o backend confere a permissão em toda rota.


## Telas entregues para demonstração

Todas as dez rotas do menu estão conectadas: dashboard, estoques, produtos (catálogo/bens/mínimos), movimentações, empréstimos, termos, relatórios, usuários e configurações. Os componentes de gestão ficam em src/paginas/gestao/. A seleção de estoque recebe podeGerenciar da API e os controles de movimentação respeitam esse atributo.

O PDF pode ser visualizado na aplicação ou baixado com token. O upload é multipart e não define manualmente Content-Type. O modo VITE_AUTH_DEV só funciona com import.meta.env.DEV; builds de produção usam Keycloak.

Para a apresentação, use o script e o roteiro de ../docs/APRESENTACAO.md. Para produção, desative AUTH_DEV_USUARIO no backend e configure o Keycloak.
