import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export function PreviaPdf({ url }: { url: string }) {
  const recipiente = useRef<HTMLDivElement>(null);
  const [mensagem, setMensagem] = useState<string | null>(
    'Carregando documento…',
  );
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let cancelado = false;
    let tarefa: PDFDocumentLoadingTask | undefined;
    const destino = recipiente.current;
    async function carregar() {
      if (!destino) return;
      const pdfjs = await import('pdfjs-dist');
      if (cancelado) return;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      tarefa = pdfjs.getDocument({ url, useSystemFonts: true });
      const pdf = await tarefa.promise;
      destino.replaceChildren();
      for (let numero = 1; numero <= pdf.numPages; numero++) {
        if (cancelado) return;
        const pagina = await pdf.getPage(numero);
        if (cancelado) return;
        const viewport = pagina.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute(
          'aria-label',
          'Página ' + numero + ' de ' + pdf.numPages,
        );
        canvas.setAttribute('role', 'img');
        const contexto = canvas.getContext('2d');
        if (!contexto) throw new Error('Canvas indisponível.');
        await pagina.render({ canvas, canvasContext: contexto, viewport })
          .promise;
        if (cancelado) return;
        destino.append(canvas);
      }
      if (!cancelado) setMensagem(null);
    }
    void carregar().catch(() => {
      if (!cancelado) {
        setErro(true);
        setMensagem(
          'Não foi possível exibir o documento. Use Baixar PDF para abrir o arquivo.',
        );
      }
    });
    return () => {
      cancelado = true;
      void tarefa?.destroy();
    };
  }, [url]);
  return (
    <div className="previa-pdf">
      {mensagem && (
        <p
          className={erro ? 'mensagem-erro' : 'carregando'}
          role={erro ? 'alert' : 'status'}
        >
          {mensagem}
        </p>
      )}
      <div ref={recipiente} />
    </div>
  );
}
