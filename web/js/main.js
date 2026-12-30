// Liga tudo: estado do aplicativo, abertura de arquivos, barra de exibição e atalhos.
import * as THREE from 'three';
import { BASE, Conjunto, lerSoltos, daLista, carregarTextura, IMAGENS } from './files.js';
import { abrir, classificar, lerAnimacoesPara, EXTENSOES } from './loaders/index.js';
import { Player } from './player.js';
import { Viewer, FUNDOS } from './viewer.js';
import { MODOS, malhas } from './shading.js';
import { medirModelo, verificar } from './checks.js';
import { criarMaterial } from './loaders/blockbench.js';
import { $, h, avisar, num, plural } from './ui/dom.js';
import { Esquerda, Direita } from './ui/panels.js';
import { LinhaDoTempo } from './ui/timeline.js';

const player = new Player();
const viewer = new Viewer($('#cena'), $('#rotulos'), player);
const app = {
  player, viewer, modelos: [], conjunto: new Conjunto(), atual: null, asset: null, medidas: null, problemas: [], pedido: 0,

  /** Entrada única para arquivos soltos ou escolhidos. */
  async receber(lista) {
    if (!lista.length) return;
    this.erro(null);
    this.ocupar('Lendo os arquivos…');
    try {
      const novo = new Conjunto(lista);
      const r = await classificar(novo.lista);
      if (!r.modelos.length) {
        if (this.asset && (r.animacoes.length || r.imagens.length)) {
          this.conjunto.adicionar(lista);
          if (r.animacoes.length) await this.somarAnimacoes(r.animacoes);
          if (r.imagens.length) await this.receberImagens(r.imagens);
          return;
        }
        if (r.animacoes.length) throw new Error('Aqui só há animações. Solte o modelo junto com elas (o .bbmodel ou .geo.json) para poder ver.');
        if (r.imagens.length) throw new Error('Aqui só há imagens. Solte o modelo primeiro e depois a textura sobre ele.');
        throw new Error(`Nenhum modelo 3D reconhecido em ${lista.length === 1 ? `“${lista[0].caminho}”` : plural(lista.length, 'arquivo', 'arquivos')}.`);
      }
      // Um arquivo só com movimento (ex.: Mixamo sem malha) entra no personagem que já está aberto.
      if (this.asset && !this.asset.rig && r.modelos.length === 1 && ['fbx', 'bvh', 'glb', 'gltf', 'dae'].includes(r.modelos[0].ext) && this.medidas.ossos) {
        const teste = await abrir(r.modelos[0], { conjunto: novo, renderer: viewer.renderer });
        if (!malhas(teste.raiz).length && teste.clipes.length) {
          try { await this.somarAnimacoes(r.modelos, 0.5); return; } catch { /* esqueletos diferentes: abre sozinho */ }
        }
      }
      // Cada modelo guarda os arquivos que vieram com ele; abrir o mesmo arquivo de novo substitui o antigo.
      for (const m of r.modelos) Object.assign(m, { conjunto: novo, animacoes: r.animacoes, extras: [], texturas: new Map() });
      const chave = (m) => `${m.caminho}|${m.file.size}`, novos = new Set(r.modelos.map(chave));
      this.modelos = [...this.modelos.filter((m) => !novos.has(chave(m))), ...r.modelos];
      await this.abrirItem(r.modelos[0]);
    } catch (e) { this.erro(e.message); } finally { this.ocupar(null); }
  },

  async abrirItem(item, { variante = 0, manter = false } = {}) {
    const vez = ++this.pedido;
    this.erro(null);
    this.ocupar(`Abrindo ${item.nome}…`);
    await new Promise((ok) => setTimeout(ok, 16));
    try {
      const asset = await abrir(item, { conjunto: item.conjunto, renderer: viewer.renderer, variante, progresso: (t) => vez === this.pedido && this.ocupar(t) });
      if (vez !== this.pedido) return;
      asset.variante = variante;
      const nomeClipe = manter ? player.clipe?.nome : null, tocava = player.tocando;
      this.atual = item;
      await this.animacoesProximas(asset, item);
      if (vez !== this.pedido) return;
      for (const x of item.extras) { try { asset.clipes.push(...(await lerAnimacoesPara(asset, x, { conjunto: x.conjunto ?? item.conjunto, renderer: viewer.renderer })).clipes); } catch { /* arquivo já não serve para este modelo */ } }
      if (vez !== this.pedido) return;
      this.asset = asset;
      this.conjunto = item.conjunto;
      est.opacidade = 1;
      viewer.definir(asset);
      player.definirAsset(asset);
      this.medidas = medirModelo(asset, viewer);
      for (const [i, img] of item.texturas) await this.aplicarTextura([...this.medidas.materiais][i], img, true);
      if (vez !== this.pedido) return;
      viewer.triangulos = this.medidas.triangulos;
      this.problemas = verificar(asset, this.medidas);
      document.body.classList.remove('vazio');
      if (!this.medidas.malhas && !this.medidas.pontos && viewer.esqueleto.nos.length) this.ossos(true);
      const clipe = asset.clipes.find((c) => c.nome === nomeClipe) ?? asset.clipes[0];
      if (clipe) player.escolher(clipe, manter && tocava);
      $('#nome').textContent = asset.nome;
      $('#subtitulo').textContent = item.nome;
      document.title = `${asset.nome}, Visualizador 3D`;
      direita.fechados.clear();
      this.atualizarTudo();
    } catch (e) {
      if (vez !== this.pedido) return;
      console.error(e);
      this.erro(`${item.nome}: ${e.message}`);
    } finally { if (vez === this.pedido) this.ocupar(null); esquerda.listarArquivos(); }
  },

  /** Tira um modelo da lista. Se era o que está na tela, abre o vizinho ou volta à tela inicial. */
  async fecharModelo(item) {
    const i = this.modelos.indexOf(item);
    this.modelos = this.modelos.filter((m) => m !== item);
    if (!this.modelos.some((m) => m.conjunto === item.conjunto) && item !== this.atual) item.conjunto.liberar();
    if (item !== this.atual) { esquerda.listarArquivos(); return; }
    if (this.modelos.length) { await this.abrirItem(this.modelos[Math.min(i, this.modelos.length - 1)]); return; }
    this.pedido++;
    this.asset = this.atual = this.medidas = null;
    this.problemas = [];
    viewer.definir(null);
    player.definirAsset(null);
    item.conjunto.liberar();
    document.body.classList.add('vazio');
    $('#nome').textContent = document.title = 'Visualizador 3D';
    $('#subtitulo').textContent = '';
    this.atualizarTudo();
  },

  /** Bedrock e Epic Fight guardam animações em arquivos separados: junta as que têm o mesmo nome ou os mesmos ossos. */
  async animacoesProximas(asset, item) {
    if (!item.animacoes.length || (!asset.rig && item.tipo !== 'epicfight')) return;
    const base = (n) => n.toLowerCase().replace(/(\.(geo|animations?|model))?\.[^.]+$/, '');
    const pasta = (c) => c.split('/').slice(0, -1).join('/');
    let certas = item.animacoes.filter((a) => base(a.nome) === base(item.nome));
    if (certas.length > 1) { const p = certas.filter((a) => pasta(a.caminho) === pasta(item.caminho)); certas = p.length ? p : certas.slice(0, 1); }
    const exatas = certas.length > 0;
    if (!exatas && item.animacoes.length <= 60) certas = item.animacoes;
    for (const a of certas) {
      try { const r = await lerAnimacoesPara(asset, a); if (exatas || r.batem >= 0.6) asset.clipes.push(...r.clipes); } catch { /* pertence a outro modelo */ }
    }
  },

  async somarAnimacoes(itens, minimo = 0) {
    const somadas = [], erros = [], antes = player.clipe, tocava = player.tocando;
    let menor = 1;
    player.escolher(null, false);
    for (const i of itens) {
      try {
        const r = await lerAnimacoesPara(this.asset, i, { conjunto: i.conjunto ?? this.conjunto, renderer: viewer.renderer, progresso: (t) => this.ocupar(t) });
        if (r.batem < minimo) throw new Error('Esqueletos diferentes.');
        somadas.push(...r.clipes); this.atual.extras.push(i); menor = Math.min(menor, r.batem);
      } catch (e) { erros.push(e.message); }
    }
    this.ocupar(null);
    if (!somadas.length && antes) player.escolher(antes, tocava);
    if (!somadas.length) throw new Error(erros[0] ?? 'Nenhuma animação encontrada.');
    this.asset.clipes.push(...somadas);
    viewer.esqueleto.tipo !== 'ossos' && viewer.esqueleto.definir(this.asset);
    player.escolher(somadas[0], true);
    this.problemas = verificar(this.asset, this.medidas);
    player.aplicar();
    this.atualizarTudo();
    avisar(`${plural(somadas.length, 'animação adicionada', 'animações adicionadas')}.${menor < 0.9 ? ` ${num(menor * 100)}% dos ossos foram reconhecidos.` : ''}`);
  },

  async receberImagens(itens) {
    // Se faltava justamente essa textura, reabre o modelo com ela; senão aplica no material mais provável.
    const falta = [...this.asset.faltando].map((n) => n.toLowerCase().replace(/\.\w+$/, ''));
    if (itens.some((i) => falta.includes(i.nome.toLowerCase().replace(/\.\w+$/, '')))) { await this.abrirItem(this.atual, { variante: this.asset.variante, manter: true }); return; }
    const ms = [...this.medidas.materiais];
    await this.aplicarTextura(ms.find((m) => m.userData.semTextura) ?? this.materialDaMalha() ?? ms.find((m) => !m.map) ?? ms[0], itens[0]);
  },
  materialDaMalha() { const o = viewer.malhaSel; return o && [o.userData.matOriginal ?? o.material].flat()[0]; },

  async aplicarTextura(m, item, silencio = false) {
    if (!m) return;
    const indice = [...this.medidas.materiais].indexOf(m);
    const pixel = this.asset.estilo === 'pixel';
    const t = await carregarTextura(this.conjunto, item, { pixel, flipY: m.map?.flipY ?? this.asset.flipY });
    if (m.map) { t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; t.channel = m.map.channel; t.repeat.copy(m.map.repeat); t.offset.copy(m.map.offset); t.rotation = m.map.rotation; }
    m.map = t;
    m.color?.set(0xffffff);
    if (pixel) { const ref = criarMaterial(t, { alfa: temMeioTom(t) ? 'mistura' : 'recorte' }); m.transparent = ref.transparent; m.alphaTest = ref.alphaTest; ref.dispose(); }
    m.userData.semTextura = false;
    m.needsUpdate = true;
    this.medidas = medirModelo(this.asset, viewer);
    this.problemas = this.problemas.filter((p) => p.titulo !== 'Modelo sem textura aplicada');
    this.remodo();
    direita.montar();
    if (silencio) return;
    if (indice >= 0) this.atual.texturas.set(indice, item);
    avisar(`Textura ${item.nome} aplicada em ${m.name || 'material'}.`);
  },

  pedirAnimacao() { $('#i-animacao').click(); },
  pedirTextura(m) { this.materialAlvo = m; $('#i-textura').click(); },

  modo(id) {
    viewer.sombreador.aplicar(id, viewer.esqueleto.selecionado);
    if (est.opacidade < 1) transparencia(est.opacidade);
    if (id === 'pesos' && !viewer.esqueleto.grupo.visible) this.ossos(true);
    viewer.pedir(); barra(); if (direita.aba === 'ossos') direita.montar();
  },
  /** Refaz o modo atual depois que um material mudou. */
  remodo() { const s = viewer.sombreador; s.restaurar(); s.cache.forEach((m) => m.dispose()); s.cache.clear(); this.modo(s.modo); },

  ossos(liga = !viewer.esqueleto.grupo.visible) { viewer.esqueleto.grupo.visible = liga; viewer.pedir(); barra(); if (direita.aba === 'ossos') direita.montar(); },

  selecionarOsso(o, rolar = false) {
    const e = viewer.esqueleto;
    e.selecionado = o;
    if (viewer.cam.seguir && viewer.cam.seguir !== o) viewer.cam.seguir = null;
    e.pintar();
    if (viewer.sombreador.modo === 'pesos') viewer.sombreador.aplicar('pesos', o);
    linha.selecionar(o);
    if (o) { direita.aba = 'ossos'; direita.rolarOsso = rolar; for (let p = o.parent; p; p = p.parent) direita.fechados.delete(p); }
    direita.montar();
    viewer.pedir();
  },
  selecionarMalha(o, daLista = false) {
    viewer.marcarMalha(o === viewer.malhaSel ? null : o);
    if (o && !daLista) direita.aba = 'modelo';
    direita.montar();
    if (!daLista) $('#direita [aria-current]')?.scrollIntoView({ block: 'center' });
  },

  atualizarTudo() { esquerda.listarArquivos(); esquerda.listarAnimacoes(); direita.montar(); linha.montar(); barra(); viewer.pedir(5); },

  ocupar(t) { const c = $('#carregando'); c.hidden = !t; if (t) $('p', c).textContent = t; },
  erro(t) {
    const e = $('#erro');
    e.hidden = !t;
    if (t) e.replaceChildren(h('h2', {}, 'Não foi possível abrir'), h('p', {}, t), h('button', { onclick: () => this.erro(null) }, 'Fechar'));
  },
};
const temMeioTom = (t) => {
  const im = t.image; if (!im?.width || im.data || im.width * im.height > 4e6) return false;
  const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8 && d[i] < 247) n++;
  return n > d.length / 4 * 0.002;
};

