// .bbmodel, geometria/animação Bedrock (.geo.json/.animation.json, GeckoLib) e modelos de bloco/item Java (.json).
// A matemática segue o próprio Blockbench: Euler ZYX, box UV, interpolação de keyframes, Molang e IK.
import * as THREE from 'three';
import { Molang, curva } from './molang.js';
import { filtroPixel, carregarTextura, semExtensao, nomeBase } from '../files.js';
import { VANILLA, MOTIVOS } from './vanilla.js';
import { PADROES } from '../itens.js';

const G = Math.PI / 180;
const UNIDADE = 1 / 16;
const FACES = ['east', 'west', 'up', 'down', 'south', 'north'];
const NORMAIS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CORES = [0xa2ebff, 0xfff899, 0xe8bd7b, 0xffa7a4, 0xc5a6e8, 0xa6c8ff, 0x7bffa3, 0xbdffa6, 0xffa5d5, 0xe0e9fb];
const TEXTURA_UNICA = new Set(['bedrock', 'bedrock_old', 'geckolib_model', 'geckolib', 'animated_entity_model', 'modded_entity', 'skin', 'image']);
const UV_POR_TEXTURA = new Set(['free', 'image', 'optifine_entity', 'optifine_part']);
const TEXTURA_ANIMADA = new Set(['free', 'image', 'java_block', 'bedrock', 'bedrock_old', 'bedrock_block']);
const TIPO_FORMATO = {
  free: 'Modelo livre', java_block: 'Bloco/item Java', bedrock: 'Entidade Bedrock', bedrock_old: 'Entidade Bedrock (antigo)',
  bedrock_block: 'Bloco Bedrock', geckolib_model: 'GeckoLib', animated_entity_model: 'GeckoLib', modded_entity: 'Entidade (mod Java)',
  optifine_entity: 'OptiFine', optifine_part: 'OptiFine (parte)', skin: 'Skin',
};

const vet = (a, p = [0, 0, 0]) => (Array.isArray(a) ? [0, 1, 2].map((i) => +a[i] || 0) : [...p]);
const versaoMenor = (a, b) => {
  const x = String(a ?? '0').split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0; }
  return false;
};

// ---------- Leitura dos formatos para um projeto comum ----------

function lerBbmodel(json, nome) {
  const meta = json.meta ?? {};
  const versao = meta.format_version ?? meta.format ?? '3.0';
  const formato = meta.model_format ?? (meta.bone_rig ? 'bedrock_old' : 'java_block');
  const avisos = [];
  const elementos = new Map();
  for (const e of json.elements ?? json.cubes ?? []) elementos.set(e.uuid, e);
  const grupos = new Map((json.groups ?? []).map((g) => [g.uuid, g]));
  const caixa = !!meta.box_uv;
  const inverterZ = versaoMenor(versao, '3.2');
  const usados = new Set();
  const ignorados = {};

  const elemento = (e) => {
    usados.add(e.uuid);
    const tipo = e.type ?? 'cube';
    const comum = { uuid: e.uuid, nome: e.name ?? tipo, visivel: e.visibility !== false, cor: e.color ?? 0,
      origem: vet(e.origin ?? e.position), rotacao: vet(e.rotation) };
    if (tipo === 'cube') {
      return { ...comum, tipo, de: vet(e.from), ate: vet(e.to), inflar: +e.inflate || 0, esticar: vet(e.stretch, [1, 1, 1]),
        caixaUV: e.box_uv ?? caixa, deslocUV: e.uv_offset ?? [0, 0],
        espelhar: e.mirror_uv ?? (caixa && versaoMenor(versao, '4.5') && e.shade === false),
        reescalar: !!e.rescale, faces: e.faces ?? {} };
    }
    if (tipo === 'mesh') return { ...comum, tipo, vertices: e.vertices ?? {}, faces: e.faces ?? {}, suave: e.shading === 'smooth' };
    if (tipo === 'billboard') return { ...comum, tipo, tamanho: e.size ?? [2, 2], desloc: e.offset ?? [0, 0], face: e.faces?.front ?? {}, modo: e.facing_mode ?? 'lookat' };
    if (tipo === 'texture_mesh') return { ...comum, tipo, textura: e.texture, nomeTextura: e.texture_name, pivo: vet(e.local_pivot), escala: vet(e.scale, [1, 1, 1]) };
    if (tipo === 'spline' || tipo === 'spline_mesh') return { ...comum, tipo: 'spline', vertices: e.vertices ?? {}, handles: e.handles ?? {}, curvas: e.curves ?? {}, textura: e.texture, anel: +e.radial_resolution || 6, passos: +e.tubular_resolution || 12, raio: +e.radius_multiplier || 1, uvModo: e.uv_mode ?? 'length_accurate', suave: e.shading === 'smooth', soCaminho: e.render_mode === 'path' };
    if (tipo === 'locator' || tipo === 'null_object') {
      return { ...comum, tipo, origem: vet(e.position ?? e.origin), ik: e.ik_target && { alvo: e.ik_target, fonte: e.ik_source, polo: e.ik_pole, travar: e.lock_ik_target_rotation } };
    }
    if (tipo === 'armature') return { ...comum, tipo: 'grupo', armature: true, filhos: [] };
    if (tipo === 'armature_bone') return { ...comum, tipo: 'grupo', ossoArmature: true, pesos: e.vertex_weights ?? {}, filhos: [] };
    ignorados[tipo] = (ignorados[tipo] ?? 0) + 1;
    return null;
  };

  const no = (n) => {
    if (typeof n === 'string') { const e = elementos.get(n); return e ? elemento(e) : null; }
    const el = elementos.get(n.uuid);
    const base = el ? elemento(el) : (() => {
      const g = { ...(grupos.get(n.uuid) ?? {}), ...n };
      const rot = vet(g.rotation);
      if (inverterZ) rot[2] *= -1;
      return { tipo: 'grupo', uuid: g.uuid, nome: g.name ?? 'grupo', origem: vet(g.origin), rotacao: rot, visivel: g.visibility !== false, filhos: [] };
    })();
    if (base?.filhos) base.filhos = (n.children ?? []).map(no).filter(Boolean);
    return base;
  };
  const arvore = (json.outliner ?? []).map(no).filter(Boolean);
  for (const e of elementos.values()) if (!usados.has(e.uuid)) { const x = elemento(e); if (x) arvore.push(x); }
  for (const [t, n] of Object.entries(ignorados)) {
    if (!['camera', 'bounding_box', 'reference_image'].includes(t)) avisos.push(`${n} elemento(s) do tipo "${t}" não são desenhados.`);
  }

  const texturas = (json.textures ?? []).map((t, i) => ({
    chave: t.uuid ?? String(i), id: t.id ?? String(i), nome: t.name ?? `textura ${i}`, fonte: t.source?.startsWith('data:') ? t.source : null,
    refs: [t.relative_path, t.path, t.name].filter(Boolean), uv: [t.uv_width, t.uv_height], modo: t.render_mode ?? 'default',
    lados: t.render_sides ?? 'auto', tempoQuadro: t.frame_time ?? 1, ordem: t.frame_order_type === 'custom' ? t.frame_order : t.frame_order_type,
    padrao: !!t.use_as_default, grupo: t.group, canal: t.pbr_channel ?? 'color', translucida: !!t.force_translucent,
  }));
  const pbr = new Set((json.texture_groups ?? []).filter((g) => g.is_material).map((g) => g.uuid));
  for (const t of texturas) if (!pbr.has(t.grupo)) t.canal = 'color';

  return {
    nome: json.name || nome, formato, versao, avisos, arvore, texturas,
    ...(formato === 'java_block' ? { centrar: true, display: { ...PADROES['block/block'], ...json.display } } : {}),
    resolucao: [json.resolution?.width || 16, json.resolution?.height || 16],
    animacoes: (json.animations ?? []).map((a) => lerAnimBbmodel(a, versaoMenor(versao, '5.0'))),
    info: { Tipo: TIPO_FORMATO[formato] ?? formato, 'Versão do arquivo': versao,
      Resolução: `${json.resolution?.width ?? 16} × ${json.resolution?.height ?? 16}`,
      ...(json.model_identifier ? { Identificador: json.model_identifier } : {}) },
  };
}

