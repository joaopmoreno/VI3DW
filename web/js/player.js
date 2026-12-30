// Reprodução: um relógio próprio e contínuo; cada clipe só precisa saber se posicionar em um instante.
import * as THREE from 'three';
import { criarRepouso, criarEspelho, capturar, misturar, esquecerNos } from './pose.js';

const CANAIS = { quaternion: 'rotation', rotation: 'rotation', position: 'position', scale: 'scale', morphTargetInfluences: 'morph', visible: 'visible' };

export class ClipeThree {
  constructor(clip, raiz) {
    this.three = clip;
    this.nome = clip.name || 'animação';
    this.duracao = clip.duration;
    this.fps = clip.userData?.fps;
    this.loopOriginal = clip.userData?.loop;
    this.semAlvo = [...(clip.userData?.semAlvo ?? [])];
    this.eventos = [];
    this.extras = {};
    this.trilhas = [];
    this.tipo = 'amostrado';
    this.ligacoes = [];
    for (const t of clip.tracks) {
      let p;
      try { p = THREE.PropertyBinding.parseTrackName(t.name); } catch { continue; }
      const no = p.objectName === 'bones' ? raiz.getObjectByName(p.objectIndex) : THREE.PropertyBinding.findNode(raiz, p.nodeName);
      if (!no) { if (!this.semAlvo.includes(p.nodeName)) this.semAlvo.push(p.nodeName); continue; }
      this.trilhas.push({ alvo: no.name || no.type, no, canal: CANAIS[p.propertyName] ?? p.propertyName, tempos: t.times });
      this.ligacoes.push({ t, no: THREE.PropertyBinding.create(raiz, t.name), curva: null });
    }
    this.invalida = clip.tracks.some((t) => t.values.some?.((v) => typeof v === 'number' && !Number.isFinite(v)));
  }

  /** Aplica a pose do instante t. Nós sem trilha ficam como estão. */
  avaliar(t) {
    for (const l of this.ligacoes) l.no.setValue((l.curva ??= l.t.createInterpolant()).evaluate(t), 0);
  }

  /** Taxa de quadros provável, medida pelo menor intervalo entre chaves. */
  fpsProvavel() {
    if (this.fps) return this.fps;
    let menor = Infinity;
    for (const t of this.trilhas.slice(0, 40)) for (let i = 1; i < Math.min(t.tempos.length, 60); i++) { const d = t.tempos[i] - t.tempos[i - 1]; if (d > 1e-4) menor = Math.min(menor, d); }
    const f = 1 / menor;
    return f > 5 && f < 241 ? Math.round(f) : null;
  }
}

const v = new THREE.Vector3();

export class Player extends EventTarget {
  constructor() {
    super();
    this.asset = null;
    this.clipe = null;
    this.tempo = 0;
    this.tocando = false;
    this.velocidade = 1;
    this.loop = true;
    this.voltas = 0;
    this.transicao = 0; // segundos de mistura ao trocar de animação
    this.trecho = null; // [início, fim] em segundos
    this.espelhar = false;
    this.fixar = false; // prende o modelo no lugar
    this.ossoFixo = null; // null = automático
    this.sequencia = [];
    this.emSequencia = false;
    this.passo = 0;
  }

  avisar(tipo) { this.dispatchEvent(new Event(tipo)); }

  definirAsset(asset) {
    this.asset = asset;
    this.clipe = null;
    this.tempo = 0;
    this.tocando = false;
    this.mistura = null;
    this.trecho = null;
    this.ossoFixo = null;
    this.sequencia = [];
    this.emSequencia = false;
    if (asset) this.prepararAsset();
    this.avisar('mudou');
  }

  /** Refaz o que depende da pose de repouso. Chamar com o modelo parado. */
  prepararAsset() {
    const { asset } = this;
    asset.repousoRig ??= asset.repouso ?? null;
    const geral = criarRepouso(asset);
    asset.repouso = asset.repousoRig ?? geral;
    asset.espelho = criarEspelho(asset);
    esquecerNos(asset);
  }

  /** Clipes adicionados ou retirados depois de abrir. */
  clipesMudaram() {
    this.asset.repouso();
    this.prepararAsset();
  }

  get inicio() { return this.trecho ? this.trecho[0] : 0; }
  get fim() { return this.trecho ? this.trecho[1] : this.clipe?.duracao ?? 0; }

  escolher(clipe, tocar = this.tocando) {
    const antes = this.clipe;
    this.mistura = this.transicao > 0 && this.tocando && tocar && antes && clipe && antes !== clipe
      ? { clipe: antes, tempo: this.tempo, passou: 0, total: this.transicao, foto: [] } : null;
    if (!this.trocandoPasso) this.emSequencia = false;
    this.clipe = clipe;
    this.trecho = null;
    this.tempo = 0;
    this.voltas = 0;
    this.medirRaiz();
    this.tocando = !!clipe && tocar;
    this.aplicar();
    this.avisar('mudou');
  }

  tocar() {
    if (!this.clipe) { const c = this.asset?.clipes[0]; if (!c) return; this.escolher(c, true); return; }
    if (!this.loop && this.tempo >= this.fim) this.tempo = this.inicio;
    this.tocando = true;
    this.avisar('estado');
  }

  pausar() { this.tocando = false; this.avisar('estado'); }
  alternar() { if (this.tocando) this.pausar(); else this.tocar(); }

  irPara(t) {
    if (!this.clipe) return;
    this.mistura = null;
    this.tempo = THREE.MathUtils.clamp(t, 0, this.clipe.duracao);
    this.aplicar();
    this.avisar('tempo');
  }

