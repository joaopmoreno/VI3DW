// Liga tudo: estado do aplicativo, abertura de arquivos, barra de exibição e atalhos.
import * as THREE from 'three';
import { BASE, Conjunto, lerSoltos, daLista, carregarTextura, IMAGENS } from './files.js';
import { abrir, classificar, lerAnimacoesPara, EXTENSOES } from './loaders/index.js';
import { Player } from './player.js';
import { Viewer, FUNDOS } from './viewer.js';
import { MODOS, malhas } from './shading.js';
import { medirModelo, verificar } from './checks.js';
import { criarMaterial } from './loaders/blockbench.js';
import { $, h, cru, avisar, confirmar, baixar, num, plural } from './ui/dom.js';
import * as guardar from './guardar.js';
import { criarComandos, registrarWebMcp } from './ia.js';
import { abrirSobre } from './ui/sobre.js';
import { VERSAO } from './versao.js';
import { tr } from './idioma.js';

const parametros = new URLSearchParams(location.search);
const embutido = parametros.get('limpo') === '1'; // dentro de outro site: só o modelo
import { Esquerda, Direita } from './ui/panels.js';
import { LinhaDoTempo } from './ui/timeline.js';

const player = new Player();
const viewer = new Viewer($('#cena'), $('#rotulos'), player);
/** Erros internos dos leitores viram uma explicação; as mensagens próprias já dizem o que fazer. */
const explicar = (e) => (e instanceof RangeError || e instanceof TypeError || e instanceof ReferenceError ? `O arquivo está incompleto ou corrompido (${e.message}).` : e.message);

