import { Request } from 'express';

// Papéis globais vindos do Keycloak (realm roles). A permissão por estoque
// fica no banco (grupos), não aqui.
export const PAPEL_ADMIN = 'admin';
export const PAPEL_GESTOR_CONSULTA = 'gestor_consulta';

export interface UsuarioAutenticado {
  id: number;
  keycloakId: string;
  username: string;
  nome: string;
  email: string | null;
  papeis: string[];
}

export type RequisicaoAutenticada = Request & { usuario?: UsuarioAutenticado };