  /** Coloca o modelo na pose de um clipe em um instante, com os ajustes ligados. */
  posar(clipe, t) {
    if (!this.asset) return;
    this.asset.repouso?.();
    if (clipe) clipe.avaliar(t);
    if (clipe && this.espelhar) this.asset.espelho?.();
  }

  aplicar() {
    if (!this.asset) return;
    const m = this.mistura;
    if (m) {
      this.posar(m.clipe, m.tempo);
      capturar(this.asset, m.foto);
      this.posar(this.clipe, this.tempo);
      const f = Math.min(1, m.passou / m.total);
      misturar(this.asset, m.foto, f * f * (3 - 2 * f));
    } else this.posar(this.clipe, this.tempo);
    this.prender();
  }

  // ---------- Manter no lugar ----------

  /** Descobre qual osso carrega o deslocamento do corpo e onde ele está no começo do clipe. */
  medirRaiz() {
    this.raizMovel = null;
    const { asset, clipe } = this, suporte = asset?.raiz.parent;
    if (!suporte) return;
    suporte.position.set(0, 0, 0);
    if (!clipe || !this.fixar) return;
    let no = this.ossoFixo;
    if (!no) {
      const comPosicao = [...new Set(clipe.trilhas.filter((t) => t.canal === 'position').map((t) => t.no))];
      const andou = new Map(comPosicao.map((o) => [o, 0])), ini = new Map();
      for (let k = 0; k <= 8; k++) {
        this.posar(clipe, (clipe.duracao * k) / 8);
        suporte.updateWorldMatrix(true, true);
        for (const o of comPosicao) {
          v.setFromMatrixPosition(o.matrixWorld);
          if (!k) ini.set(o, v.clone()); else andou.set(o, Math.max(andou.get(o), Math.hypot(v.x - ini.get(o).x, v.z - ini.get(o).z)));
        }
      }
      const maior = Math.max(0, ...andou.values());
      const nivel = (o) => { let n = 0; for (let x = o; x && x !== asset.raiz; x = x.parent) n++; return n; };
      no = maior > 1e-4 ? comPosicao.filter((o) => andou.get(o) > maior * 0.6).sort((a, b) => nivel(a) - nivel(b))[0] : null;
    }
    if (!no) return;
    this.posar(clipe, 0);
    suporte.updateWorldMatrix(true, true);
    this.raizMovel = { no, base: new THREE.Vector3().setFromMatrixPosition(no.matrixWorld) };
  }

  prender() {
    const suporte = this.asset.raiz.parent, r = this.raizMovel;
    if (!suporte) return;
    if (!this.fixar || !r) { if (suporte.position.lengthSq()) suporte.position.set(0, 0, 0); return; }
    suporte.position.set(0, 0, 0);
    r.no.updateWorldMatrix(true, false);
    v.setFromMatrixPosition(r.no.matrixWorld);
    suporte.position.set(r.base.x - v.x, 0, r.base.z - v.z);
  }

  /** Muda um ajuste de pose e refaz o quadro atual. */
  ajustar(campos) {
    Object.assign(this, campos);
    if ('fixar' in campos || 'ossoFixo' in campos || 'espelhar' in campos) this.medirRaiz();
    this.aplicar();
    this.avisar('ajuste');
  }

  // ---------- Sequência ----------

  tocarSequencia() {
    if (!this.sequencia.length) return;
    this.emSequencia = true;
    this.passo = -1;
    this.proximoPasso();
  }

  proximoPasso() {
    let i = this.passo + 1;
    if (i >= this.sequencia.length) { if (!this.loop) { this.emSequencia = false; this.pausar(); return; } i = 0; }
    this.passo = i;
    this.trocandoPasso = true;
    this.escolher(this.sequencia[i], true);
    this.trocandoPasso = false;
  }

  /** Avisa os sons e efeitos pelos quais o relógio passou neste quadro. */
  #eventos(de, ate, a, b) {
    for (const e of this.clipe.eventos) {
      const passou = (e.tempo > de && e.tempo <= ate) || (de === a && e.tempo === a) || (ate >= b && this.loop && e.tempo >= a && e.tempo < a + (ate - b));
      if (passou && e.tempo >= a && e.tempo <= b) this.dispatchEvent(new CustomEvent('evento', { detail: e }));
    }
  }

  /** Avança o relógio. Devolve true quando a pose mudou. */
  avancar(dt) {
    if (!this.tocando || !this.clipe) return false;
    dt *= this.velocidade;
    const m = this.mistura;
    if (m) {
      m.passou += dt;
      m.tempo = m.clipe.duracao > 0 ? (m.tempo + dt) % m.clipe.duracao : 0;
      if (m.passou >= m.total) this.mistura = null;
    }
    const a = this.inicio, b = this.fim, d = b - a, antes = this.tempo;
    this.tempo += dt;
    if (this.clipe.eventos?.length && dt > 0) this.#eventos(antes, this.tempo, a, b);
    if (d <= 1e-6) { if (this.clipe.three) this.tempo = a; } // pose única (ou só Molang)
    else if (this.tempo >= b || this.tempo < a) {
      if (this.emSequencia && this.tempo >= b) { this.proximoPasso(); return true; }
      if (this.loop) { this.voltas += Math.abs(Math.floor((this.tempo - a) / d)); this.tempo = a + ((((this.tempo - a) % d) + d) % d); } else {
        this.tempo = this.tempo < a ? a : b;
        this.tocando = false;
        this.aplicar();
        this.avisar('estado');
        return true;
      }
    }
    this.aplicar();
    return true;
  }
}
