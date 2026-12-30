// Arquivos escolhidos pelo usuário e resolução de referências entre eles (texturas, .bin, .mtl...).
import * as THREE from 'three';
import { TGALoader } from 'three/addons/loaders/TGALoader.js';
import { DDSLoader } from 'three/addons/loaders/DDSLoader.js';

export const IMAGENS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'tga', 'dds', 'exr', 'tif', 'tiff', 'ktx2']);
export const BRANCO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

/** Endereço da pasta do site: muda entre o servidor local e o GitHub Pages. */
export const BASE = new URL('../', import.meta.url).href;

export const extensao = (n) => (/\.([^./\\]+)$/.exec(n)?.[1] ?? '').toLowerCase();
export const nomeBase = (p) => p.split(/[\\/]/).pop();
export const semExtensao = (n) => nomeBase(n).replace(/(\.(geo|animation|animations|model|item))?\.[^.]+$/i, '');

const normalizar = (p) => {
  let s = String(p).replace(/\\/g, '/').replace(/^file:\/+/, '').replace(/[?#].*$/, '');
  try { s = decodeURIComponent(s); } catch { /* mantém como está */ }
  return s.replace(/^(\.\.?\/)+/, '').replace(/\/\.\//g, '/').toLowerCase();
};

// EXR e TIFF são raros em jogos e pesados: o leitor só é baixado quando um arquivo pede.
const RAROS = { exr: () => import('three/addons/loaders/EXRLoader.js').then((m) => m.EXRLoader), tif: () => import('three/addons/loaders/TIFFLoader.js').then((m) => m.TIFFLoader) };
RAROS.tiff = RAROS.tif;
class Tardio extends THREE.Loader {
  constructor(manager, tipo) { super(manager); this.tipo = tipo; }

  load(url, pronto, andamento, erro) {
    const tex = new THREE.DataTexture();
    this.manager.itemStart(url);
    RAROS[this.tipo]().then((L) => new L(this.manager).loadAsync(url)).then((t) => {
      Object.assign(tex, { image: t.image, format: t.format, type: t.type, minFilter: t.minFilter, magFilter: t.magFilter, generateMipmaps: t.generateMipmaps, needsUpdate: true });
      pronto?.(tex);
    }).catch((e) => { this.manager.itemError(url); erro?.(e); }).finally(() => this.manager.itemEnd(url));
    return tex;
  }
}

export class Conjunto {
  constructor(arquivos = []) {
    this.lista = [];
    this.porNome = new Map();
    this.urls = new Map();
    this.adicionar(arquivos);
  }

  adicionar(arquivos) {
    for (const a of arquivos) {
      const item = { file: a.file, caminho: a.caminho, nome: nomeBase(a.caminho), ext: extensao(a.caminho) };
      this.lista.push(item);
      const chave = item.nome.toLowerCase();
      if (!this.porNome.has(chave)) this.porNome.set(chave, []);
      this.porNome.get(chave).push(item);
    }
  }

  /** Encontra o arquivo citado por outro: maior sufixo de caminho em comum, senão mesmo nome com outra extensão de imagem. */
  achar(ref, perto = '', exceto = null) {
    if (!ref) return null;
    const alvo = normalizar(ref);
    const partes = alvo.split('/');
    const nome = partes.at(-1);
    let candidatos = this.porNome.get(nome) ?? [];
    if (!candidatos.length && (IMAGENS.has(extensao(nome)) || extensao(nome) === 'psd')) {
      const base = nome.replace(/\.[^.]+$/, '');
      for (const e of IMAGENS) candidatos = candidatos.concat(this.porNome.get(`${base}.${e}`) ?? []);
    }
    return melhorPorCaminho(exceto ? candidatos.filter((c) => c !== exceto) : candidatos, partes, perto);
  }

  url(item) {
    if (!this.urls.has(item)) this.urls.set(item, URL.createObjectURL(item.file));
    return this.urls.get(item);
  }

  liberar() {
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
    this.urls.clear();
  }
}

function melhorPorCaminho(candidatos, partes, perto) {
  if (candidatos.length < 2) return candidatos[0] ?? null;
  const pasta = normalizar(perto).split('/').slice(0, -1);
  let melhor = null, nota = -1;
  for (const c of candidatos) {
    const p = normalizar(c.caminho).split('/');
    let sufixo = 0;
    while (sufixo < p.length && sufixo < partes.length && p.at(-1 - sufixo) === partes.at(-1 - sufixo)) sufixo++;
    let prefixo = 0;
    while (prefixo < pasta.length && prefixo < p.length - 1 && p[prefixo] === pasta[prefixo]) prefixo++;
    const n = sufixo * 100 + prefixo;
    if (n > nota) { nota = n; melhor = c; }
  }
  return melhor;
}

function tgaBranco() {
  const b = new Uint8Array(21);
  b[2] = 2; b[12] = 1; b[14] = 1; b[16] = 24; b.fill(255, 18);
  return URL.createObjectURL(new Blob([b]));
}

/** LoadingManager que troca cada caminho pedido pelo arquivo que o usuário forneceu e anota o que faltou. */
export function criarManager(conjunto, principal, faltando) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (/^(blob:|data:)/.test(url) || url.includes('/vendor/')) return url;
    const limpo = url.startsWith(BASE) ? url.slice(BASE.length) : url.startsWith(location.origin) ? url.slice(location.origin.length) : url;
    const item = conjunto.achar(limpo, principal?.caminho);
    if (item) return conjunto.url(item);
    faltando.add(nomeBase(normalizarNome(limpo)));
    return extensao(limpo) === 'tga' ? tgaBranco() : BRANCO;
  });
  manager.addHandler(/\.tga$/i, new TGALoader(manager));
  manager.addHandler(/\.dds$/i, new DDSLoader(manager));
  manager.addHandler(/\.exr$/i, new Tardio(manager, 'exr'));
  manager.addHandler(/\.tiff?$/i, new Tardio(manager, 'tif'));
  let ocupado = false;
  const esperando = [];
  manager.onStart = () => { ocupado = true; };
  manager.onLoad = () => { ocupado = false; esperando.splice(0).forEach((f) => f()); };
  /** Resolve quando não houver mais nada carregando (ou após 20 s). */
  manager.pronto = () => new Promise((ok) => {
    if (!ocupado) { ok(); return; }
    esperando.push(ok);
    setTimeout(ok, 20000);
  });
  return manager;
}

