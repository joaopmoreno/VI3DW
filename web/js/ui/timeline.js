// Transporte e linha do tempo: chaves de cada osso, curvas do osso escolhido e trecho de repetição.
import * as THREE from 'three';
import { h, icone, num } from './dom.js';
import { tr } from '../idioma.js';

const CORES = { rotation: '#f2b84b', position: '#6cb8ff', scale: '#7ed99a', morph: '#d79bff', visible: '#b9b1c4' };
const NOMES = { rotation: 'Rotação', position: 'Posição', scale: 'Escala' };
const EIXOS = ['#ff7d85', '#8fdc70', '#7db1ff'];
const TOPO = 22, LINHA = 18, VELOCIDADES = [0.1, 0.25, 0.5, 1, 1.5, 2];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const lido = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export class LinhaDoTempo {
  constructor(el, player, aoSelecionar) {
    this.player = player;
    this.aoSelecionar = aoSelecionar;
    this.rolagem = 0;
    this.modo = lido('v3d.linha') ?? ''; // '', 'chaves' ou 'curvas'
    this.canal = 'rotation';
    this.bTocar = h('button.tocar', { onclick: () => player.alternar() });
    this.tempo = h('span.tempo');
    this.vel = h('div.grupo.velocidade', { role: 'radiogroup', 'aria-label': 'Velocidade' }, VELOCIDADES.map((v) => h('button', { role: 'radio', onclick: () => { player.velocidade = v; this.atualizar(); }, 'data-v': v }, `${num(v, v % 1 ? (v * 10) % 1 ? 2 : 1 : 0)}×`)));
    this.bLoop = h('button.alterna', { onclick: () => { player.loop = !player.loop; this.atualizar(); }, title: 'Repetir até pausar (L)' }, icone('loop'), 'Loop');
    const modo = (id, t) => h('button.alterna', { onclick: () => { this.modo = this.modo === id ? '' : id; guardar('v3d.linha', this.modo); this.montar(); } }, t);
    this.bChaves = modo('chaves', 'Chaves por osso');
    this.bCurvas = modo('curvas', 'Curvas');
    this.legenda = h('span.legenda');
    this.canvas = h('canvas', { tabIndex: 0, role: 'slider', 'aria-label': 'Posição na animação', 'aria-valuemin': 0 });
    this.g = this.canvas.getContext('2d');
    this.caixa = h('div.trilhas', {}, this.canvas);
    el.append(h('div.transporte', {},
      h('button.quadrado', { onclick: () => this.passo(-1), title: 'Quadro anterior (,)', 'aria-label': 'Quadro anterior' }, icone('antes')), this.bTocar,
      h('button.quadrado', { onclick: () => this.passo(1), title: 'Próximo quadro (.)', 'aria-label': 'Próximo quadro' }, icone('depois')),
      this.tempo, this.bLoop, this.vel, h('span.espaco'), this.legenda, this.bChaves, this.bCurvas), this.caixa);
    this.#eventos();
    new ResizeObserver(() => this.desenhar()).observe(this.caixa);
    player.addEventListener('mudou', () => this.montar());
    player.addEventListener('estado', () => this.atualizar());
    player.addEventListener('ajuste', () => { this.curvas = null; this.atualizar(); this.desenhar(); });
    player.addEventListener('tempo', () => { this.atualizar(); this.#cursor(); });
    this.montar();
  }

  get aberta() { return this.modo !== '' && this.linhas.length > 0; }
  get fps() { return this.player.clipe?.fpsProvavel?.() ?? 24; }
  passo(d) { this.player.pausar(); this.player.irPara((Math.round(this.player.tempo * this.fps) + d) / this.fps); this.aoMexer?.(); }

  montar() {
    const c = this.player.clipe;
    this.rolagem = 0;
    this.curvas = null;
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
    this.caixa.style.height = `${!this.aberta ? TOPO + LINHA + 6 : this.modo === 'curvas' ? 190 : Math.min(190, TOPO + LINHA * (this.linhas.length + 1) + 6)}px`;
    this.bChaves.setAttribute('aria-pressed', this.modo === 'chaves');
    this.bCurvas.setAttribute('aria-pressed', this.modo === 'curvas');
    this.legenda.hidden = !this.aberta;
    const canais = ['rotation', 'position', 'scale'];
    this.legenda.replaceChildren(...canais.map((k) => (this.modo === 'curvas'
      ? h('button.discreto', { 'aria-pressed': this.canal === k, onclick: () => { this.canal = k; this.montar(); } }, NOMES[k])
      : h('span', {}, h('i', { style: { background: CORES[k] } }), NOMES[k]))));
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
    this.tempo.textContent = tr(p.clipe ? `${num(p.tempo, 2)} / ${num(d, 2)} s, quadro ${num(Math.round(p.tempo * this.fps))}` : 'Pose de repouso');
    this.canvas.setAttribute('aria-valuenow', p.tempo.toFixed(2));
    this.canvas.setAttribute('aria-valuemax', d.toFixed(2));
  }

  quadro() { this.#tempo(this.player.clipe?.duracao ?? 0); this.#cursor(); }

  get margem() { return this.aberta ? Math.min(210, this.largura * 0.3) : 14; }
  x(t) { const d = this.player.clipe?.duracao || 1; return this.margem + (t / d) * (this.largura - this.margem - 14); }
  tempoEm(x) { const d = this.player.clipe?.duracao ?? 0; return THREE.MathUtils.clamp((x - this.margem) / (this.largura - this.margem - 14), 0, 1) * d; }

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
    const c = this.player.clipe;
    if (!c) return;
    const d = c.duracao || 1;
    const alvo = (d * 80) / (w - this.margem), passos = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120], passo = passos.find((p) => p >= alvo) ?? 300;
    g.font = '500 11px Archivo, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (let t = 0; t <= d + 1e-6; t += passo) {
      const x = this.x(t);
      g.fillStyle = '#4a4556'; g.fillRect(Math.round(x), TOPO - 6, 1, a - TOPO + 6);
      if (x < w - 34) { g.fillStyle = '#a79fb0'; g.fillText(num(t, passo < 0.1 ? 2 : passo < 1 ? (passo === 0.25 ? 2 : 1) : 0), x + 4, 9); }
    }
    for (const e of c.eventos ?? []) { const x = this.x(e.tempo); g.fillStyle = '#7ed3c4'; g.beginPath(); g.moveTo(x - 4, TOPO - 8); g.lineTo(x + 4, TOPO - 8); g.lineTo(x, TOPO - 1); g.fill(); }
    if (this.aberta && this.modo === 'curvas') this.#desenharCurvas(g, w, a);
    else {
      this.#chaves(this.todos, TOPO + LINHA / 2, '#f3e9d2');
      if (this.aberta) this.#porOsso(g, w, a);
    }
    if (this.player.trecho) {
      const [x0, x1] = this.player.trecho.map((t) => this.x(t));
      g.fillStyle = 'rgba(33,29,42,.62)'; g.fillRect(this.margem, 0, x0 - this.margem, a); g.fillRect(x1, 0, w - x1, a);
      g.fillStyle = '#f2b84b';
      g.fillRect(x0 - 1, 0, 2, a); g.fillRect(x1 - 1, 0, 2, a);
      g.fillRect(x0 - 1, 0, 9, 6); g.fillRect(x1 - 8, 0, 9, 6);
    }
  }

  #porOsso(g, w, a) {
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

  /** Amostra a transformação local do osso escolhido ao longo do clipe. */
  #amostrar() {
    const no = this.selecionado, { player } = this, c = player.clipe;
    if (!no || !c || !(c.duracao > 0)) return null;
    if (this.curvas?.no === no && this.curvas.canal === this.canal) return this.curvas;
    const n = 240, eixos = [[], [], []], G = THREE.MathUtils.RAD2DEG, e = new THREE.Euler(), exato = !!player.asset.rig && !player.espelhar;
    for (let i = 0; i <= n; i++) {
      player.posar(c, (c.duracao * i) / n);
      let v;
      if (this.canal === 'rotation') v = exato ? [no.rotation.x * G, no.rotation.y * G, no.rotation.z * G] : (e.setFromQuaternion(no.quaternion, 'XYZ'), [e.x * G, e.y * G, e.z * G]);
      else v = no[this.canal].toArray();
      v.forEach((x, k) => {
        // Evita saltos de 360° que só existem na conversão para ângulos.
        if (this.canal === 'rotation' && i) { const a = eixos[k][i - 1]; while (x - a > 180) x -= 360; while (x - a < -180) x += 360; }
        eixos[k].push(x);
      });
    }
    player.aplicar();
    const tudo = eixos.flat();
    let min = Math.min(...tudo), max = Math.max(...tudo);
    const minimo = this.canal === 'rotation' ? 2 : this.canal === 'scale' ? 0.1 : Math.max(1e-3, Math.abs(max) * 0.02);
    if (max - min < minimo) { const m = (max + min) / 2; min = m - minimo / 2; max = m + minimo / 2; }
    return (this.curvas = { no, canal: this.canal, eixos, min, max, n });
  }

  #desenharCurvas(g, w, a) {
    const s = this.#amostrar(), y0 = TOPO + 6, y1 = a - 10;
    if (!s) { g.fillStyle = '#a79fb0'; g.fillText('Escolha um osso para ver as curvas dele.', this.margem + 12, (y0 + y1) / 2); return; }
    const y = (v) => y1 - ((v - s.min) / (s.max - s.min)) * (y1 - y0), un = s.canal === 'rotation' ? '°' : '', casas = s.max - s.min > 20 ? 0 : 2;
    g.save(); g.beginPath(); g.rect(0, TOPO, this.margem - 6, a); g.clip();
    g.fillStyle = '#ff9a8d'; g.font = '600 12px Archivo, sans-serif'; g.fillText(s.no.name || '(sem nome)', 12, y0 + 6);
    g.font = '500 11px Archivo, sans-serif';
    ['X', 'Y', 'Z'].forEach((t, k) => { g.fillStyle = EIXOS[k]; g.fillText(t, 12 + k * 18, y0 + 24); });
    g.restore();
    g.textAlign = 'right'; g.fillStyle = '#a79fb0';
    for (const v of [s.max, (s.max + s.min) / 2, s.min]) { g.fillText(num(v, casas) + un, this.margem - 8, y(v)); g.fillStyle = '#3a3547'; g.fillRect(this.margem, y(v), w - this.margem - 14, 1); g.fillStyle = '#a79fb0'; }
    g.textAlign = 'left';
    s.eixos.forEach((l, k) => {
      g.strokeStyle = EIXOS[k]; g.lineWidth = 1.6; g.beginPath();
      l.forEach((v, i) => { const x = this.x((this.player.clipe.duracao * i) / s.n); if (i) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); });
      g.stroke();
    });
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

  /** Define o trecho repetido, com pelo menos dois quadros. */
  definirTrecho(a, b) {
    const c = this.player.clipe;
    if (!c) return;
    const min = Math.min(c.duracao, 2 / this.fps), t = a === null ? null : [THREE.MathUtils.clamp(Math.min(a, b), 0, c.duracao - min), 0];
    if (t) t[1] = THREE.MathUtils.clamp(Math.max(a, b), t[0] + min, c.duracao);
    this.player.trecho = t && (t[0] > 1e-4 || t[1] < c.duracao - 1e-4) ? t : null;
    if (this.player.trecho && (this.player.tempo < t[0] || this.player.tempo > t[1])) this.player.irPara(t[0]);
    this.player.avisar('ajuste');
  }

  #eventos() {
    const c = this.canvas;
    let arrasta = null, voltava = false;
    const em = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const borda = (x) => { const t = this.player.trecho; return t ? t.findIndex((k) => Math.abs(this.x(k) - x) < 7) : -1; };
    const ir = (e) => {
      const t = this.tempoEm(em(e)[0]);
      if (arrasta === 'cursor') this.player.irPara(t);
      else if (arrasta?.novo !== undefined) this.definirTrecho(arrasta.novo, t);
      else { const tr = [...this.player.trecho]; tr[arrasta.lado] = t; if (tr[0] < tr[1]) this.definirTrecho(...tr); }
      this.aoMexer?.();
    };
    c.addEventListener('pointerdown', (e) => {
      const [x, y] = em(e);
      if (this.aberta && this.modo === 'chaves' && x < this.margem - 8 && y > TOPO + LINHA) { const l = this.linhas[Math.floor((y - TOPO - LINHA + this.rolagem) / LINHA)]; if (l) this.aoSelecionar(l.no); return; }
      if (!this.player.clipe) return;
      const lado = borda(x);
      arrasta = lado >= 0 ? { lado } : e.shiftKey ? { novo: this.tempoEm(x) } : 'cursor';
      voltava = this.player.tocando; this.player.tocando = false; c.setPointerCapture(e.pointerId);
      if (arrasta === 'cursor') ir(e);
    });
    c.addEventListener('pointermove', (e) => { if (arrasta) ir(e); else c.style.cursor = borda(em(e)[0]) >= 0 ? 'ew-resize' : ''; });
    const fim = () => { if (arrasta) { arrasta = null; if (voltava) this.player.tocar(); } };
    c.addEventListener('pointerup', fim); c.addEventListener('pointercancel', fim);
    c.addEventListener('wheel', (e) => {
      if (!this.aberta || this.modo !== 'chaves') return;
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
    if (i >= 0 && this.aberta && this.modo === 'chaves') {
      const v = this.altura - TOPO - LINHA;
      if (i * LINHA < this.rolagem || (i + 1) * LINHA > this.rolagem + v) this.rolagem = Math.max(0, i * LINHA - v / 2);
    }
    this.desenhar();
  }
}
