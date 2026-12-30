// Ponto único de abertura: identifica cada arquivo e devolve sempre o mesmo tipo de resultado.
import * as THREE from 'three';
import { BASE, criarManager, extensao, semExtensao, carregarTextura, IMAGENS, BRANCO } from '../files.js';
import { abrirBbmodel, abrirBedrock, abrirJava, clipesBedrock, quantosOssosBatem } from './blockbench.js';
import { ClipeThree } from '../player.js';
import { transferir } from './retarget.js';

const TRES = new Set(['gltf', 'glb', 'vrm', 'fbx', 'dae', 'zae', 'kmz', 'obj', 'stl', 'ply', '3ds', '3mf', 'amf', 'bvh', 'md2', 'usdz', 'usda', 'usdc', 'usd', 'vox', 'lwo', 'wrl', 'vrml', 'pcd', 'xyz']);
const ASSIMP = new Set(['x', 'md3', 'md5mesh', 'smd', 'b3d', 'ms3d', 'ac', 'ac3d', 'acc', 'ase', 'ask', 'off', 'irr', 'irrmesh', 'mdl', 'mdc', 'hmp', 'q3o', 'q3s', 'ter', 'nff', 'enff', 'lws', 'dxf', 'cob', 'scn', 'ogex', 'xgl', 'zgl', 'csm', 'ndo', 'm3d', 'assbin']);
const BLENDER = new Set(['blend', 'abc']);
const RESERVA_BLENDER = new Set(['fbx', 'obj', 'usd', 'usda', 'usdc', 'usdz', 'ply', 'stl', 'bvh']);
const RESERVA_ASSIMP = new Set(['fbx', 'dae', 'obj', '3ds', 'lwo', 'ply', 'stl', '3mf', 'bvh', 'iqm']);
export const EXTENSOES = [...new Set(['bbmodel', 'json', 'iqm', ...BLENDER, ...TRES, ...ASSIMP])];
const NAO_ABREM = { max: '3ds Max', ma: 'Maya', mb: 'Maya', c4d: 'Cinema 4D', ztl: 'ZBrush', zpr: 'ZBrush', skp: 'SketchUp', sldprt: 'SolidWorks', uasset: 'Unreal', prefab: 'Unity', '3dm': 'Rhino' };

const lerJson = async (item) => {
  const texto = (await item.file.text()).replace(/^\uFEFF/, '');
  try { return JSON.parse(texto); } catch {
    // Arquivos de mods às vezes trazem comentários ou vírgulas sobrando.
    const limpo = texto.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '$1').replace(/,(\s*[}\]])/g, '$1');
    try { return JSON.parse(limpo); } catch (e) { throw new Error(`O JSON está malformado: ${e.message}`); }
  }
};

export function tipoDeJson(j) {
  if (!j || typeof j !== 'object') return null;
  if (j.meta && (j.elements || j.cubes || j.outliner)) return 'bbmodel';
  if (Array.isArray(j['minecraft:geometry']) || Object.keys(j).some((k) => k.startsWith('geometry.'))) return 'bedrock';
  if (j.asset?.version && (j.scenes || j.nodes || j.meshes)) return 'gltf';
  if (j.metadata?.type || j.metadata?.generator?.includes?.('toJSON')) return 'three';
  if (j.vertices?.positions) return 'epicfight';
  if (Array.isArray(j.animation) && j.animation[0]?.transform) return 'epicfight-anim';
  if (j.animations && !Array.isArray(j.animations) && Object.values(j.animations).some((a) => a?.bones || a?.animation_length !== undefined)) return 'bedrock-anim';
  if (j.rootnode && j.meshes) return 'assjson';
  if (j.elements || (j.parent && typeof j.parent === 'string') || j.loader) return 'java';
  return null;
}
export const ehTipoAnimacao = (t) => t === 'bedrock-anim' || t === 'epicfight-anim';

