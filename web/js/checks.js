// Verificação de saúde do modelo: problemas que costumam quebrar em jogo.
import * as THREE from 'three';
import { malhas } from './shading.js';
import { original } from './skeleton.js';

const n = (x) => x.toLocaleString('pt-BR');
const qtd = (x, um, muitos) => `${n(x)} ${x === 1 ? um : muitos}`;
const lista = (a, max = 8) => a.slice(0, max).join(', ') + (a.length > max ? ` e mais ${n(a.length - max)}` : '');

export function medirModelo(asset, viewer) {
  const r = { triangulos: 0, vertices: 0, malhas: 0, materiais: new Set(), texturas: new Set(), ossos: 0, morphs: 0, maxOssosPorVertice: 0, pontos: 0 };
  const vistas = new Set();
  asset.raiz.traverse((o) => {
    if (o.isBone && original(o) === o) r.ossos++;
    if (o.isPoints) r.pontos += o.geometry.attributes.position.count;
  });
  for (const o of malhas(asset.raiz)) {
    const g = o.geometry;
    r.malhas++;
    r.triangulos += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
    if (!vistas.has(g.attributes.position)) { vistas.add(g.attributes.position); r.vertices += g.attributes.position?.count ?? 0; }
    r.morphs += o.morphTargetInfluences?.length ?? 0;
    for (const m of [o.userData.matOriginal ?? o.material].flat()) { r.materiais.add(m); for (const v of Object.values(m)) if (v?.isTexture) r.texturas.add(v); }
  }
  r.tamanho = viewer.medir().getSize(new THREE.Vector3());
  return r;
}

