import { tr, talvez, local } from '../idioma.js';

export const $ = (s, r = document) => r.querySelector(s);

const TEXTOS = new Set(['title', 'placeholder', 'aria-label', 'label']);
/** Texto vindo de um arquivo: aparece como está, sem tradução. */
export const cru = (t) => document.createTextNode(String(t));
/** Texto que pode ser do site ou do arquivo: traduz só se for conhecido. */
export const misto = (t) => cru(talvez(String(t)));

/** Cria elementos sem innerHTML: nomes vindos dos arquivos nunca viram HTML. */
export function h(tag, props = {}, ...filhos) {
  const [t, ...classes] = tag.split('.');
  const e = document.createElement(t || 'div');
  if (classes.length) e.className = classes.join(' ');
  for (const [k, bruto] of Object.entries(props ?? {})) {
    const v = TEXTOS.has(k) ? (bruto?.nodeType ? bruto.data : tr(bruto)) : bruto;
    if (v === undefined || v === null) continue;
    if (k.startsWith('aria-')) { e.setAttribute(k, String(v)); continue; }
    if (v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(e.style, v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat(9)) if (f !== null && f !== undefined && f !== false) e.append(typeof f === 'string' ? tr(f) : f);
  return e;
}

const P = {
  tocar: 'M7 4.5v15l12.5-7.5z', pausar: 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z', antes: 'M17 5v14l-9-7zM5.5 5H8v14H5.5z', depois: 'M7 5v14l9-7zM16 5h2.500v14H16z',
  olho: 'M12 5C6.500 5 3 12 3 12s3.500 7 9 7 9-7 9-7-3.500-7-9-7zm0 11a4 4 0 110-8 4 4 0 010 8z', oculto: 'M4 11h16v2H4z',
  loop: 'M17 4l4 4-4 4V9H8a3 3 0 00-3 3v1H3v-1a5 5 0 015-5h9zM7 20l-4-4 4-4v3h9a3 3 0 003-3v-1h2v1a5 5 0 01-5 5H7z',
  seta: 'M9 6l6 6-6 6z', mira: 'M11 2h2v4h-2zM11 18h2v4h-2zM2 11h4v2H2zM18 11h4v2h-4zM12 8a4 4 0 100 8 4 4 0 000-8z',
};
export function icone(nome) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('icone');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', P[nome]); p.setAttribute('fill', 'currentColor');
  s.append(p);
  return s;
}

/** Baixa um arquivo gerado na página. */
export function baixar(blob, nome) {
  const a = h('a', { href: URL.createObjectURL(blob), download: nome.replace(/[^\p{L}\p{N}._-]+/gu, '_') });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export const num = (x, casas = 0) => (Number.isFinite(x) ? (Math.abs(x) < 0.5 / 10 ** casas ? 0 : x).toLocaleString(local, { minimumFractionDigits: casas, maximumFractionDigits: casas }) : '—');
export const medida = (x) => num(x, Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : Math.abs(x) >= 0.1 ? 2 : 4);
export const tamanho = (b) => (b > 1e6 ? `${num(b / 1048576, 1)} MB` : `${num(b / 1024, 0)} KB`);
export const plural = (n, um, muitos) => `${num(n)} ${n === 1 ? um : muitos}`;

export function avisar(texto, tipo = 'info') {
  const e = h(`div.aviso.${tipo}`, {}, texto);
  $('#avisos').append(e);
  setTimeout(() => e.remove(), tipo === 'erro' ? 9000 : 4500);
}

/** Pergunta em uma janela do próprio site. Resolve true ou false. */
export function confirmar({ titulo, texto, sim = 'Continuar', nao = 'Cancelar' }) {
  return new Promise((ok) => {
    const d = h('dialog.pergunta', { onclose: () => { ok(d.returnValue === 'sim'); d.remove(); } }, h('form', { method: 'dialog' },
      h('h2', {}, titulo), h('p', {}, texto), h('div.acoes', {}, h('button.principal', { value: 'sim' }, sim), h('button', { value: 'nao' }, nao))));
    document.body.append(d);
    d.showModal();
  });
}
