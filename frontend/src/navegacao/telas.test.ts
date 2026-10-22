import { describe, expect, it } from 'vitest';
import type { UsuarioLogado } from '../auth/usuario';
import { perfisDoUsuario, telasDoUsuario } from './telas';

function usuario(dados: Partial<UsuarioLogado>): UsuarioLogado {
  return {
    id: 1,
    nome: 'Teste',
    username: 'teste',
    email: null,
    papeis: [],
    gerenciaEstoques: false,
    consultaEstoques: false,
    ...dados,
  };
}

const titulos = (u: UsuarioLogado) => telasDoUsuario(u).map((t) => t.titulo);

describe('menu por perfil (ESCOPO, seção 7)', () => {
  it('admin vê todas as telas', () => {
    const admin = usuario({
      papeis: ['admin'],
      gerenciaEstoques: true,
      consultaEstoques: true,
    });
    expect(titulos(admin)).toHaveLength(10);
  });

  it('gestor de estoque vê as telas de operação, sem relatórios e administração', () => {
    expect(titulos(usuario({ gerenciaEstoques: true }))).toEqual([
      'Dashboard',
      'Estoques',
      'Produtos',
      'Movimentações',
      'Empréstimos',
      'Termos de Responsabilidade',
      'Tomadores',
    ]);
  });

  it('consulta vê dashboard, estoques e relatórios', () => {
    expect(
      titulos(usuario({ papeis: ['gestor_consulta'], consultaEstoques: true })),
    ).toEqual(['Dashboard', 'Estoques', 'Relatórios']);
  });

  it('quem gerencia um estoque e consulta outro soma os dois perfis', () => {
    const misto = usuario({ gerenciaEstoques: true, consultaEstoques: true });
    expect(perfisDoUsuario(misto)).toEqual(['gestor', 'consulta']);
    expect(titulos(misto)).toContain('Relatórios');
    expect(titulos(misto)).not.toContain('Usuários e Permissões');
  });

  it('sem papel e sem grupo vê só o dashboard', () => {
    expect(titulos(usuario({}))).toEqual(['Dashboard']);
  });
});
