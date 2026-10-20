# Backend

API em NestJS 11 com Node.js 24 (TypeScript). Estrutura, módulos e regras em [`docs/ESCOPO.md`](../docs/ESCOPO.md); padrões de código em [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Comandos

```bash
npm install          # instala as dependências
npm run start:dev    # servidor em http://localhost:3000, recarrega ao salvar
npm run lint         # ESLint + Prettier (corrige o que for automático)
npm test             # testes unitários
npm run build        # compila para dist/
```

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste os valores. Cada variável nova deve entrar no `.env.example` e ser documentada aqui.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `PORT` | `3000` | porta da API |
