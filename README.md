# Estoque CIn

Sistema de controle de estoque, patrimônio e empréstimos da GERINFRA · CIn/UFPE.

## Apresentação local

No Windows, dê dois cliques em **Abrir apresentacao.cmd**. Ou execute na raiz do repositório, no PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\apresentacao.ps1
```

Abra **http://localhost:5173**. O roteiro está em [docs/APRESENTACAO.md](docs/APRESENTACAO.md).

Requisitos: Node.js 24, npm e PostgreSQL 16 ou superior instalado em `C:\Program Files\PostgreSQL`. O script usa banco separado na porta 55432, API na 3000 e frontend na 5173. Instala dependências ausentes, aplica migrations, compila a API e cria dados fictícios sem apagar registros existentes. A primeira execução precisa de internet para instalar dependências. Depois da preparação, a demonstração funciona sem Keycloak nem internet.

Para encerrar apenas os processos iniciados pelo script e o banco de demonstração:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\apresentacao.ps1 -Parar
```

O login fixo é exclusivo de desenvolvimento. O backend o recusa em produção; o frontend só aceita `VITE_AUTH_DEV=true` no servidor de desenvolvimento. Os dados da pasta `.demo/`, os uploads e os arquivos `.env` não são versionados.

## Funcionalidades

- Login Keycloak/OIDC, usuários, grupos e permissões por estoque.
- Cadastros de estoques, categorias, produtos e mínimos.
- Bens patrimoniais com tombamento ou série, situação, setor proprietário e histórico.
- Entrada, saída, contagem, transferência, estorno e saldo de materiais de consumo.
- Bloqueio de saldo negativo e operações em transações serializáveis.
- Cadastro de alunos, servidores e terceirizados com campos específicos por vínculo.
- Empréstimos com vários bens, prazo, numeração anual e devolução parcial.
- PDF conforme o vínculo, pré-visualização, download e upload protegido do assinado.
- Dashboard com alertas, atrasos e indicadores; relatórios exportáveis em CSV.
- Configurações persistentes e auditoria das escritas HTTP, sem registrar corpos com dados pessoais.

Os modelos Word oficiais não estão nesta cópia do repositório. O termo gerado é um layout de demonstração com os campos do escopo; texto institucional, título e fidelidade aos três modelos precisam de validação da GERINFRA antes do uso real. LDAP institucional não foi validado nesta máquina. Importação de planilhas reais, QR code, assinatura eletrônica e notificações por e-mail permanecem no planejamento de extras.

## Desenvolvimento normal

Stack: NestJS 11, Prisma 7, PostgreSQL, React, TypeScript e Vite. Sem Docker local.

1. Configure `backend/.env` a partir de `backend/.env.example` com seu banco e Keycloak.
2. No backend: `npm ci`, `npx prisma migrate deploy` e `npm run start:dev`.
3. Configure `frontend/.env.local` a partir do exemplo. No frontend: `npm ci` e `npm run dev`.

Swagger: http://localhost:3000/api/docs. Healthcheck: http://localhost:3000/api/health.

## Verificação

No backend:

```powershell
npx eslint "{src,test}/**/*.ts"
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run build
```

No frontend:

```powershell
npx eslint .
npm test
npm run build
```

Os testes de integração precisam de PostgreSQL com migrations aplicadas. Use um banco destinado a testes, não um banco de produção.

## Documentação

- [Escopo e divisão das frentes](docs/ESCOPO.md)
- [Preparação e roteiro de apresentação](docs/APRESENTACAO.md)
- [Contratos da API](backend/README.md)
- [Frontend](frontend/README.md)
- [Decisões técnicas](docs/decisoes-tecnicas.md)
- [Modelo de dados](docs/modelo-de-dados.md)
- [Contribuição](CONTRIBUTING.md)
