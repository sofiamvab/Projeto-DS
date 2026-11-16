import { Tomador } from '../../generated/prisma/client';

// Política de privacidade dos dados pessoais do tomador (LGPD, ESCOPO §11),
// num lugar só: estava escrita igual em tomadores.service.ts e em
// operacoes.service.ts, e mudar a máscara exigia lembrar dos dois (DT-07).
//
// Campo vazio continua nulo: máscara só onde existe dado a esconder, para a
// tela não mostrar "(**) *****-****" num servidor que nunca teve telefone.
export const CPF_MASCARADO = '***.***.***-**';
export const TELEFONE_MASCARADO = '(**) *****-****';

export function mascararDadosPessoais<
  T extends Pick<Tomador, 'cpf' | 'telefone'>,
>(tomador: T): T {
  return {
    ...tomador,
    cpf: tomador.cpf ? CPF_MASCARADO : null,
    telefone: tomador.telefone ? TELEFONE_MASCARADO : null,
  };
}
