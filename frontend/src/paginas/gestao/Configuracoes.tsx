import { useState } from 'react';
import { Cabecalho } from '../../componentes/Cabecalho';
import { FormularioCadastro } from '../../componentes/FormularioCadastro';
import { MensagemErro } from '../../componentes/MensagemErro';
import { useDados, useSalvar, type Configuracao } from './api';
export function Configuracoes() {
  const dados = useDados<Configuracao>('configuracoes', '/configuracoes');
  const salvar = useSalvar('/configuracoes', 'PATCH');
  const [mensagem, setMensagem] = useState('');
  return (
    <>
      <Cabecalho
        titulo="Configurações"
        descricao="Parâmetros usados nos próximos empréstimos e no dashboard"
      />
      <MensagemErro erro={dados.error} />
      {mensagem && <p className="mensagem-sucesso">{mensagem}</p>}
      {dados.data && (
        <FormularioCadastro
          key={JSON.stringify(dados.data)}
          titulo="Preferências da GERINFRA"
          campos={[
            {
              nome: 'prazoPadraoDias',
              rotulo: 'Prazo padrão de devolução (1 a 365 dias)',
              tipo: 'number',
              obrigatorio: true,
              valor: dados.data.prazoPadraoDias,
            },
            {
              nome: 'unidadeAcautelamento',
              rotulo: 'Unidade de acautelamento',
              obrigatorio: true,
              valor: dados.data.unidadeAcautelamento,
            },
            {
              nome: 'alertasAtivos',
              rotulo: 'Alertas de reposição no dashboard',
              obrigatorio: true,
              valor: String(dados.data.alertasAtivos),
              opcoes: [
                { valor: 'true', texto: 'Ativados' },
                { valor: 'false', texto: 'Desativados' },
              ],
            },
          ]}
          enviar={(d) =>
            salvar.mutate(
              {
                ...d,
                prazoPadraoDias: Number(d.prazoPadraoDias),
                alertasAtivos: d.alertasAtivos === 'true',
              },
              {
                onSuccess: () =>
                  setMensagem(
                    'Configurações salvas. Empréstimos existentes preservam seus dados.',
                  ),
              },
            )
          }
          fechar={() => salvar.reset()}
          erro={salvar.error}
          pendente={salvar.isPending}
        />
      )}
    </>
  );
}
