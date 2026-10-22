import { api, ErroApi } from '../../api/cliente';
import { obterToken } from '../../auth/keycloak';

export interface RespostaUploadDto {
  id: number;
  statusTermo: string;
  arquivoTermoAssinado: string;
}

// O PDF não é JSON e a rota exige token, então não dá para usar window.open
// direto na URL: baixa com fetch e abre o arquivo numa nova aba.
export const baixarPdfTermo = async (emprestimoId: number) => {
  const token = await obterToken();
  const resposta = await fetch(`/api/termos/${emprestimoId}/pdf`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!resposta.ok) {
    throw new ErroApi(
      resposta.status,
      resposta.status === 404
        ? 'Empréstimo não encontrado.'
        : `Erro ${resposta.status}`,
    );
  }
  const url = URL.createObjectURL(await resposta.blob());
  window.open(url, '_blank');
};

export const enviarTermoAssinado = (emprestimoId: number, ficheiro: File) => {
  const formData = new FormData();
  formData.append('ficheiro', ficheiro);
  return api<RespostaUploadDto>(`/termos/${emprestimoId}/upload`, {
    method: 'POST',
    body: formData,
  });
};
