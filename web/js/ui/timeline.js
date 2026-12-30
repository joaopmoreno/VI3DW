// Transporte e linha do tempo com as chaves de cada osso.
import { h, icone, num } from './dom.js';

const CORES = { rotation: '#f2b84b', position: '#6cb8ff', scale: '#7ed99a', morph: '#d79bff', visible: '#b9b1c4' };
const NOMES = { rotation: 'rotação', position: 'posição', scale: 'escala', morph: 'forma', visible: 'visível' };
const TOPO = 22, LINHA = 18, VELOCIDADES = [0.1, 0.25, 0.5, 1, 1.5, 2];

export class LinhaDoTempo {
  constructor(el, player, aoSelecionar) {
    this.player = player;
    this.aoSelecionar = aoSelecionar;
    this.rolagem = 0;
    this.aberta = localStorage.getItem('v3d.trilhas') === '1';
    this.bTocar = h('button.tocar', { onclick: () => player.alternar() });
    this.tempo = h('span.tempo');
    this.vel = h('div.grupo.velocidade', { role: 'radiogroup', 'aria-label': 'Velocidade' }, VELOCIDADES.map((v) => h('button', { role: 'radio', onclick: () => { player.velocidade = v; this.atualizar(); }, 'data-v': v }, `${num(v, v % 1 ? (v * 10) % 1 ? 2 : 1 : 0)}×`)));
    this.bLoop = h('button.alterna', { onclick: () => { player.loop = !player.loop; this.atualizar(); }, title: 'Repetir até pausar (L)' }, icone('loop'), 'Loop');
    this.bTrilhas = h('button.alterna', { onclick: () => { this.aberta = !this.aberta; localStorage.setItem('v3d.trilhas', this.aberta ? '1' : '0'); this.montar(); } }, 'Chaves por osso');
    this.legenda = h('span.legenda', {}, ['rotation', 'position', 'scale'].map((c) => h('span', {}, h('i', { style: { background: CORES[c] } }), NOMES[c])));
    this.canvas = h('canvas', { tabIndex: 0, role: 'slider', 'aria-label': 'Posição na animação' });
    this.g = this.canvas.getContext('2d');
    this.caixa = h('div.trilhas', {}, this.canvas);
    el.append(h('div.transporte', {},
      h('button.quadrado', { onclick: () => this.passo(-1), title: 'Quadro anterior (,)', 'aria-label': 'Quadro anterior' }, icone('antes')), this.bTocar,
      h('button.quadrado', { onclick: () => this.passo(1), title: 'Próximo quadro (.)', 'aria-label': 'Próximo quadro' }, icone('depois')),
      this.tempo, this.bLoop, this.vel, h('span.espaco'), this.legenda, this.bTrilhas), this.caixa);
    this.#eventos();
    new ResizeObserver(() => this.desenhar()).observe(this.caixa);
    player.addEventListener('mudou', () => this.montar());
    player.addEventListener('estado', () => this.atualizar());
    player.addEventListener('tempo', () => { this.atualizar(); this.#cursor(); });
    this.montar();
  }

  get fps() { return this.player.clipe?.fpsProvavel?.() ?? 24; }
  passo(d) { this.player.pausar(); this.player.irPara((Math.round(this.player.tempo * this.fps) + d) / this.fps); this.aoMexer?.(); }

  montar() {
    const c = this.player.clipe;
    this.rolagem = 0;
    const porOsso = new Map();
    const todos = new Set();
    for (const t of c?.trilhas ?? []) {
      if (!porOsso.has(t.no)) porOsso.set(t.no, { nome: t.alvo, no: t.no, canais: [] });
      porOsso.get(t.no).canais.push(t);
      for (const x of t.tempos) todos.add(Math.round(x * 1000));
    }
    this.linhas = [...porOsso.values()];
    this.todos = [...todos].sort((a, b) => a - b).map((x) => x / 1000);
    document.body.classList.toggle('sem-animacao', !this.player.asset?.clipes.length);
    this.caixa.style.height = `${this.aberta && this.linhas.length ? Math.min(190, TOPO + LINHA * (this.linhas.length + 1) + 6) : TOPO + LINHA + 6}px`;
    this.bTrilhas.setAttribute('aria-pressed', this.aberta);
    this.legenda.hidden = !this.aberta;
    this.atualizar();
    this.desenhar();
  }

  atualizar() {
    const p = this.player, d = p.clipe?.duracao ?? 0;
    this.bTocar.replaceChildren(icone(p.tocando ? 'pausar' : 'tocar'));
    this.bTocar.title = `${p.tocando ? 'Pausar' : 'Começar'} (espaço)`;
    this.bTocar.setAttribute('aria-label', p.tocando ? 'Pausar' : 'Começar');
    this.bTocar.disabled = !p.asset?.clipes.length;
    this.bLoop.setAttribute('aria-pressed', p.loop);
    for (const b of this.vel.children) b.setAttribute('aria-checked', +b.dataset.v === p.velocidade);
    this.#tempo(d);
  }

  #tempo(d) {
    const p = this.player;
    this.tempo.textContent = p.clipe ? `${num(p.tempo, 2)} / ${num(d, 2)} s, quadro ${num(Math.round(p.tempo * this.fps))}` : 'Pose de repouso';
    this.canvas.setAttribute('aria-valuenow', p.tempo.toFixed(2));
    this.canvas.setAttribute('aria-valuemax', d.toFixed(2));
  }

  quadro() { this.#tempo(this.player.clipe?.duracao ?? 0); this.#cursor(); }

  get margem() { return this.aberta ? Math.min(210, this.largura * 0.3) : 14; }
  x(t) { const d = this.player.clipe?.duracao || 1; return this.margem + (t / d) * (this.largura - this.margem - 14); }

  /** Redesenha régua e chaves (lento) em uma camada; a cada quadro só o cursor se move por cima dela. */
  desenhar() { this.fundo = null; this.#cursor(); }

  #cursor() {
    if (!this.fundo) this.#camada();
    const g = this.g, c = this.player.clipe;
    if (!this.largura || !this.fundo) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.fundo, 0, 0);
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, x = this.x(this.player.tempo);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#ff7a6b'; g.fillRect(x - 0.75, 4, 1.5, this.altura - 4);
    g.beginPath(); g.moveTo(x - 6, 2); g.lineTo(x + 6, 2); g.lineTo(x + 6, 9); g.lineTo(x, 15); g.lineTo(x - 6, 9); g.fill();
  }

  #camada() {
    const { clientWidth: w, clientHeight: a } = this.caixa;
    if (!w || !a) return;
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(a * dpr)) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(a * dpr); }
    this.largura = w; this.altura = a;
    this.fundo = document.createElement('canvas'); this.fundo.width = this.canvas.width; this.fundo.height = this.canvas.height;
    const g = this.gc = this.fundo.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, a);
    const c = this.player.clipe;
    if (!c) return;
    const d = c.duracao || 1;
    // Régua
    const alvo = (d * 80) / (w - this.margem), passos = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120], passo = passos.find((p) => p >= alvo) ?? 300;
    g.font = '500 11px Archivo, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let t = 0; t <= d + 1e-6; t += passo) {
      const x = this.x(t);
      g.fillStyle = '#4a4556'; g.fillRect(Math.round(x), TOPO - 6, 1, a - TOPO + 6);
      if (x < w - 34) { g.fillStyle = '#a79fb0'; g.fillText(num(t, passo < 0.1 ? 2 : passo < 1 ? (passo === 0.25 ? 2 : 1) : 0), x + 4, 9); }
    }
    // Todas as chaves
    this.#chaves(this.todos, TOPO + LINHA / 2, '#f3e9d2');
    for (const e of c.eventos ?? []) { const x = this.x(e.tempo); g.fillStyle = '#7ed3c4'; g.beginPath(); g.moveTo(x - 4, TOPO - 8); g.lineTo(x + 4, TOPO - 8); g.lineTo(x, TOPO - 1); g.fill(); }
    if (this.aberta) {
      const y0 = TOPO + LINHA;
      g.fillStyle = '#a79fb0'; g.fillText('Todas as chaves', 12, TOPO + LINHA / 2);
      g.save(); g.beginPath(); g.rect(0, y0, w, a - y0); g.clip();
      const ini = Math.floor(this.rolagem / LINHA), fim = Math.min(this.linhas.length, ini + Math.ceil((a - y0) / LINHA) + 1);
      for (let i = ini; i < fim; i++) {
        const l = this.linhas[i], y = y0 + i * LINHA - this.rolagem;
        if (l.no === this.selecionado) { g.fillStyle = 'rgba(255,122,107,.2)'; g.fillRect(0, y, w, LINHA); } else if (i % 2) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(0, y, w, LINHA); }
        g.save(); g.beginPath(); g.rect(0, y, this.margem - 12, LINHA); g.clip();
        g.fillStyle = l.no === this.selecionado ? '#ff9a8d' : '#d9cfc0'; g.fillText(l.nome, 12, y + LINHA / 2 + 0.5); g.restore();
        l.canais.forEach((t, k) => this.#chaves(t.tempos, y + LINHA / 2 + (k - (l.canais.length - 1) / 2) * 4.5, CORES[t.canal] ?? '#fff', 2.6));
      }
      g.restore();
    }
  }

  /** Chaves muito próximas viram uma faixa contínua. */
  #chaves(tempos, y, cor, r = 3.6) {
    const g = this.gc;
    g.fillStyle = cor;
    let ini = null, ant = null;
    const n = tempos.length;
    for (let i = 0; i <= n; i++) {
      const x = i < n ? this.x(tempos[i]) : Infinity;
      if (ant !== null && x - ant < r * 1.6) { ini ??= ant; ant = x; continue; }
      if (ini !== null) { g.globalAlpha = 0.75; g.fillRect(ini - r / 2, y - r * 0.6, ant - ini + r, r * 1.2); g.globalAlpha = 1; ini = null; } else if (ant !== null) { g.beginPath(); g.moveTo(ant, y - r); g.lineTo(ant + r, y); g.lineTo(ant, y + r); g.lineTo(ant - r, y); g.fill(); }
      ant = x;
    }
  }

  #eventos() {
    const c = this.canvas;
    let arrasta = false, voltava = false;
    const ir = (e) => {
      const r = c.getBoundingClientRect(), d = this.player.clipe?.duracao ?? 0;
      this.player.irPara(((e.clientX - r.left - this.margem) / (r.width - this.margem - 14)) * d);
      this.aoMexer?.();
    };
    c.addEventListener('pointerdown', (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.aberta && x < this.margem - 8 && y > TOPO + LINHA) { const l = this.linhas[Math.floor((y - TOPO - LINHA + this.rolagem) / LINHA)]; if (l) this.aoSelecionar(l.no); return; }
      if (!this.player.clipe) return;
      arrasta = true; voltava = this.player.tocando; this.player.tocando = false; c.setPointerCapture(e.pointerId); ir(e);
    });
    c.addEventListener('pointermove', (e) => { if (arrasta) ir(e); });
    const fim = () => { if (arrasta) { arrasta = false; if (voltava) this.player.tocar(); } };
    c.addEventListener('pointerup', fim); c.addEventListener('pointercancel', fim);
    c.addEventListener('wheel', (e) => {
      if (!this.aberta) return;
      e.preventDefault();
      const max = Math.max(0, this.linhas.length * LINHA - (this.altura - TOPO - LINHA));
      this.rolagem = Math.min(max, Math.max(0, this.rolagem + e.deltaY));
      this.desenhar();
    }, { passive: false });
    c.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); this.passo(e.key === 'ArrowLeft' ? -1 : 1); } });
  }

  selecionar(no) {
    this.selecionado = no;
    const i = this.linhas.findIndex((l) => l.no === no);
    if (i >= 0 && this.aberta) {
      const v = this.altura - TOPO - LINHA;
      if (i * LINHA < this.rolagem || (i + 1) * LINHA > this.rolagem + v) this.rolagem = Math.max(0, i * LINHA - v / 2);
    }
    this.desenhar();
  }
}
