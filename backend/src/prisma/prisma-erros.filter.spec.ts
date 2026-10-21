import { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaErrosFilter } from './prisma-erros.filter';

describe('PrismaErrosFilter', () => {
  function executar(codigo: string) {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
    const erro = new Prisma.PrismaClientKnownRequestError('erro', {
      code: codigo,
      clientVersion: 'teste',
    });
    new PrismaErrosFilter().catch(erro, host);
    return { status, json };
  }

  it.each([
    ['P2002', 409, 'Já existe um registro com esses dados.'],
    ['P2003', 400, 'Registro relacionado não existe ou ainda está em uso.'],
    ['P2025', 404, 'Registro não encontrado.'],
  ])('converte %s em %i', (codigo, statusHttp, mensagem) => {
    const { status, json } = executar(codigo);
    expect(status).toHaveBeenCalledWith(statusHttp);
    expect(json).toHaveBeenCalledWith({
      statusCode: statusHttp,
      message: mensagem,
    });
  });
});
