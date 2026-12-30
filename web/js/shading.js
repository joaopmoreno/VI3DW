// Modos de exibição que trocam os materiais temporariamente, sem alterar os originais.
import * as THREE from 'three';
import { original } from './skeleton.js';

export const MODOS = [
  ['textura', 'Textura', 'Materiais do arquivo com iluminação'],
  ['semluz', 'Sem luz', 'Cor exata da textura, sem sombras'],
  ['argila', 'Argila', 'Só o volume, para conferir a forma'],
  ['normais', 'Normais', 'Direção de cada face; emendas aparecem como mudanças bruscas'],
  ['uv', 'UV', 'Quadriculado para achar esticamentos'],
  ['pesos', 'Pesos', 'Influência dos ossos; selecione um osso para ver só a dele'],
];

const malhas = (raiz) => { const l = []; raiz.traverse((o) => { if (o.isMesh && !o.userData.auxiliar) l.push(o); }); return l; };
const matiz = (i) => new THREE.Color().setHSL((i * 0.61803) % 1, 0.7, 0.3 + 0.16 * ((i * 0.37) % 1));

let xadrez;
function texturaUV() {
  if (xadrez) return xadrez;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'), n = 16, t = 64;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = `hsl(${(x / n) * 330} ${(x + y) % 2 ? 48 : 34}% ${(x + y) % 2 ? 66 - y * 1.4 : 50 - y * 1.4}%)`;
    g.fillRect(x * t, y * t, t, t);
    g.fillStyle = 'rgba(20,16,28,.72)'; g.font = '600 22px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String.fromCharCode(65 + y) + (x + 1), x * t + t / 2, y * t + t / 2 + 1);
  }
  xadrez = new THREE.CanvasTexture(c);
  xadrez.colorSpace = THREE.SRGBColorSpace; xadrez.wrapS = xadrez.wrapT = THREE.RepeatWrapping; xadrez.anisotropy = 8;
  return xadrez;
}

/** Mapas de material que podem ser vistos isolados: [id, nome, propriedade da textura, canal, valor fixo]. */
export const MAPAS = [
  ['cor', 'Cor', 'map', '', 'color'], ['relevo', 'Relevo', 'normalMap', '', null], ['rugosidade', 'Rugosidade', 'roughnessMap', 'g', 'roughness'],
  ['metal', 'Metal', 'metalnessMap', 'b', 'metalness'], ['brilho', 'Brilho', 'emissiveMap', '', 'emissive'], ['oclusao', 'Oclusão', 'aoMap', 'r', null], ['transparencia', 'Transparência', 'alphaMap', 'g', null],
];
/** Só oferece os mapas que algum material realmente tem. */
export const mapasDe = (materiais) => MAPAS.filter(([, , slot]) => [...materiais].some((m) => m[slot]));

