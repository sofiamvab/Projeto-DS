# Keycloak local (desenvolvimento)

Sem acesso ao LDAP da UFPE, usamos um Keycloak local com o realm [`realm-dev.json`](realm-dev.json). Ele **só serve para desenvolvimento**: as senhas abaixo são públicas.

## O que o realm tem

| Item | Valor |
| --- | --- |
| Realm | `estoque-cin` |
| Client do front | `estoque-frontend` (público, PKCE, redireciona para `http://localhost:5173`) |
| Papéis globais | `admin`, `gestor_consulta` |

| Usuário | Senha | Papel | Perfil no ESCOPO |
| --- | --- | --- | --- |
| `admin.teste` | `senha123` | `admin` | Administração central |
| `gestor.teste` | `senha123` | nenhum | Gestor de estoque (o acesso vem dos grupos de estoque) |
| `consulta.teste` | `senha123` | `gestor_consulta` | Consulta |

O client também aceita login direto por usuário e senha (`directAccessGrantsEnabled`), para testar a API sem o front. Em produção isso fica desligado.

## Instalação (sem Docker)

1. Instale o **Java 17 ou mais novo** (ex.: [Temurin 21](https://adoptium.net/)) e confira se a variável `JAVA_HOME` aponta para ele.
2. Baixe o zip do Keycloak em [keycloak.org/downloads](https://www.keycloak.org/downloads) (testado com a **26.8.1**) e extraia **fora do repositório**, ex.: `C:\Users\<voce>\keycloak\keycloak-26.8.1`.
3. Crie a pasta `data\import` dentro da pasta do Keycloak e copie o `realm-dev.json` para lá.
4. Na pasta do Keycloak, rode (PowerShell):

   ```powershell
   $env:KC_BOOTSTRAP_ADMIN_USERNAME = 'admin'
   $env:KC_BOOTSTRAP_ADMIN_PASSWORD = 'admin'
   .\bin\kc.bat start-dev --import-realm
   ```

   Em Linux/macOS: `bin/kc.sh start-dev --import-realm`. A primeira subida leva cerca de 1 minuto. O realm só é importado se ainda não existir; para reimportar depois de mudar o arquivo, apague a pasta `data\h2` do Keycloak.
5. Painel de administração: http://localhost:8080/admin (usuário `admin`, senha `admin`). Nas próximas vezes, basta `.\bin\kc.bat start-dev`.

## Ligar o backend ao Keycloak

No `backend/.env`:

```env
KEYCLOAK_URL=http://localhost:8080
KEYCLOAK_REALM=estoque-cin
KEYCLOAK_CLIENT_ID=estoque-frontend
AUTH_DEV_USUARIO=
```

Para testar sem o front, pegue um token e chame a API:

```bash
curl -s -d client_id=estoque-frontend -d grant_type=password \
  -d username=admin.teste -d password=senha123 \
  http://localhost:8080/realms/estoque-cin/protocol/openid-connect/token
# copie o "access_token" da resposta e use:
curl -H "Authorization: Bearer <access_token>" http://localhost:3000/api/auth/eu
```

No Swagger (`http://localhost:3000/api/docs`), cole o token em **Authorize**.

## Mudou o realm?

Faça a mudança pelo painel e exporte de novo para manter o arquivo atualizado (com o Keycloak **parado**):

```powershell
.\bin\kc.bat export --realm estoque-cin --users realm_file --file <repo>\docs\keycloak\realm-dev.json
```

Revise o arquivo exportado antes do commit: ele traz muita configuração padrão e as senhas em hash.
