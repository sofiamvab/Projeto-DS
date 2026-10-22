import { obterToken } from '../auth/keycloak';

// Erro com a mensagem que o backend mandou (já em pt-BR).
export class ErroApi extends Error {
  readonly status: number;

  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.status = status;
  }
}

// Todas as chamadas à API passam por aqui: põe o token, converte JSON e
// transforma respostas de erro em ErroApi.
export async function api<T>(caminho: string, opcoes: RequestInit = {}) {
  const token = await obterToken();
  const resposta = await fetch(`/api${caminho}`, {
    ...opcoes,
    headers: {
      // FormData (upload) precisa que o navegador defina o Content-Type.
      ...(opcoes.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opcoes.headers,
    },
  });

  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => ({}))) as {
      message?: string | string[];
    };
    const mensagem = Array.isArray(corpo.message)
      ? corpo.message.join(' ')
      : (corpo.message ?? `Erro ${resposta.status}`);
    throw new ErroApi(resposta.status, mensagem);
  }
  return (resposta.status === 204 ? undefined : await resposta.json()) as T;
}
