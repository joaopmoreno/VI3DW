// Idioma da interface. Os textos do código são em português; en.js traz a tradução de cada um.
const lido = () => { try { return localStorage.getItem('v3d.idioma'); } catch { return null; } };
export const idioma = new URLSearchParams(location.search).get('idioma') ?? lido() ?? (/^pt\b/i.test(navigator.language) ? 'pt' : 'en');
export const local = idioma === 'pt' ? 'pt-BR' : 'en-US';
let exatos = null, moldes = [];
/** Textos exibidos em inglês sem tradução; os testes conferem se está vazio. */
export const faltas = new Set();

export async function carregarIdioma() {
  document.documentElement.lang = local;
  if (idioma === 'pt') return;
  const m = await import('./en.js');
  exatos = m.exatos;
  moldes = m.moldes;
}

export function trocarIdioma(novo) {
  try { localStorage.setItem('v3d.idioma', novo); } catch { /* sem armazenamento */ }
  const u = new URL(location.href);
  u.searchParams.delete('idioma');
  location.href = u.href;
}

/** Traduz se o texto for conhecido; senão devolve como veio, sem registrar falta. */
export function talvez(s) {
  const tinha = faltas.has(s.trim()), r = tr(s);
  if (!tinha) faltas.delete(s.trim());
  return r;
}

/** Traduz um texto da interface. Nomes vindos de arquivos passam por cru() e nunca chegam aqui. */
export function tr(s) {
  if (!exatos || typeof s !== 'string' || !/\p{L}/u.test(s)) return s;
  const t = s.trim(), v = exatos[t];
  if (v !== undefined) return s.replace(t, () => v);
  for (const [re, f] of moldes) { const m = re.exec(t); if (m) return s.replace(t, () => (typeof f === 'function' ? f(...m.slice(1).map((x) => x ?? '')) : f.replace(/\$(\d)/g, (_, i) => m[i] ?? ''))); }
  faltas.add(t);
  return s;
}
