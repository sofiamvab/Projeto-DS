import { useState } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import {
  FormularioCadastro,
  type Campo,
} from '../../componentes/FormularioCadastro';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import { useDados, useSalvar, rotulo, type Tomador } from '../gestao/api';
export function Tomadores() {
  const lista = useDados<Tomador[]>('tomadores', '/tomadores');
  const [editor, setEditor] = useState<Tomador | 'novo' | null>(null);
  const [vinculo, setVinculo] = useState('ALUNO');
  const [busca, setBusca] = useState('');
  const t = editor && editor !== 'novo' ? editor : null;
  const salvar = useSalvar(
    '/tomadores' + (t ? '/' + t.id : ''),
    t ? 'PATCH' : 'POST',
  );
  const campos: Campo[] = [
    {
      nome: 'nome',
      rotulo: 'Nome completo',
      obrigatorio: true,
      valor: t?.nome,
    },
    ...(vinculo === 'SERVIDOR'
      ? [{ nome: 'siape', rotulo: 'SIAPE', obrigatorio: true, valor: t?.siape }]
      : [
          {
            nome: 'cpf',
            rotulo: 'CPF (11 dígitos)',
            obrigatorio: true,
            valor: t?.cpf,
          },
        ]),
    ...(vinculo === 'ALUNO'
      ? [{ nome: 'curso', rotulo: 'Curso', obrigatorio: true, valor: t?.curso }]
      : [
          {
            nome: 'lotacao',
            rotulo: 'Lotação',
            obrigatorio: true,
            valor: t?.lotacao,
          },
          {
            nome: 'cargo',
            rotulo: 'Cargo',
            obrigatorio: true,
            valor: t?.cargo,
          },
        ]),
    {
      nome: 'telefone',
      rotulo: 'Telefone',
      obrigatorio: vinculo === 'ALUNO',
      valor: t?.telefone,
    },
    {
      nome: 'email',
      rotulo: 'E-mail',
      tipo: 'email',
      obrigatorio: vinculo !== 'SERVIDOR',
      valor: t?.email,
    },
  ];
  return (
    <>
      <Cabecalho
        titulo="Tomadores"
        descricao="Pessoas autorizadas a receber bens em empréstimo"
        acoes={
          <button
            className="botao"
            onClick={() => {
              setEditor('novo');
              setVinculo('ALUNO');
              salvar.reset();
            }}
          >
            Novo tomador
          </button>
        }
      />
      <MensagemErro erro={lista.error} />
      {editor && (
        <>
          <div className="card painel-detalhe">
            <label>
              Tipo de vínculo{' '}
              <select
                value={vinculo}
                onChange={(e) => setVinculo(e.target.value)}
              >
                {['ALUNO', 'SERVIDOR', 'CELETISTA_TERCEIRIZADO'].map((v) => (
                  <option key={v} value={v}>
                    {rotulo(v)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <FormularioCadastro
            key={(t?.id ?? 'novo') + vinculo}
            titulo={t ? 'Editar tomador' : 'Cadastrar tomador'}
            campos={campos}
            enviar={(d) =>
              salvar.mutate(
                { ...d, tipoVinculo: vinculo },
                { onSuccess: () => setEditor(null) },
              )
            }
            fechar={() => setEditor(null)}
            erro={salvar.error}
            pendente={salvar.isPending}
          />
        </>
      )}
      <div className="linha-formulario filtros">
        <input
          aria-label="Buscar tomador"
          placeholder="Buscar pelo nome…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <div className="card">
        <Tabela
          linhas={(lista.data ?? []).filter((t) =>
            t.nome.toLowerCase().includes(busca.toLowerCase()),
          )}
          chave={(t) => t.id}
          vazio={lista.isPending ? 'Carregando…' : 'Nenhum tomador cadastrado.'}
          colunas={[
            {
              titulo: 'Nome',
              celula: (t) => (
                <>
                  <b>{t.nome}</b>
                  <span className="suave">{t.email}</span>
                </>
              ),
            },
            { titulo: 'Vínculo', celula: (t) => rotulo(t.tipoVinculo) },
            {
              titulo: 'Documento',
              celula: (t) => (t.tipoVinculo === 'SERVIDOR' ? t.siape : t.cpf),
            },
            {
              titulo: 'Lotação / Curso',
              celula: (t) => t.curso || t.lotacao || '—',
            },
            { titulo: 'Telefone', celula: (t) => t.telefone || '—' },
            {
              titulo: 'Ações',
              celula: (t) => (
                <button
                  className="botao secundario pequeno"
                  onClick={() => {
                    setEditor(t);
                    setVinculo(t.tipoVinculo);
                    salvar.reset();
                  }}
                >
                  Editar
                </button>
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