/** Separa os arquivos em modelos, animações avulsas e imagens. JSONs são lidos para descobrir o que são. */
export async function classificar(lista) {
  const r = { modelos: [], animacoes: [], imagens: [], desconhecidos: [] };
  for (let i = 0; i < lista.length; i += 40) {
    await Promise.all(lista.slice(i, i + 40).map(async (item) => {
      if (item.tipo) { (ehTipoAnimacao(item.tipo) ? r.animacoes : r.modelos).push(item); return; }
      if (item.ext === 'json') {
        const n = item.nome.toLowerCase();
        if (/\.animations?\.json$/.test(n)) item.tipo = 'bedrock-anim';
        else if (/\.geo\.json$/.test(n)) item.tipo = 'bedrock';
        else if (item.file.size < 40e6) { try { item.tipo = tipoDeJson(await lerJson(item)); } catch { item.tipo = null; } }
        if (!item.tipo) r.desconhecidos.push(item);
        else (ehTipoAnimacao(item.tipo) ? r.animacoes : r.modelos).push(item);
      } else if (IMAGENS.has(item.ext)) r.imagens.push(item);
      else if (item.ext === 'bbmodel' || item.ext === 'iqm' || BLENDER.has(item.ext) || TRES.has(item.ext) || ASSIMP.has(item.ext)) { item.tipo = item.ext; r.modelos.push(item); } else r.desconhecidos.push(item);
    }));
  }
  const ordem = new Map(lista.map((x, i) => [x, i]));
  for (const l of Object.values(r)) l.sort((a, b) => ordem.get(a) - ordem.get(b));
  return r;
}

let ktx2, draco;
async function carregadorGltf(manager, renderer) {
  const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'),
    import('three/addons/loaders/KTX2Loader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
  draco ??= new DRACOLoader().setDecoderPath(`${BASE}vendor/three/addons/libs/draco/`);
  ktx2 ??= new KTX2Loader().setTranscoderPath(`${BASE}vendor/three/addons/libs/basis/`).detectSupport(renderer);
  return new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
}

async function abrirGltf(dados, ctx) {
  const gltf = await (await carregadorGltf(ctx.manager, ctx.renderer)).parseAsync(dados, '');
  const j = gltf.parser.json;
  const avisos = [];
  if ((j.scenes?.length ?? 0) > 1) avisos.push(`O arquivo tem ${j.scenes.length} cenas; está sendo mostrada a principal.`);
  return { raiz: gltf.scene ?? gltf.scenes[0], clipes: gltf.animations, avisos, flipY: false,
    info: { Tipo: gltf.userData?.gltfExtensions?.VRM || j.extensions?.VRMC_vrm ? 'VRM (glTF)' : 'glTF 2.0', 'Versão do arquivo': j.asset?.version, 'Gerado por': j.asset?.generator,
      Extensões: j.extensionsUsed?.join(', '), Autor: j.asset?.copyright } };
}

const malhaSolta = (g, nome) => {
  const nm = g.attributes.normal;
  if (!nm || Math.hypot(nm.getX(0), nm.getY(0), nm.getZ(0)) < 0.5) g.computeVertexNormals(); // alguns STL gravam normais zeradas
  const cor = !!g.attributes.color;
  if (!g.index && !g.attributes.position.count) throw new Error('O arquivo não contém geometria.');
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'material', color: cor ? 0xffffff : 0xc9c4bb, vertexColors: cor, roughness: 0.7, side: THREE.DoubleSide }));
  m.name = nome;
  return new THREE.Group().add(m);
};

async function texturaDoNome(raiz, ctx) {
  // Sem material associado: usa a imagem que tem o mesmo nome do modelo, quando existe.
  const a = ['png', 'jpg', 'tga'].map((e) => ctx.conjunto.achar(`${semExtensao(ctx.item.nome)}.${e}`, ctx.item.caminho)).find(Boolean);
  if (!a) return false;
  const t = await carregarTextura(ctx.conjunto, a);
  raiz.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ name: a.nome, map: t, roughness: 0.9, alphaTest: 0.02, side: THREE.DoubleSide }); });
  return true;
}

