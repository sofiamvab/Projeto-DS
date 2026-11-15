// Detector de imports circulares entre arquivos .ts (equivalente simples ao
// `madge --circular --extensions ts src`, usado porque o download do madge via
// npx não foi autorizado nesta sessão). Sem dependências externas.
// Uso (a partir de backend/): node ../docs/qualidade/ferramentas/ciclos-imports.js src
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(process.argv[2] || 'src');
const arquivos = [];
(function varrer(dir) {
  for (const nome of fs.readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (nome === 'generated' || nome === 'node_modules') continue;
    if (fs.statSync(p).isDirectory()) varrer(p);
    else if (p.endsWith('.ts') && !p.endsWith('.spec.ts')) arquivos.push(p);
  }
})(raiz);

const grafo = new Map();
const reImport = /^\s*(?:import|export)\s[^'"]*?from\s+['"](\.{1,2}\/[^'"]+)['"]/gm;
for (const arq of arquivos) {
  const fonte = fs.readFileSync(arq, 'utf8');
  const deps = [];
  for (const m of fonte.matchAll(reImport)) {
    // `import type` não gera dependência em tempo de execução.
    if (/^\s*import\s+type\s/.test(m[0])) continue;
    let alvo = path.resolve(path.dirname(arq), m[1].replace(/\.js$/, ''));
    if (fs.existsSync(alvo + '.ts')) alvo += '.ts';
    else if (fs.existsSync(path.join(alvo, 'index.ts')))
      alvo = path.join(alvo, 'index.ts');
    else continue;
    deps.push(alvo);
  }
  grafo.set(arq, deps);
}

const rel = (p) => path.relative(raiz, p).split(path.sep).join('/');
const ciclos = new Set();
const estado = new Map(); // 1 = visitando, 2 = concluído
const pilha = [];
function dfs(no) {
  estado.set(no, 1);
  pilha.push(no);
  for (const viz of grafo.get(no) || []) {
    if (estado.get(viz) === 1) {
      const ciclo = pilha.slice(pilha.indexOf(viz)).map(rel);
      const inicio = ciclo.indexOf([...ciclo].sort()[0]);
      ciclos.add([...ciclo.slice(inicio), ...ciclo.slice(0, inicio)].join(' > '));
    } else if (!estado.get(viz)) dfs(viz);
  }
  pilha.pop();
  estado.set(no, 2);
}
for (const no of grafo.keys()) if (!estado.get(no)) dfs(no);

console.log(`Arquivos analisados: ${arquivos.length}`);
console.log(`Ciclos encontrados: ${ciclos.size}`);
let i = 1;
for (const c of ciclos) console.log(`${i++}) ${c}`);