const app = {
  player, viewer, modelos: [], conjunto: new Conjunto(), atual: null, asset: null, medidas: null, problemas: [], pedido: 0, opacidade: 1,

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
        const teste = await abrir(r.modelos[0], { conjunto: novo, renderer: viewer.renderer }).catch(() => null); // o erro aparece ao abrir de verdade
        if (teste && !malhas(teste.raiz).length && teste.clipes.length) {
          try { await this.somarAnimacoes(r.modelos, 0.5); return; } catch { /* esqueletos diferentes: abre sozinho */ }
        }
      }
      // Cada modelo guarda os arquivos que vieram com ele; abrir o mesmo arquivo de novo substitui o antigo.
      const grupo = crypto.randomUUID();
      for (const m of r.modelos) Object.assign(m, { conjunto: novo, animacoes: r.animacoes, extras: [], texturas: new Map(), notas: [], grupo });
      const chave = (m) => `${m.caminho}|${m.file.size}`, novos = new Set(r.modelos.map(chave));
      this.modelos = [...this.modelos.filter((m) => !novos.has(chave(m))), ...r.modelos];
      await this.abrirItem(r.modelos[0]);
      if (this.atual?.grupo === grupo) this.lembrar();
    } catch (e) { this.erro(explicar(e)); } finally { this.ocupar(null); }
  },

  async abrirItem(item, { variante = 0, manter = false } = {}) {
    const vez = ++this.pedido;
    this.erro(null);
    this.ocupar(`Abrindo ${item.nome}…`);
    await new Promise((ok) => setTimeout(ok, 16));
    try {
      const asset = await abrir(item, { conjunto: item.conjunto, renderer: viewer.renderer, variante, confirmar, progresso: (t) => vez === this.pedido && this.ocupar(t) });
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
      app.opacidade = 1;
      viewer.definir(asset);
      player.definirAsset(asset);
      this.medidas = medirModelo(asset, viewer);
      for (const [i, img] of item.texturas) await this.aplicarTextura([...this.medidas.materiais][i], img, true);
      if (vez !== this.pedido) return;
      viewer.triangulos = this.medidas.triangulos;
      this.problemas = verificar(asset, this.medidas);
      this.notasDe(item);
      await viewer.efeitos.preparar(asset, item.conjunto);
      if (vez !== this.pedido) return;
      document.body.classList.remove('vazio');
      if (!this.medidas.malhas && !this.medidas.pontos && viewer.esqueleto.nos.length) this.ossos(true);
      const clipe = asset.clipes.find((c) => c.nome === nomeClipe) ?? asset.clipes[0];
      if (clipe) player.escolher(clipe, manter && tocava);
      $('#nome').textContent = asset.nome;
      $('#subtitulo').textContent = item.nome;
      document.title = `${asset.nome}, VI3DW`;
      direita.fechados.clear();
      this.atualizarTudo();
      this.fotografar(item, vez);
    } catch (e) {
      if (vez !== this.pedido || e.cancelado) return;
      console.error(e);
      this.erro(`${item.nome}: ${explicar(e)}`);
    } finally { if (vez === this.pedido) this.ocupar(null); esquerda.listarArquivos(); }
  },

  /** Tira um modelo da lista. Se era o que está na tela, abre o vizinho ou volta à tela inicial. */
  async fecharModelo(item) {
    const i = this.modelos.indexOf(item);
    this.modelos = this.modelos.filter((m) => m !== item);
    if (!this.modelos.some((m) => m.conjunto === item.conjunto) && item !== this.atual) item.conjunto.liberar();
    if (this.modelos.length && !this.modelos.some((m) => m.grupo === item.grupo)) guardar.apagar(item.grupo);
    if (item !== this.atual) { esquerda.listarArquivos(); direita.montar(); return; }
    if (this.modelos.length) { await this.abrirItem(this.modelos[Math.min(i, this.modelos.length - 1)]); return; }
    this.pedido++;
    this.asset = this.atual = this.medidas = null;
    this.problemas = [];
    viewer.definir(null);
    player.definirAsset(null);
    item.conjunto.liberar();
    document.body.classList.add('vazio');
    guardar.apagar(item.grupo);
    $('#nome').textContent = document.title = 'VI3DW';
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
        const r = await lerAnimacoesPara(this.asset, i, { conjunto: i.conjunto ?? this.conjunto, renderer: viewer.renderer, confirmar, progresso: (t) => this.ocupar(t) });
        if (r.batem < minimo) throw new Error('Esqueletos diferentes.');
        somadas.push(...r.clipes); this.atual.extras.push(i); menor = Math.min(menor, r.batem);
      } catch (e) { erros.push(explicar(e)); }
    }
    this.ocupar(null);
    if (!somadas.length && antes) player.escolher(antes, tocava);
    if (!somadas.length) throw new Error(erros[0] ?? 'Nenhuma animação encontrada.');
    this.asset.clipes.push(...somadas);
    player.clipesMudaram();
    if (viewer.esqueleto.tipo !== 'ossos') viewer.esqueleto.definir(this.asset);
    this.lembrar();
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
    this.lembrar();
    this.fotografar(this.atual, this.pedido);
    avisar(`Textura ${item.nome} aplicada em ${m.name || 'material'}.`);
  },

  pedirAnimacao() { $('#i-animacao').click(); },
  pedirTextura(m) { this.materialAlvo = m; $('#i-textura').click(); },

  modo(id) {
    viewer.sombreador.aplicar(id, viewer.esqueleto.selecionado);
    viewer.outro?.sombreador.aplicar(id);
    if (app.opacidade < 1) transparencia(app.opacidade);
    if (id === 'pesos' && !viewer.esqueleto.grupo.visible) this.ossos(true);
    viewer.pedir(); barra(); if (direita.aba === 'ossos') direita.montar();
  },
  transparencia: (v) => { app.opacidade = v; transparencia(v); },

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
    this.atualizarRastro();
    if (o && !['animacao', 'exportar'].includes(direita.aba)) { direita.aba = 'ossos'; direita.rolarOsso = rolar; for (let p = o.parent; p; p = p.parent) direita.fechados.delete(p); }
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

  /** Barra de progresso. Com "cancelar", mostra o botão que interrompe. */
  ocupar(t, cancelar) {
    const c = $('#carregando');
    c.hidden = !t;
    if (!t) return;
    $('p', c).replaceChildren(h('span', {}, t));
    const b = $('button', c);
    b.hidden = !cancelar;
    b.onclick = cancelar ?? null;
  },
  erro(t) {
    const e = $('#erro');
    e.hidden = !t;
    if (t) e.replaceChildren(h('h2', {}, 'Não foi possível abrir'), h('p', {}, t), h('button', { onclick: () => this.erro(null) }, 'Fechar'));
  },

  // ---------- Lembrar, comparar, copiar ----------

  /** Guarda o grupo de arquivos do modelo atual, com animações, texturas e notas adicionadas. */
  lembrar() {
    const m = this.atual;
    if (!m?.grupo || embutido) return;
    m.notas = viewer.marcacoes.notas.map((n) => ({ texto: n.texto, no: n.ancora.no.name, local: n.ancora.local.toArray() }));
    clearTimeout(this.salvando);
    this.salvando = setTimeout(async () => {
      const doGrupo = this.modelos.filter((x) => x.grupo === m.grupo), extras = new Map();
      const guardaExtra = (x) => { const c = `extras/${x.caminho}`; extras.set(c, x.file); return c; };
      const modelos = doGrupo.map((x) => ({ caminho: x.caminho, notas: x.notas, extras: x.extras.map(guardaExtra), texturas: [...x.texturas].map(([i, f]) => [i, guardaExtra(f)]) }));
      const arquivos = [...m.conjunto.lista.filter((a) => !a.caminho.startsWith('extras/')).map((a) => ({ caminho: a.caminho, file: a.file })), ...[...extras].map(([caminho, file]) => ({ caminho, file }))];
      const unicos = [...new Map(arquivos.map((a) => [a.caminho, a])).values()];
      if (!(await guardar.gravar({ id: m.grupo, quando: Date.now(), arquivos: unicos, modelos })) && !this.avisouTamanho) { this.avisouTamanho = true; avisar('Esta pasta é grande demais para o navegador lembrar. Ela precisará ser aberta de novo na próxima visita.'); }
    }, 800);
  },

  async reabrir() {
    const grupos = await guardar.lerTudo();
    this.ocupar('Reabrindo os modelos…');
    for (const g of grupos) {
      const c = new Conjunto(guardar.comoArquivos(g)), r = await classificar(c.lista.filter((a) => !a.caminho.startsWith('extras/')));
      await classificar(c.lista.filter((a) => a.caminho.startsWith('extras/')));
      const ache = (caminho) => c.lista.find((a) => a.caminho === caminho);
      for (const m of r.modelos) {
        const d = g.modelos.find((x) => x.caminho === m.caminho);
        if (!d) continue; // retirado da lista na outra visita
        Object.assign(m, { conjunto: c, animacoes: r.animacoes, extras: d.extras.map(ache).filter(Boolean), texturas: new Map(d.texturas.map(([i, f]) => [i, ache(f)]).filter(([, f]) => f)), notas: d.notas ?? [], grupo: g.id });
        this.modelos.push(m);
      }
    }
    if (this.modelos.length) await this.abrirItem(this.modelos.at(-1));
    this.ocupar(null);
  },

  notasDe(item) {
    for (const n of item.notas ?? []) {
      let no = null;
      this.asset.raiz.traverse((o) => { if (!no && o.name === n.no) no = o; });
      if (no) viewer.marcacoes.notas.push({ texto: n.texto, ancora: { no, local: new THREE.Vector3().fromArray(n.local) } });
    }
  },

  /** Miniatura para a lista de modelos, tirada da própria cena. */
  async fotografar(item, vez) {
    await new Promise((ok) => setTimeout(ok, 350));
    if (vez !== this.pedido || !this.asset || viewer.exportando || viewer.outro) return;
    viewer.desenhar();
    const c = document.createElement('canvas'), f = viewer.canvas, l = Math.min(f.width, f.height) * 0.86;
    c.width = c.height = 56;
    c.getContext('2d').drawImage(f, (f.width - l) / 2, (f.height - l) / 2, l, l, 0, 0, 56, 56);
    item.miniatura = c.toDataURL('image/webp', 0.8);
    esquerda.listarArquivos();
  },

  async comparar(item) {
    if (!item) { viewer.comparar(null); viewer.assentarCamera(); direita.montar(); return; }
    const vez = this.pedido;
    this.ocupar('Abrindo o segundo modelo…');
    try {
      const asset = await abrir(item, { conjunto: item.conjunto, renderer: viewer.renderer, confirmar, progresso: (t) => this.ocupar(t) });
      await this.animacoesProximas(asset, item);
      if (vez !== this.pedido) return;
      viewer.comparar(asset);
      viewer.outro.item = item;
      const c = asset.clipes.find((x) => x.nome === player.clipe?.nome) ?? asset.clipes[0];
      if (c) viewer.outro.escolher(c);
    } catch (e) { if (!e.cancelado) avisar(e.message, 'erro'); } finally { this.ocupar(null); direita.montar(); viewer.pedir(5); }
  },

  atualizarRastro() { viewer.rastro.calcular(player, viewer.esqueleto.selecionado); viewer.pedir(); },

  async copiar(texto, aviso) {
    try { await navigator.clipboard.writeText(texto); avisar(aviso); } catch {
      const d = h('dialog.pergunta', { onclose: () => d.remove() }, h('form', { method: 'dialog' }, h('h2', {}, 'Copie o texto abaixo'), h('textarea', { readOnly: true, rows: 10, value: texto }), h('div.acoes', {}, h('button', {}, 'Fechar'))));
      document.body.append(d); d.showModal(); $('textarea', d).select();
    }
  },

  async salvarImagem(opcoes = {}) {
    baixar(await viewer.capturar(opcoes), `${this.asset.nome}${player.clipe ? `_${player.clipe.nome}` : ''}.png`);
    avisar('Imagem salva na pasta de downloads.');
  },

  /** Abre modelos hospedados na internet. Endereços do GitHub são convertidos para o arquivo em si. */
  async abrirEnderecos(urls) {
    this.ocupar('Baixando o modelo…');
    try {
      const lista = await Promise.all(urls.map(async (u) => {
        const url = new URL(u.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//, 'https://raw.githubusercontent.com/$1/'), location.href);
        if (!/^https?:$/.test(url.protocol)) throw new Error('O endereço precisa começar com https://.');
        let r;
        try { r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new Error(`O site ${url.hostname} não permite abrir o arquivo daqui. Baixe o modelo e abra pelo botão Abrir arquivos.`); }
        if (!r.ok) throw new Error(`O endereço respondeu com o erro ${r.status}: ${url.href}`);
        const nome = decodeURIComponent(url.pathname.split('/').pop()) || 'modelo.glb';
        return { file: new File([await r.blob()], nome), caminho: nome };
      }));
      await this.receber(lista);
    } catch (e) { this.erro(e.message); } finally { this.ocupar(null); }
  },
};
const temMeioTom = (t) => {
  const im = t.image; if (!im?.width || im.data || im.width * im.height > 4e6) return false;
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data; let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8 && d[i] < 247) n++;
  return n > d.length / 4 * 0.002;
};

