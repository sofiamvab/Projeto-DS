// Mostra o erro de uma consulta ou alteração (a mensagem já vem do backend).
export function MensagemErro({ erro }: { erro: Error | null }) {
  if (!erro) return null;
  return (
    <p className="mensagem-erro" role="alert">
      {erro.message}
    </p>
  );
}
