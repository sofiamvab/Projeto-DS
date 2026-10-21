import { Injectable } from '@nestjs/common';
import { Usuario } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

// Dados do usuário que vêm do token do Keycloak.
export interface DadosUsuarioToken {
  keycloakId: string;
  username: string;
  nome: string;
  email: string | null;
}

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  // Chamado a cada requisição autenticada: cria o usuário no primeiro acesso e
  // só grava de novo quando nome, e-mail ou username mudaram no Keycloak/LDAP.
  async sincronizar(dados: DadosUsuarioToken): Promise<Usuario> {
    const existente = await this.prisma.usuario.findUnique({
      where: { keycloakId: dados.keycloakId },
    });

    if (!existente) {
      // upsert em vez de create: duas requisições simultâneas no primeiro acesso
      // não podem quebrar pela chave única.
      return this.prisma.usuario.upsert({
        where: { keycloakId: dados.keycloakId },
        create: dados,
        update: {},
      });
    }

    const mudou =
      existente.nome !== dados.nome ||
      existente.email !== dados.email ||
      existente.username !== dados.username;
    if (!mudou) {
      return existente;
    }

    return this.prisma.usuario.update({
      where: { id: existente.id },
      data: { nome: dados.nome, email: dados.email, username: dados.username },
    });
  }
}
