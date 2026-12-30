// Reserva para formatos que o three.js não lê (.x, .md3, .md5mesh, .smd, .b3d, .ms3d, .ac, .ase, .off, .irr...).
import * as THREE from 'three';
import { BASE, carregarTextura, semExtensao, extensao } from '../files.js';

export const EXT_ASSIMP = ['x', 'md3', 'md5mesh', 'md5anim', 'smd', 'vta', 'b3d', 'ms3d', 'ac', 'ac3d', 'acc', 'ase', 'ask', 'off', 'irr', 'irrmesh', 'mdl', 'mdc', 'hmp',
  'q3o', 'q3s', 'q3d', 'raw', 'ter', 'nff', 'enff', 'lxo', 'lws', 'dxf', 'cob', 'scn', 'ogex', 'mesh.xml', 'xgl', 'zgl', 'csm', 'ndo', 'sib', 'pk3', 'assbin', 'ply', 'stl', 'obj', '3ds', 'dae', 'fbx', 'lwo', 'bvh', 'iqm', 'm3d', '3mf'];

let modulo;
function carregarModulo() {
  modulo ??= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = `${BASE}vendor/assimp/assimpjs.js`;
    s.onload = () => window.assimpjs({ locateFile: (f) => `${BASE}vendor/assimp/${f}` }).then(ok, erro);
    s.onerror = () => erro(new Error('Não foi possível carregar o leitor assimp.'));
    document.head.append(s);
  });
  return modulo;
}

export async function abrirAssimp({ item, conjunto, faltando }) {
  const ajs = await carregarModulo();
  const lista = new ajs.FileList();
  lista.AddFile(item.nome, new Uint8Array(await item.file.arrayBuffer()));
  // Vizinhos que o formato pode citar (materiais, animação .md5anim, partes de .md3 etc.).
  const pasta = item.caminho.slice(0, -item.nome.length);
  const base = semExtensao(item.nome).toLowerCase();
  for (const o of conjunto.lista) {
    if (o === item || o.file.size > 64e6 || o.caminho.slice(0, -o.nome.length) !== pasta) continue;
    if (['mtl', 'skin', 'shader', 'material', 'vta'].includes(o.ext) || semExtensao(o.nome).toLowerCase() === base) {
      lista.AddFile(o.nome, new Uint8Array(await o.file.arrayBuffer()));
    }
  }
  const r = ajs.ConvertFileList(lista, 'assjson');
  if (!r.IsSuccess() || !r.FileCount()) throw new Error(`O leitor assimp recusou o arquivo (${r.GetErrorCode()}).`);
  const json = JSON.parse(new TextDecoder().decode(r.GetFile(0).GetContent()));
  return montarAssJson(json, { item, conjunto, faltando });
}

const prop = (m, chave, sem = 0) => m.properties?.find((p) => p.key === chave && (p.semantic ?? 0) === sem)?.value;

