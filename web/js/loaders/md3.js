// Quake III .md3: a animação é por vértices, um conjunto completo de posições por quadro. Cada quadro vira uma forma (morph target).
import * as THREE from 'three';
import { carregarTextura, semExtensao } from '../files.js';

const XYZ = 1 / 64;

/** Clipe que mistura dois quadros vizinhos, como o jogo faz. */
class ClipeQuadros {
  constructor(nome, malhas, inicio, quantos, fps, loop) {
    this.nome = nome; this.duracao = quantos / fps; this.fps = fps; this.tipo = 'procedural'; this.loopOriginal = loop ? 'loop' : 'once';
    this.semAlvo = []; this.eventos = []; this.extras = {};
    this.malhas = malhas; this.inicio = inicio; this.quantos = quantos; this.fecha = loop;
    const tempos = Float32Array.from({ length: quantos }, (_, i) => i / fps);
    this.trilhas = malhas.map((no) => ({ alvo: no.name, no, canal: 'morph', tempos }));
  }

  fpsProvavel() { return this.fps; }

  avaliar(t) {
    const x = Math.min(t * this.fps, this.quantos - 1e-4), a = Math.floor(x), f = x - a, b = a + 1 < this.quantos ? a + 1 : this.fecha ? 0 : a;
    for (const m of this.malhas) {
      const w = m.morphTargetInfluences;
      w.fill(0);
      // O quadro 0 é a própria malha; os outros são formas.
      for (const [q, p] of [[this.inicio + a, 1 - f], [this.inicio + b, f]]) if (q > 0) w[q - 1] += p;
    }
  }
}

export async function abrirMd3(buffer, { item, conjunto, faltando }) {
  const d = new DataView(buffer), i32 = (o) => d.getInt32(o, true), i16 = (o) => d.getInt16(o, true), f32 = (o) => d.getFloat32(o, true);
  const texto = (o, n) => new TextDecoder('latin1').decode(new Uint8Array(buffer, o, n)).replace(/\0.*$/s, '');
  if (texto(0, 4) !== 'IDP3') throw new Error('O arquivo não é um MD3 válido.');
  const quadros = i32(76), etiquetas = i32(80), superficies = i32(84), ofsEtiquetas = i32(96);
  let o = i32(100);
  const raiz = new THREE.Group(), nome = semExtensao(item.nome), malhas = [];
  raiz.name = nome;
  for (let s = 0; s < superficies; s++) {
    const nv = i32(o + 80), nt = i32(o + 84), oT = o + i32(o + 88), oS = o + i32(o + 92), oUV = o + i32(o + 96), oV = o + i32(o + 100), nq = i32(o + 72), ns = i32(o + 76);
    const g = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(nv * 2), pos = [], nor = [];
    for (let i = 0; i < nt; i++) idx.push(i32(oT + i * 12), i32(oT + i * 12 + 8), i32(oT + i * 12 + 4)); // sentido horário → anti-horário
    for (let i = 0; i < nv * 2; i++) uv[i] = f32(oUV + i * 4);
    for (let q = 0; q < nq; q++) {
      const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) {
        const k = oV + (q * nv + i) * 8;
        for (let e = 0; e < 3; e++) p[i * 3 + e] = i16(k + e * 2) * XYZ;
        const lng = (d.getUint8(k + 6) * Math.PI) / 128, lat = (d.getUint8(k + 7) * Math.PI) / 128;
        n[i * 3] = Math.cos(lat) * Math.sin(lng); n[i * 3 + 1] = Math.sin(lat) * Math.sin(lng); n[i * 3 + 2] = Math.cos(lng);
      }
      pos.push(new THREE.BufferAttribute(p, 3)); nor.push(new THREE.BufferAttribute(n, 3));
    }
    g.setAttribute('position', pos[0]); g.setAttribute('normal', nor[0]); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    if (nq > 1) { g.morphAttributes.position = pos.slice(1); g.morphAttributes.normal = nor.slice(1); }
    const ref = ns > 0 ? texto(oS, 64) : '', parte = texto(o + 4, 64) || `malha ${s + 1}`;
    const achado = [ref, `${ref}.tga`, `${nome}.png`, `${nome}.tga`].filter((x) => x && x !== '.tga').map((x) => conjunto.achar(x, item.caminho)).find(Boolean);
    const mat = new THREE.MeshStandardMaterial({ name: ref.split('/').pop() || parte, roughness: 0.85, metalness: 0, color: achado ? 0xffffff : 0xc9c4bb });
    if (achado) { mat.map = await carregarTextura(conjunto, achado, { flipY: false }); mat.alphaTest = 0.02; } else { mat.userData.semTextura = true; if (ref) faltando.add(ref.split('/').pop()); }
    const m = new THREE.Mesh(g, mat);
    m.name = parte;
    raiz.add(m);
    if (nq > 1) malhas.push(m);
    o += i32(o + 104);
  }
  const pontos = [];
  for (let i = 0; i < etiquetas; i++) {
    const k = ofsEtiquetas + i * 112, e = new THREE.Object3D();
    e.name = texto(k, 64); e.userData.marcador = 'locator';
    e.position.set(f32(k + 64), f32(k + 68), f32(k + 72));
    raiz.add(e); pontos.push(e.name);
  }
  const clipes = [];
  if (malhas.length) {
    // Jogadores do Quake III descrevem as animações em um arquivo à parte: início, quantidade, repetição, fps e nome no comentário.
    const cfg = conjunto.achar('animation.cfg', item.caminho);
    if (cfg) {
      for (const l of (await cfg.file.text()).split('\n')) {
        const m = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\/\s*(\S+))?/.exec(l);
        if (m && +m[1] + +m[2] <= quadros && +m[2] > 0) clipes.push(new ClipeQuadros(m[5] ?? `quadros ${m[1]}`, malhas, +m[1], +m[2], +m[4] || 15, +m[3] > 0));
      }
    }
    if (!clipes.length) clipes.push(new ClipeQuadros('todos os quadros', malhas, 0, quadros, 15, true));
  }
  return { nome, raiz, clipes, zParaCima: true, flipY: false, avisos: malhas.length && !clipes[0].nome.includes('_') ? ['O .md3 não guarda a velocidade da animação; está em 15 quadros por segundo.'] : [],
    info: { Tipo: 'Quake III MD3 (animação por vértices)', Quadros: quadros, ...(pontos.length ? { Encaixes: pontos.join(', ') } : {}) } };
}