function lerAnimBbmodel(a, antigo) {
  const animadores = [];
  const eventos = [];
  for (const [uuid, an] of Object.entries(a.animators ?? {})) {
    const canais = {};
    for (const k of an.keyframes ?? []) {
      if (['particle', 'sound', 'timeline'].includes(k.channel)) {
        for (const d of k.data_points ?? []) eventos.push({ tempo: +k.time || 0, tipo: k.channel, texto: d.effect || d.script || nomeBase(d.file ?? ''), arquivo: d.file, local: d.locator });
        continue;
      }
      if (!['rotation', 'position', 'scale'].includes(k.channel)) continue;
      const pontos = (k.data_points?.length ? k.data_points : [k]).map((d) => ['x', 'y', 'z'].map((e) => d[e] ?? (k.channel === 'scale' ? 1 : 0)));
      (canais[k.channel] ??= []).push({ t: +k.time || 0, inter: k.interpolation ?? 'linear', pontos, easing: k.easing, args: k.easingArgs,
        be: [k.bezier_left_time, k.bezier_left_value], bd: [k.bezier_right_time, k.bezier_right_value] });
    }
    if (Object.keys(canais).length) animadores.push({ uuid, nome: an.name, canais, global: !!an.rotation_global, quat: !!an.quaternion_interpolation });
  }
  return { nome: a.name, duracao: +a.length || 0, loop: a.loop ?? 'once', peso: a.blend_weight, animadores, eventos, sinal: antigo ? -1 : 1,
    extras: { ...(a.start_delay ? { 'Atraso inicial': a.start_delay } : {}), ...(a.loop_delay ? { 'Atraso do loop': a.loop_delay } : {}) } };
}

/** Lista as geometrias de um arquivo Bedrock, nos formatos novo (1.12+) e antigo (1.8/1.10). */
function geometriasBedrock(json) {
  if (Array.isArray(json['minecraft:geometry'])) {
    return json['minecraft:geometry'].map((g) => ({
      id: g.description?.identifier ?? 'geometry', w: g.description?.texture_width ?? 16, h: g.description?.texture_height ?? 16, bones: g.bones ?? [] }));
  }
  const nomes = Object.keys(json).filter((k) => k.startsWith('geometry.'));
  const porId = new Map(nomes.map((k) => [k.split(':')[0], k]));
  const ossos = (k, nivel = 0) => {
    const pai = k.split(':')[1];
    const proprios = json[k].bones ?? [];
    if (!pai || !porId.has(pai) || nivel > 8) return proprios;
    const r = new Map(ossos(porId.get(pai), nivel + 1).map((b) => [b.name, b]));
    for (const b of proprios) r.set(b.name, { ...r.get(b.name), ...b });
    return [...r.values()];
  };
  return nomes.map((k) => ({ id: k.split(':')[0], w: json[k].texturewidth ?? 64, h: json[k].textureheight ?? 64, bones: ossos(k) }));
}

function lerBedrock(json, nome, qual = 0) {
  const lista = geometriasBedrock(json);
  const geo = lista[Math.min(qual, lista.length - 1)];
  if (!geo) throw new Error('O arquivo não contém nenhuma geometria.');
  const grupos = new Map();
  const avisos = [];
  for (const b of geo.bones) {
    const origem = vet(b.pivot); origem[0] *= -1;
    const rotacao = vet(b.rotation ?? b.bind_pose_rotation); rotacao[0] *= -1; rotacao[1] *= -1;
    const g = { tipo: 'grupo', uuid: `b:${b.name}`, nome: b.name, origem, rotacao, visivel: true, filhos: [], pai: b.parent };
    for (const c of b.cubes ?? []) {
      const tam = vet(c.size), o = vet(c.origin);
      const de = [-(o[0] + tam[0]), o[1], o[2]];
      const pivo = c.pivot ? vet(c.pivot) : null;
      const rot = vet(c.rotation);
      const caixaUV = Array.isArray(c.uv) || !c.uv;
      const faces = {};
      for (const f of FACES) {
        if (caixaUV) { faces[f] = { texture: 0 }; continue; }
        const u = c.uv[f];
        if (!u) { faces[f] = { texture: null }; continue; }
        const auto = f === 'up' || f === 'down' ? [tam[0], tam[2]] : f === 'east' || f === 'west' ? [tam[2], tam[1]] : [tam[0], tam[1]];
        const s = u.uv_size ?? auto;
        let uv = [u.uv[0], u.uv[1], u.uv[0] + s[0], u.uv[1] + s[1]];
        if (f === 'up' || f === 'down') uv = [uv[2], uv[3], uv[0], uv[1]];
        faces[f] = { texture: 0, uv, rotation: u.uv_rotation ?? 0 };
      }
      g.filhos.push({ tipo: 'cube', nome: b.name, visivel: true, cor: grupos.size, de, ate: [de[0] + tam[0], de[1] + tam[1], de[2] + tam[2]],
        origem: pivo ? [-pivo[0], pivo[1], pivo[2]] : [0, 0, 0], rotacao: [-rot[0], -rot[1], rot[2]],
        inflar: c.inflate ?? b.inflate ?? 0, esticar: [1, 1, 1], caixaUV, deslocUV: Array.isArray(c.uv) ? c.uv : [0, 0],
        espelhar: c.mirror ?? b.mirror === true, faces });
    }
    for (const [n, l] of Object.entries(b.locators ?? {})) {
      const p = vet(Array.isArray(l) ? l : l.offset); p[0] *= -1;
      const r = vet(l.rotation); r[0] *= -1; r[1] *= -1;
      g.filhos.push({ tipo: 'locator', nome: n, origem: p, rotacao: r, visivel: true });
    }
    if (b.poly_mesh) g.filhos.push(...malhaBedrock(b.poly_mesh, b.name, geo));
    if (b.texture_meshes?.length) avisos.push(`O osso "${b.name}" usa texture_meshes, que não são desenhadas.`);
    grupos.set(String(b.name).toLowerCase(), g);
  }
  const arvore = [];
  for (const g of grupos.values()) {
    const pai = g.pai && grupos.get(String(g.pai).toLowerCase());
    if (g.pai && !pai) avisos.push(`O osso "${g.nome}" aponta para um pai que não existe: "${g.pai}".`);
    (pai ? pai.filhos : arvore).push(g);
  }
  return { nome, formato: 'bedrock', avisos, arvore, texturas: [], resolucao: [geo.w, geo.h], animacoes: [],
    variantes: lista.map((g) => g.id), info: { Tipo: 'Geometria Bedrock / GeckoLib', Identificador: geo.id, 'Versão do arquivo': json.format_version ?? '—', Resolução: `${geo.w} × ${geo.h}` } };
}

function malhaBedrock(pm, nome, geo) {
  if (!Array.isArray(pm.polys)) return [];
  const vertices = {}, faces = {};
  pm.positions.forEach((p, i) => { vertices[i] = [-p[0], p[1], p[2]]; });
  const [fu, fv] = pm.normalized_uvs ? [geo.w, geo.h] : [1, 1];
  pm.polys.forEach((poli, i) => {
    const vs = [...poli].reverse().map((v) => (Array.isArray(v) ? v : [v, v, v]));
    const uv = {};
    for (const v of vs) uv[v[0]] = [pm.uvs[v[2]][0] * fu, geo.h - pm.uvs[v[2]][1] * fv];
    faces[i] = { vertices: vs.map((v) => String(v[0])), uv, texture: 0, ordenada: true };
  });
  return [{ tipo: 'mesh', nome, visivel: true, cor: 0, origem: [0, 0, 0], rotacao: [0, 0, 0], vertices, faces }];
}

export function lerAnimacoesBedrock(json) {
  const saida = [];
  for (const [nome, a] of Object.entries(json.animations ?? {})) {
    if (!a || typeof a !== 'object') continue;
    const animadores = [];
    for (const [osso, b] of Object.entries(a.bones ?? {})) {
      const canais = {};
      for (const canal of ['rotation', 'position', 'scale']) {
        if (b[canal] === undefined) continue;
        const chaves = lerCanalBedrock(b[canal]);
        if (chaves.length) canais[canal] = chaves;
      }
      if (Object.keys(canais).length) animadores.push({ nome: osso, canais, global: b.relative_to?.rotation === 'entity' });
    }
    const eventos = [];
    const coletar = (obj, tipo) => {
      for (const [t, v] of Object.entries(obj ?? {})) {
        for (const e of [v].flat()) eventos.push({ tempo: parseFloat(t) || 0, tipo, texto: typeof e === 'string' ? e : e?.effect ?? '', local: e?.locator });
      }
    };
    coletar(a.sound_effects, 'sound'); coletar(a.particle_effects, 'particle'); coletar(a.timeline, 'timeline');
    saida.push({ nome, duracao: +a.animation_length || 0, loop: a.loop === 'hold_on_last_frame' ? 'hold' : a.loop === true || a.loop === 'true' || a.loop === 'loop' ? 'loop' : 'once',
      peso: a.blend_weight, animadores, eventos, sinal: -1, extras: {} });
  }
  return saida;
}

