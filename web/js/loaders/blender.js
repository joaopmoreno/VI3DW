// Converte .blend e .abc com o Blender de verdade: o do servidor local, quando existe, ou o Blender compilado para o navegador.
// O arquivo nunca sai do computador. O Blender do navegador (GPL 3.0) fica em vendor/blender e só é baixado quando alguém precisa.
import { BASE, IMAGENS } from '../files.js';

export const TAMANHO_MB = 33;
const ACEITO = 'v3d.blender';
let executor, sumir;

const temServidor = () => (location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? fetch('/api/status').then((r) => r.ok && r.json()).then((j) => j?.app === 'visualizador3d' && !!j.blender).catch(() => false) : Promise.resolve(false));
export const blenderAceito = () => { try { return localStorage.getItem(ACEITO) === '1'; } catch { return false; } };

/** O arquivo e as imagens da mesma pasta, com caminhos relativos a ela. */
function juntos({ item, conjunto }) {
  const pasta = item.caminho.slice(0, -item.nome.length);
  return [item, ...conjunto.lista.filter((o) => o !== item && IMAGENS.has(o.ext) && o.caminho.startsWith(pasta)).slice(0, 300)]
    .map((o) => ({ file: o.file, principal: o === item, caminho: o.caminho.slice(pasta.length) }));
}
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function peloServidor(c, arquivos) {
  const pedir = async (rota, corpo) => {
    const r = await fetch(rota, { method: 'POST', body: corpo, headers: { 'X-Visualizador': '1' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro ?? `O servidor respondeu ${r.status}.`);
    return j;
  };
  c.progresso('O Blender está convertendo o arquivo…');
  const partes = await Promise.all(arquivos.map(async (a) => `${a.caminho}:${a.file.size}:${a.principal ? hex(await crypto.subtle.digest('SHA-256', await a.file.arrayBuffer())) : a.file.lastModified}`));
  const id = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.join('\n')))).slice(0, 32);
  for (const a of arquivos) await pedir(`/api/enviar?id=${id}&caminho=${encodeURIComponent(a.caminho)}`, a.file);
  const relatorio = await pedir(`/api/converter?id=${id}&principal=${encodeURIComponent(c.item.nome)}`);
  return { glb: await (await fetch(relatorio.url)).arrayBuffer(), relatorio };
}

async function peloNavegador(c, arquivos) {
  if (c.item.ext === 'abc') throw new Error('O Alembic (.abc) não abre no navegador. No Blender, importe o arquivo e exporte como .glb.');
  if (typeof WebAssembly.Suspending !== 'function') {
    throw new Error('Este navegador ainda não consegue rodar o Blender. Atualize o navegador ou, no Blender, use Arquivo > Exportar > glTF 2.0 (.glb) e abra o .glb aqui.');
  }
  if (!blenderAceito() && !(await c.confirmar?.({
    titulo: 'Abrir com o Blender?',
    texto: `Para ler este arquivo, o site baixa o Blender (${TAMANHO_MB} MB) e converte tudo aqui no seu navegador. Seu arquivo não é enviado para lugar nenhum. O download só acontece na primeira vez.`,
    sim: 'Baixar e abrir', nao: 'Cancelar',
  }))) throw Object.assign(new Error('Abertura cancelada.'), { cancelado: true });
  try { localStorage.setItem(ACEITO, '1'); } catch { /* sem armazenamento: pergunta de novo da próxima vez */ }
  clearTimeout(sumir);
  const [{ createBlenderRunner }, script] = await Promise.all([import(`${BASE}vendor/blender/browser/index.js`), fetch(`${BASE}js/loaders/blend_para_glb.py`).then((r) => r.text())]);
  let aviso = (p) => c.progresso(p.phase === 'download' ? `Baixando o Blender… ${Math.round(100 * (p.total ? p.loaded / p.total : p.fraction))}%` : 'Preparando o Blender…');
  executor ??= createBlenderRunner({ runtimeUrl: `${BASE}vendor/blender/runtime/`, threads: false, onProgress: (p) => aviso(p) });
  const files = {};
  for (const a of arquivos) files[`/in/${a.caminho}`] = new Uint8Array(await a.file.arrayBuffer());
  const argumentos = JSON.stringify(['blender', '--', `/in/${c.item.nome}`, '/out/modelo.glb', '/out/relatorio.json']);
  let r;
  try {
    r = await executor.run({ code: `import sys\nsys.argv = ${argumentos}\n${script}`, files, onLine: () => { aviso = () => {}; c.progresso('O Blender está convertendo o arquivo…'); } });
  } catch (e) {
    const saida = `${e.output ?? ''}\n${e.message}`;
    console.info(saida);
    if (/download|fetch|HTTP \d/i.test(e.message)) executor = null;
    if (/not a blend file|file format is not supported|failed to read blend/i.test(saida)) throw new Error('Este arquivo não é um .blend válido, está corrompido ou foi salvo em um Blender mais novo que o 5.3.');
    if (/memory|abort|unreachable/i.test(e.message)) throw new Error('Faltou memória para o Blender converter este arquivo. Tente em um computador ou exporte como .glb.');
    const linha = saida.split('\n').filter((l) => /error/i.test(l) && !/traceback|script failed/i.test(l)).at(-1);
    throw new Error(`O Blender não conseguiu converter o arquivo. ${linha?.trim() ?? ''}`);
  } finally {
    // O Blender aberto ocupa uns 175 MB; solta depois de um tempo sem uso.
    sumir = setTimeout(() => { executor = null; }, 120000);
  }
  const glb = r.files['/out/modelo.glb'];
  if (!glb) throw new Error('O Blender não gerou o modelo. Confira se o arquivo tem objetos visíveis.');
  return { glb: glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), relatorio: JSON.parse(new TextDecoder().decode(r.files['/out/relatorio.json'])) };
}

/** Devolve { glb, relatorio }. */
export async function converterNoBlender(c) {
  const arquivos = juntos(c);
  return (await temServidor()) ? peloServidor(c, arquivos) : peloNavegador(c, arquivos);
}
