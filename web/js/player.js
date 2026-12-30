// Reprodução: um relógio próprio e contínuo; cada clipe só precisa saber se posicionar em um instante.
import * as THREE from 'three';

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
    for (const t of clip.tracks) {
      let p;
      try { p = THREE.PropertyBinding.parseTrackName(t.name); } catch { continue; }
      const no = p.objectName === 'bones' ? raiz.getObjectByName(p.objectIndex) : THREE.PropertyBinding.findNode(raiz, p.nodeName);
      if (!no) { if (!this.semAlvo.includes(p.nodeName)) this.semAlvo.push(p.nodeName); continue; }
      this.trilhas.push({ alvo: no.name || no.type, no, canal: CANAIS[p.propertyName] ?? p.propertyName, tempos: t.times });
    }
    this.invalida = clip.tracks.some((t) => t.values.some?.((v) => typeof v === 'number' && !Number.isFinite(v)));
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
  }

  avisar(tipo) { this.dispatchEvent(new Event(tipo)); }

  definirAsset(asset) {
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.asset = asset;
    this.clipe = null;
    this.tempo = 0;
    this.tocando = false;
    this.mixer = asset ? new THREE.AnimationMixer(asset.raiz) : null;
    this.avisar('mudou');
  }

  escolher(clipe, tocar = this.tocando) {
    this.mixer?.stopAllAction();
    this.asset?.repouso?.();
    this.clipe = clipe;
    this.tempo = 0;
    this.voltas = 0;
    this.acao = null;
    if (clipe?.three) {
      this.acao = this.mixer.clipAction(clipe.three);
      this.acao.setLoop(THREE.LoopRepeat, Infinity);
      this.acao.reset().play();
    }
    this.tocando = !!clipe && tocar;
    this.aplicar();
    this.avisar('mudou');
  }

  tocar() {
    if (!this.clipe) { const c = this.asset?.clipes[0]; if (!c) return; this.escolher(c, true); return; }
    if (!this.loop && this.tempo >= this.clipe.duracao) this.tempo = 0;
    this.tocando = true;
    this.avisar('estado');
  }

  pausar() { this.tocando = false; this.avisar('estado'); }
  alternar() { if (this.tocando) this.pausar(); else this.tocar(); }

  irPara(t) {
    if (!this.clipe) return;
    this.tempo = THREE.MathUtils.clamp(t, 0, this.clipe.duracao);
    this.aplicar();
    this.avisar('tempo');
  }

  aplicar() {
    if (!this.clipe) return;
    if (this.acao) { this.acao.time = this.tempo; this.mixer.update(0); } else this.clipe.avaliar(this.tempo);
  }

  /** Avança o relógio. Devolve true quando a pose mudou. */
  avancar(dt) {
    if (!this.tocando || !this.clipe) return false;
    const d = this.clipe.duracao;
    this.tempo += dt * this.velocidade;
    if (d <= 1e-6) this.tempo = this.clipe.three ? 0 : this.tempo; // pose única (ou só Molang)
    else if (this.tempo >= d || this.tempo < 0) {
      if (this.loop) { this.voltas += Math.abs(Math.floor(this.tempo / d)); this.tempo = ((this.tempo % d) + d) % d; } else {
        this.tempo = this.tempo < 0 ? 0 : d;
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