const esquerda = new Esquerda($('#esquerda'), app);
const direita = new Direita($('#direita'), app);
const linha = new LinhaDoTempo($('#linha'), player, (o) => app.selecionarOsso(o, true));
linha.aoMexer = () => viewer.pedir();
app.linha = linha;
window.v3d = app; // uso interno e testes; para automação, use window.VI3DW
window.VI3DW = criarComandos(app);
registrarWebMcp(window.VI3DW);

const dependeDoClipe = () => { if (['ossos', 'animacao', 'exportar'].includes(direita.aba)) direita.montar(); };
player.addEventListener('mudou', () => { esquerda.listarAnimacoes(); dependeDoClipe(); if (viewer.rastro.ativo) app.atualizarRastro(); viewer.pedir(); });
player.addEventListener('estado', () => { esquerda.listarAnimacoes(); viewer.pedir(); });
player.addEventListener('tempo', () => viewer.pedir());
player.addEventListener('ajuste', () => { if (viewer.outro) viewer.outro.player.ajustar({ fixar: player.fixar, espelhar: player.espelhar }); if (viewer.rastro.ativo) app.atualizarRastro(); if (direita.aba === 'animacao' && !linha.canvas.matches(':active')) direita.montar(); viewer.pedir(); });
viewer.aoMarcar = (tipo) => { direita.aba = 'modelo'; direita.montar(); if (tipo === 'anotar') { app.lembrar(); [...document.querySelectorAll('#direita input[aria-label]')].filter((e) => e.value === '').at(-1)?.focus(); } };
viewer.aoSelecionarOsso = (o) => app.selecionarOsso(o, true);
viewer.aoSelecionarMalha = (o) => app.selecionarMalha(o);