const esquerda = new Esquerda($('#esquerda'), app);
const direita = new Direita($('#direita'), app);
const linha = new LinhaDoTempo($('#linha'), player, (o) => app.selecionarOsso(o, true));
linha.aoMexer = () => viewer.pedir();
window.v3d = app; // útil para inspecionar pelo console

player.addEventListener('mudou', () => { esquerda.listarAnimacoes(); if (direita.aba === 'ossos') direita.montar(); viewer.pedir(); });
player.addEventListener('estado', () => { esquerda.listarAnimacoes(); viewer.pedir(); });
player.addEventListener('tempo', () => viewer.pedir());
viewer.aoSelecionarOsso = (o) => app.selecionarOsso(o, true);
viewer.aoSelecionarMalha = (o) => app.selecionarMalha(o);

// ---------- Barra de exibição ----------
const est = { orto: false, opacidade: 1 };
function barra() {
  const s = viewer.sombreador, e = viewer.esqueleto;
  const alterna = (t, liga, f, dica) => h('button.alterna', { 'aria-pressed': !!liga, onclick: f, title: dica }, t);
  const abertos = new Set([...document.querySelectorAll('#barra details[open]')].map((d) => d.dataset.id));
  const menu = (id, t, ...c) => h('details', { 'data-id': id, open: abertos.has(id), ontoggle: (ev) => { if (ev.target.open) document.querySelectorAll('#barra details[open]').forEach((d) => { if (d !== ev.target) d.open = false; }); } }, h('summary', {}, t), h('div.menu', {}, ...c));
  const faixa = (t, min, max, passo, v, f) => h('label.controle', {}, h('span', {}, t), h('input', { type: 'range', min, max, step: passo, value: v, oninput: (ev) => f(+ev.target.value) }));
  $('#barra').replaceChildren(...[
    h('div.grupo', { role: 'radiogroup', 'aria-label': 'Modo de exibição' }, MODOS.map(([id, t, d], i) => h('button', { role: 'radio', 'aria-checked': s.modo === id, title: `${d} (${i + 1})`, onclick: () => app.modo(id) }, t))),
    alterna('Ossos', e.grupo.visible, () => app.ossos(), 'Mostrar o esqueleto (B)'),
    alterna('Arame', s.arame, () => { s.definirArame(!s.arame); viewer.pedir(); barra(); }, 'Mostrar as arestas (N)'),
    e.grupo.visible && menu('esqueleto', 'Opções dos ossos',
      h('fieldset', {}, h('legend', {}, 'Nomes'), [['selecao', 'Só o selecionado'], ['todos', 'Todos'], ['nenhum', 'Nenhum']].map(([v, t]) => h('label.marcar', {}, h('input', { type: 'radio', name: 'rot', checked: e.rotulos === v, onchange: () => { e.rotulos = v; viewer.pedir(); } }), t))),
      h('label.marcar', {}, h('input', { type: 'checkbox', checked: e.eixos, onchange: (ev) => { e.eixos = ev.target.checked; viewer.pedir(); } }), 'Eixos de cada osso'),
      faixa('Opacidade do modelo', 0.1, 1, 0.05, est.opacidade, (v) => { est.opacidade = v; transparencia(v); })),
    menu('camera', 'Câmera',
      h('div.opcoes', {}, [['frente', 'Frente'], ['tras', 'Costas'], ['esquerda', 'Esquerda'], ['direita', 'Direita'], ['cima', 'Cima'], ['baixo', 'Baixo']].map(([v, t]) => h('button', { onclick: () => viewer.cam.vista(v) }, t))),
      h('button', { onclick: () => viewer.assentarCamera() }, 'Enquadrar modelo'),
      h('label.marcar', {}, h('input', { type: 'checkbox', checked: est.orto, onchange: (ev) => { est.orto = ev.target.checked; viewer.cam.projecao(est.orto); } }), 'Sem perspectiva'),
      faixa('Campo de visão', 15, 90, 1, viewer.cam.persp.fov, (v) => { const c = viewer.cam, k = Math.tan(c.persp.fov * Math.PI / 360); c.persp.fov = v; c.distQ *= k / Math.tan(v * Math.PI / 360); c.dist = c.distQ; viewer.pedir(); })),
    menu('cena', 'Cenário',
      h('fieldset', {}, h('legend', {}, 'Fundo'), h('div.fundos', {}, Object.entries(FUNDOS).map(([id, [t, a, b]]) => h('button', { 'aria-pressed': viewer.fundoAtual === id, style: { background: `linear-gradient(${a},${b})` }, title: t, 'aria-label': t, onclick: () => { viewer.fundo(id); localStorage.setItem('v3d.fundo', id); barra(); } })))),
      faixa('Força da luz', 0, 2.5, 0.05, viewer.luz.forca, (v) => viewer.iluminar({ forca: v })),
      faixa('Direção da luz', -3.14, 3.14, 0.02, viewer.luz.giro, (v) => viewer.iluminar({ giro: v })),
      h('label.marcar', {}, h('input', { type: 'checkbox', checked: viewer.grade.visible, onchange: (ev) => { viewer.grade.visible = ev.target.checked; viewer.pedir(); } }), 'Grade no chão'),
      h('label.marcar', {}, h('input', { type: 'checkbox', checked: viewer.sombra.visible, onchange: (ev) => { viewer.sombra.visible = viewer.sol.castShadow = ev.target.checked; viewer.pedir(); } }), 'Sombras'),
      app.asset && h('label.marcar', {}, h('input', { type: 'checkbox', checked: viewer.palco.rotation.x !== 0, onchange: (ev) => { viewer.palco.rotation.x = ev.target.checked ? -Math.PI / 2 : 0; viewer.assentar(); } }), 'Modelo com Z para cima')),
  ].filter(Boolean));
}
/** Deixa o modelo translúcido para enxergar os ossos por dentro, guardando os valores do arquivo. */
function transparencia(v) {
  const mats = new Set(); for (const o of malhas(app.asset.raiz)) [o.material, o.userData.matOriginal].flat().forEach((m) => m && mats.add(m));
  for (const m of mats) {
    const o = (m.userData.antes ??= { t: m.transparent, o: m.opacity });
    const muda = m.transparent !== (v < 1 || o.t);
    m.transparent = v < 1 || o.t; m.opacity = o.o * v;
    if (muda) m.needsUpdate = true;
  }
  viewer.pedir();
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#barra details')) document.querySelectorAll('#barra details[open]').forEach((d) => { d.open = false; }); });

// ---------- Bússola ----------
const EIXOS = [['x', '#ff5c66', [1, 0, 0]], ['y', '#80d95c', [0, 1, 0]], ['z', '#5c9eff', [0, 0, 1]]];
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-44 -44 88 88');
const bolas = EIXOS.flatMap(([n, cor, v]) => [1, -1].map((s) => {
  const g = document.createElementNS(NS, 'g'), l = document.createElementNS(NS, 'line'), c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text');
  l.setAttribute('stroke', cor); l.setAttribute('stroke-width', '2'); c.setAttribute('r', s > 0 ? 8 : 5); c.setAttribute('fill', cor); if (s < 0) c.setAttribute('fill-opacity', '.45');
  if (s > 0) { g.append(l); t.textContent = n.toUpperCase(); }
  t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
  const tt = document.createElementNS(NS, 'title'); const eixo = `${s > 0 ? '+' : '-'}${n}`; tt.textContent = `Ver pelo eixo ${eixo.toUpperCase()}`;
  g.append(tt, c, t); g.addEventListener('click', () => viewer.cam.vista(eixo));
  return { g, l, c, t, v: new THREE.Vector3(...v).multiplyScalar(s) };
}));
svg.append(...bolas.map((b) => b.g)); $('#bussola').append(svg);
const vv = new THREE.Vector3(), qi = new THREE.Quaternion();
function bussola() {
  qi.copy(viewer.cam.camera.quaternion).invert();
  for (const b of bolas) { vv.copy(b.v).applyQuaternion(qi).multiplyScalar(32); b.z = vv.z; for (const e of [b.c]) { e.setAttribute('cx', vv.x); e.setAttribute('cy', -vv.y); } b.t.setAttribute('x', vv.x); b.t.setAttribute('y', -vv.y); b.l.setAttribute('x2', vv.x); b.l.setAttribute('y2', -vv.y); }
  const ordem = [...bolas].sort((a, b) => a.z - b.z).map((b) => b.g);
  if (ordem.some((g, i) => svg.children[i] !== g)) svg.append(...ordem);
}

let ultimo = 0;
viewer.aoQuadro = (mexeu) => {
  bussola();
  if (mexeu) linha.quadro();
  const t = performance.now();
  if (t - ultimo > 90) {
    ultimo = t;
    direita.quadro();
    $('#estado').textContent = player.tocando && viewer.fps ? `${viewer.fps} quadros por segundo` : '';
  }
};

// ---------- Abrir ----------
$('#i-arquivos').accept = [...EXTENSOES, ...IMAGENS, 'mtl', 'bin', 'md5anim', 'mcmeta', 'zip'].map((e) => `.${e}`).join(',');
$('#i-animacao').accept = '.json,.fbx,.glb,.gltf,.dae,.bvh,.blend';
const escolher = { arquivos: () => $('#i-arquivos').click(), pasta: () => $('#i-pasta').click(),
  exemplo: async () => { app.ocupar('Abrindo o exemplo…'); const b = await (await fetch(`${BASE}exemplos/RobotExpressive.glb`)).blob(); app.receber([{ file: new File([b], 'RobotExpressive.glb'), caminho: 'RobotExpressive.glb' }]); } };
$('#b-arquivos').onclick = escolher.arquivos; $('#b-pasta').onclick = escolher.pasta;
document.querySelectorAll('[data-abrir]').forEach((b) => { b.onclick = escolher[b.dataset.abrir]; });
for (const id of ['#i-arquivos', '#i-pasta']) $(id).onchange = (e) => { const l = daLista(e.target.files); e.target.value = ''; app.receber(l); };
$('#i-animacao').onchange = async (e) => {
  const c = new Conjunto(daLista(e.target.files)); e.target.value = '';
  app.conjunto.adicionar(c.lista); await classificar(c.lista);
  try { await app.somarAnimacoes(c.lista); } catch (x) { avisar(x.message, 'erro'); app.ocupar(null); }
};
$('#i-textura').onchange = async (e) => {
  const c = new Conjunto(daLista(e.target.files)); e.target.value = '';
  if (!c.lista.length) return;
  app.conjunto.adicionar(c.lista);
  try { await app.aplicarTextura(app.materialAlvo, c.lista[0]); } catch { avisar('Não foi possível ler essa imagem.', 'erro'); }
};
let dentro = 0;
const temArquivo = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
addEventListener('dragenter', (e) => { if (temArquivo(e)) { dentro++; $('#soltar').hidden = false; $('#soltar p').textContent = app.asset ? 'Solte um modelo novo, ou texturas e animações para este' : 'Solte para abrir'; } });
addEventListener('dragleave', (e) => { if (temArquivo(e) && --dentro <= 0) { dentro = 0; $('#soltar').hidden = true; } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); dentro = 0; $('#soltar').hidden = true; app.receber(await lerSoltos(e.dataTransfer)); });