export function verificar(asset, medidas) {
  const itens = [];
  const por = (nivel, titulo, detalhe, extra) => itens.push({ nivel, titulo, detalhe, ...extra });
  const ms = malhas(asset.raiz);

  // Pesos
  let semPeso = 0, somaErrada = 0, indiceFora = 0, skin = 0, valorRuim = 0;
  const usados = new Set(), nosEsqueleto = new Set(), malhasSemPeso = [];
  const contados = new Set();
  for (const o of ms) {
    if (!o.isSkinnedMesh) continue;
    o.skeleton.bones.forEach((b) => b && nosEsqueleto.add(original(b)));
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    if (!si || !sw || contados.has(sw)) continue;
    contados.add(sw);
    let aqui = 0;
    for (let i = 0; i < sw.count; i++) {
      skin++;
      let s = 0, qtd = 0;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (!Number.isFinite(w)) valorRuim++;
        if (w > 0) { qtd++; const b = o.skeleton.bones[si.getComponent(i, k)]; if (b) usados.add(original(b)); else indiceFora++; }
        s += w;
      }
      medidas.maxOssosPorVertice = Math.max(medidas.maxOssosPorVertice, qtd);
      if (s < 1e-4) { semPeso++; aqui++; } else if (Math.abs(s - 1) > 0.02) somaErrada++;
    }
    if (aqui) malhasSemPeso.push(o.name || 'malha');
  }
  if (semPeso) por('erro', qtd(semPeso, 'vértice sem osso', 'vértices sem osso'), `Eles ficam parados enquanto o resto se move. Malhas: ${lista(malhasSemPeso)}.`, { acao: 'pesos' });
  if (indiceFora) por('erro', qtd(indiceFora, 'peso aponta para um osso inexistente', 'pesos apontam para ossos inexistentes'), 'O esqueleto e a malha não combinam.');
  if (valorRuim) por('erro', 'Pesos com valor inválido', `${n(valorRuim)} pesos não são números.`);
  if (somaErrada) por('aviso', qtd(somaErrada, 'vértice com pesos que não somam 1', 'vértices com pesos que não somam 1'), 'Podem deformar além ou aquém do esperado. Normalize os pesos antes de exportar.', { acao: 'pesos' });
  if (skin && !semPeso && !indiceFora && !valorRuim && !somaErrada) por('ok', 'Pesos dos ossos corretos', `${n(skin)} vértices ligados ao esqueleto, até ${medidas.maxOssosPorVertice} ossos por vértice.`);

  // Ossos
  const ossos = []; asset.raiz.traverse((o) => { if (o.isBone && original(o) === o) ossos.push(o); });
  const nomes = new Map(); ossos.forEach((o) => nomes.set(o.name, (nomes.get(o.name) ?? 0) + 1));
  const repetidos = [...nomes].filter(([k, q]) => q > 1 && !/^end ?site$/i.test(k)).map(([k]) => k || '(sem nome)');
  if (repetidos.length) por('aviso', 'Ossos com o mesmo nome', `${lista(repetidos)}. Animações ligadas por nome podem mover o osso errado.`);
  const escala = ossos.filter((o) => { const s = (o.userData.repouso?.esc ?? o.scale); return s.x < 0 || s.y < 0 || s.z < 0 || Math.max(Math.abs(s.x - s.y), Math.abs(s.x - s.z)) > 0.01 * Math.abs(s.x); });
  if (escala.length) por('aviso', 'Ossos com escala negativa ou desigual em repouso', `${lista(escala.map((o) => o.name))}. Motores de jogo costumam distorcer esses casos.`);
  if (skin) {
    const ociosos = [...nosEsqueleto].filter((b) => !usados.has(b) && !b.children.some((c) => c.isBone));
    if (ociosos.length) por('info', qtd(ociosos.length, 'osso de ponta sem influência', 'ossos de ponta sem influência'), `${lista(ociosos.map((o) => o.name))}. Normal em pontas e encaixes de arma; aparecem em lilás no esqueleto.`);
  }

  // Animações
  const quebradas = asset.clipes.filter((c) => c.invalida);
  if (quebradas.length) por('erro', 'Animações com valores inválidos', lista(quebradas.map((c) => c.nome)));
  const alvosPerdidos = new Map();
  for (const c of asset.clipes) for (const a of c.semAlvo) alvosPerdidos.set(a, (alvosPerdidos.get(a) ?? 0) + 1);
  if (alvosPerdidos.size) por('aviso', `Animações movem ${qtd(alvosPerdidos.size, 'osso que não existe', 'ossos que não existem')} no modelo`, lista([...alvosPerdidos.keys()]));
  const vazias = asset.clipes.filter((c) => !c.trilhas.length);
  if (vazias.length) por('aviso', 'Animações sem nenhum movimento', lista(vazias.map((c) => c.nome)));
  const saltos = asset.clipes.filter((c) => c.loopOriginal === 'loop').map((c) => [c, emenda(c, asset)]).filter(([, s]) => s);
  if (saltos.length) por('aviso', qtd(saltos.length, 'animação dá um salto ao repetir', 'animações dão um salto ao repetir'), saltos.slice(0, 5).map(([c, s]) => `${c.nome}: ${s}`).join('; '));
  if (asset.clipes.length && !quebradas.length && !alvosPerdidos.size) por('ok', 'Animações ligadas ao modelo', `${n(asset.clipes.length)} ${asset.clipes.length === 1 ? 'animação encontra' : 'animações encontram'} todos os ossos que usam.`);
  if (asset.molang?.erros.size) por('erro', 'Expressões Molang com erro', lista([...asset.molang.erros].map(([k, e]) => `“${k.slice(0, 60)}” (${e})`), 4));

  // Texturas e geometria
  if (asset.faltando.size) por('erro', qtd(asset.faltando.size, 'arquivo citado não foi encontrado', 'arquivos citados não foram encontrados'), `${lista([...asset.faltando])}. Abra a pasta inteira ou solte o que falta sobre o modelo.`);
  const semTex = [...medidas.materiais].filter((m) => m.userData.semTextura);
  if (semTex.length && !asset.faltando.size) por('aviso', 'Modelo sem textura aplicada', 'Este formato não diz qual imagem usar. Solte a imagem sobre o modelo ou escolha uma na aba Materiais.');
  const semUV = ms.filter((o) => !o.geometry.attributes.uv && [o.userData.matOriginal ?? o.material].flat().some((m) => m.map));
  if (semUV.length) por('erro', 'Malhas com textura, mas sem UV', lista(semUV.map((o) => o.name)));
  const naoPot = [...medidas.texturas].filter((t) => t.image?.width && !(potencia(t.image.width) && potencia(t.image.height)));
  if (naoPot.length) por('info', qtd(naoPot.length, 'textura fora de potência de 2', 'texturas fora de potência de 2'), `${lista(naoPot.map((t) => `${t.name || 'textura'} (${t.image.width}×${t.image.height})`), 4)}. Alguns motores não geram mipmaps nelas.`);
  let degenerados = 0, ruins = 0, total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const o of ms) {
    const p = o.geometry.attributes.position, ix = o.geometry.index;
    if (!p) continue;
    const q = ix ? ix.count : p.count;
    if ((total += q / 3) > 600000) break;
    for (let i = 0; i + 2 < q; i += 3) {
      const [i0, i1, i2] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2];
      a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2);
      const area = b.sub(a).cross(c.sub(a)).lengthSq();
      if (!Number.isFinite(area)) ruins++; else if (area === 0) degenerados++;
    }
  }
  if (ruins) por('erro', qtd(ruins, 'triângulo com posição inválida', 'triângulos com posição inválida'), 'Há vértices que não são números.');
  if (degenerados) por('info', qtd(degenerados, 'triângulo sem área', 'triângulos sem área'), 'Não aparecem na tela, só ocupam espaço.');
  for (const t of asset.avisos) por('aviso', 'Aviso do leitor', t);
  const peso = { erro: 0, aviso: 1, info: 2, ok: 3 };
  return itens.sort((x, y) => peso[x.nivel] - peso[y.nivel]);
}

const potencia = (x) => (x & (x - 1)) === 0;

/** Mede a diferença entre o primeiro e o último instante de uma animação marcada como loop. */
function emenda(clipe, asset) {
  const nos = [...new Set(clipe.trilhas.filter((t) => t.canal === 'rotation').map((t) => t.no))];
  if (!nos.length || clipe.duracao <= 0) return null;
  const pose = (t) => { asset.repouso?.(); clipe.avaliar(t); return nos.map((o) => o.quaternion.clone()); };
  const a = pose(0), b = pose(clipe.duracao);
  let pior = 0, quem = '';
  a.forEach((q, i) => { const g = THREE.MathUtils.radToDeg(q.angleTo(b[i])); if (g > pior) { pior = g; quem = nos[i].name; } });
  asset.repouso?.();
  return pior > 3 ? `${quem} gira ${pior.toFixed(0)}° de uma vez` : null;
}