export async function montarAssJson(json, { item, conjunto, faltando }) {
  const materiais = await Promise.all((json.materials ?? []).map(async (m, i) => {
    const cor = prop(m, '$clr.diffuse') ?? [0.8, 0.8, 0.8];
    const mat = new THREE.MeshStandardMaterial({ name: prop(m, '?mat.name') || `material ${i}`, roughness: 0.85, metalness: 0,
      color: new THREE.Color().setRGB(cor[0], cor[1], cor[2], THREE.SRGBColorSpace), side: prop(m, '$mat.twosided') ? THREE.DoubleSide : THREE.FrontSide });
    const op = prop(m, '$mat.opacity');
    if (op > 0 && op < 1) { mat.opacity = op; mat.transparent = true; }
    for (const [sem, slot] of [[1, 'map'], [4, 'emissiveMap'], [6, 'normalMap'], [5, 'bumpMap']]) {
      const ref = prop(m, '$tex.file', sem);
      if (!ref || ref.startsWith('*')) continue;
      const a = conjunto.achar(ref, item.caminho);
      if (!a) { faltando.add(ref.split(/[\\/]/).pop()); if (slot === 'map') mat.userData.semTextura = true; continue; }
      mat[slot] = await carregarTextura(conjunto, a);
      if (slot === 'map') { mat.color.set(0xffffff); mat.alphaTest = 0.02; }
      if (slot === 'normalMap' || slot === 'bumpMap') mat[slot].colorSpace = THREE.NoColorSpace;
      if (slot === 'emissiveMap') mat.emissive.set(0xffffff);
    }
    if (!mat.map && prop(m, '$tex.file', 1) === undefined && extensao(item.nome).startsWith('md')) {
      // MD3/MD5 costumam trazer só o nome do shader; tenta uma imagem com o nome do modelo.
      const a = conjunto.achar(`${semExtensao(item.nome)}.png`, item.caminho);
      if (a) { mat.map = await carregarTextura(conjunto, a); mat.color.set(0xffffff); }
    }
    return mat;
  }));

  const nomesOssos = new Set((json.meshes ?? []).flatMap((m) => (m.bones ?? []).map((b) => b.name)));
  const porNome = new Map(), pendentes = [];
  const no = (n) => {
    const o = nomesOssos.has(n.name) ? new THREE.Bone() : new THREE.Object3D();
    o.name = n.name;
    new THREE.Matrix4().set(...n.transformation).decompose(o.position, o.quaternion, o.scale);
    if (!porNome.has(n.name)) porNome.set(n.name, o);
    for (const i of n.meshes ?? []) pendentes.push([o, json.meshes[i]]);
    for (const c of n.children ?? []) o.add(no(c));
    return o;
  };
  const raiz = new THREE.Group();
  raiz.name = semExtensao(item.nome);
  raiz.add(no(json.rootnode));
  raiz.updateMatrixWorld(true);

  for (const [dono, m] of pendentes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.vertices, 3));
    if (m.normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(m.normals, 3));
    (m.texturecoords ?? []).slice(0, 4).forEach((t, i) => {
      const c = m.numuvcomponents?.[i] ?? 2, uv = [];
      for (let k = 0; k < t.length; k += c) uv.push(t[k], t[k + 1]);
      g.setAttribute(i ? `uv${i}` : 'uv', new THREE.Float32BufferAttribute(uv, 2));
    });
    if (m.colors?.[0]) g.setAttribute('color', new THREE.Float32BufferAttribute(m.colors[0], 4));
    const faces = m.faces ?? [], tri = faces.filter((f) => f.length === 3);
    let malha;
    const mat = materiais[m.materialindex] ?? new THREE.MeshStandardMaterial();
    if (!tri.length && faces.length) {
      g.setIndex(faces.flat());
      malha = faces[0].length === 2 ? new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: mat.color })) : new THREE.Points(g, new THREE.PointsMaterial({ color: mat.color, size: 2, sizeAttenuation: false }));
    } else {
      g.setIndex(tri.flat());
      if (!m.normals) g.computeVertexNormals();
      if (m.colors?.[0]) mat.vertexColors = true;
      const bones = (m.bones ?? []).filter((b) => porNome.has(b.name));
      if (bones.length) {
        const n = m.vertices.length / 3, inf = Array.from({ length: n }, () => []);
        bones.forEach((b, i) => { for (const [v, w] of b.weights ?? []) if (w > 0) inf[v].push([i, w]); });
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        inf.forEach((l, v) => {
          l.sort((a, b) => b[1] - a[1]);
          const s = l.slice(0, 4).reduce((a, x) => a + x[1], 0) || 1;
          l.slice(0, 4).forEach(([i, w], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = w / s; });
        });
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        malha = new THREE.SkinnedMesh(g, mat);
        dono.add(malha);
        malha.bind(new THREE.Skeleton(bones.map((b) => porNome.get(b.name)), bones.map((b) => new THREE.Matrix4().set(...b.offsetmatrix))), new THREE.Matrix4());
      } else malha = new THREE.Mesh(g, mat);
    }
    malha.name = m.name || dono.name;
    dono.add(malha);
  }

  const semAlvo = new Set();
  const clipes = (json.animations ?? []).map((a, i) => {
    const tps = a.tickspersecond || 25, trilhas = [];
    for (const c of a.channels ?? []) {
      const o = porNome.get(c.name);
      if (!o) { semAlvo.add(c.name); continue; }
      const t = (ks) => ks.map((k) => k[0] / tps);
      if (c.positionkeys?.length) trilhas.push(new THREE.VectorKeyframeTrack(`${o.uuid}.position`, t(c.positionkeys), c.positionkeys.flatMap((k) => k[1])));
      if (c.rotationkeys?.length) trilhas.push(new THREE.QuaternionKeyframeTrack(`${o.uuid}.quaternion`, t(c.rotationkeys), c.rotationkeys.flatMap((k) => [k[1][1], k[1][2], k[1][3], k[1][0]])));
      if (c.scalingkeys?.length) trilhas.push(new THREE.VectorKeyframeTrack(`${o.uuid}.scale`, t(c.scalingkeys), c.scalingkeys.flatMap((k) => k[1])));
    }
    const clipe = new THREE.AnimationClip(a.name || `animação ${i + 1}`, a.duration / tps, trilhas);
    clipe.userData = { fps: tps, semAlvo: [...semAlvo] };
    return clipe;
  });
  return { nome: raiz.name, raiz, clipes, avisos: [], info: { Tipo: `${extensao(item.nome).toUpperCase()} (lido com assimp)` } };
}