function derivarMapa(id, m) {
  const [, , slot, canal, fixo] = MAPAS.find((x) => x[0] === id), tex = m[slot] ?? null, dado = id !== 'cor' && id !== 'brilho';
  const v = fixo ? m[fixo] : null;
  const cor = tex ? 0xffffff : v?.isColor ? v : typeof v === 'number' ? new THREE.Color().setScalar(v ** 2.2) : 0x1d1926;
  const n = new THREE.MeshBasicMaterial({ side: m.side, name: m.name, toneMapped: false, map: tex, color: cor });
  if (tex && dado) {
    n.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 px = texture2D( map, vMapUv ); diffuseColor.rgb = pow( ${canal ? `vec3( px.${canal} )` : 'px.rgb'}, vec3( 2.2 ) );`); };
    n.customProgramCacheKey = () => `mapa-${id}`;
  }
  return n;
}

function derivar(modo, m, asset) {
  if (modo.startsWith('mapa:')) return derivarMapa(modo.slice(5), m);
  const base = { side: m.side, name: m.name };
  const corte = { map: m.map, alphaTest: m.alphaTest, transparent: m.userData.antes?.t ?? m.transparent, opacity: m.userData.antes?.o ?? m.opacity, vertexColors: m.vertexColors };
  if (modo === 'semluz') return new THREE.MeshBasicMaterial({ ...base, ...corte, color: m.color ?? 0xffffff, toneMapped: false });
  if (modo === 'argila') return new THREE.MeshStandardMaterial({ ...base, color: 0xcfc6b8, roughness: 0.75, normalMap: m.normalMap ?? null, normalScale: m.normalScale, bumpMap: m.bumpMap ?? null, bumpScale: m.bumpScale, flatShading: m.flatShading });
  if (modo === 'normais') return new THREE.MeshNormalMaterial({ ...base, toneMapped: false, normalMap: m.normalMap ?? null, normalScale: m.normalScale, flatShading: m.flatShading });
  if (modo === 'uv') { const t = texturaUV(); if (t.flipY !== asset.flipY) { t.flipY = asset.flipY; t.needsUpdate = true; } return new THREE.MeshStandardMaterial({ ...base, map: t, roughness: 1 }); }
  return new THREE.MeshLambertMaterial({ ...base, vertexColors: true });
}

export class Sombreador {
  constructor() { this.modo = 'textura'; this.cache = new Map(); this.arame = false; this.aramados = []; }

  definir(asset) { this.limpar(); this.asset = asset; if (asset) { this.aplicar(this.modo); this.definirArame(this.arame); } }

  limpar() {
    if (this.asset) this.restaurar();
    this.#removerArame();
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
    this.asset = null;
  }

  restaurar() {
    for (const o of malhas(this.asset.raiz)) {
      if (o.userData.matOriginal) { o.material = o.userData.matOriginal; delete o.userData.matOriginal; }
      if (o.geometry.userData.corOriginal !== undefined) {
        const c = o.geometry.userData.corOriginal;
        if (c) o.geometry.setAttribute('color', c); else o.geometry.deleteAttribute('color');
        delete o.geometry.userData.corOriginal;
      }
    }
  }

  aplicar(modo, osso = this.osso) {
    this.modo = modo;
    this.osso = osso;
    if (!this.asset) return;
    this.restaurar();
    if (modo === 'textura') return;
    for (const o of malhas(this.asset.raiz)) {
      const trocar = (m) => {
        const k = `${modo}|${m.uuid}`;
        if (!this.cache.has(k)) this.cache.set(k, derivar(modo, m, this.asset));
        const n = this.cache.get(k);
        n.polygonOffset = this.arame; n.polygonOffsetFactor = n.polygonOffsetUnits = 1;
        return n;
      };
      o.userData.matOriginal = o.material;
      o.material = Array.isArray(o.material) ? o.material.map(trocar) : trocar(o.material);
    }
    if (modo === 'pesos') this.#pintarPesos(osso);
  }

  #pintarPesos(osso) {
    const indices = new Map();
    this.asset.raiz.traverse((o) => { if (o.isBone) indices.set(o, indices.size); });
    const c = new THREE.Color(), quente = (p) => (p <= 0 ? c.setRGB(0.045, 0.04, 0.09) : c.setHSL(0.68 * (1 - p), 0.85, 0.3 + 0.22 * p));
    for (const o of malhas(this.asset.raiz)) {
      const g = o.geometry;
      if (g.userData.corOriginal !== undefined) continue;
      const n = g.attributes.position.count, cores = new Float32Array(n * 3);
      const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      if (o.isSkinnedMesh && si) {
        const b = o.skeleton.bones.map(original), alvo = b.indexOf(osso), tons = b.map((x) => matiz(indices.get(x) ?? 0));
        for (let i = 0; i < n; i++) {
          if (osso) {
            let p = 0;
            for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === alvo) p += sw.getComponent(i, k);
            quente(p).toArray(cores, i * 3);
          } else {
            c.setRGB(0, 0, 0);
            for (let k = 0; k < 4; k++) { const t = tons[si.getComponent(i, k)]; if (t) { const p = sw.getComponent(i, k); c.r += t.r * p; c.g += t.g * p; c.b += t.b * p; } }
            c.toArray(cores, i * 3);
          }
        }
      } else {
        let p = o.parent; while (p && !p.isBone) p = p.parent;
        if (osso) quente(p === osso ? 1 : 0); else c.copy(p ? matiz(indices.get(p)) : new THREE.Color(0.3, 0.3, 0.32));
        for (let i = 0; i < n; i++) c.toArray(cores, i * 3);
      }
      g.userData.corOriginal = g.attributes.color ?? null;
      g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    }
  }

  definirArame(liga) {
    this.arame = liga;
    this.#removerArame();
    if (!this.asset) return;
    const mats = new Set();
    for (const o of malhas(this.asset.raiz)) for (const m of [o.material, o.userData.matOriginal].flat()) if (m) mats.add(m);
    mats.forEach((m) => { m.polygonOffset = liga; m.polygonOffsetFactor = m.polygonOffsetUnits = 1; });
    if (!liga) return;
    const linha = new THREE.LineBasicMaterial({ color: 0x18141f, transparent: true, opacity: 0.75, toneMapped: false });
    const tela = new THREE.MeshBasicMaterial({ color: 0x18141f, wireframe: true, transparent: true, opacity: 0.6, toneMapped: false });
    for (const o of malhas(this.asset.raiz)) {
      let a;
      if (o.geometry.userData.arestas && !o.isSkinnedMesh) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', o.geometry.attributes.position);
        g.setIndex(o.geometry.userData.arestas);
        a = new THREE.LineSegments(g, linha);
      } else {
        a = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, tela) : new THREE.Mesh(o.geometry, tela);
        if (o.isSkinnedMesh) a.bind(o.skeleton, o.bindMatrix);
        if (o.morphTargetInfluences) { a.morphTargetInfluences = o.morphTargetInfluences; a.morphTargetDictionary = o.morphTargetDictionary; }
      }
      a.userData.auxiliar = true;
      a.frustumCulled = false;
      a.raycast = () => {};
      a.renderOrder = 5;
      o.add(a);
      this.aramados.push(a);
    }
  }

  #removerArame() {
    const mats = new Set();
    for (const a of this.aramados) { a.parent?.remove(a); mats.add(a.material); if (a.isLineSegments) a.geometry.dispose(); }
    mats.forEach((m) => m.dispose());
    this.aramados = [];
  }
}
export { malhas };
