import { Link } from 'react-router';
import type { UsuarioLogado } from '../auth/usuario';
import { Cabecalho } from '../componentes/Cabecalho';
import { MensagemErro } from '../componentes/MensagemErro';
import { Etiqueta } from '../componentes/Etiqueta';
import { Tabela } from '../componentes/Tabela';
import { dataBR, useDados, type DashboardDados } from './gestao/api';
export function Dashboard({ usuario }: { usuario: UsuarioLogado }) {
  const dados = useDados<DashboardDados>('dashboard', '/dashboard');
  const d = dados.data;
  return (
    <>
      <Cabecalho
        titulo="Visão geral"
        descricao={
          'Olá, ' +
          usuario.nome.split(' ')[0] +
          '. Acompanhe os estoques e as devoluções.'
        }
        acoes={
          usuario.gerenciaEstoques && (
            <Link className="botao" to="/emprestimos">
              Registrar empréstimo
            </Link>
          )
        }
      />
      <MensagemErro erro={dados.error} />
      <div className="metricas">
        {[
          [
            'Produtos em estoque',
            d?.totalProdutos,
            'Catálogo com movimentação ou bens',
          ],
          ['Bens patrimoniais', d?.totalBens, 'Unidades sob controle'],
          [
            'Empréstimos abertos',
            d?.emprestimosAbertos,
            'Inclui devoluções parciais',
          ],
          ['Estoque baixo', d?.alertas.length, 'Produtos no mínimo ou abaixo'],
        ].map(([titulo, valor, detalhe]) => (
          <article className="card metrica" key={String(titulo)}>
            <span>{titulo}</span>
            <strong>{dados.isPending ? '—' : (valor ?? 0)}</strong>
            <small>{detalhe}</small>
          </article>
        ))}
      </div>
      <div className="grade-2">
        <section className="card">
          <div className="titulo-com-acao">
            <h2>Reposição de materiais</h2>
            <Etiqueta tipo="alerta">{d?.alertas.length ?? 0} alertas</Etiqueta>
          </div>
          <Tabela
            linhas={d?.alertas ?? []}
            chave={(a) => a.estoque.id + '-' + a.produto.id}
            vazio={
              dados.isPending
                ? 'Carregando…'
                : 'Nenhum alerta de estoque baixo.'
            }
            colunas={[
              {
                titulo: 'Produto',
                celula: (a) => (
                  <>
                    <b>{a.produto.descricao}</b>
                    <span className="suave">{a.estoque.nome}</span>
                  </>
                ),
              },
              {
                titulo: 'Saldo',
                celula: (a) => (
                  <Etiqueta tipo="alerta">
                    {a.saldo} {a.produto.unidade}
                  </Etiqueta>
                ),
              },
              { titulo: 'Mínimo', celula: (a) => a.quantidadeMinima },
            ]}
          />
        </section>
        <section className="card">
          <div className="titulo-com-acao">
            <h2>Devoluções em atraso</h2>
            <Etiqueta tipo={(d?.atrasados.length ?? 0) > 0 ? 'erro' : 'ok'}>
              {d?.atrasados.length ?? 0}
            </Etiqueta>
          </div>
          <ul className="lista">
            {d?.atrasados.slice(0, 5).map((e) => (
              <li key={e.id}>
                <div>
                  <b>{e.tomador.nome}</b>
                  <span className="suave">
                    Termo {e.numeroTermo} · {e.estoque.nome}
                  </span>
                </div>
                <Etiqueta tipo="erro">{dataBR(e.prazoDevolucao)}</Etiqueta>
              </li>
            ))}
          </ul>
          {!d?.atrasados.length && <p>Nenhum empréstimo vencido.</p>}
        </section>
      </div>
      <div className="grade-2 painel-detalhe">
        <section className="card">
          <h2>Estoques por setor</h2>
          <ul className="lista">
            {d?.estoques.map((e) => (
              <li key={e.id}>
                <div>
                  <b>{e.nome}</b>
                  <span className="suave">
                    {e.localizacao || 'Localização não informada'}
                  </span>
                </div>
                <span>
                  {e.bens} bens · {e.emprestados} emprestados
                </span>
              </li>
            ))}
          </ul>
          {!d?.estoques.length && <p>Nenhum estoque disponível.</p>}
        </section>
        <section className="card">
          <h2>Atividade recente</h2>
          <p>
            <b>{d?.movimentosHoje ?? 0}</b> movimentações registradas hoje
          </p>
          <ul className="lista">
            {d?.ultimosEmprestimos.map((e) => (
              <li key={e.id}>
                <div>
                  <b>Termo {e.numeroTermo}</b>
                  <span className="suave">{e.tomador.nome}</span>
                </div>
                <Etiqueta tipo={e.status === 'DEVOLVIDO' ? 'ok' : 'info'}>
                  {e.status === 'DEVOLVIDO' ? 'Devolvido' : 'Em aberto'}
                </Etiqueta>
              </li>
            ))}
          </ul>
          {!d?.ultimosEmprestimos.length && (
            <p>Os novos empréstimos aparecerão aqui.</p>
          )}
        </section>
      </div>
    </>
  );
}