const LEITORES = {
  gltf: async (c) => abrirGltf(await c.item.file.arrayBuffer(), c),
  async fbx(c) {
    const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
    const b = await c.item.file.arrayBuffer();
    const raiz = new FBXLoader(c.manager).parse(b, '');
    const binario = new TextDecoder('latin1').decode(new Uint8Array(b, 0, 18)).startsWith('Kaydara FBX Binary');
    const versao = binario ? new DataView(b).getUint32(23, true) : null;
    return { raiz, clipes: raiz.animations, info: { Tipo: 'Autodesk FBX', 'Versão do arquivo': versao ? `${versao / 1000} (binário)` : 'ASCII' } };
  },
  async dae(c) {
    const { ColladaLoader } = await import('three/addons/loaders/ColladaLoader.js');
    const texto = await c.item.file.text();
    const r = new ColladaLoader(c.manager).parse(texto, '');
    if (!r?.scene) throw new Error('O COLLADA não contém uma cena.');
    const tag = (t) => new RegExp(`<${t}>([^<]+)</${t}>`).exec(texto)?.[1];
    return { raiz: r.scene, clipes: r.scene.animations ?? [], info: { Tipo: 'COLLADA', 'Gerado por': tag('authoring_tool'), 'Eixo vertical': tag('up_axis') } };
  },
  async kmz(c) {
    const { KMZLoader } = await import('three/addons/loaders/KMZLoader.js');
    const r = new KMZLoader(c.manager).parse(await c.item.file.arrayBuffer());
    return { raiz: r.scene, clipes: r.scene.animations ?? [], info: { Tipo: 'COLLADA compactado' } };
  },
  async obj(c) {
    const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
    const { MTLLoader } = await import('three/addons/loaders/MTLLoader.js');
    const texto = await c.item.file.text();
    const loader = new OBJLoader(c.manager);
    const libs = [...texto.matchAll(/^mtllib\s+(.+)$/gm)].map((m) => m[1].trim());
    let achou = false;
    for (const ref of libs.length ? libs : [`${semExtensao(c.item.nome)}.mtl`]) {
      const mtl = c.conjunto.achar(ref, c.item.caminho);
      if (!mtl) { if (libs.length) c.faltando.add(ref); continue; }
      achou = true;
      // Modelos de Minecraft citam texturas como "mod:pasta/arquivo", sem extensão.
      const mt = (await mtl.file.text()).replace(/^(\s*map_\w+\s+)(?:[a-z0-9_.-]+:)?([\w/.-]+?)(\.\w+)?\s*$/gim, (_, a, p, e) => `${a}${p}${e ?? '.png'}`);
      const mats = new MTLLoader(c.manager).parse(mt, '');
      mats.preload();
      loader.setMaterials(mats);
    }
    const raiz = loader.parse(texto);
    if (!achou) await texturaDoNome(raiz, c);
    return { raiz, clipes: [], info: { Tipo: 'Wavefront OBJ', Materiais: libs.join(', ') || 'nenhum .mtl citado' } };
  },
  async stl(c) { const { STLLoader } = await import('three/addons/loaders/STLLoader.js'); return { raiz: malhaSolta(new STLLoader().parse(await c.item.file.arrayBuffer()), 'malha'), zParaCima: true, info: { Tipo: 'STL' } }; },
  async ply(c) {
    const { PLYLoader } = await import('three/addons/loaders/PLYLoader.js');
    const g = new PLYLoader().parse(await c.item.file.arrayBuffer());
    if (!g.index) return { raiz: new THREE.Group().add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: !!g.attributes.color }))), info: { Tipo: 'PLY (nuvem de pontos)' } };
    const raiz = malhaSolta(g, 'malha');
    if (g.attributes.uv && !g.attributes.color) await texturaDoNome(raiz, c);
    return { raiz, info: { Tipo: 'PLY' } };
  },
  async pcd(c) { const { PCDLoader } = await import('three/addons/loaders/PCDLoader.js'); return { raiz: new THREE.Group().add(new PCDLoader().parse(await c.item.file.arrayBuffer())), info: { Tipo: 'Nuvem de pontos' } }; },
  async xyz(c) { const { XYZLoader } = await import('three/addons/loaders/XYZLoader.js'); const g = new XYZLoader().parse(await c.item.file.text()); return { raiz: new THREE.Group().add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: !!g.attributes.color }))), info: { Tipo: 'XYZ' } }; },
  async '3ds'(c) { const { TDSLoader } = await import('three/addons/loaders/TDSLoader.js'); return { raiz: new TDSLoader(c.manager).parse(await c.item.file.arrayBuffer(), ''), zParaCima: true, info: { Tipo: 'Autodesk 3DS' } }; },
  async '3mf'(c) { const { ThreeMFLoader } = await import('three/addons/loaders/3MFLoader.js'); return { raiz: new ThreeMFLoader(c.manager).parse(await c.item.file.arrayBuffer()), zParaCima: true, info: { Tipo: '3MF' } }; },
  async amf(c) { const { AMFLoader } = await import('three/addons/loaders/AMFLoader.js'); return { raiz: new AMFLoader(c.manager).parse(await c.item.file.arrayBuffer()), zParaCima: true, info: { Tipo: 'AMF' } }; },
  async bvh(c) {
    const { BVHLoader } = await import('three/addons/loaders/BVHLoader.js');
    const r = new BVHLoader().parse(await c.item.file.text());
    const raiz = new THREE.Group().add(r.skeleton.bones[0]);
    r.clip.name = semExtensao(c.item.nome);
    return { raiz, clipes: [r.clip], info: { Tipo: 'Captura de movimento BVH' } };
  },
  async md2(c) {
    const { MD2Loader } = await import('three/addons/loaders/MD2Loader.js');
    const g = new MD2Loader().parse(await c.item.file.arrayBuffer());
    const raiz = malhaSolta(g, 'malha');
    await texturaDoNome(raiz, c);
    raiz.children[0].name = 'malha';
    return { raiz, clipes: (g.animations ?? []).map((a) => { a.tracks.forEach((t) => { t.name = `malha${t.name.startsWith('.') ? '' : '.'}${t.name}`; }); return a; }), info: { Tipo: 'Quake II MD2 (animação por vértices)' } };
  },
  async usd(c) {
    const { USDLoader } = await import('three/addons/loaders/USDLoader.js');
    const b = await c.item.file.arrayBuffer();
    const raiz = await new Promise((ok, erro) => { const r = new USDLoader(c.manager).parse(b, '', ok, erro); if (r?.isObject3D) ok(r); });
    let tem = false; raiz.traverse((o) => { tem ||= o.isMesh; });
    if (!tem) throw new Error('nenhuma malha encontrada');
    return { raiz, clipes: raiz.animations ?? [], info: { Tipo: 'Universal Scene Description' } };
  },
  async vox(c) { const { VOXLoader } = await import('three/addons/loaders/VOXLoader.js'); const r = new VOXLoader().parse(await c.item.file.arrayBuffer()); if (!r?.scene) throw new Error('VOX inválido.'); return { raiz: r.scene, clipes: r.scene.animations ?? [], info: { Tipo: 'MagicaVoxel' } }; },
  async lwo(c) { const { LWOLoader } = await import('three/addons/loaders/LWOLoader.js'); const r = new LWOLoader(c.manager).parse(await c.item.file.arrayBuffer(), '', semExtensao(c.item.nome)); return { raiz: new THREE.Group().add(...r.meshes), info: { Tipo: 'LightWave' } }; },
  async wrl(c) { const { VRMLLoader } = await import('three/addons/loaders/VRMLLoader.js'); return { raiz: new VRMLLoader(c.manager).parse(await c.item.file.text(), ''), info: { Tipo: 'VRML' } }; },
  async bbmodel(c) { return abrirBbmodel(await lerJson(c.item), c); },
  async bedrock(c) {
    const a = await abrirBedrock(await lerJson(c.item), c);
    const t = ['png', 'tga'].map((e) => c.conjunto.achar(`${semExtensao(c.item.nome)}.${e}`, c.item.caminho)).find(Boolean);
    if (t) {
      const tex = await carregarTextura(c.conjunto, t, { pixel: true });
      a.raiz.traverse((o) => { if (o.isMesh) { o.material.map = tex; o.material.color.set(0xffffff); o.material.name = t.nome; o.material.userData.semTextura = false; o.material.needsUpdate = true; } });
    }
    return a;
  },
  async java(c) {
    const j = await lerJson(c.item);
    const ref = typeof j.model === 'string' && /\.obj$/i.test(j.model) ? j.model.replace(/^[^:]+:/, '') : null;
    if (ref) {
      const alvo = c.conjunto.achar(ref, c.item.caminho);
      if (!alvo) throw new Error(`Este JSON aponta para "${ref}". Abra os dois arquivos juntos.`);
      const r = await LEITORES.obj({ ...c, item: alvo });
      r.info = { Tipo: 'Modelo Java com OBJ', Malha: ref };
      return r;
    }
    return abrirJava(j, c);
  },
  async three(c) {
    const j = await lerJson(c.item);
    if (/Geometry$/.test(j.metadata.type)) return { raiz: malhaSolta(new THREE.BufferGeometryLoader(c.manager).parse(j), j.name || 'malha'), info: { Tipo: `three.js ${j.metadata.type}` } };
    const raiz = await new THREE.ObjectLoader(c.manager).parseAsync(j);
    const animacoes = []; raiz.traverse((o) => animacoes.push(...(o.animations ?? [])));
    return { raiz, clipes: animacoes, info: { Tipo: 'Cena three.js', 'Versão do arquivo': j.metadata.version, 'Gerado por': j.metadata.generator } };
  },
  async epicfight(c) { const { abrirEpicFight } = await import('./epicfight.js'); return abrirEpicFight(await lerJson(c.item), c); },
  async assjson(c) { const { montarAssJson } = await import('./assimp.js'); return montarAssJson(await lerJson(c.item), c); },
  async iqm(c) { const { abrirIqm } = await import('./iqm.js'); return abrirIqm(await c.item.file.arrayBuffer(), c); },
};
Object.assign(LEITORES, { glb: LEITORES.gltf, vrm: LEITORES.gltf, zae: LEITORES.kmz, usda: LEITORES.usd, usdc: LEITORES.usd, usdz: LEITORES.usd, vrml: LEITORES.wrl });

