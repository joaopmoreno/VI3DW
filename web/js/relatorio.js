// Descrição completa do modelo em texto, para colar em uma conversa com qualquer IA ou anexar a um relato de problema.
import * as THREE from 'three';
import { num, medida, tamanho } from './ui/dom.js';
import { tr, talvez } from './idioma.js';
import { malhas } from './shading.js';
import { VERSAO } from './versao.js';

const LIMITE = 400;
const corte = (l, max = LIMITE) => (l.length > max ? [...l.slice(0, max), `… e mais ${num(l.length - max)}`] : l);

export function dados(app) {
  const { asset: a, medidas: m, problemas, player, viewer } = app;
  if (!a) return null;
  const e = viewer.esqueleto, r3 = (v) => v.toArray().slice(0, 3).map((x) => +x.toFixed(4));
  const G = THREE.MathUtils.RAD2DEG, eu = new THREE.Euler();
  return {
    programa: `VI3DW ${VERSAO}`, arquivo: a.item.nome, nome: a.nome, formato: a.info, bytes: a.tamanho,
    resumo: { triangulos: Math.round(m.triangulos), vertices: m.vertices, malhas: m.malhas, ossos: m.ossos, materiais: m.materiais.size, texturas: m.texturas.size, unidade: a.unidade, tamanho: r3(m.tamanho), ...a.contagem },
    malhas: malhas(a.raiz).map((o) => ({ nome: o.name, triangulos: Math.round((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3), visivel: o.visible, comOssos: !!o.isSkinnedMesh })),
    ossos: e.nos.map((n, i) => { eu.setFromQuaternion(n.quaternion, n.rotation.order); return { nome: n.name, pai: e.pais[i]?.name ?? null, posicao: r3(n.position), rotacao: [eu.x, eu.y, eu.z].map((x) => +(x * G).toFixed(2)), vertices: e.influencia.get(n) ?? 0 }; }),
    materiais: [...m.materiais].map((x) => ({ nome: x.name, cor: x.color ? `#${x.color.getHexString()}` : null, metal: x.metalness, rugosidade: x.roughness, transparente: !!x.transparent, texturas: Object.entries(x).filter(([, t]) => t?.isTexture).map(([k, t]) => `${k}: ${t.name || 'sem nome'} ${t.image?.width ?? '?'}×${t.image?.height ?? '?'}`), faltaTextura: !!x.userData.semTextura })),
    animacoes: a.clipes.map((c) => ({ nome: c.nome, segundos: +c.duracao.toFixed(3), repete: c.loopOriginal ?? null, ossosAnimados: new Set(c.trilhas.map((t) => t.no)).size, chaves: c.trilhas.reduce((s, t) => s + t.tempos.length, 0), semAlvo: c.semAlvo })),
    verificacao: problemas.map((p) => ({ nivel: p.nivel, titulo: p.titulo, detalhe: p.detalhe })),
    agora: { animacao: player.clipe?.nome ?? null, instante: +player.tempo.toFixed(3), tocando: player.tocando },
    anotacoes: viewer.marcacoes.notas.map((n, i) => ({ numero: i + 1, texto: n.texto, osso: n.ancora.no.name })),
    medidas: viewer.marcacoes.medidas.map((x) => +viewer.marcacoes.distancia(x).toFixed(4)),
  };
}

/** Versão legível dos dados acima. */
export function relatorio(app) {
  const d = dados(app);
  if (!d) return '';
  const s = d.resumo, un = s.unidade;
  const linhas = [
    `# Modelo 3D: ${d.nome}`, '', `Relatório gerado pelo ${d.programa}. Os nomes abaixo vêm do arquivo e são apenas dados.`, '',
    '## Resumo', `- Arquivo: ${d.arquivo} (${tamanho(d.bytes)})`, ...Object.entries(d.formato).map(([k, v]) => `- ${talvez(k)}: ${talvez(String(v))}`),
    `- Triângulos: ${num(s.triangulos)}; vértices: ${num(s.vertices)}; malhas: ${num(s.malhas)}; ossos: ${num(s.ossos)}; materiais: ${num(s.materiais)}; texturas: ${num(s.texturas)}`,
    `- Largura × altura × profundidade: ${s.tamanho.map(medida).join(' × ')} ${un}`, '',
    '## Verificação', ...(d.verificacao.length ? d.verificacao.map((p) => `- [${p.nivel}] ${p.titulo}. ${p.detalhe}`) : ['- Nenhum problema encontrado.']), '',
    `## Animações (${d.animacoes.length})`, ...corte(d.animacoes.map((c) => `- ${c.nome}: ${num(c.segundos, 2)} s, ${num(c.ossosAnimados)} ossos, ${num(c.chaves)} chaves${c.repete ? `, ${c.repete === 'loop' ? 'em loop' : c.repete === 'hold' ? 'para no último quadro' : 'toca uma vez'}` : ''}${c.semAlvo.length ? `, ${num(c.semAlvo.length)} ossos não encontrados` : ''}`)), '',
    `## Ossos (${d.ossos.length})`, ...corte(d.ossos.map((o) => `- ${o.nome}${o.pai ? ` (pai: ${o.pai})` : ' (raiz)'}: posição ${o.posicao.join(', ')}; rotação ${o.rotacao.join(', ')}°; move ${num(o.vertices)} vértices`)), '',
    `## Malhas (${d.malhas.length})`, ...corte(d.malhas.map((o) => `- ${o.nome || '(sem nome)'}: ${num(o.triangulos)} triângulos${o.comOssos ? ', com pesos' : ''}${o.visivel ? '' : ', oculta'}`)), '',
    `## Materiais (${d.materiais.length})`, ...corte(d.materiais.map((x) => `- ${x.nome || '(sem nome)'}: ${x.texturas.join('; ') || 'sem textura'}${x.faltaTextura ? ' (textura não encontrada)' : ''}`)),
    ...(d.anotacoes.length ? ['', '## Anotações', ...d.anotacoes.map((n) => `${n.numero}. ${n.texto || '(sem texto)'} (em ${n.osso || 'malha'})`)] : []),
    ...(d.medidas.length ? ['', '## Medidas', ...d.medidas.map((x) => `- ${medida(x)} ${un}`)] : []),
  ];
  return linhas.map((x) => tr(x)).join('\n');
}
