// Dados fictícios; este script recusa bancos que não terminam em _demo.
const { PrismaClient } = require('../dist/generated/prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
try { process.loadEnvFile(); } catch {}
const url = new URL(process.env.DATABASE_URL || '');
if (!['localhost','127.0.0.1'].includes(url.hostname) || !url.pathname.endsWith('_demo')) throw new Error('O seed só pode rodar em um banco local com sufixo _demo.');
const prisma = new PrismaClient({adapter:new PrismaPg({connectionString:url.href})});
const dias = n => { const d = new Date(); d.setUTCDate(d.getUTCDate()+n); return new Date(d.toISOString().slice(0,10)+'T00:00:00Z'); };
(async()=>{
 const admin=await prisma.usuario.upsert({where:{keycloakId:'dev-admin'},create:{keycloakId:'dev-admin',username:'admin.dev',nome:'Equipe GERINFRA',email:'demo@example.com'},update:{}});
 const gestor=await prisma.usuario.upsert({where:{keycloakId:'dev-gestor'},create:{keycloakId:'dev-gestor',username:'gestor.dev',nome:'Gestão do Almoxarifado'},update:{}});
 const estoques=[];
 for(const [nome,localizacao,descricao] of [
  ['Almoxarifado Central','Bloco A · Sala 012','Materiais de expediente, copa e água mineral.'],
  ['Laboratório de Redes','Bloco D · Sala 204','Equipamentos e materiais de apoio às aulas.'],
  ['Secretaria Acadêmica','Bloco A · Sala 101','Materiais de uso administrativo.'],
 ]) estoques.push(await prisma.estoque.upsert({where:{nome},create:{nome,localizacao,descricao},update:{}}));
 const grupo=await prisma.grupo.upsert({where:{nome:'Equipe do Almoxarifado'},create:{nome:'Equipe do Almoxarifado',descricao:'Gestores do estoque central'},update:{}});
 await prisma.grupoMembro.upsert({where:{grupoId_usuarioId:{grupoId:grupo.id,usuarioId:gestor.id}},create:{grupoId:grupo.id,usuarioId:gestor.id},update:{}});
 await prisma.permissaoEstoque.upsert({where:{grupoId_estoqueId:{grupoId:grupo.id,estoqueId:estoques[0].id}},create:{grupoId:grupo.id,estoqueId:estoques[0].id,nivel:'GERENCIAR'},update:{}});
 const categorias={};
 for(const nome of ['Expediente','Copa e cozinha','Água mineral','Equipamentos de TI']) categorias[nome]=await prisma.categoria.upsert({where:{nome},create:{nome},update:{}});
 const lista=[
  ['EXP-001','Papel A4','resma','Expediente',8,10],['EXP-002','Caneta esferográfica azul','und','Expediente',42,15],
  ['COP-001','Café torrado e moído 250 g','pacote','Copa e cozinha',5,8],['COP-002','Copo descartável 200 ml','pacote','Copa e cozinha',24,10],
  ['AGU-001','Água mineral 20 L','galão','Água mineral',6,10],['EXP-003','Pasta com elástico','und','Expediente',30,10],
  ['PAT-001','Notebook Dell Latitude','und','Equipamentos de TI',0,0],['PAT-002','Projetor Epson PowerLite','und','Equipamentos de TI',0,0],
 ];
 const produtos=[];
 for(const [codigo,descricao,unidade,categoria,qtd,min] of lista){
  const patrimonial=codigo.startsWith('PAT');
  const p=await prisma.produto.upsert({where:{codigo},create:{codigo,descricao,unidade,categoriaId:categorias[categoria].id,tipoControle:patrimonial?'PATRIMONIAL':'CONSUMO',...(patrimonial?{marca:codigo==='PAT-001'?'Dell':'Epson',modelo:codigo==='PAT-001'?'Latitude 5440':'PowerLite'}:{})},update:{}});produtos.push(p);
  if(!patrimonial){
   await prisma.estoqueMinimo.upsert({where:{produtoId_estoqueId:{produtoId:p.id,estoqueId:estoques[0].id}},create:{produtoId:p.id,estoqueId:estoques[0].id,quantidadeMinima:min},update:{}});
   if(!await prisma.movimentacao.count({where:{produtoId:p.id,estoqueId:estoques[0].id}}))await prisma.movimentacao.create({data:{tipo:'ENTRADA',produtoId:p.id,estoqueId:estoques[0].id,quantidade:qtd,usuarioId:admin.id,observacao:'Saldo inicial fictício de demonstração',...(categoria==='Água mineral'?{notaFiscal:'DEMO-2026',fornecedor:'Fornecedor de demonstração'}:{})}});
  }
 }
 const bens=[];
 for(let i=0;i<6;i++){
  const tombamento='DEMO-'+String(i+1).padStart(4,'0');
  const b=await prisma.bem.upsert({where:{tombamento},create:{tombamento,numeroSerie:'SERIE-DEMO-'+(i+1),produtoId:produtos[i<4?6:7].id,estoqueId:estoques[i===3?1:0].id,localizacao:i===3?'Laboratório de Redes':'Armário de equipamentos',setorProprietario:i===5?'Gerência de Sistemas':'GERINFRA',responsavelDireto:'Equipe GERINFRA'},update:{}});bens.push(b);
  if(i!==5&&!await prisma.movimentacao.count({where:{bemId:b.id}}))await prisma.movimentacao.create({data:{tipo:'ENTRADA',bemId:b.id,produtoId:b.produtoId,estoqueId:b.estoqueId,quantidade:1,usuarioId:admin.id,observacao:'Cadastro fictício de demonstração'}});
 }
 const aluno=await prisma.tomador.upsert({where:{cpf:'00000000191'},create:{nome:'Marina Oliveira (demonstração)',tipoVinculo:'ALUNO',cpf:'00000000191',curso:'Ciência da Computação',telefone:'81000000000',email:'marina.demo@example.com'},update:{}});
 const servidor=await prisma.tomador.upsert({where:{siape:'DEMO-1001'},create:{nome:'Rafael Santos (demonstração)',tipoVinculo:'SERVIDOR',siape:'DEMO-1001',lotacao:'CIn / UFPE',cargo:'Técnico de laboratório',email:'rafael.demo@example.com'},update:{}});
 await prisma.tomador.upsert({where:{cpf:'00000000272'},create:{nome:'Camila Lima (demonstração)',tipoVinculo:'CELETISTA_TERCEIRIZADO',cpf:'00000000272',lotacao:'GERINFRA',cargo:'Assistente administrativo',email:'camila.demo@example.com'},update:{}});
 for(const [i,tomador,prazo] of [[0,aluno,-3],[1,servidor,7]]){
  const marca='Empréstimo fictício de demonstração '+i;
  if(await prisma.emprestimo.count({where:{observacoes:marca}}))continue;
  await prisma.$transaction(async tx=>{
   const ano=new Date().getFullYear();const max=await tx.emprestimo.aggregate({where:{ano},_max:{numero:true}});
   const e=await tx.emprestimo.create({data:{ano,numero:(max._max.numero??0)+1,tomadorId:tomador.id,estoqueId:bens[i].estoqueId,usuarioResponsavelId:admin.id,dataRetirada:dias(-5),prazoDevolucao:dias(prazo),observacoes:marca,itens:{create:{bemId:bens[i].id}}}});
   await tx.bem.update({where:{id:bens[i].id},data:{situacao:'EMPRESTADO'}});
   await tx.movimentacao.create({data:{tipo:'EMPRESTIMO',produtoId:bens[i].produtoId,bemId:bens[i].id,estoqueId:bens[i].estoqueId,emprestimoId:e.id,quantidade:1,usuarioId:admin.id,dataHora:dias(-5)}});
  });
 }
 await prisma.configuracao.upsert({where:{id:1},create:{id:1},update:{}});
 console.log('Demonstração pronta: 3 estoques, 8 produtos, 6 bens, 3 tomadores e 2 empréstimos. Dados inteiramente fictícios.');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>prisma.$disconnect());
