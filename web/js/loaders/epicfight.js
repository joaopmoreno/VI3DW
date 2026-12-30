// JSON do mod Epic Fight: malha com pesos + armature, e animações com o mesmo esqueleto.
import * as THREE from 'three';
import { semExtensao, carregarTextura } from '../files.js';

const matriz = (a) => new THREE.Matrix4().set(...a); // gravada linha a linha
const lista = (x) => x?.array ?? x ?? [];

export async function abrirEpicFight(json, { item, conjunto, faltando }) {
  const raiz = new THREE.Group();
  const nome = semExtensao(item.nome);
  raiz.name = nome;
  const v = json.vertices;
  const ossos = [], porNome = new Map();
  const criar = (j, pai) => {
    const b = new THREE.Bone();
    b.name = j.name;
    matriz(j.transform).decompose(b.position, b.quaternion, b.scale);
    pai.add(b);
    porNome.set(j.name, b);
    (j.children ?? []).forEach((c) => criar(c, b));
  };
  (json.armature?.hierarchy ?? []).forEach((j) => criar(j, raiz));
  for (const n of json.armature?.joints ?? []) if (porNome.has(n)) ossos.push(porNome.get(n));
  raiz.updateMatrixWorld(true);

  const P = lista(v.positions), N = lista(v.normals), U = lista(v.uvs), vc = lista(v.vcounts), W = lista(v.weights), VI = lista(v.vindices);
  const n = P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  let cur = 0, excesso = 0;
  for (let i = 0; i < vc.length; i++) {
    const pares = [];
    for (let k = 0; k < vc[i]; k++, cur += 2) pares.push([VI[cur], W[VI[cur + 1]]]);
    if (pares.length > 4) { excesso++; pares.sort((a, b) => b[1] - a[1]).length = 4; }
    const soma = pares.reduce((a, x) => a + x[1], 0) || 1;
    pares.forEach(([j, w], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = w / soma; });
  }
  const textura = conjunto.achar(`${nome}.png`, item.caminho);
  const mat = new THREE.MeshStandardMaterial({ name: nome, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.02, color: textura ? 0xffffff : 0xc9c4bb });
  mat.userData.pixel = true;
  mat.userData.flipY = false;
  if (textura) mat.map = await carregarTextura(conjunto, textura, { pixel: true, flipY: false });
  else { mat.userData.semTextura = true; faltando.add(`${nome}.png`); }

  const partes = v.parts ?? { corpo: v.indices ?? v.faces };
  const esqueleto = ossos.length && vc.length ? new THREE.Skeleton(ossos) : null;
  for (const [parte, dados] of Object.entries(partes)) {
    const I = lista(dados);
    if (!I.length) continue;
    const g = new THREE.BufferGeometry(), q = I.length / 3;
    const p = new Float32Array(q * 3), no = new Float32Array(q * 3), uv = new Float32Array(q * 2), a = new Uint16Array(q * 4), w = new Float32Array(q * 4);
    for (let i = 0; i < q; i++) {
      const [ip, iu, ino] = [I[i * 3], I[i * 3 + 1], I[i * 3 + 2]];
      for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[ip * 3 + k]; no[i * 3 + k] = N[ino * 3 + k]; }
      uv[i * 2] = U[iu * 2]; uv[i * 2 + 1] = U[iu * 2 + 1];
      for (let k = 0; k < 4; k++) { a[i * 4 + k] = si[ip * 4 + k]; w[i * 4 + k] = sw[ip * 4 + k]; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(no, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    let m;
    if (esqueleto) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
      m = new THREE.SkinnedMesh(g, mat);
    } else m = new THREE.Mesh(g, mat);
    m.name = parte;
    raiz.add(m);
    if (esqueleto) m.bind(esqueleto, new THREE.Matrix4());
  }
  const avisos = excesso ? [`${excesso} vértices têm mais de 4 ossos; os menores pesos foram descartados.`] : [];
  return { nome, raiz, clipes: json.animation ? [clipeEpicFight(json, nome, raiz)] : [], avisos, zParaCima: true, estilo: 'pixel', unidade: 'blocos', flipY: false,
    info: { Tipo: 'Epic Fight', Partes: Object.keys(partes).length } };
}

/** As chaves são deslocamentos em relação à pose de repouso (objetos) ou matrizes locais completas (listas). */
export function clipeEpicFight(json, nome, raiz) {
  const trilhas = [], semAlvo = [];
  for (const a of json.animation) {
    const b = raiz.getObjectByName(a.name);
    if (!b?.isBone) { semAlvo.push(a.name); continue; }
    const r = b.userData.repousoMatriz ??= new THREE.Matrix4().compose(b.position, b.quaternion, b.scale);
    const pos = [], rot = [], esc = [];
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), ant = new THREE.Quaternion();
    a.transform.forEach((t, i) => {
      if (Array.isArray(t)) m.copy(matriz(t));
      else m.copy(r).multiply(new THREE.Matrix4().compose(p.fromArray(t.loc ?? [0, 0, 0]), q.set(t.rot[1], t.rot[2], t.rot[3], t.rot[0]), s.fromArray(t.sca ?? [1, 1, 1])));
      m.decompose(p, q, s);
      if (i && q.dot(ant) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      ant.copy(q);
      pos.push(...p.toArray()); rot.push(...q.toArray()); esc.push(...s.toArray());
    });
    trilhas.push(new THREE.VectorKeyframeTrack(`${b.uuid}.position`, a.time, pos), new THREE.QuaternionKeyframeTrack(`${b.uuid}.quaternion`, a.time, rot),
      new THREE.VectorKeyframeTrack(`${b.uuid}.scale`, a.time, esc));
  }
  const c = new THREE.AnimationClip(nome, -1, trilhas);
  c.userData = { semAlvo, fps: json.fps };
  return c;
}
