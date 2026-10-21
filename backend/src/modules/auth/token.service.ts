import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import { DadosUsuarioToken } from '../usuarios/usuarios.service';
import { PAPEL_ADMIN, PAPEL_GESTOR_CONSULTA } from './usuario-autenticado';

export interface DadosToken extends DadosUsuarioToken {
  papeis: string[];
}

// Campos do access token do Keycloak que usamos.
interface PayloadKeycloak extends JwtPayload {
  preferred_username?: string;
  name?: string;
  email?: string;
  azp?: string;
  realm_access?: { roles?: string[] };
}

// Usuários fixos para desenvolver sem Keycloak (AUTH_DEV_USUARIO no .env).
// O "gestor" não tem papel global: o acesso dele vem dos grupos de estoque.
export const USUARIOS_DEV: Record<string, DadosToken> = {
  admin: {
    keycloakId: 'dev-admin',
    username: 'admin.dev',
    nome: 'Administrador (dev)',
    email: null,
    papeis: [PAPEL_ADMIN],
  },
  gestor: {
    keycloakId: 'dev-gestor',
    username: 'gestor.dev',
    nome: 'Gestor de estoque (dev)',
    email: null,
    papeis: [],
  },
  consulta: {
    keycloakId: 'dev-consulta',
    username: 'consulta.dev',
    nome: 'Consulta (dev)',
    email: null,
    papeis: [PAPEL_GESTOR_CONSULTA],
  },
};

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly usuarioDev?: DadosToken;
  private readonly emissor?: string;
  private readonly clientId?: string;
  private readonly jwks?: JwksClient;

  constructor(config: ConfigService) {
    const dev = config.get<string>('AUTH_DEV_USUARIO');
    if (dev) {
      if (config.get<string>('NODE_ENV') === 'production') {
        throw new Error('AUTH_DEV_USUARIO não pode ser usado em produção.');
      }
      this.usuarioDev = USUARIOS_DEV[dev];
      if (!this.usuarioDev) {
        throw new Error(
          `AUTH_DEV_USUARIO inválido: "${dev}". Use ${Object.keys(USUARIOS_DEV).join(', ')}.`,
        );
      }
      this.logger.warn(
        `Login desligado: todas as requisições entram como "${dev}" (AUTH_DEV_USUARIO).`,
      );
      return;
    }

    const url = config.get<string>('KEYCLOAK_URL');
    const realm = config.get<string>('KEYCLOAK_REALM');
    if (!url || !realm) {
      this.logger.warn(
        'KEYCLOAK_URL/KEYCLOAK_REALM não configurados: rotas protegidas vão responder 401.',
      );
      return;
    }
    this.emissor = `${url.replace(/\/$/, '')}/realms/${realm}`;
    this.clientId = config.get<string>('KEYCLOAK_CLIENT_ID') || undefined;
    this.jwks = new JwksClient({
      jwksUri: `${this.emissor}/protocol/openid-connect/certs`,
      cache: true, // as chaves públicas mudam raramente
      rateLimit: true,
    });
  }

  // Recebe o cabeçalho Authorization e devolve os dados do usuário, ou lança 401.
  async autenticar(authorization?: string): Promise<DadosToken> {
    if (this.usuarioDev) {
      return this.usuarioDev;
    }

    const [esquema, token] = authorization?.split(' ') ?? [];
    if (esquema !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token de acesso ausente.');
    }
    if (!this.jwks || !this.emissor) {
      throw new UnauthorizedException(
        'Autenticação não configurada no servidor.',
      );
    }

    let payload: PayloadKeycloak;
    try {
      payload = await this.verificar(token, this.jwks, this.emissor);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado.');
    }

    // O token precisa ter sido emitido para o nosso front (client do Keycloak).
    if (this.clientId && payload.azp !== this.clientId) {
      throw new UnauthorizedException('Token emitido para outro cliente.');
    }
    if (!payload.sub || !payload.preferred_username) {
      throw new UnauthorizedException('Token sem identificação do usuário.');
    }

    return {
      keycloakId: payload.sub,
      username: payload.preferred_username,
      nome: payload.name ?? payload.preferred_username,
      email: payload.email ?? null,
      papeis: payload.realm_access?.roles ?? [],
    };
  }

  private async verificar(
    token: string,
    jwks: JwksClient,
    emissor: string,
  ): Promise<PayloadKeycloak> {
    // O "kid" do cabeçalho diz qual chave pública do Keycloak assinou o token.
    const decodificado = jwt.decode(token, { complete: true });
    const chave = await jwks.getSigningKey(decodificado?.header.kid);
    return jwt.verify(token, chave.getPublicKey(), {
      algorithms: ['RS256'],
      issuer: emissor,
    }) as PayloadKeycloak;
  }
}