$('#b-captura').onclick = async () => {
  const b = await viewer.capturar(false), a = h('a', { href: URL.createObjectURL(b), download: `${app.asset.nome}${player.clipe ? `_${player.clipe.nome}` : ''}.png`.replace(/[^\w.\-]+/g, '_') });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); avisar('Imagem salva na pasta de downloads.');
};

// ---------- Atalhos ----------
const ATALHOS = {
  Câmera: [['Arrastar', 'Girar em volta do modelo'], ['Shift + arrastar ou botão do meio', 'Deslizar para os lados'], ['Botão direito + arrastar', 'Olhar em volta'], ['W A S D, Q E', 'Voar (Shift acelera)'], ['Roda do mouse', 'Aproximar do ponto sob o cursor'], ['Duplo clique', 'Focar naquela parte do modelo'], ['F', 'Enquadrar o modelo, ou o osso selecionado']],
  Animação: [['Espaço', 'Começar ou pausar'], ['↑ ↓', 'Animação anterior ou seguinte'], [', .', 'Quadro anterior ou seguinte'], ['L', 'Ligar ou desligar o loop']],
  Exibição: [['1 a 6', 'Textura, sem luz, argila, normais, UV, pesos'], ['B', 'Ossos'], ['N', 'Arame'], ['G', 'Grade'], ['H', 'Esconder os painéis']],
};
$('#b-ajuda').onclick = () => {
  const d = $('#d-ajuda');
  d.replaceChildren(h('header', {}, h('strong', {}, 'Atalhos'), h('button', { onclick: () => d.close() }, 'Fechar')), h('div.atalhos', {}, Object.entries(ATALHOS).map(([t, l]) => h('section', {}, h('h2', {}, t), h('dl', {}, l.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))))));
  d.showModal();
};
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  const foco = document.activeElement;
  if (/^(SELECT|TEXTAREA)$/.test(foco?.tagName) || (foco?.tagName === 'INPUT' && !/^(checkbox|radio|range)$/.test(foco.type))) return;
  if (!app.asset) return;
  const vizinho = (d) => { const l = app.asset.clipes; if (l.length) player.escolher(l[(l.indexOf(player.clipe) + d + l.length) % l.length], player.tocando); };
  const acoes = {
    Space: () => { if (foco?.tagName === 'BUTTON' || foco?.tagName === 'SUMMARY') foco.blur(); player.alternar(); }, ArrowUp: () => vizinho(-1), ArrowDown: () => vizinho(1), Comma: () => linha.passo(-1), Period: () => linha.passo(1),
    KeyL: () => { player.loop = !player.loop; linha.atualizar(); }, KeyF: () => (viewer.esqueleto.selecionado ? viewer.focarOsso(viewer.esqueleto.selecionado) : viewer.assentarCamera()),
    KeyB: () => app.ossos(), KeyN: () => { viewer.sombreador.definirArame(!viewer.sombreador.arame); viewer.pedir(); barra(); }, KeyG: () => { viewer.grade.visible = !viewer.grade.visible; viewer.pedir(); barra(); },
    KeyH: () => document.body.classList.toggle('sem-paineis'), Escape: () => (viewer.esqueleto.selecionado ? app.selecionarOsso(null) : app.selecionarMalha(null)),
  };
  const f = acoes[e.code] ?? (/^(Digit|Numpad)[1-6]$/.test(e.code) ? () => app.modo(MODOS[+e.code.at(-1) - 1][0]) : null);
  if (f && !(foco?.type === 'range' && e.code.startsWith('Arrow'))) { e.preventDefault(); f(); }
});

viewer.fundo(localStorage.getItem('v3d.fundo') ?? 'estudio');
barra();