function lerCanalBedrock(v) {
  const trio = (x) => {
    if (x && typeof x === 'object' && !Array.isArray(x)) x = x.vector ?? x.post ?? x.pre ?? 0;
    if (x && typeof x === 'object' && !Array.isArray(x)) x = x.vector ?? 0;
    return Array.isArray(x) ? [x[0], x[1] ?? x[0], x[2] ?? x[0]] : [x, x, x];
  };
  const chave = (t, k) => {
    if (typeof k !== 'object' || Array.isArray(k)) return { t, inter: 'linear', pontos: [trio(k)] };
    const pontos = [];
    if (k.pre !== undefined) pontos.push(trio(k.pre));
    if (k.post !== undefined && JSON.stringify(k.post) !== JSON.stringify(k.pre)) pontos.push(trio(k.post));
    if (!pontos.length) pontos.push(trio(k.vector ?? 0));
    return { t, inter: k.lerp_mode ?? 'linear', pontos, easing: k.easing, args: k.easingArgs };
  };
  if (typeof v !== 'object' || Array.isArray(v)) return [chave(0, v)];
  if (v.vector !== undefined || v.post !== undefined || v.pre !== undefined) return [chave(0, v)];
  return Object.entries(v).filter(([t]) => Number.isFinite(parseFloat(t))).map(([t, k]) => chave(parseFloat(t), k)).sort((a, b) => a.t - b.t);
}

/** Modelo de bloco/item Java. Segue "parent" entre os arquivos fornecidos. */
export async function lerJava(json, nome, conjunto, item) {
  const avisos = [];
  if (json.base && !json.elements) json = { ...json.base, ...json, parent: json.base.parent, textures: json.base.textures }; // separate_transforms: usa o modelo principal
  const pilha = [json];
  let atual = json, raizPai = null;
  for (let i = 0; i < 12 && atual.parent; i++) {
    const ref = String(atual.parent).replace(/^[^:]+:/, '');
    raizPai = ref;
    if (VANILLA[ref]) { pilha.push(VANILLA[ref]); break; }
    if (MOTIVOS[ref]) break;
    const pai = conjunto.achar(`${ref}.json`, item?.caminho, i ? null : item);
    if (!pai) break;
    try { atual = JSON.parse((await pai.file.text()).replace(/^\uFEFF/, '')); } catch { break; }
    pilha.push(atual);
  }
  const junto = {};
  for (const m of [...pilha].reverse()) {
    const texturas = { ...junto.textures, ...m.textures };
    const display = { ...junto.display, ...m.display };
    Object.assign(junto, m);
    junto.textures = texturas;
    junto.display = display;
  }
  const refTextura = (r) => {
    for (let i = 0; i < 10 && typeof r === 'string' && r.startsWith('#'); i++) r = valor(junto.textures[r.slice(1)]) ?? null;
    return r;
  };
  const valor = (e) => (e && typeof e === 'object' ? e.sprite : e);
  const texturas = [], indice = new Map();
  const texturaDe = (r) => {
    const final = refTextura(r);
    const id = final ?? r ?? 'sem textura';
    if (!indice.has(id)) {
      const limpo = String(id).replace(/^[^:]+:/, '');
      indice.set(id, texturas.length);
      texturas.push({ chave: id, id, nome: nomeBase(limpo), refs: final ? [`textures/${limpo}.png`] : [], uv: [], modo: 'default', lados: 'auto', tempoQuadro: 1, canal: 'color', mcmeta: true });
    }
    return indice.get(id);
  };

  const arvore = [];
  if (junto.elements?.length) {
    const itens = junto.elements.map((e, i) => {
      const r = e.rotation ?? {};
      const rot = [0, 0, 0];
      if (r.axis) rot['xyz'.indexOf(r.axis)] = +r.angle || 0;
      else for (const [k, n] of [['x', 0], ['y', 1], ['z', 2]]) rot[n] = +r[k] || 0;
      const de = vet(e.from), ate = vet(e.to);
      const faces = {};
      for (const f of FACES) {
        const x = e.faces?.[f];
        faces[f] = x ? { texture: texturaDe(x.texture ?? '#missing'), uv: x.uv ?? uvPadrao(f, de, ate), rotation: x.rotation ?? 0 } : { texture: null };
      }
      return { tipo: 'cube', nome: e.name ?? `cubo ${i + 1}`, visivel: true, cor: i, de, ate, origem: vet(r.origin, [8, 8, 8]), rotacao: rot,
        reescalar: !!r.rescale, inflar: 0, esticar: [1, 1, 1], caixaUV: false, faces };
    });
    const usados = new Set();
    const grupo = (g) => {
      if (typeof g === 'number') { usados.add(g); return itens[g]; }
      return { tipo: 'grupo', nome: g.name ?? 'grupo', uuid: `j:${Math.random()}`, origem: vet(g.origin), rotacao: [0, 0, 0], visivel: true, estatico: true, filhos: (g.children ?? []).map(grupo).filter(Boolean) };
    };
    arvore.push(...(junto.groups ?? []).map(grupo).filter(Boolean));
    itens.forEach((x, i) => { if (!usados.has(i)) arvore.push(x); });
  } else {
    const camadas = Object.keys(junto.textures ?? {}).filter((k) => /^layer\d+$/.test(k)).sort();
    if (!camadas.length) {
      if (MOTIVOS[raizPai]) throw new Error(MOTIVOS[raizPai]);
      const ref = raizPai ? `Ele herda de "${raizPai}", que não está entre os arquivos abertos.` : 'Ele não tem elementos.';
      throw new Error(`Este modelo Java não tem geometria própria. ${ref} Abra a pasta de recursos inteira para resolver.`);
    }
    camadas.forEach((c, i) => arvore.push({ tipo: 'icone', nome: c, textura: texturaDe(`#${c}`), nivel: i }));
  }
  if (atual.parent && !/(generated|handheld|block\/block)$/.test(atual.parent) && !junto.elements) avisos.push(`Modelo pai não encontrado: ${atual.parent}`);
  const ts = junto.texture_size;
  const base = PADROES[raizPai] ?? (junto.elements ? PADROES['block/block'] : PADROES['item/generated']);
  const display = { ...base, ...junto.display };
  return { nome, formato: 'java_block', avisos, arvore, texturas, resolucao: [16, 16], animacoes: [], centrar: true, display,
    info: { Tipo: 'Modelo de bloco/item Java', ...(json.parent ? { 'Herda de': json.parent } : {}), ...(ts ? { 'Resolução': ts.join(' × ') } : {}), ...(json.credit ? { Crédito: json.credit } : {}) } };
}

function uvPadrao(f, a, b) {
  switch (f) {
    case 'up': return [a[0], a[2], b[0], b[2]];
    case 'down': return [a[0], 16 - b[2], b[0], 16 - a[2]];
    case 'north': return [16 - b[0], 16 - b[1], 16 - a[0], 16 - a[1]];
    case 'south': return [a[0], 16 - b[1], b[0], 16 - a[1]];
    case 'west': return [a[2], 16 - b[1], b[2], 16 - a[1]];
    default: return [16 - b[2], 16 - b[1], 16 - a[2], 16 - a[1]];
  }
}

// ---------- Texturas e materiais ----------

function lerPixels(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}

function tipoAlfa(img) {
  if (!img?.width || img.width * img.height > 4096 * 4096 || !(img instanceof Image || img instanceof ImageBitmap || img instanceof HTMLCanvasElement)) return 'opaco';
  const d = lerPixels(img).data;
  let furos = false, meio = 0;
  for (let i = 3; i < d.length; i += 4) { if (d[i] < 8) furos = true; else if (d[i] < 247) meio++; }
  return meio > d.length / 4 * 0.002 ? 'mistura' : furos ? 'recorte' : 'opaco';
}

async function prepararTexturas(proj, conjunto, item, faltando) {
  await Promise.all(proj.texturas.map(async (t) => {
    try {
      if (t.fonte) {
        t.tex = await new THREE.TextureLoader().loadAsync(t.fonte);
        t.tex.colorSpace = THREE.SRGBColorSpace;
        t.tex.wrapS = t.tex.wrapT = THREE.RepeatWrapping;
      } else {
        const achado = t.refs.map((r) => conjunto.achar(r, item?.caminho)).find(Boolean);
        if (!achado) { faltando.add(t.nome); return; }
        t.tex = await carregarTextura(conjunto, achado);
        if (t.mcmeta) {
          const meta = conjunto.achar(`${achado.caminho}.mcmeta`, achado.caminho);
          if (meta) {
            const an = JSON.parse(await meta.file.text()).animation;
            if (an) { t.tempoQuadro = an.frametime ?? 1; t.ordem = an.frames?.map((f) => (typeof f === 'object' ? f.index : f)).join(' '); }
          }
        }
      }
      filtroPixel(t.tex);
      t.tex.name = t.nome;
      t.alfa = tipoAlfa(t.tex.image);
    } catch { faltando.add(t.nome); }
  }));
  for (const t of proj.texturas) {
    const im = t.tex?.image;
    const uvw = t.uv[0] || proj.resolucao[0], uvh = t.uv[1] || proj.resolucao[1];
    t.quadros = 1;
    if (im && TEXTURA_ANIMADA.has(proj.formato)) t.quadros = Math.max(1, Math.ceil((uvw / uvh) / (im.width / im.height) - 0.05));
  }
}

