import type { UsuarioLogado } from '../auth/usuario';

// Perfis do ESCOPO (seção 3). Um usuário pode ter mais de um.
export type Perfil = 'admin' | 'gestor' | 'consulta';

export interface Tela {
  caminho: string;
  titulo: string;
  descricao: string;
  // Vazio = todos os usuários logados.
  perfis: Perfil[];
  // Frente responsável (ESCOPO, seção 9).
  frente: number;
}

// Quem vê cada tela: seção 7 do ESCOPO. O backend confere de novo em cada
// rota; esconder o menu não é proteção.
export const TELAS: Tela[] = [
  {
    caminho: '/',
    titulo: 'Dashboard',
    descricao: 'Visão geral do estoque e dos empréstimos',
    perfis: [],
    frente: 5,
  },
  {
    caminho: '/estoques',
    titulo: 'Estoques',
    descricao: 'Cada setor administra o seu próprio estoque',
    perfis: ['admin', 'gestor', 'consulta'],
    frente: 2,
  },
  {
    caminho: '/produtos',
    titulo: 'Produtos',
    descricao: 'Cadastro de itens, categorias e tombamento',
    perfis: ['admin', 'gestor'],
    frente: 2,
  },
  {
    caminho: '/movimentacoes',
    titulo: 'Movimentações',
    descricao: 'Entradas, saídas, contagens e transferências',
    perfis: ['admin', 'gestor'],
    frente: 3,
  },
  {
    caminho: '/emprestimos',
    titulo: 'Empréstimos',
    descricao: 'Retiradas, prazos e devoluções',
    perfis: ['admin', 'gestor'],
    frente: 4,
  },
  {
    caminho: '/termos',
    titulo: 'Termos de Responsabilidade',
    descricao: 'Gerados a cada empréstimo de bem patrimonial',
    perfis: ['admin', 'gestor'],
    frente: 4,
  },
  {
    caminho: '/relatorios',
    titulo: 'Relatórios',
    descricao: 'Análises para apoiar a gestão dos estoques',
    perfis: ['admin', 'consulta'],
    frente: 5,
  },
  {
    caminho: '/usuarios',
    titulo: 'Usuários e Permissões',
    descricao: 'Acesso por estoque e por grupo',
    perfis: ['admin'],
    frente: 1,
  },
  {
    caminho: '/configuracoes',
    titulo: 'Configurações',
    descricao: 'Preferências do estoque e dos empréstimos',
    perfis: ['admin'],
    frente: 5,
  },

    {
    caminho: '/tomadores',
    titulo: 'Tomadores',
    descricao: 'Cadastro de pessoas que podem retirar equipamentos',
    perfis: ['admin', 'gestor'],
    frente: 4,
  },
];

export function perfisDoUsuario(usuario: UsuarioLogado): Perfil[] {
  const perfis: Perfil[] = [];
  if (usuario.papeis.includes('admin')) perfis.push('admin');
  if (usuario.gerenciaEstoques) perfis.push('gestor');
  if (usuario.consultaEstoques) perfis.push('consulta');
  return perfis;
}

export function podeVer(tela: Tela, perfis: Perfil[]): boolean {
  return (
    tela.perfis.length === 0 || tela.perfis.some((p) => perfis.includes(p))
  );
}

export function telasDoUsuario(usuario: UsuarioLogado): Tela[] {
  const perfis = perfisDoUsuario(usuario);
  return TELAS.filter((tela) => podeVer(tela, perfis));
}

