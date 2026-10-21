import { useState } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import { AbaGrupos } from './AbaGrupos';
import { AbaUsuarios } from './AbaUsuarios';

// Tela da Frente 1 (ESCOPO 7): só admin. O backend também confere.
export function UsuariosPermissoes() {
  const [aba, setAba] = useState<'usuarios' | 'grupos'>('grupos');
  return (
    <>
      <Cabecalho
        titulo="Usuários e Permissões"
        descricao="Acesso por estoque e por grupo"
      />
      <div className="abas" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'grupos'}
          className={aba === 'grupos' ? 'ativa' : ''}
          onClick={() => setAba('grupos')}
        >
          Grupos e permissões
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'usuarios'}
          className={aba === 'usuarios' ? 'ativa' : ''}
          onClick={() => setAba('usuarios')}
        >
          Usuários
        </button>
      </div>
      {aba === 'grupos' ? <AbaGrupos /> : <AbaUsuarios />}
    </>
  );
}