async function abrirAssimp(c) { const m = await import('./assimp.js'); return m.abrirAssimp(c); }

/** Envia o arquivo e as texturas vizinhas para o servidor local, que usa o Blender em segundo plano. */
async function abrirBlender(c) {
  const pedir = async (rota, corpo) => {
    let r;
    try { r = await fetch(rota, { method: 'POST', body: corpo, headers: { 'X-Visualizador': '1' } }); } catch {
      throw new Error('O servidor local não respondeu. Abra o visualizador pelo "Iniciar Visualizador.bat" para usar arquivos .blend.');
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro ?? `O servidor respondeu ${r.status}.`);
    return j;
  };
  const temServidor = await fetch('/api/status').then((r) => r.ok && r.json()).then((j) => j?.app === 'visualizador3d').catch(() => false);
  if (!temServidor) throw new Error(`A versão online não abre .${c.item.ext}, porque esse formato precisa do Blender. No Blender, use Arquivo > Exportar > glTF 2.0 (.glb) e abra o .glb aqui, ou use a versão do computador (Iniciar Visualizador.bat).`);
  c.progresso('Enviando ao Blender…');
  const pasta = c.item.caminho.slice(0, -c.item.nome.length);
  const juntos = c.conjunto.lista.filter((o) => o !== c.item && IMAGENS.has(o.ext) && o.caminho.startsWith(pasta)).slice(0, 300);
  const arquivos = [c.item, ...juntos].map((o) => ({ o, caminho: o.caminho.slice(pasta.length) }));
  const partes = await Promise.all(arquivos.map(async ({ o, caminho }) => `${caminho}:${o.file.size}:${o === c.item ? hex(await crypto.subtle.digest('SHA-256', await o.file.arrayBuffer())) : o.file.lastModified}`));
  const id = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.join('\n')))).slice(0, 32);
  for (const { o, caminho } of arquivos) await pedir(`/api/enviar?id=${id}&caminho=${encodeURIComponent(caminho)}`, o.file);
  c.progresso('O Blender está convertendo o arquivo…');
  const rel = await pedir(`/api/converter?id=${id}&principal=${encodeURIComponent(c.item.nome)}`);
  c.progresso('Montando o modelo…');
  const r = await abrirGltf(await (await fetch(rel.url)).arrayBuffer(), c);
  const mods = Object.entries(rel.modificadores ?? {}).map(([n, l]) => `${n}: ${l.map((x) => x.toLowerCase()).join(', ')}`);
  r.avisos = [...r.avisos, ...(rel.avisos ?? [])];
  if (rel.ocultos?.length) r.avisos.push(`Objetos ocultos no Blender que ficaram de fora: ${rel.ocultos.slice(0, 12).join(', ')}${rel.ocultos.length > 12 ? '…' : ''}`);
  r.info = { Tipo: c.item.ext === 'blend' ? 'Projeto do Blender' : `${c.item.ext.toUpperCase()} (lido pelo Blender)`, 'Salvo na versão': rel.arquivoSalvoNa, 'Convertido com': `Blender ${rel.blender}`,
    'Quadros por segundo': rel.fps, Objetos: rel.objetos, Ações: rel.acoes?.length || undefined, Modificadores: mods.join(' | ') || undefined, 'Restrições de rig': rel.restricoes || undefined };
  for (const cl of r.clipes) cl.userData = { ...cl.userData, fps: rel.fps };
  return r;
}
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Abre um modelo e padroniza o resultado. */
export async function abrir(item, { conjunto, renderer, progresso = () => {}, variante = 0 }) {
  const faltando = new Set();
  const manager = criarManager(conjunto, item, faltando);
  const ctx = { item, conjunto, renderer, faltando, manager, progresso, variante };
  const ext = extensao(item.nome);
  const tipo = item.tipo ?? (ext === 'json' ? tipoDeJson(await lerJson(item)) : ext);
  if (NAO_ABREM[ext]) throw new Error(`Arquivos do ${NAO_ABREM[ext]} são fechados e só abrem no próprio programa. Exporte como FBX ou GLB.`);
  if (ehTipoAnimacao(tipo)) throw new Error('Este arquivo só tem animações. Abra o modelo primeiro e depois solte a animação sobre ele.');
  const avisosLeitor = [];
  const tentativas = [];
  if (BLENDER.has(tipo)) tentativas.push(abrirBlender);
  else if (LEITORES[tipo]) tentativas.push(LEITORES[tipo]);
  else if (ASSIMP.has(tipo)) tentativas.push(abrirAssimp);
  if (RESERVA_ASSIMP.has(tipo)) tentativas.push(abrirAssimp);
  if (RESERVA_BLENDER.has(tipo)) tentativas.push(abrirBlender);
  if (!tentativas.length) throw new Error(ext === 'json' ? 'Este JSON não é um modelo 3D reconhecido (Blockbench, Bedrock, GeckoLib, Java, Epic Fight, glTF ou three.js).' : `O formato .${ext} não é reconhecido.`);

  let r, primeiro;
  const warn = console.warn;
  console.warn = (...a) => { const t = a.filter((x) => typeof x === 'string').join(' '); if (/THREE\.|Loader/.test(t) && !/Z-UP/i.test(t)) avisosLeitor.push(traduzirAviso(t)); warn(...a); };
  try {
    for (const t of tentativas) {
      try { r = await t(ctx); break; } catch (e) { primeiro ??= e; console.info(`Leitor falhou para ${item.nome}:`, e); }
    }
    if (!r) throw primeiro;
    if (r.raiz.isMesh || r.raiz.isScene) { const g = new THREE.Group(); g.add(...(r.raiz.isScene ? [...r.raiz.children] : [r.raiz])); copiarTransformacao(r.raiz, g); g.name = r.raiz.name; r.raiz = g; }
    await manager.pronto();
  } finally { console.warn = warn; }

  const { raiz } = r;
  const externas = [];
  raiz.traverse((o) => { if (o.isLight || o.isCamera) externas.push(o); });
  for (const o of externas) if (o.isLight) o.visible = false; // a iluminação é a do visualizador
  limparTexturas(raiz, conjunto);
  let clipes = (r.clipes ?? []).map((cl) => (cl instanceof THREE.AnimationClip ? new ClipeThree(cl, raiz) : cl));
  if (clipes.some((c) => c.trilhas.length || c.tipo === 'procedural')) clipes = clipes.filter((c) => c.trilhas.length || c.tipo === 'procedural'); // ex.: "Take 001" vazio de FBX
  return {
    estilo: 'pbr', unidade: 'unidades', contagem: {}, variantes: [], texturasDisponiveis: [], zParaCima: false, flipY: true,
    ...r, nome: r.nome ?? semExtensao(item.nome), item, conjunto, tamanho: item.file.size, clipes, faltando,
    avisos: [...new Set([...(r.avisos ?? []), ...avisosLeitor])],
    info: Object.fromEntries(Object.entries(r.info ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '')),
    luzes: externas.filter((o) => o.isLight).length, cameras: externas.filter((o) => o.isCamera).length,
  };
}

