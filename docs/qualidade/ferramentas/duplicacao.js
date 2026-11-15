// Detector simples de código duplicado (substituto do `npx jscpd src`, cujo
// download não foi autorizado nesta sessão). Compara janelas de N linhas
// normalizadas (sem espaços nas pontas, sem comentários e sem linhas só com
// pontuação) e agrupa as repetições.
// Uso (a partir de backend/): node ../docs/qualidade/ferramentas/duplicacao.js src 6
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(process.argv[2] || 'src');
const N = Number(process.argv[3] || 6);
const arquivos = [];
(function varrer(dir) {
  for (const nome of fs.readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (nome === 'generated' || nome === 'node_modules') continue;
    if (fs.statSync(p).isDirectory()) varrer(p);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) arquivos.push(p);
  }
})(raiz);

const rel = (p) => path.relative(raiz, p).split(path.sep).join('/');
const janelas = new Map();
let totalLinhas = 0;
for (const arq of arquivos) {
  const linhas = fs
    .readFileSync(arq, 'utf8')
    .split('\n')
    .map((texto, i) => ({ texto: texto.trim(), n: i + 1 }))
    .filter(
      (l) =>
        l.texto &&
        !l.texto.startsWith('//') &&
        !l.texto.startsWith('import ') &&
        !/^[\s{}()[\];,]*$/.test(l.texto),
    );
  totalLinhas += linhas.length;
  for (let i = 0; i + N <= linhas.length; i++) {
    const chave = linhas
      .slice(i, i + N)
      .map((l) => l.texto)
      .join('\n');
    const lista = janelas.get(chave) ?? [];
    lista.push({ arq: rel(arq), de: linhas[i].n, ate: linhas[i + N - 1].n });
    janelas.set(chave, lista);
  }
}

// Junta janelas consecutivas do mesmo par de trechos num bloco só.
const blocos = [];
for (const [, ocorrencias] of janelas) {
  if (ocorrencias.length < 2) continue;
  const id = ocorrencias.map((o) => o.arq).join('|');
  const ultimo = blocos.find(
    (b) =>
      b.id === id &&
      b.ocorrencias.every((o, k) => ocorrencias[k].de <= o.ate + 1),
  );
  if (ultimo) {
    ultimo.ocorrencias.forEach((o, k) => (o.ate = Math.max(o.ate, ocorrencias[k].ate)));
  } else {
    blocos.push({ id, ocorrencias: ocorrencias.map((o) => ({ ...o })) });
  }
}

console.log(`Arquivos: ${arquivos.length} · linhas significativas: ${totalLinhas} · janela: ${N} linhas`);
console.log(`Blocos duplicados: ${blocos.length}`);
for (const b of blocos) {
  console.log('- ' + b.ocorrencias.map((o) => `${o.arq}:${o.de}-${o.ate}`).join('  ≈  '));
}
