import { api } from '../../api/cliente';

export interface RespostaUploadDto {
  id: number;
  statusTermo: string;
  arquivoTermoAssinado: string;
}

export const baixarPdfTermo = (emprestimoId: number): void => {
  window.open(`http://localhost:3000/api/termos/${emprestimoId}/pdf`, '_blank');
};

export const enviarTermoAssinado = async (
  emprestimoId: number,
  ficheiro: File,
): Promise<RespostaUploadDto> => {
  const formData = new FormData();
  formData.append('ficheiro', ficheiro);

  const { data } = await api.post<RespostaUploadDto>(
    `/api/termos/${emprestimoId}/upload`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  );
  return data;
};