/** Dá nome às texturas pelo arquivo de origem e retira as que não puderam ser carregadas. */
function limparTexturas(raiz, conjunto) {
  const nomes = new Map([...conjunto.urls].map(([item, url]) => [url, item.nome]));
  const vistos = new Set();
  raiz.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m || vistos.has(m)) continue;
      vistos.add(m);
      for (const [k, t] of Object.entries(m)) {
        if (!t?.isTexture) continue;
        const src = t.image?.src;
        if (src === BRANCO || (!t.image && !t.isCompressedTexture) || t.image?.width === 0) { m[k] = null; if (k === 'map') m.userData.semTextura = true; m.needsUpdate = true; } else if (nomes.has(src)) t.name = nomes.get(src);
      }
    }
  });
}

function copiarTransformacao(de, para) { if (de.isScene) { para.position.copy(de.position); para.quaternion.copy(de.quaternion); para.scale.copy(de.scale); } }

function traduzirAviso(t) {
  if (/more than 4 skinning weights/i.test(t)) return 'Há vértices com mais de 4 ossos; os menores pesos foram descartados na exibição.';
  if (/multiple layers/i.test(t)) return 'Uma animação tem várias camadas; só a primeira é reproduzida.';
  if (/layered textures/i.test(t)) return 'Texturas em camadas: só a primeira camada aparece.';
  if (/Image type/i.test(t)) return `Uma textura embutida não tem extensão reconhecida (${t.split('"')[1] ?? ''}). Dê a ela um nome terminado em .png antes de exportar.`;
  if (/Undefined filename/i.test(t)) return 'Uma textura do arquivo está sem nome e não pôde ser lida.';
  return t.replace(/^(THREE\.)?\w*Loader:\s*/, '');
}

