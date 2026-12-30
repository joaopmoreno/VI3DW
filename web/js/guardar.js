// Lembra os modelos abertos no próprio navegador (IndexedDB). Nada sai do computador.
const BANCO = 'vi3dw', LOJA = 'grupos';
export const LIMITE_GRUPO = 300 * 1048576, LIMITE_TOTAL = 1024 * 1048576;

let aberto;
const banco = () => (aberto ??= new Promise((ok, erro) => {
  const p = indexedDB.open(BANCO, 1);
  p.onupgradeneeded = () => p.result.createObjectStore(LOJA, { keyPath: 'id' });
  p.onsuccess = () => ok(p.result);
  p.onerror = () => erro(p.error);
}));
const pedir = async (modo, f) => {
  const b = await banco();
  return new Promise((ok, erro) => { const t = b.transaction(LOJA, modo), r = f(t.objectStore(LOJA)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => erro(t.error); });
};

export const lerTudo = () => pedir('readonly', (l) => l.getAll()).then((g) => (g ?? []).sort((a, b) => a.quando - b.quando)).catch(() => []);
export const apagar = (id) => pedir('readwrite', (l) => l.delete(id)).catch(() => {});
export const apagarTudo = () => pedir('readwrite', (l) => l.clear()).catch(() => {});

/** Grava um grupo de arquivos. Devolve false quando é grande demais ou o navegador não deixa. */
export async function gravar(grupo) {
  const tamanho = grupo.arquivos.reduce((s, a) => s + a.file.size, 0);
  if (tamanho > LIMITE_GRUPO || grupo.arquivos.length > 3000) return false;
  try {
    // Copia o conteúdo: o arquivo original pode ser movido ou apagado depois.
    const arquivos = await Promise.all(grupo.arquivos.map(async (a) => ({ caminho: a.caminho, nome: a.file.name, dados: await a.file.arrayBuffer() })));
    const outros = (await lerTudo()).filter((g) => g.id !== grupo.id);
    let total = tamanho + outros.reduce((s, g) => s + g.tamanho, 0);
    while (total > LIMITE_TOTAL && outros.length) { const g = outros.shift(); total -= g.tamanho; await apagar(g.id); }
    await pedir('readwrite', (l) => l.put({ ...grupo, arquivos, tamanho }));
    return true;
  } catch (e) { console.info('Não foi possível lembrar os modelos:', e); return false; }
}
export const comoArquivos = (g) => g.arquivos.map((a) => ({ file: new File([a.dados], a.nome), caminho: a.caminho }));
