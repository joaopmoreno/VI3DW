// Inter-Quake Model (.iqm, versões 1 e 2): malhas, esqueleto, pesos e todas as animações.
import * as THREE from 'three';
import { carregarTextura, semExtensao } from '../files.js';

const TIPOS = [Int8Array, Uint8Array, Int16Array, Uint16Array, Int32Array, Uint32Array, Uint16Array, Float32Array, Float64Array];
const NOMES = { 0: 'position', 1: 'uv', 2: 'normal', 3: 'tangent', 4: 'blendIndexes', 5: 'blendWeights', 6: 'color' };

export async function abrirIqm(buffer, { item, conjunto, faltando }) {
  const dv = new DataView(buffer);
  if (new TextDecoder().decode(new Uint8Array(buffer, 0, 15)) !== 'INTERQUAKEMODEL') throw new Error('O arquivo não é um IQM válido.');
  const u = (o) => dv.getUint32(o, true), f = (o) => dv.getFloat32(o, true);
  const c = ['version', 'filesize', 'flags', 'num_text', 'ofs_text', 'num_meshes', 'ofs_meshes', 'num_vertexarrays', 'num_vertexes', 'ofs_vertexarrays',
    'num_triangles', 'ofs_triangles', 'ofs_adjacency', 'num_joints', 'ofs_joints', 'num_poses', 'ofs_poses', 'num_anims', 'ofs_anims', 'num_frames',
    'num_framechannels', 'ofs_frames', 'ofs_bounds', 'num_comment', 'ofs_comment', 'num_extensions', 'ofs_extensions'];
  const h = Object.fromEntries(c.map((n, i) => [n, u(16 + i * 4)]));
  if (h.version !== 1 && h.version !== 2) throw new Error(`Versão ${h.version} do IQM não é reconhecida.`);
  const v1 = h.version === 1;
  const texto = (o) => {
    let i = h.ofs_text + o; const a = i;
    while (i < h.ofs_text + h.num_text && dv.getUint8(i)) i++;
    return new TextDecoder().decode(new Uint8Array(buffer, a, i - a));
  };
  const quat = (o) => {
    const q = new THREE.Quaternion(f(o), f(o + 4), f(o + 8), v1 ? 0 : f(o + 12));
    if (v1) q.w = -Math.sqrt(Math.max(0, 1 - q.x ** 2 - q.y ** 2 - q.z ** 2));
    return q.normalize();
  };

  const raiz = new THREE.Group();
  const nome = semExtensao(item.nome);
  raiz.name = nome;

  const attrs = {};
  const extras = [];
  for (let i = 0; i < h.num_vertexarrays; i++) {
    const o = h.ofs_vertexarrays + i * 20;
    const tipo = u(o), formato = u(o + 8), tam = u(o + 12), ofs = u(o + 16);
    const T = TIPOS[formato];
    const nomeAttr = NOMES[tipo];
    if (!T || !nomeAttr) { extras.push(tipo >= 16 ? texto(tipo - 16) : `#${tipo}`); continue; }
    // Cópia: o deslocamento no arquivo pode não estar alinhado ao tipo.
    let dados = new T(buffer.slice(ofs, ofs + h.num_vertexes * tam * T.BYTES_PER_ELEMENT));
    if (formato === 6) dados = Float32Array.from(dados, (x) => THREE.DataUtils.fromHalfFloat(x));
    if (formato === 8) dados = Float32Array.from(dados);
    const inteiro = formato < 6 && nomeAttr !== 'blendIndexes';
    attrs[nomeAttr] = new THREE.BufferAttribute(dados, tam, inteiro);
  }

  const ossos = [];
  const tamOsso = v1 ? 44 : 48;
  for (let i = 0; i < h.num_joints; i++) {
    const o = h.ofs_joints + i * tamOsso;
    const b = new THREE.Bone();
    b.name = texto(u(o)) || `osso_${i}`;
    const pai = dv.getInt32(o + 4, true);
    b.position.set(f(o + 8), f(o + 12), f(o + 16));
    b.quaternion.copy(quat(o + 20));
    const e = o + (v1 ? 32 : 36);
    b.scale.set(f(e), f(e + 4), f(e + 8));
    (pai >= 0 ? ossos[pai] : raiz).add(b);
    ossos.push(b);
  }
  raiz.updateMatrixWorld(true);
  const esqueleto = ossos.length ? new THREE.Skeleton(ossos) : null;

  if (attrs.blendWeights && esqueleto) {
    // Normaliza a soma dos pesos (bytes podem somar 254 ou 256).
    const w = attrs.blendWeights, s = new Float32Array(h.num_vertexes * 4);
    for (let i = 0; i < h.num_vertexes; i++) {
      let t = 0;
      for (let k = 0; k < 4; k++) t += s[i * 4 + k] = w.getComponent(i, k);
      if (t > 0) for (let k = 0; k < 4; k++) s[i * 4 + k] /= t;
    }
    attrs.skinWeight = new THREE.BufferAttribute(s, 4);
    attrs.skinIndex = new THREE.BufferAttribute(Uint16Array.from(attrs.blendIndexes.array), 4);
  }

  const materiais = new Map();
  for (let i = 0; i < h.num_meshes; i++) {
    const o = h.ofs_meshes + i * 24;
    const nomeMalha = texto(u(o)) || `malha_${i}`, nomeMat = texto(u(o + 4));
    const priTri = u(o + 16), numTri = u(o + 20);
    const g = new THREE.BufferGeometry();
    for (const n of ['position', 'uv', 'normal', 'tangent', 'skinIndex', 'skinWeight']) if (attrs[n]) g.setAttribute(n, attrs[n]);
    if (attrs.color) g.setAttribute('color', attrs.color);
    const idx = new Uint32Array(numTri * 3);
    for (let t = 0; t < numTri; t++) {
      const p = h.ofs_triangles + (priTri + t) * 12;
      // IQM usa face frontal no sentido horário; o WebGL usa o anti-horário.
      idx[t * 3] = u(p); idx[t * 3 + 1] = u(p + 8); idx[t * 3 + 2] = u(p + 4);
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (!attrs.normal) g.computeVertexNormals();
    if (!materiais.has(nomeMat)) {
      const m = new THREE.MeshStandardMaterial({ name: nomeMat || 'material', roughness: 0.85, metalness: 0, color: 0xffffff });
      // O nome do material costuma ser o caminho da textura, às vezes em mais de um pedaço separado por ";".
      const achado = nomeMat.split(';').reverse().map((p) => conjunto.achar(p) ?? conjunto.achar(`${p}.png`)).find(Boolean);
      if (achado) { m.map = await carregarTextura(conjunto, achado, { flipY: false }); m.alphaTest = 0.02; } else {
        if (nomeMat) faltando.add(nomeMat.split(';').pop());
        m.color.set(0xc9c4bb);
        m.userData.semTextura = true;
      }
      m.userData.flipY = false;
      m.vertexColors = !!attrs.color;
      materiais.set(nomeMat, m);
    }
    const mat = materiais.get(nomeMat);
    const malha = esqueleto && attrs.skinWeight ? new THREE.SkinnedMesh(g, mat) : new THREE.Mesh(g, mat);
    malha.name = nomeMalha;
    raiz.add(malha);
    if (malha.isSkinnedMesh) malha.bind(esqueleto, new THREE.Matrix4());
  }

  // Poses: 10 canais comprimidos em uint16 (posição, quaternion, escala).
  const nCanais = v1 ? 9 : 10, tamPose = 8 + nCanais * 8;
  const poses = [];
  for (let i = 0; i < h.num_poses; i++) {
    const o = h.ofs_poses + i * tamPose;
    const base = [], esc = [];
    for (let k = 0; k < nCanais; k++) { base.push(f(o + 8 + k * 4)); esc.push(f(o + 8 + (nCanais + k) * 4)); }
    poses.push({ mascara: u(o + 4), base, esc, valores: new Float32Array(h.num_frames * nCanais) });
  }
  let p = h.ofs_frames;
  for (let q = 0; q < h.num_frames; q++) {
    for (const pose of poses) {
      for (let k = 0; k < nCanais; k++) {
        let x = pose.base[k];
        if (pose.mascara & (1 << k)) { x += dv.getUint16(p, true) * pose.esc[k]; p += 2; }
        pose.valores[q * nCanais + k] = x;
      }
    }
  }
  const clipes = [];
  const avisos = [];
  if (h.num_poses && h.num_joints && h.num_poses !== h.num_joints) avisos.push(`O arquivo tem ${h.num_joints} ossos, mas a animação foi feita para ${h.num_poses}.`);
  for (let i = 0; i < h.num_anims; i++) {
    const o = h.ofs_anims + i * 20;
    const ini = u(o + 4), num = u(o + 8), fps = f(o + 12) || 24, loop = u(o + 16) & 1;
    const total = num + (loop && num > 1 ? 1 : 0); // em loop, o último quadro interpola de volta ao primeiro
    const tempos = Float32Array.from({ length: total }, (_, k) => k / fps);
    const trilhas = [];
    poses.forEach((pose, j) => {
      const b = ossos[j];
      if (!b) return;
      const pos = new Float32Array(total * 3), rot = new Float32Array(total * 4), esc = new Float32Array(total * 3);
      const q = new THREE.Quaternion(), ant = new THREE.Quaternion();
      for (let k = 0; k < total; k++) {
        const v = pose.valores.subarray((ini + (k % num)) * nCanais, (ini + (k % num) + 1) * nCanais);
        pos.set(v.subarray(0, 3), k * 3);
        q.set(v[3], v[4], v[5], v1 ? -Math.sqrt(Math.max(0, 1 - v[3] ** 2 - v[4] ** 2 - v[5] ** 2)) : v[6]).normalize();
        if (k && q.dot(ant) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        ant.copy(q);
        q.toArray(rot, k * 4);
        esc.set(v.subarray(nCanais - 3, nCanais), k * 3);
      }
      const alvo = b.uuid;
      trilhas.push(new THREE.VectorKeyframeTrack(`${alvo}.position`, tempos, pos), new THREE.QuaternionKeyframeTrack(`${alvo}.quaternion`, tempos, rot),
        new THREE.VectorKeyframeTrack(`${alvo}.scale`, tempos, esc));
    });
    const clipe = new THREE.AnimationClip(texto(u(o)) || `animação ${i + 1}`, (total - 1) / fps, trilhas);
    clipe.userData = { loop: loop ? 'loop' : 'once', fps };
    clipes.push(clipe);
  }
  if (extras.length) avisos.push(`Atributos de vértice personalizados ignorados: ${extras.join(', ')}`);
  const comentario = h.num_comment ? new TextDecoder().decode(new Uint8Array(buffer, h.ofs_comment, h.num_comment)).replace(/\0+$/, '') : '';
  return { nome, raiz, clipes, avisos, zParaCima: true, flipY: false,
    info: { Tipo: 'Inter-Quake Model', 'Versão do arquivo': String(h.version), Quadros: h.num_frames || '—', ...(comentario ? { Comentário: comentario } : {}) } };
}
