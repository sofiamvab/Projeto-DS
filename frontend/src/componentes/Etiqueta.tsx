import type { ReactNode } from 'react';

// Cores do mockup: ok (verde), erro (vermelho), alerta (âmbar), info (azul).
export type TipoEtiqueta = 'ok' | 'erro' | 'alerta' | 'info';

export function Etiqueta({
  tipo,
  children,
}: {
  tipo: TipoEtiqueta;
  children: ReactNode;
}) {
  return <span className={`etiqueta etiqueta-${tipo}`}>{children}</span>;
}