/** Pixels da glowmask brilham por completo, como no AutoGlowing do GeckoLib. */
export function ligarBrilho(mat, tex) {
  mat.emissiveMap = tex;
  mat.emissive = new THREE.Color(0xffffff);
  mat.userData.brilho = tex.name;
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `
      #ifdef USE_EMISSIVEMAP
        vec4 brilho = texture2D( emissiveMap, vEmissiveMapUv );
        totalEmissiveRadiance *= brilho.rgb * brilho.a;
        diffuseColor.rgb *= 1.0 - brilho.a;
      #endif`);
  };
  mat.customProgramCacheKey = () => 'brilho';
  mat.needsUpdate = true;
}

export function criarMaterial(tex, { nome = 'material', alfa, lados = 'auto', modo = 'default', formato = 'free', cor = 0xffffff, translucida } = {}) {
  const base = { name: nome, map: tex ?? null, color: tex ? 0xffffff : cor,
    side: lados === 'front' || (lados === 'auto' && formato === 'java_block') ? THREE.FrontSide : THREE.DoubleSide,
    alphaTest: alfa === 'recorte' ? 0.5 : 0.02, transparent: alfa === 'mistura' || !!translucida };
  if (modo === 'emissive') return new THREE.MeshBasicMaterial(base);
  if (modo === 'additive') return new THREE.MeshBasicMaterial({ ...base, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  return new THREE.MeshStandardMaterial({ ...base, roughness: 1, metalness: 0 });
}

function aplicarPBR(mat, proj, t) {
  for (const o of proj.texturas) {
    if (o === t || !o.tex || !t.grupo || o.grupo !== t.grupo || mat.isMeshBasicMaterial) continue;
    if (o.canal === 'normal') { o.tex.colorSpace = THREE.NoColorSpace; o.tex.needsUpdate = true; mat.normalMap = o.tex; }
    if (o.canal === 'height') { o.tex.colorSpace = THREE.NoColorSpace; o.tex.needsUpdate = true; mat.bumpMap = o.tex; }
    if (o.canal === 'mer') {
      // MER: R = metal, G = emissão, B = rugosidade. O three.js lê G = rugosidade e B = metal.
      const px = lerPixels(o.tex.image), orm = new ImageData(px.width, px.height), em = new ImageData(px.width, px.height);
      for (let i = 0; i < px.data.length; i += 4) {
        orm.data.set([0, px.data[i + 2], px.data[i], 255], i);
        em.data.set([px.data[i + 1], px.data[i + 1], px.data[i + 1], 255], i);
      }
      const paraTex = (d, sufixo) => {
        const c = document.createElement('canvas'); c.width = d.width; c.height = d.height;
        c.getContext('2d').putImageData(d, 0, 0);
        const x = new THREE.CanvasTexture(c); filtroPixel(x); x.name = `${o.nome} (${sufixo})`; x.wrapS = x.wrapT = THREE.RepeatWrapping;
        return x;
      };
      mat.roughnessMap = mat.metalnessMap = paraTex(orm, 'rugosidade/metal');
      mat.metalness = 1;
      mat.emissiveMap = paraTex(em, 'emissão');
      mat.emissive = new THREE.Color(0xffffff);
    }
  }
}

// ---------- Geometria ----------

class Balde {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; this.arestas = []; this.elementos = new Set(); }

  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    g.userData.arestas = this.arestas;
    return g;
  }
}

function cantosDoCubo(a, b) {
  // Mesma ordem de vértices do BoxGeometry: canto superior esquerdo, superior direito, inferior esquerdo, inferior direito.
  const [x0, y0, z0] = a, [x1, y1, z1] = b;
  return [
    [[x1, y1, z1], [x1, y1, z0], [x1, y0, z1], [x1, y0, z0]],
    [[x0, y1, z0], [x0, y1, z1], [x0, y0, z0], [x0, y0, z1]],
    [[x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]],
    [[x0, y0, z1], [x1, y0, z1], [x0, y0, z0], [x1, y0, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x0, y0, z1], [x1, y0, z1]],
    [[x1, y1, z0], [x0, y1, z0], [x1, y0, z0], [x0, y0, z0]],
  ];
}

function uvDaCaixa(e) {
  const [w, h, d] = [0, 1, 2].map((i) => Math.floor(e.ate[i] - e.de[i] + 1e-7));
  const lista = [
    [[0, d], [d, h]], [[d + w, d], [d, h]], [[d + w, d], [-w, -d]], [[d + w * 2, 0], [-w, d]], [[d * 2 + w, d], [w, h]], [[d, d], [w, h]],
  ].map(([o, s]) => [[...o], [...s]]);
  if (e.espelhar) {
    for (const [o, s] of lista) { o[0] += s[0]; s[0] *= -1; }
    [lista[0], lista[1]] = [lista[1], lista[0]];
  }
  const m = 1 / 64;
  return lista.map(([o, s]) => {
    const uv = [o[0] + e.deslocUV[0], o[1] + e.deslocUV[1], o[0] + s[0] + e.deslocUV[0], o[1] + s[1] + e.deslocUV[1]];
    for (let i = 0; i < 2; i++) { const k = uv[i] > uv[i + 2] ? -m : m; uv[i] += k; uv[i + 2] -= k; }
    return uv;
  });
}

const fatorEscala = (g) => { g = Math.abs(g); if (g > 45) g = 90 - g; return 1 / Math.cos(g * G); };

// ---------- Animação ----------

class Canal {
  constructor(chaves, canal, sinais, molang) {
    this.canal = canal;
    this.chaves = chaves.map((k) => ({
      t: k.t, inter: k.inter ?? 'linear', easing: curva(k.easing, Array.isArray(k.args) ? k.args[0] : undefined),
      valores: k.pontos.map((p) => p.map((v) => molang.compilar(v))),
      be: [0, 1, 2].map((i) => [k.be?.[0]?.[i] ?? -0.1, (k.be?.[1]?.[i] ?? 0) * sinais[i]]),
      bd: [0, 1, 2].map((i) => [k.bd?.[0]?.[i] ?? 0.1, (k.bd?.[1]?.[i] ?? 0) * sinais[i]]),
    })).sort((a, b) => a.t - b.t);
    this.sinais = sinais;
    this.m = molang;
    this.saida = [0, 0, 0];
  }

  calc(k, eixo, ponto) {
    return this.m.avaliar(k.valores[Math.min(ponto, k.valores.length - 1)][eixo]) * this.sinais[eixo];
  }

  /** Posição na linha do tempo: índices das chaves vizinhas e fração entre elas. */
  amostrar(t, loop) {
    const ks = this.chaves, s = this.saida, eps = 1 / 1200;
    let lo = 0, hi = ks.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ks[m].t < t) lo = m + 1; else hi = m; }
    const ia = lo - 1, a = ks[ia], d = ks[lo];
    let fixa = null;
    if (a && Math.abs(a.t - t) < eps) fixa = a;
    else if (d && Math.abs(d.t - t) < eps) fixa = d;
    else if (a && (a.inter === 'step' || !d)) fixa = a;
    else if (!a) fixa = d;
    if (fixa) {
      const p = fixa.t > t || Math.abs(fixa.t - t) < eps ? 0 : fixa.valores.length - 1;
      for (let e = 0; e < 3; e++) s[e] = this.calc(fixa, e, p);
      return s;
    }
    let f = (t - a.t) / (d.t - a.t);
    if (d.easing || (a.inter === 'linear' && (d.inter === 'linear' || d.inter === 'step'))) {
      if (d.easing) f = d.easing(f);
      for (let e = 0; e < 3; e++) { const x = this.calc(a, e, 1); s[e] = x + (this.calc(d, e, 0) - x) * f; }
    } else if (a.inter === 'catmullrom' || d.inter === 'catmullrom') {
      let aa = ks[ia - 1], dd = ks[lo + 1];
      if (loop && ks.length >= 3) { aa ??= ks.at(-2); dd ??= ks[1]; }
      const usaA = aa && a.valores.length === 1, usaD = dd && d.valores.length === 1;
      for (let e = 0; e < 3; e++) {
        const p = [];
        if (usaA) p.push(this.calc(aa, e, 1));
        p.push(this.calc(a, e, 1), this.calc(d, e, 0));
        if (usaD) p.push(this.calc(dd, e, 0));
        s[e] = catmull(p, f + (usaA ? 1 : 0));
      }
    } else {
      const vao = d.t - a.t;
      for (let e = 0; e < 3; e++) {
        const y0 = this.calc(a, e, 1), y3 = this.calc(d, e, 0);
        const x1 = a.inter === 'bezier' ? THREE.MathUtils.clamp(a.bd[e][0], 0, vao) : 0;
        const x2 = vao + (d.inter === 'bezier' ? THREE.MathUtils.clamp(d.be[e][0], -vao, 0) : 0);
        const y1 = y0 + (a.inter === 'bezier' ? a.bd[e][1] : 0), y2 = y3 + (d.inter === 'bezier' ? d.be[e][1] : 0);
        let u0 = 0, u1 = 1, u = f;
        for (let i = 0; i < 24; i++) {
          const w = 1 - u, x = 3 * w * w * u * x1 + 3 * w * u * u * x2 + u * u * u * vao;
          if (x < t - a.t) u0 = u; else u1 = u;
          u = (u0 + u1) / 2;
        }
        const w = 1 - u;
        s[e] = w * w * w * y0 + 3 * w * w * u * y1 + 3 * w * u * u * y2 + u * u * u * y3;
      }
    }
    return s;
  }
}

