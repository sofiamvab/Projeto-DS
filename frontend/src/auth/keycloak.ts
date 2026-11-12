import Keycloak from 'keycloak-js';

// Com VITE_AUTH_DEV=true o front não fala com o Keycloak; quem decide o
// usuário é o backend (AUTH_DEV_USUARIO). Só para desenvolvimento.
export const modoDev =
  import.meta.env.DEV && import.meta.env.VITE_AUTH_DEV === 'true';

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL,
  realm: import.meta.env.VITE_KEYCLOAK_REALM,
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
});

// Chamado uma vez, antes de desenhar a aplicação: sem login, redireciona
// para a tela do Keycloak e volta já autenticado.
export async function iniciarLogin(): Promise<void> {
  if (modoDev) return;
  await keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
    locale: 'pt-BR',
  });
}

// Token para o cabeçalho Authorization. Renova se faltar menos de 30 s
// para expirar; se a sessão acabou, manda para o login de novo.
export async function obterToken(): Promise<string | undefined> {
  if (modoDev) return undefined;
  try {
    await keycloak.updateToken(30);
  } catch {
    await keycloak.login();
  }
  return keycloak.token;
}

export function sair(): void {
  if (modoDev) return;
  void keycloak.logout({ redirectUri: window.location.origin });
}
