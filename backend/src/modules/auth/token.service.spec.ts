import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { JwksClient, SigningKey } from 'jwks-rsa';
import { TokenService } from './token.service';

// O Jest 30 não carrega o `jose` 6 (ESM-only) que o jwks-rsa 4 usa com require,
// no Node 22. Em produção isso funciona (Node 22.12+ carrega ESM com require),
// então o problema é só do ambiente de teste: o cliente é substituído aqui.
jest.mock('jwks-rsa', () => {
  class JwksClient {
    getSigningKey(): Promise<never> {
      return Promise.reject(new Error('JWKS não mockado neste teste'));
    }
  }
  return { JwksClient };
});

const EMISSOR = 'http://localhost:8080/realms/estoque-cin';

// Par de chaves no lugar das chaves do Keycloak.
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

function criarService(env: Record<string, string | undefined>) {
  const config = { get: (chave: string) => env[chave] } as ConfigService;
  return new TokenService(config);
}

function assinar(payload: object, opcoes: jwt.SignOptions = {}) {
  return jwt.sign(payload, privateKey, {
    algorithm: 'RS256',
    keyid: 'chave-1',
    issuer: EMISSOR,
    expiresIn: '5m',
    ...opcoes,
  });
}

const payloadValido = {
  sub: 'kc-123',
  preferred_username: 'maria',
  name: 'Maria Souza',
  email: 'maria@cin.ufpe.br',
  azp: 'estoque-frontend',
  realm_access: { roles: ['admin', 'offline_access'] },
};

describe('TokenService', () => {
  const envKeycloak = {
    KEYCLOAK_URL: 'http://localhost:8080',
    KEYCLOAK_REALM: 'estoque-cin',
    KEYCLOAK_CLIENT_ID: 'estoque-frontend',
  };

  beforeEach(() => {
    jest
      .spyOn(JwksClient.prototype, 'getSigningKey')
      .mockResolvedValue({ getPublicKey: () => publicKey } as SigningKey);
  });

  afterEach(() => jest.restoreAllMocks());

  describe('com Keycloak', () => {
    const service = () => criarService(envKeycloak);

    it('aceita token válido e lê os dados e papéis', async () => {
      const dados = await service().autenticar(
        `Bearer ${assinar(payloadValido)}`,
      );
      expect(dados).toEqual({
        keycloakId: 'kc-123',
        username: 'maria',
        nome: 'Maria Souza',
        email: 'maria@cin.ufpe.br',
        papeis: ['admin', 'offline_access'],
      });
    });

    it('recusa requisição sem token', async () => {
      await expect(service().autenticar(undefined)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service().autenticar('Basic abc')).rejects.toThrow(
        'Token de acesso ausente.',
      );
    });

    it('recusa token expirado', async () => {
      const token = assinar(payloadValido, { expiresIn: -10 });
      await expect(service().autenticar(`Bearer ${token}`)).rejects.toThrow(
        'Token inválido ou expirado.',
      );
    });

    it('recusa token de outro emissor', async () => {
      const token = assinar(payloadValido, {
        issuer: 'http://outro/realms/x',
      });
      await expect(service().autenticar(`Bearer ${token}`)).rejects.toThrow(
        'Token inválido ou expirado.',
      );
    });

    it('recusa token assinado com outra chave', async () => {
      const outra = generateKeyPairSync('rsa', { modulusLength: 2048 });
      const token = jwt.sign(payloadValido, outra.privateKey, {
        algorithm: 'RS256',
        issuer: EMISSOR,
      });
      await expect(service().autenticar(`Bearer ${token}`)).rejects.toThrow(
        'Token inválido ou expirado.',
      );
    });

    it('recusa token emitido para outro client', async () => {
      const token = assinar({ ...payloadValido, azp: 'outro-app' });
      await expect(service().autenticar(`Bearer ${token}`)).rejects.toThrow(
        'Token emitido para outro cliente.',
      );
    });
  });

  describe('sem Keycloak configurado', () => {
    it('responde 401', async () => {
      const service = criarService({});
      await expect(
        service.autenticar(`Bearer ${assinar(payloadValido)}`),
      ).rejects.toThrow('Autenticação não configurada no servidor.');
    });
  });

  describe('usuário fixo de desenvolvimento', () => {
    it('entra como o usuário configurado, sem token', async () => {
      const service = criarService({ AUTH_DEV_USUARIO: 'admin' });
      await expect(service.autenticar(undefined)).resolves.toMatchObject({
        keycloakId: 'dev-admin',
        papeis: ['admin'],
      });
    });

    it('não sobe em produção', () => {
      expect(() =>
        criarService({ AUTH_DEV_USUARIO: 'admin', NODE_ENV: 'production' }),
      ).toThrow('AUTH_DEV_USUARIO não pode ser usado em produção.');
    });

    it('não sobe com valor desconhecido', () => {
      expect(() => criarService({ AUTH_DEV_USUARIO: 'root' })).toThrow(
        'AUTH_DEV_USUARIO inválido',
      );
    });
  });
});