// ---------- Barra de exibição ----------
function barra() {
  const s = viewer.sombreador, e = viewer.esqueleto;
  const alterna = (t, liga, f, dica) => h('button.alterna', { 'aria-pressed': !!liga, onclick: f, title: dica }, t);
  $('#barra').replaceChildren(...[
    h('div.grupo', { role: 'radiogroup', 'aria-label': 'Modo de exibição' }, MODOS.map(([id, t, d], i) => h('button', { role: 'radio', 'aria-checked': s.modo === id, title: cru(`${tr(d)} (${i + 1})`), onclick: () => app.modo(id) }, t))),
    h('select.modos-celular', { 'aria-label': 'Modo de exibição', onchange: (ev) => app.modo(MODOS[ev.target.selectedIndex][0]) }, MODOS.map(([id, t]) => h('option', { selected: s.modo === id }, t))),
    alterna('Ossos', e.grupo.visible, () => app.ossos(), 'Mostrar o esqueleto (B)'),
    alterna('Arame', s.arame, () => { s.definirArame(!s.arame); viewer.outro?.sombreador.definirArame(s.arame); viewer.pedir(); barra(); }, 'Mostrar as arestas (N)'),
  ]);
  if (['camera', 'cenario'].includes(direita.aba)) direita.montar();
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

// ---------- Bússola ----------
const EIXOS = [['x', '#ff5c66', [1, 0, 0]], ['y', '#80d95c', [0, 1, 0]], ['z', '#5c9eff', [0, 0, 1]]];
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-44 -44 88 88');
const bolas = EIXOS.flatMap(([n, cor, v]) => [1, -1].map((s) => {
  const g = document.createElementNS(NS, 'g'), l = document.createElementNS(NS, 'line'), c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text');
  l.setAttribute('stroke', cor); l.setAttribute('stroke-width', '2'); c.setAttribute('r', s > 0 ? 8 : 5); c.setAttribute('fill', cor); if (s < 0) c.setAttribute('fill-opacity', '.45');
  if (s > 0) { g.append(l); t.textContent = n.toUpperCase(); }
  t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
  const tt = document.createElementNS(NS, 'title'); const eixo = `${s > 0 ? '+' : '-'}${n}`; tt.textContent = tr(`Ver pelo eixo ${eixo.toUpperCase()}`);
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
    $('#estado').textContent = player.tocando && viewer.fps ? tr(plural(viewer.fps, 'quadro por segundo', 'quadros por segundo')) : '';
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
addEventListener('dragenter', (e) => { if (temArquivo(e)) { dentro++; $('#soltar').hidden = false; $('#soltar p').textContent = tr(app.asset ? 'Solte um modelo novo, ou texturas e animações para este' : 'Solte para abrir'); } });
addEventListener('dragleave', (e) => { if (temArquivo(e) && --dentro <= 0) { dentro = 0; $('#soltar').hidden = true; } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => { e.preventDefault(); dentro = 0; $('#soltar').hidden = true; app.receber(await lerSoltos(e.dataTransfer)); });

$('#b-captura').onclick = () => app.salvarImagem();
$('#b-sobre').onclick = () => abrirSobre(app);

// ---------- Tela cheia: só o modelo, com a mesma câmera, pose e animação ----------
const telaCheia = () => document.body.classList.contains('tela-cheia');
function mudarTela(liga) {
  document.body.classList.toggle('tela-cheia', liga);
  if (liga) { $('#cena').focus({ preventScroll: true }); mostrarSaida(); }
}
let sumir;
function mostrarSaida() { const b = $('#b-sair'); b.classList.add('visivel'); clearTimeout(sumir); sumir = setTimeout(() => b.classList.remove('visivel'), 1800); }
async function alternarTela() {
  const liga = !telaCheia();
  mudarTela(liga);
  try {
    if (liga) await $('#vista').requestFullscreen?.({ navigationUI: 'hide' });
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch { /* sem permissão para tela cheia: ocupa a janela inteira do navegador */ }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) mudarTela(false); });
$('#b-tela').onclick = $('#b-sair').onclick = alternarTela;
$('#vista').addEventListener('pointermove', () => { if (telaCheia()) mostrarSaida(); });

// ---------- Atalhos ----------
const ATALHOS = {
  Câmera: [['Arrastar', 'Girar em volta do modelo'], ['Shift + arrastar ou botão do meio', 'Deslizar para os lados'], ['Botão direito + arrastar', 'Olhar em volta'], ['W A S D, Q E', 'Voar (Shift acelera)'], ['Roda do mouse', 'Aproximar do ponto sob o cursor'], ['Duplo clique', 'Focar naquela parte do modelo'], ['F', 'Enquadrar o modelo, ou o osso selecionado']],
  Animação: [['Espaço', 'Começar ou pausar'], ['↑ ↓', 'Animação anterior ou seguinte'], [', .', 'Quadro anterior ou seguinte'], ['L', 'Ligar ou desligar o loop'], ['I', 'Marcar o começo do trecho'], ['O', 'Marcar o fim do trecho']],
  Exibição: [['1 a 6', 'Textura, sem luz, argila, normais, UV, pesos'], ['B', 'Ossos'], ['N', 'Arame'], ['G', 'Grade'], ['M', 'Medir distância'], ['H', 'Esconder os painéis'], ['T', 'Tela cheia, só com o modelo (Esc sai)']],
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
    KeyB: () => app.ossos(), KeyN: () => { viewer.sombreador.definirArame(!viewer.sombreador.arame); viewer.outro?.sombreador.definirArame(viewer.sombreador.arame); viewer.pedir(); barra(); }, KeyG: () => { viewer.grade.visible = !viewer.grade.visible; viewer.pedir(); barra(); },
    KeyT: alternarTela,
    KeyM: () => { viewer.usarFerramenta(viewer.ferramenta === 'medir' ? null : 'medir'); direita.trocar('modelo'); },
    KeyI: () => player.clipe && linha.definirTrecho(player.tempo, player.trecho?.[1] ?? player.clipe.duracao), KeyO: () => player.clipe && linha.definirTrecho(player.trecho?.[0] ?? 0, player.tempo),
    KeyH: () => document.body.classList.toggle('sem-paineis'), Escape: () => (telaCheia() ? alternarTela() : viewer.ferramenta ? (viewer.usarFerramenta(null), direita.montar()) : viewer.esqueleto.selecionado ? app.selecionarOsso(null) : app.selecionarMalha(null)),
  };
  const f = acoes[e.code] ?? (/^(Digit|Numpad)[1-6]$/.test(e.code) ? () => app.modo(MODOS[+e.code.at(-1) - 1][0]) : null);
  if (f && !(foco?.type === 'range' && e.code.startsWith('Arrow'))) { e.preventDefault(); f(); }
});

// ---------- Laterais redimensionáveis ----------
const LADOS = { esq: { min: 230, max: 480, padrao: 264 }, dir: { min: 270, max: 560, padrao: 316 } };
const larguraDe = (l) => parseFloat(getComputedStyle(document.body).getPropertyValue(`--${l}`)) || LADOS[l].padrao;
function largura(l, v, salvar = true) {
  const o = l === 'esq' ? 'dir' : 'esq', livre = innerWidth - larguraDe(o) - 320; // sempre sobra espaço para o modelo
  const x = Math.round(Math.min(Math.max(v, LADOS[l].min), Math.max(LADOS[l].min, Math.min(LADOS[l].max, livre))));
  document.body.style.setProperty(`--${l}`, `${x}px`);
  $(`#divisa-${l}`).setAttribute('aria-valuenow', x);
  if (salvar) try { localStorage.setItem(`v3d.${l}`, x); } catch { /* sem armazenamento */ }
}
for (const l of ['esq', 'dir']) {
  const d = $(`#divisa-${l}`), sinal = l === 'esq' ? 1 : -1;
  d.setAttribute('aria-valuemin', LADOS[l].min); d.setAttribute('aria-valuemax', LADOS[l].max);
  let ini = null;
  d.addEventListener('pointerdown', (e) => { ini = { x: e.clientX, v: larguraDe(l) }; d.setPointerCapture(e.pointerId); document.body.classList.add('puxando'); e.preventDefault(); });
  d.addEventListener('pointermove', (e) => { if (ini) largura(l, ini.v + (e.clientX - ini.x) * sinal, false); });
  const fim = () => { if (ini) { ini = null; document.body.classList.remove('puxando'); largura(l, larguraDe(l)); } };
  d.addEventListener('pointerup', fim); d.addEventListener('pointercancel', fim);
  d.addEventListener('dblclick', () => largura(l, LADOS[l].padrao));
  d.addEventListener('keydown', (e) => { const p = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (p) { e.preventDefault(); e.stopPropagation(); largura(l, larguraDe(l) + p * sinal); } });
  let v = null;
  try { v = +localStorage.getItem(`v3d.${l}`); } catch { /* sem armazenamento */ }
  largura(l, v || LADOS[l].padrao, false);
}
addEventListener('resize', () => { for (const l of ['esq', 'dir']) largura(l, larguraDe(l), false); });

// ---------- Versão nova no ar ----------
async function conferirVersao() {
  if (document.hidden || $('#nova-versao')) return;
  try {
    const { versao } = await (await fetch(`${BASE}versao.json?${Date.now()}`, { cache: 'no-store' })).json();
    if (versao === VERSAO) return;
    $('#avisos').append(h('div.aviso', { id: 'nova-versao' }, h('p', {}, 'Há uma versão nova do site.'), h('div.opcoes', {}, h('button', { onclick: () => location.reload() }, 'Atualizar agora'), h('button', { onclick: (e) => { e.target.closest('.aviso').hidden = true; } }, 'Depois'))));
  } catch { /* sem conexão */ }
}
if (!embutido) { setInterval(conferirVersao, 600000); document.addEventListener('visibilitychange', conferirVersao); }

// ---------- Começo ----------
app.esquecer = async () => { await guardar.apagarTudo(); $('#reabrir').hidden = true; avisar('Cópia apagada deste navegador.'); };
let fundoSalvo = 'estudio';
try { fundoSalvo = localStorage.getItem('v3d.fundo') ?? fundoSalvo; } catch { /* sem armazenamento */ }
viewer.fundo(FUNDOS[fundoSalvo] ? fundoSalvo : 'estudio');
barra();
document.body.classList.toggle('embutido', embutido);
const enderecos = parametros.getAll('modelo').concat(parametros.getAll('arquivo')).filter(Boolean);
if (enderecos.length) {
  await app.abrirEnderecos(enderecos);
  const c = app.asset?.clipes.find((x) => x.nome === parametros.get('animacao')) ?? (parametros.has('animacao') ? app.asset?.clipes[0] : null);
  if (c) player.escolher(c, true);
} else {
  const grupos = await guardar.lerTudo(), n = grupos.reduce((s, g) => s + g.modelos.length, 0);
  if (n && !app.asset) {
    $('#reabrir').hidden = false;
    $('#reabrir').replaceChildren(h('p', {}, `Da última vez você abriu ${plural(n, 'modelo', 'modelos')}.`), h('div.acoes', {}, h('button', { onclick: () => app.reabrir() }, 'Reabrir'), h('button.discreto', { onclick: () => app.esquecer() }, 'Esquecer')));
  }
}
