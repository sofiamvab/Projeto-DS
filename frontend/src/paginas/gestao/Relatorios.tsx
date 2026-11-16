import { useState } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import { MensagemErro } from '../../componentes/MensagemErro';
import { Tabela } from '../../componentes/Tabela';
import {
  useDados,
  dataBR,
  rotulo,
  type DashboardDados,
  type Saldo,
} from './api';

function situacoesDoSaldo(saldo: Saldo) {
  return Object.entries(saldo.porSituacao ?? {})
    .filter(([, quantidade]) => quantidade > 0)
    .map(([situacao, quantidade]) => `${rotulo(situacao)}: ${quantidade}`)
    .join(' · ');
}
export function Relatorios() {
  const dados = useDados<DashboardDados>('dashboard', '/dashboard');
  const [aba, setAba] = useState('saldos');
  const [estoque, setEstoque] = useState('');
  const saldos = (dados.data?.saldos ?? [])
    .filter((s) => !estoque || s.estoque.id === Number(estoque))
    .flatMap((s) => s.saldos.map((p) => ({ ...p, estoque: s.estoque })));
  const emprestimos =
    (aba === 'atrasos'
      ? dados.data?.atrasados
      : dados.data?.termosPendentes
    )?.filter((e) => !estoque || e.estoqueId === Number(estoque)) ?? [];
  function exportar() {
    const linhas =
      aba === 'saldos'
        ? [
            [
              'Estoque',
              'Produto',
              'Saldo',
              'Unidade',
              'Mínimo',
              'Bens por situação',
            ],
            ...saldos.map((s) => [
              s.estoque.nome,
              s.produto.descricao,
              s.saldo,
              s.produto.unidade,
              s.quantidadeMinima ?? '',
              situacoesDoSaldo(s),
            ]),
          ]
        : [
            ['Termo', 'Tomador', 'Estoque', 'Prazo', 'Assinatura'],
            ...emprestimos.map((e) => [
              e.numeroTermo,
              e.tomador.nome,
              e.estoque.nome,
              dataBR(e.prazoDevolucao),
              e.statusTermo,
            ]),
          ];
    const escapar = (v: unknown) => {
      let s = String(v);
      if (/^[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    const url = URL.createObjectURL(
      new Blob(
        ['\uFEFF' + linhas.map((l) => l.map(escapar).join(';')).join('\r\n')],
        { type: 'text/csv;charset=utf-8;' },
      ),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gerinfra-' + aba + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <>
      <Cabecalho
        titulo="Relatórios"
        descricao="Consulte e exporte os dados dos estoques permitidos"
        acoes={
          <button className="botao" onClick={exportar} disabled={!dados.data}>
            Exportar CSV
          </button>
        }
      />
      <MensagemErro erro={dados.error} />
      <div className="abas">
        {[
          ['saldos', 'Saldos por estoque'],
          ['atrasos', 'Empréstimos em atraso'],
          ['termos', 'Termos sem assinatura'],
        ].map(([v, t]) => (
          <button
            key={v}
            className={aba === v ? 'ativa' : ''}
            onClick={() => setAba(v)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="linha-formulario filtros">
        <select
          aria-label="Filtrar estoque"
          value={estoque}
          onChange={(e) => setEstoque(e.target.value)}
        >
          <option value="">Todos os estoques permitidos</option>
          {dados.data?.estoques.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="card">
        {aba === 'saldos' ? (
          <Tabela
            linhas={saldos}
            chave={(s) => s.estoque.id + '-' + s.produto.id}
            colunas={[
              { titulo: 'Estoque', celula: (s) => s.estoque.nome },
              { titulo: 'Produto', celula: (s) => s.produto.descricao },
              {
                titulo: 'Saldo',
                celula: (s) => s.saldo + ' ' + s.produto.unidade,
              },
              { titulo: 'Mínimo', celula: (s) => s.quantidadeMinima ?? '—' },
              {
                titulo: 'Situação',
                celula: (s) =>
                  s.porSituacao
                    ? situacoesDoSaldo(s) || 'Nenhum bem'
                    : s.estoqueBaixo
                      ? 'Reposição necessária'
                      : 'Regular',
              },
            ]}
          />
        ) : (
          <Tabela
            linhas={emprestimos}
            chave={(e) => e.id}
            colunas={[
              { titulo: 'Termo', celula: (e) => e.numeroTermo },
              { titulo: 'Tomador', celula: (e) => e.tomador.nome },
              { titulo: 'Estoque', celula: (e) => e.estoque.nome },
              { titulo: 'Prazo', celula: (e) => dataBR(e.prazoDevolucao) },
              {
                titulo: 'Assinatura',
                celula: (e) =>
                  e.statusTermo === 'ASSINADO' ? 'Assinado' : 'Pendente',
              },
            ]}
          />
        )}
      </div>
    </>
  );
}