const normalizarNome = (u) => { try { return decodeURIComponent(u); } catch { return u; } };

/** Carrega uma imagem do conjunto como textura (qualquer formato aceito). */
export async function carregarTextura(conjunto, item, { pixel = false, flipY = true } = {}) {
  const url = conjunto.url(item);
  let tex;
  if (item.ext === 'tga') tex = await new TGALoader().loadAsync(url);
  else if (item.ext === 'dds') tex = await new DDSLoader().loadAsync(url);
  else if (RAROS[item.ext]) tex = await new (await RAROS[item.ext]())().loadAsync(url);
  else tex = await new THREE.TextureLoader().loadAsync(url);
  tex.name = item.nome;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = flipY;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (pixel) filtroPixel(tex);
  tex.needsUpdate = true;
  return tex;
}

export function filtroPixel(tex) {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
}

/** Lê itens soltos na página, entrando em pastas. */
export async function lerSoltos(dataTransfer) {
  const entradas = [...dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entradas.length) return daLista(dataTransfer.files);
  const saida = [];
  const andar = async (e, prefixo) => {
    if (e.isFile) {
      const file = await new Promise((ok, erro) => e.file(ok, erro));
      saida.push({ file, caminho: prefixo + e.name });
    } else {
      const leitor = e.createReader();
      for (;;) {
        const lote = await new Promise((ok, erro) => leitor.readEntries(ok, erro));
        if (!lote.length) break;
        await Promise.all(lote.map((f) => andar(f, `${prefixo}${e.name}/`)));
      }
    }
  };
  await Promise.all(entradas.map((e) => andar(e, '')));
  return saida.sort((a, b) => a.caminho.localeCompare(b.caminho, 'pt-BR', { numeric: true }));
}

export const daLista = (files) => [...files].map((file) => ({ file, caminho: file.webkitRelativePath || file.name }));
