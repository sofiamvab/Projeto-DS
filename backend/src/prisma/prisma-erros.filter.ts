import { ArgumentsHost, Catch, HttpStatus } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '../generated/prisma/client';

// Códigos do Prisma: https://www.prisma.io/docs/orm/reference/error-reference
const RESPOSTAS: Record<string, { status: HttpStatus; mensagem: string }> = {
  P2002: {
    status: HttpStatus.CONFLICT,
    mensagem: 'Já existe um registro com esses dados.',
  },
  P2003: {
    status: HttpStatus.BAD_REQUEST,
    mensagem: 'Registro relacionado não existe ou ainda está em uso.',
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    mensagem: 'Registro não encontrado.',
  },
};

// Converte erros conhecidos do banco em respostas HTTP claras, para os
// services não precisarem tratar duplicidade/inexistência um a um.
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaErrosFilter extends BaseExceptionFilter {
  catch(erro: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const resposta = RESPOSTAS[erro.code];
    if (!resposta) {
      return super.catch(erro, host); // vira 500 e é logado pelo Nest
    }
    host
      .switchToHttp()
      .getResponse<{ status: (s: number) => { json: (b: unknown) => void } }>()
      .status(resposta.status)
      .json({ statusCode: resposta.status, message: resposta.mensagem });
  }
}