function catmull(p, x) {
  const i = Math.min(Math.floor(x), p.length - 1), w = x - i, n = p.length;
  const p0 = p[i === 0 ? 0 : i - 1], p1 = p[i], p2 = p[Math.min(i + 1, n - 1)], p3 = p[Math.min(i + 2, n - 1)];
  const v0 = (p2 - p0) * 0.5, v1 = (p3 - p1) * 0.5, w2 = w * w, w3 = w * w2;
  return (2 * p1 - 2 * p2 + v0 + v1) * w3 + (-3 * p1 + 3 * p2 - 2 * v0 - v1) * w2 + v0 * w + p1;
}

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();

/** Clipe avaliado quadro a quadro, sem conversão para amostras: Molang e curvas ficam exatos. */
class ClipeBB {
  constructor(anim, rig) {
    this.nome = anim.nome;
    this.loopOriginal = anim.loop;
    this.eventos = anim.eventos.sort((a, b) => a.tempo - b.tempo);
    this.rig = rig;
    this.extras = anim.extras;
    this.trilhas = [];
    this.semAlvo = [];
    this.itens = [];
    this.peso = anim.peso ? rig.molang.compilar(anim.peso) : 1;
    const s = anim.sinal;
    let fim = 0;
    for (const an of anim.animadores) {
      const no = rig.porUuid.get(an.uuid) ?? rig.porNome.get(String(an.nome).toLowerCase());
      if (!no) { this.semAlvo.push(an.nome ?? an.uuid); continue; }
      const canais = {};
      for (const [c, chaves] of Object.entries(an.canais)) {
        canais[c] = new Canal(chaves, c, c === 'rotation' ? [s, s, 1] : c === 'position' ? [s, 1, 1] : [1, 1, 1], rig.molang);
        const tempos = canais[c].chaves.map((k) => k.t);
        fim = Math.max(fim, tempos.at(-1));
        this.trilhas.push({ alvo: no.name, no, canal: c, tempos });
      }
      this.itens.push({ no, canais, global: an.global, quat: an.quat });
    }
    for (const e of this.eventos) fim = Math.max(fim, e.tempo);
    this.duracao = anim.duracao || fim;
    this.tipo = 'procedural';
  }

  avaliar(t) {
    const { molang } = this.rig;
    molang.animTime = t;
    molang.vars.clear();
    const m = Math.max(0, molang.avaliar(this.peso)), loop = this.loopOriginal === 'loop';
    for (const { no, canais, global, quat } of this.itens) {
      const r = no.userData.repouso;
      if (canais.rotation) {
        no.rotation.copy(r.rot);
        if (quat) {
          this.rotacaoQuat(no, canais.rotation, t, r, m);
        } else {
          const v = canais.rotation.amostrar(t, loop);
          no.rotation.set(r.rot.x + v[0] * G * m, r.rot.y + v[1] * G * m, r.rot.z + v[2] * G * m, 'ZYX');
        }
        if (global) no.quaternion.premultiply(this.rig.quatModelo(no.parent, q1).invert());
      }
      if (canais.position) {
        const v = canais.position.amostrar(t, loop);
        no.position.set(r.pos.x + v[0] * m, r.pos.y + v[1] * m, r.pos.z + v[2] * m);
      }
      if (canais.scale) {
        const v = canais.scale.amostrar(t, loop);
        no.scale.set((1 + (v[0] - 1) * m) || 1e-5, (1 + (v[1] - 1) * m) || 1e-5, (1 + (v[2] - 1) * m) || 1e-5);
      }
    }
    this.rig.resolverIK(this);
  }

  rotacaoQuat(no, canal, t, r, m) {
    const ks = canal.chaves;
    let i = ks.findIndex((k) => k.t >= t);
    if (i < 0) i = ks.length;
    const a = ks[i - 1] ?? ks[i], d = ks[i] ?? a;
    const quat = (k, p, q) => q.setFromEuler(r.rot).multiply(q2.setFromEuler(e1.set(canal.calc(k, 0, p) * G, canal.calc(k, 1, p) * G, canal.calc(k, 2, p) * G, 'ZYX')));
    const qa = quat(a, 1, new THREE.Quaternion()), qd = quat(d, 0, new THREE.Quaternion());
    const f = a === d || a.inter === 'step' ? 0 : (t - a.t) / (d.t - a.t);
    no.quaternion.setFromEuler(r.rot).slerp(qa.slerp(qd, f), Math.min(1, m));
  }
}

class Rig {
  constructor(raiz) {
    this.raiz = raiz;
    this.molang = new Molang();
    this.porUuid = new Map();
    this.porNome = new Map();
    this.nos = [];
    this.ik = [];
  }

  registrar(no, uuid, nome) {
    no.userData.repouso = { pos: no.position.clone(), rot: no.rotation.clone(), esc: no.scale.clone() };
    this.nos.push(no);
    if (uuid) this.porUuid.set(uuid, no);
    const k = String(nome).toLowerCase();
    if (!this.porNome.has(k)) this.porNome.set(k, no);
  }

  repouso() {
    for (const n of this.nos) { const r = n.userData.repouso; n.position.copy(r.pos); n.rotation.copy(r.rot); n.scale.copy(r.esc); }
  }

  quatModelo(no, q) {
    no.updateWorldMatrix(true, false);
    no.getWorldQuaternion(q);
    return q.premultiply(this.raiz.getWorldQuaternion(new THREE.Quaternion()).invert());
  }

  resolverIK(clipe) {
    for (const ik of this.ik) {
      if (clipe.itens.some((i) => i.no === ik.no && i.canais.position)) resolverCadeia(ik, this);
    }
  }
}

function resolverCadeia({ no, alvo, fonte, polo, travar }, rig) {
  const pos = (n) => { n.updateWorldMatrix(true, false); return rig.raiz.worldToLocal(n.getWorldPosition(new THREE.Vector3())); };
  const local = (n, p) => n.parent.worldToLocal(rig.raiz.localToWorld(p.clone())).sub(n.position).normalize();
  let ossos = [];
  for (let n = alvo; n && n !== fonte.no; n = n.parent) { if (n === rig.raiz) return; ossos.push(n); }
  if (fonte.incluir) ossos.push(fonte.no);
  ossos.reverse();
  const destino = pos(no);
  const quatAlvo = travar ? alvo.getWorldQuaternion(new THREE.Quaternion()) : null;
  for (const o of ossos) if (o.userData.repouso) o.rotation.copy(o.userData.repouso.rot);
  ossos = ossos.filter((o, i) => i === ossos.length - 1 || pos(o).distanceTo(pos(ossos[i + 1])) > 1e-4);
  if (ossos.length < 2) return;
  const pontos = ossos.map(pos);
  const dirs = ossos.slice(0, -1).map((o, i) => local(o, pontos[i + 1]));
  fabrik(pontos, destino, polo && pos(polo).add(new THREE.Vector3(0.0017, 0, 0.0017)));
  dirs.forEach((d, i) => {
    ossos[i].updateWorldMatrix(true, false);
    ossos[i].quaternion.premultiply(q1.setFromUnitVectors(d, local(ossos[i], pontos[i + 1])));
    ossos[i].updateWorldMatrix(false, false);
  });
  if (quatAlvo) alvo.quaternion.copy(quatAlvo).premultiply(alvo.parent.getWorldQuaternion(q1).invert());
}

