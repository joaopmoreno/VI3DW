// Miniaturas e janela de textura com o contorno das UVs.
import { h, cru, $, num } from './dom.js';
import { malhas } from '../shading.js';

/** Converte qualquer textura legível em canvas. */
export function paraCanvas(tex, max = 4096) {
  const im = tex.image;
  if (!im?.width || tex.isCompressedTexture) return null;
  const c = document.createElement('canvas');
  const k = Math.min(1, max / Math.max(im.width, im.height));
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = k < 1;
  try {
    if (im.data) {
      const n = im.width * im.height, d = new ImageData(im.width, im.height), canais = im.data.length / n, meio = im.data instanceof Uint16Array, fl = im.data instanceof Float32Array || meio;
      if (canais < 1) return null;
      const ler = (v) => (meio ? Math.min(1, meiaPrecisao(v)) * 255 : fl ? Math.min(1, v) * 255 : v);
      for (let i = 0; i < n; i++) for (let e = 0; e < 4; e++) d.data[i * 4 + e] = e < canais ? ler(im.data[i * canais + e]) : e === 3 ? 255 : ler(im.data[i * canais]);
      const t = document.createElement('canvas'); t.width = im.width; t.height = im.height; t.getContext('2d').putImageData(d, 0, 0);
      if (tex.flipY === false && tex.isDataTexture) { g.translate(0, c.height); g.scale(1, -1); }
      g.drawImage(t, 0, 0, c.width, c.height);
    } else g.drawImage(im, 0, 0, c.width, c.height);
    return c;
  } catch { return null; }
}
const meiaPrecisao = (x) => { const e = (x >> 10) & 31, f = x & 1023; return (x >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024)); };

export function abrirTextura(asset, mat, slot, tex) {
  const d = $('#d-textura'), base = paraCanvas(tex);
  const c = h('canvas.pixelada');
  let zoom = 1, uv = true;
  const desenhar = () => {
    const lado = 1024, w = base?.width ?? 512, a = base?.height ?? 512, k = Math.max(1, Math.floor(lado / Math.max(w, a)));
    c.width = w * k; c.height = a * k;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (base) g.drawImage(base, 0, 0, c.width, c.height);
    if (uv) contornoUV(g, c.width, c.height, asset, mat, tex);
    c.style.width = `${Math.round(Math.min(c.width, 760) * zoom)}px`;
  };
  desenhar();
  d.replaceChildren(
    h('header', {}, h('strong', {}, tex.name ? cru(tex.name) : slot), h('span', {}, `${num(tex.image?.width)} × ${num(tex.image?.height)} pixels`),
      h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: (e) => { uv = e.target.checked; desenhar(); } }), 'Mostrar UVs'),
      h('button', { onclick: () => { zoom = Math.max(0.5, zoom / 1.5); desenhar(); } }, 'Menor'), h('button', { onclick: () => { zoom = Math.min(8, zoom * 1.5); desenhar(); } }, 'Maior'),
      h('button', { onclick: () => d.close() }, 'Fechar')),
    h('div.quadro', {}, c));
  d.showModal();
}

function contornoUV(g, w, a, asset, mat, tex) {
  g.strokeStyle = 'rgba(255,122,107,.9)'; g.lineWidth = 1; g.beginPath();
  let n = 0;
  for (const o of malhas(asset.raiz)) {
    if (![o.userData.matOriginal ?? o.material].flat().includes(mat)) continue;
    const uv = o.geometry.attributes[tex.channel ? `uv${tex.channel}` : 'uv'];
    if (!uv) continue;
    const y = (v) => (tex.flipY || tex.isDataTexture ? 1 - v : v) * a;
    const seg = (i, j) => { g.moveTo(uv.getX(i) * w, y(uv.getY(i))); g.lineTo(uv.getX(j) * w, y(uv.getY(j))); };
    const ar = o.geometry.userData.arestas, ix = o.geometry.index, q = ix?.count ?? uv.count;
    if (ar) for (let i = 0; i < ar.length && n < 400000; i += 2, n++) seg(ar[i], ar[i + 1]);
    else for (let i = 0; i + 2 < q && n < 400000; i += 3, n += 3) { const [p, r, s] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2]; seg(p, r); seg(r, s); seg(s, p); }
  }
  g.stroke();
}