/** Lê um arquivo e devolve clipes prontos para o modelo aberto (que precisa estar em repouso), ligando os ossos pelo nome. */
export async function lerAnimacoesPara(asset, item, opcoes) {
  const tipo = item.tipo ?? (item.ext === 'json' ? tipoDeJson(await lerJson(item)) : item.ext);
  if (tipo === 'bedrock-anim') {
    if (!asset.rig) throw new Error('Esta animação Bedrock/GeckoLib só funciona sobre um .bbmodel ou .geo.json.');
    const j = await lerJson(item);
    const batem = quantosOssosBatem(j, asset.rig);
    if (!batem) throw new Error(`Nenhum osso de "${item.nome}" existe neste modelo.`);
    return { clipes: clipesBedrock(j, asset.rig), batem };
  }
  if (tipo === 'epicfight-anim') {
    const { clipeEpicFight } = await import('./epicfight.js');
    const j = await lerJson(item);
    const c = clipeEpicFight(j, semExtensao(item.nome), asset.raiz);
    if (!c.tracks.length) throw new Error(`Nenhum osso de "${item.nome}" existe neste modelo.`);
    return { clipes: [new ClipeThree(c, asset.raiz)], batem: 1 - c.userData.semAlvo.length / j.animation.length };
  }
  if (asset.rig) throw new Error('Animações para modelos do Blockbench precisam vir em .animation.json.');
  const outro = await abrir(item, opcoes);
  const clipes = outro.clipes.filter((c) => c.three);
  if (!clipes.length) throw new Error(`"${item.nome}" não tem animações.`);
  const { clipes: feitos, batem } = transferir(clipes.map((c) => c.three), outro.raiz, asset.raiz);
  if (!feitos.length) throw new Error(`Nenhum osso de "${item.nome}" existe neste modelo.`);
  for (const c of feitos) if (feitos.length === 1 || /^(mixamo\.com|Take ?0*1|default|animation)$/i.test(c.name)) c.name = semExtensao(item.nome);
  return { clipes: feitos.map((c) => new ClipeThree(c, asset.raiz)), batem };
}