function fabrik(p, alvo, polo) {
  const n = p.length, base = p[0].clone(), dist = p.slice(0, -1).map((a, i) => a.distanceTo(p[i + 1]));
  const total = dist.reduce((a, b) => a + b, 0), longe = base.distanceTo(alvo);
  const mover = (de, para, d) => para.sub(de).multiplyScalar(d / (para.length() || 1e-4)).add(de);
  if (longe > total) {
    for (let i = 0; i < n - 1; i++) p[i + 1].copy(mover(p[i], alvo.clone(), dist[i]));
    return;
  }
  const eixo = alvo.clone().sub(base).normalize();
  const perp = (v) => { const d = v.clone().sub(base); return d.sub(eixo.clone().multiplyScalar(d.dot(eixo))); };
  if (polo && n > 2 && Math.max(...p.slice(1, -1).map((x) => perp(x).length())) <= total * 0.05) {
    const dobra = perp(polo);
    if (dobra.lengthSq() > 1e-8) { dobra.normalize(); for (let i = 1; i < n - 1; i++) p[i].addScaledVector(dobra, Math.min(dist[i - 1], dist[i]) * 0.25); }
  }
  for (let k = 0; k < 100 && alvo.distanceTo(p[n - 1]) > 0.001; k++) {
    p[n - 1].copy(alvo);
    for (let i = n - 2; i >= 0; i--) mover(p[i + 1], p[i], dist[i]);
    p[0].copy(base);
    for (let i = 0; i < n - 1; i++) mover(p[i], p[i + 1], dist[i]);
  }
  if (polo && n > 2) {
    const a = perp(p[(n - 1) >> 1]).normalize(), b = perp(polo).normalize();
    if (a.lengthSq() > 1e-4 && b.lengthSq() > 1e-4) {
      const q = new THREE.Quaternion().setFromUnitVectors(a, b);
      for (let i = 1; i < n - 1; i++) p[i].sub(base).applyQuaternion(q).add(base);
    }
  }
}

// ---------- Montagem ----------

const ordenarQuad = (vs, pos) => {
  // Mesma regra do Blockbench para descobrir o contorno de um quadrilátero gravado fora de ordem.
  const teste = (b1, b2, topo, x) => {
    const [a, b, t, c] = [b1, b2, topo, x].map((k) => new THREE.Vector3().fromArray(pos[k]));
    const n = new THREE.Line3(a, b).closestPointToPoint(t, false, new THREE.Vector3()).sub(t);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n, b).distanceToPoint(c) > 0;
  };
  if (teste(vs[1], vs[2], vs[0], vs[3])) return [vs[2], vs[0], vs[1], vs[3]];
  if (teste(vs[0], vs[1], vs[2], vs[3])) return [vs[0], vs[2], vs[1], vs[3]];
  return vs;
};

async function montar(proj, { conjunto, item, faltando }) {
  const raiz = new THREE.Group();
  raiz.name = proj.nome;
  raiz.scale.setScalar(UNIDADE);
  const rig = new Rig(raiz);
  await prepararTexturas(proj, conjunto, item, faltando);

  const unica = TEXTURA_UNICA.has(proj.formato);
  const cor = proj.texturas.filter((t) => t.canal === 'color');
  const brilhos = new Map();
  for (const t of cor) {
    const m = /^(.*)_(glowmask|glow|emissive|e)(\.\w+)?$/i.exec(t.nome);
    const dono = m && cor.find((o) => o !== t && o.nome.replace(/\.\w+$/, '') === m[1]);
    if (dono) brilhos.set(dono, t);
  }
  const comuns = cor.filter((t) => ![...brilhos.values()].includes(t));
  const padrao = comuns.find((t) => t.padrao) ?? comuns[0] ?? null;
  const materiais = new Map();
  const animadas = [];

  const materialDe = (t, corEl) => {
    const chave = t ?? (proj.texturas.length || proj.formato === 'bedrock' ? 'vazio' : `cor${corEl % CORES.length}`);
    if (!materiais.has(chave)) {
      const m = criarMaterial(t?.tex, { nome: t?.nome ?? 'sem textura', alfa: t?.alfa, lados: t?.lados, modo: t?.modo, translucida: t?.translucida, formato: proj.formato,
        cor: t || chave === 'vazio' ? 0xc9c4bb : CORES[corEl % CORES.length] });
      if (t) {
        aplicarPBR(m, proj, t);
        const b = brilhos.get(t);
        if (b?.tex && m.isMeshStandardMaterial) ligarBrilho(m, b.tex);
      }
      m.userData.semTextura = !t?.tex;
      m.userData.pixel = true;
      materiais.set(chave, m);
    }
    return materiais.get(chave);
  };
  const texturaDaFace = (face) => {
    if (unica) return padrao;
    const i = face.texture;
    if (i === undefined || i === false || i === null) return proj.texturas.length === 1 ? padrao : null;
    return proj.texturas[i] ?? proj.texturas.find((t) => t.chave === i || t.id === String(i)) ?? null;
  };
  const resolucao = (t) => (t && UV_POR_TEXTURA.has(proj.formato) ? [t.uv[0] || proj.resolucao[0], t.uv[1] || proj.resolucao[1]] : proj.resolucao);

  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let cubos = 0, livres = 0, donoIcones = null;
  const skins = [], placas = [];

  const baldes = (dono) => (dono.userData.baldes ??= new Map());
  const balde = (dono, mat, visivel, nome) => {
    const k = `${mat.uuid}|${visivel}`;
    const mapa = baldes(dono);
    if (!mapa.has(k)) mapa.set(k, Object.assign(new Balde(), { mat, visivel }));
    const b = mapa.get(k);
    b.elementos.add(nome);
    return b;
  };

  const cubo = (e, dono, origemPai) => {
    cubos++;
    const a = [], b = [];
    for (let i = 0; i < 3; i++) {
      const meio = (e.ate[i] - e.de[i]) / 2, c = e.de[i] + meio, r = (meio + e.inflar) * e.esticar[i];
      a[i] = c - r - e.origem[i]; b[i] = c + r - e.origem[i];
      if (a[i] === b[i]) b[i] += 0.001;
    }
    m4.makeRotationFromEuler(new THREE.Euler(...e.rotacao.map((x) => x * G), 'ZYX'));
    if (e.reescalar) { const [x, y, z] = e.rotacao.map(fatorEscala); m4.scale(v.set(y * z, x * z, x * y)); }
    m4.setPosition(e.origem[0] - origemPai[0], e.origem[1] - origemPai[1], e.origem[2] - origemPai[2]);
    nm.getNormalMatrix(m4);
    const cantos = cantosDoCubo(a, b);
    const caixa = e.caixaUV ? uvDaCaixa(e) : null;
    FACES.forEach((nome, f) => {
      const face = e.faces[nome];
      if (!face || face.texture === null) return;
      const t = texturaDaFace(face);
      const bd = balde(dono, materialDe(t, e.cor), e.visivel, e.nome);
      const uv = caixa ? caixa[f] : face.uv ?? [0, 0, 0, 0];
      const [rw, rh] = resolucao(t), q = t?.quadros ?? 1;
      let quad = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[0], uv[3]], [uv[2], uv[3]]];
      for (let r = +face.rotation || 0; r > 0; r -= 90) quad = [quad[2], quad[0], quad[3], quad[1]];
      const i0 = bd.p.length / 3;
      v.fromArray(NORMAIS[f]).applyMatrix3(nm).normalize();
      const n = [v.x, v.y, v.z];
      cantos[f].forEach((c, k) => {
        v.fromArray(c).applyMatrix4(m4);
        bd.p.push(v.x, v.y, v.z); bd.n.push(...n);
        bd.uv.push(quad[k][0] / rw, 1 - quad[k][1] / rh / q);
      });
      bd.i.push(i0, i0 + 2, i0 + 1, i0 + 2, i0 + 3, i0 + 1);
      bd.arestas.push(i0, i0 + 1, i0 + 1, i0 + 3, i0 + 3, i0 + 2, i0 + 2, i0);
    });
  };

  const malha = (e, dono, origemPai, armature) => {
    livres++;
    m4.makeRotationFromEuler(new THREE.Euler(...e.rotacao.map((x) => x * G), 'ZYX'));
    m4.setPosition(e.origem[0] - origemPai[0], e.origem[1] - origemPai[1], e.origem[2] - origemPai[2]);
    nm.getNormalMatrix(m4);
    const normalFace = (vs) => {
      const [a, b, c] = vs.slice(0, 3).map((k) => new THREE.Vector3().fromArray(e.vertices[k]));
      return b.sub(a).cross(c.sub(a)).normalize();
    };
    const lista = Object.values(e.faces).filter((f) => f.vertices.length > 2 && f.vertices.every((k) => e.vertices[k]))
      .map((f) => ({ f, vs: f.vertices.length === 4 && !f.ordenada ? ordenarQuad(f.vertices, e.vertices) : f.vertices }));
    const suaves = {};
    if (e.suave) {
      for (const { vs } of lista) { const n = normalFace(vs); for (const k of vs) (suaves[k] ??= new THREE.Vector3()).add(n); }
      Object.values(suaves).forEach((n) => n.normalize());
    }
    const proprio = armature ? new Map() : null;
    for (const { f, vs } of lista) {
      if (f.texture === null) continue;
      const t = texturaDaFace(f), mat = materialDe(t, e.cor);
      let bd;
      if (proprio) { bd = proprio.get(mat) ?? Object.assign(new Balde(), { mat, chaves: [] }); proprio.set(mat, bd); } else bd = balde(dono, mat, e.visivel, e.nome);
      const [rw, rh] = resolucao(t), q = t?.quadros ?? 1, i0 = bd.p.length / 3, nf = normalFace(vs);
      for (const k of vs) {
        v.fromArray(e.vertices[k]).applyMatrix4(m4); bd.p.push(v.x, v.y, v.z);
        v.copy(e.suave ? suaves[k] : nf).applyMatrix3(nm).normalize(); bd.n.push(v.x, v.y, v.z);
        const uv = f.uv?.[k] ?? [0, 0];
        bd.uv.push(uv[0] / rw, 1 - uv[1] / rh / q);
        bd.chaves?.push(k);
      }
      for (let i = 1; i < vs.length - 1; i++) bd.i.push(i0, i0 + i, i0 + i + 1);
      vs.forEach((_, i) => bd.arestas.push(i0 + i, i0 + ((i + 1) % vs.length)));
    }
    if (proprio) for (const bd of proprio.values()) skins.push({ e, bd, dono, armature });
  };

  /** Figura extrudada a partir dos pixels da textura (texture mesh). */
  const recorte = (e, dono, origemPai) => {
    const t = proj.texturas.find((x) => x.chave === e.textura || x.nome === e.nomeTextura || x.nome.replace(/\.\w+$/, '') === e.nomeTextura) ?? padrao, im = t?.tex?.image;
    if (!im?.width || im.width * im.height > 512 * 512) { proj.avisos.push(`A textura de "${e.nome}" não foi encontrada ou é grande demais para virar malha.`); return; }
    const bd = balde(dono, materialDe(t, e.cor), e.visivel, e.nome), [uw, uh] = resolucao(t), px = lerPixels(im).data, w = im.width, a = Math.round(im.height / t.quadros), sx = uw / w, sz = uh / a;
    m4.makeRotationFromEuler(new THREE.Euler(...e.rotacao.map((x) => x * G), 'ZYX')).scale(v.set(...e.escala));
    m4.setPosition(e.origem[0] - origemPai[0], e.origem[1] - origemPai[1], e.origem[2] - origemPai[2]);
    nm.getNormalMatrix(m4);
    const quad = (cantos, n, uvs) => {
      const i0 = bd.p.length / 3;
      cantos.forEach((c, k) => {
        v.set(c[0] + e.pivo[0], c[1] + e.pivo[1], c[2] + e.pivo[2]).applyMatrix4(m4); bd.p.push(v.x, v.y, v.z);
        v.set(...n).applyMatrix3(nm).normalize(); bd.n.push(v.x, v.y, v.z);
        bd.uv.push(uvs[k][0], uvs[k][1]);
      });
      bd.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      bd.arestas.push(i0, i0 + 1, i0 + 1, i0 + 2, i0 + 2, i0 + 3, i0 + 3, i0);
    };
    const v2 = 1 - 1 / t.quadros, uv = [[1, 1], [1, v2], [0, v2], [0, 1]], base = [[-uw, 0, 0], [-uw, 0, uh], [0, 0, uh], [0, 0, 0]];
    quad(base, [0, 1, 0], uv);
    quad(base.map(([x, , z]) => [x, -1, z]).reverse(), [0, -1, 0], [...uv].reverse());
    const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < a && px[(y * w + x) * 4 + 3] > 140;
    for (let y = 0; y < a; y++) for (let x = 0; x < w; x++) {
      if (!cheio(x, y)) continue;
      const u = [(x + 0.5) / w, 1 - (y + 0.5) / im.height], us = [u, u, u, u], x0 = -x * sx, x1 = -(x + 1) * sx, z0 = y * sz, z1 = (y + 1) * sz;
      if (!cheio(x - 1, y)) quad([[x0, 0, z0], [x0, 0, z1], [x0, -1, z1], [x0, -1, z0]], [1, 0, 0], us);
      if (!cheio(x + 1, y)) quad([[x1, 0, z1], [x1, 0, z0], [x1, -1, z0], [x1, -1, z1]], [-1, 0, 0], us);
      if (!cheio(x, y - 1)) quad([[x1, 0, z0], [x0, 0, z0], [x0, -1, z0], [x1, -1, z0]], [0, 0, -1], us);
      if (!cheio(x, y + 1)) quad([[x0, 0, z1], [x1, 0, z1], [x1, -1, z1], [x0, -1, z1]], [0, 0, 1], us);
    }
  };

  /** Plano que sempre olha para a câmera. */
  const placa = (e, dono, origemPai) => {
    const f = e.face, t = texturaDaFace(f), [rw, rh] = resolucao(t), q = t?.quadros ?? 1, uv = f.uv ?? [0, 0, rw, rh], [w, a] = e.tamanho.map((x) => x / 2), [ox, oy] = e.desloc;
    let quad = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[0], uv[3]], [uv[2], uv[3]]];
    for (let r = +f.rotation || 0; r > 0; r -= 90) quad = [quad[2], quad[0], quad[3], quad[1]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([ox - w, oy + a, 0, ox + w, oy + a, 0, ox - w, oy - a, 0, ox + w, oy - a, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(quad.flatMap(([x, y]) => [x / rw, 1 - y / rh / q]), 2));
    g.setIndex([0, 2, 1, 2, 3, 1]);
    g.userData.arestas = [0, 1, 1, 3, 3, 2, 2, 0];
    const m = new THREE.Mesh(g, materialDe(t, e.cor));
    m.name = e.nome; m.visible = e.visivel; m.castShadow = m.receiveShadow = true;
    m.position.set(...e.origem.map((x, i) => x - origemPai[i]));
    dono.add(m);
    placas.push({ m, modo: e.modo });
  };

  /** Tubo ao longo de curvas de Bézier (spline). */
  const tubo = (e, dono, origemPai) => {
    if (e.soCaminho) return;
    const t = texturaDaFace({ texture: e.textura }), bd = balde(dono, materialDe(t, e.cor), e.visivel, e.nome);
    m4.makeRotationFromEuler(new THREE.Euler(...e.rotacao.map((x) => x * G), 'ZYX'));
    m4.setPosition(e.origem[0] - origemPai[0], e.origem[1] - origemPai[1], e.origem[2] - origemPai[2]);
    nm.getNormalMatrix(m4);
    const V = (k) => new THREE.Vector3().fromArray(e.vertices[k] ?? [0, 0, 0]), aneis = [];
    let fimAnterior = null, normal = null, anterior = null, total = 0;
    for (const c of Object.values(e.curvas)) {
      const h1 = e.handles[c.start_handle], h2 = e.handles[c.end_handle];
      if (!h1 || !h2) continue;
      const b = new THREE.CubicBezierCurve3(V(c.start), V(c.start_ctrl), V(c.end_ctrl), V(c.end)), liga = fimAnterior === null || fimAnterior === h1.joint;
      if (!liga) normal = null;
      for (let i = 0; i <= e.passos; i++) {
        const f = i / e.passos, ponto = b.getPoint(f), tg = b.getTangent(f);
        if (!normal) normal = new THREE.Vector3(0, 1, 0).addScaledVector(tg, -tg.y).lengthSq() > 1e-4 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        normal = normal.clone().addScaledVector(tg, -normal.dot(tg)).normalize();
        if (anterior && liga) total += anterior.distanceTo(ponto);
        anterior = ponto;
        if (i === 0 && liga && aneis.length) continue; // junta com o fim da curva anterior
        aneis.push({ ponto, tg, n: normal.clone().applyAxisAngle(tg, THREE.MathUtils.lerp(h1.tilt ?? 0, h2.tilt ?? 0, f) * G), r: THREE.MathUtils.lerp(h1.size ?? 1, h2.size ?? 1, f) * e.raio, liga: i > 0 || (liga && aneis.length > 0), d: total, f });
      }
      fimAnterior = h2.joint;
    }
    if (aneis.length < 2) return;
    const pt = (a, k) => { const g = (k / e.anel) * Math.PI * 2, bi = new THREE.Vector3().crossVectors(a.tg, a.n), nn = a.n.clone().multiplyScalar(-Math.cos(g)).addScaledVector(bi, Math.sin(g)); return [a.ponto.clone().addScaledVector(nn, a.r), nn]; };
    const u = (a, i) => (e.uvModo === 'uniform' ? i / (aneis.length - 1) : e.uvModo === 'per_segment' ? a.f : a.d / (total || 1));
    for (let i = 1; i < aneis.length; i++) {
      if (!aneis[i].liga) continue;
      for (let k = 0; k < e.anel; k++) {
        const c = [[aneis[i - 1], k, i - 1], [aneis[i], k, i], [aneis[i], k + 1, i], [aneis[i - 1], k + 1, i - 1]].map(([a, kk, ii]) => [...pt(a, kk), u(a, ii), kk / e.anel]), i0 = bd.p.length / 3;
        const nf = c[1][0].clone().sub(c[0][0]).cross(c[2][0].clone().sub(c[0][0])).normalize();
        for (const [p, n, uu, vv] of c) { v.copy(p).applyMatrix4(m4); bd.p.push(v.x, v.y, v.z); v.copy(e.suave ? n : nf).applyMatrix3(nm).normalize(); bd.n.push(v.x, v.y, v.z); bd.uv.push(uu, vv); }
        bd.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
        bd.arestas.push(i0, i0 + 1, i0 + 1, i0 + 2);
      }
    }
  };

  const icone = (e) => {
    const t = proj.texturas[e.textura];
    const mat = materialDe(t, 0);
    const im = t?.tex?.image;
    if (!donoIcones) { donoIcones = new THREE.Group(); donoIcones.name = 'item'; donoIcones.position.set(-8, 0, -8); raiz.add(donoIcones); }
    const bd = balde(donoIcones, mat, true, e.nome);
    const quad = (cantos, n, uvs) => {
      const i0 = bd.p.length / 3;
      cantos.forEach((c, k) => { bd.p.push(...c); bd.n.push(...n); bd.uv.push(...uvs[k]); });
      bd.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      bd.arestas.push(i0, i0 + 1, i0 + 1, i0 + 2, i0 + 2, i0 + 3, i0 + 3, i0);
    };
    const z0 = 7.5 - e.nivel * 0.01, z1 = 8.5 + e.nivel * 0.01;
    const q = t?.quadros ?? 1, topo = 1, baixo = 1 - 1 / q;
    quad([[0, 0, z1], [16, 0, z1], [16, 16, z1], [0, 16, z1]], [0, 0, 1], [[0, baixo], [1, baixo], [1, topo], [0, topo]]);
    quad([[16, 0, z0], [0, 0, z0], [0, 16, z0], [16, 16, z0]], [0, 0, -1], [[1, baixo], [0, baixo], [0, topo], [1, topo]]);
    if (!im || im.width > 256) return;
    // Bordas: uma parede por transição entre pixel visível e transparente, como o jogo faz.
    const px = lerPixels(im), w = im.width, h = Math.round(im.height / q), s = 16 / w, sy = 16 / h;
    const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px.data[(y * w + x) * 4 + 3] > 12;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!cheio(x, y)) continue;
      const u = [(x + 0.5) / w, 1 - (y + 0.5) / im.height], uvs = [u, u, u, u];
      const x0 = x * s, x1 = x0 + s, y1 = 16 - y * sy, y0 = y1 - sy;
      if (!cheio(x - 1, y)) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uvs);
      if (!cheio(x + 1, y)) quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uvs);
      if (!cheio(x, y - 1)) quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], uvs);
      if (!cheio(x, y + 1)) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], uvs);
    }
  };

  const andar = (lista, dono, origemPai, armature) => {
    for (const n of lista) {
      if (n.tipo === 'cube') cubo(n, dono, origemPai);
      else if (n.tipo === 'mesh') malha(n, dono, origemPai, armature);
      else if (n.tipo === 'icone') icone(n);
      else if (n.tipo === 'texture_mesh') recorte(n, dono, origemPai);
      else if (n.tipo === 'billboard') placa(n, dono, origemPai);
      else if (n.tipo === 'spline') tubo(n, dono, origemPai);
      else if (n.tipo === 'grupo') {
        const o = n.estatico ? new THREE.Group() : new THREE.Bone();
        o.name = n.nome;
        o.rotation.set(...n.rotacao.map((x) => x * G), 'ZYX');
        if (n.ossoArmature) o.position.fromArray(n.origem);
        else o.position.set(...n.origem.map((x, i) => x - origemPai[i]));
        dono.add(o);
        rig.registrar(o, n.uuid, n.nome);
        rig.molang.pivos.set(n.nome.toLowerCase(), n.origem);
        o.userData.pesos = n.pesos;
        andar(n.filhos, o, n.ossoArmature ? [0, 0, 0] : n.origem, n.armature ? o : armature);
      } else {
        const o = new THREE.Object3D();
        o.name = n.nome;
        o.userData.marcador = n.tipo;
        o.position.set(...n.origem.map((x, i) => x - origemPai[i]));
        o.rotation.set(...n.rotacao.map((x) => x * G), 'ZYX');
        dono.add(o);
        rig.registrar(o, n.uuid, n.nome);
        if (n.ik) rig.ik.push({ no: o, def: n.ik });
      }
    }
  };
  andar(proj.arvore, raiz, proj.centrar ? [8, 0, 8] : [0, 0, 0], null);

  const fechar = (dono) => {
    for (const bd of dono.userData.baldes?.values() ?? []) {
      const m = new THREE.Mesh(bd.geometria(), bd.mat);
      m.name = dono === raiz ? [...bd.elementos][0] : dono.name;
      m.userData.elementos = bd.elementos.size;
      m.visible = bd.visivel;
      m.castShadow = m.receiveShadow = true;
      dono.add(m);
    }
    delete dono.userData.baldes;
  };
  const donos = [];
  raiz.traverse((o) => { if (o.userData.baldes) donos.push(o); });
  donos.forEach(fechar);

  raiz.updateMatrixWorld(true);
  for (const { e, bd, dono, armature } of skins) {
    const ossos = [];
    armature.traverse((o) => { if (o.userData.pesos) ossos.push(o); });
    const si = [], sw = [];
    for (const k of bd.chaves) {
      const ps = ossos.map((o, i) => [i, o.userData.pesos[`${e.uuid.slice(0, 6)}:${k}`] ?? o.userData.pesos[k] ?? 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const soma = ps.reduce((a, x) => a + x[1], 0);
      for (let i = 0; i < 4; i++) { si.push(ps[i]?.[0] ?? 0); sw.push(soma ? (ps[i]?.[1] ?? 0) / soma : 0); }
    }
    const g = bd.geometria();
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const m = ossos.length ? new THREE.SkinnedMesh(g, bd.mat) : new THREE.Mesh(g, bd.mat);
    m.name = e.nome; m.visible = e.visivel; m.castShadow = m.receiveShadow = true;
    dono.add(m);
    if (ossos.length) { m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(ossos), m.matrixWorld); }
  }

  rig.ik = rig.ik.map(({ no, def }) => {
    const alvo = rig.porUuid.get(def.alvo);
    const fonte = def.fonte ? { no: rig.porUuid.get(def.fonte), incluir: true } : { no: no.parent, incluir: false };
    return alvo && fonte.no ? { no, alvo, fonte, polo: rig.porUuid.get(def.polo), travar: def.travar } : null;
  }).filter(Boolean);

  for (const t of proj.texturas) {
    if (!t.tex || t.quadros < 2) continue;
    const ordem = typeof t.ordem === 'string' && /\d/.test(t.ordem) ? t.ordem.trim().split(/[\s,]+/).map(Number) : null;
    const seq = ordem ?? [...Array(t.quadros).keys()];
    if (t.ordem === 'backwards') seq.reverse();
    if (t.ordem === 'back_and_forth') seq.push(...seq.slice(1, -1).reverse());
    animadas.push({ tex: t.tex, seq, quadros: t.quadros, passo: Math.max(1, t.tempoQuadro) / 20 });
  }

  const asset = {
    nome: proj.nome, raiz, rig, molang: rig.molang, avisos: proj.avisos, variantes: proj.variantes, estilo: 'pixel',
    unidade: 'blocos', info: proj.info, clipes: proj.animacoes.map((a) => new ClipeBB(a, rig)),
    contagem: { ...(cubos ? { Cubos: cubos } : {}), ...(livres ? { 'Malhas livres': livres } : {}) },
    repouso: () => rig.repouso(),
    display: proj.display,
    placas,
    texturasDisponiveis: unica && comuns.length > 1 ? comuns.filter((t) => t.tex) : [],
    escolherTextura(t) { const m = materiais.get(padrao); m.map = t.tex; m.needsUpdate = true; },
    aoAtualizar: animadas.length ? (t) => { for (const a of animadas) a.tex.offset.y = -a.seq[Math.floor(t / a.passo) % a.seq.length] / a.quadros; } : null,
  };
  return asset;
}

export const abrirBbmodel = (json, ctx) => montar(lerBbmodel(json, semExtensao(ctx.item.nome)), ctx);
export const abrirBedrock = (json, ctx) => montar(lerBedrock(json, semExtensao(ctx.item.nome), ctx.variante), ctx);
export const abrirJava = async (json, ctx) => montar(await lerJava(json, semExtensao(ctx.item.nome), ctx.conjunto, ctx.item), ctx);
export const clipesBedrock = (json, rig) => lerAnimacoesBedrock(json).map((a) => new ClipeBB(a, rig));
export const quantosOssosBatem = (json, rig) => {
  const nomes = new Set(lerAnimacoesBedrock(json).flatMap((a) => a.animadores.map((x) => String(x.nome).toLowerCase())));
  return [...nomes].filter((n) => rig.porNome.has(n)).length / (nomes.size || 1);
};
