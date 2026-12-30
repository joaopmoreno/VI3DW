// Câmera livre: girar, deslizar, voar e zoom na direção do cursor, tudo com amortecimento independente da taxa de quadros.
import * as THREE from 'three';

const amortecer = (a, b, taxa, dt) => b + (a - b) * Math.exp(-taxa * dt);
const EPS_POLO = 0.001;

export class CameraLivre {
  constructor(elemento) {
    this.el = elemento;
    this.persp = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
    this.orto = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
    this.ativa = this.persp;
    this.alvo = new THREE.Vector3();
    this.alvoQ = new THREE.Vector3();
    this.teta = this.tetaQ = 0.6;
    this.fi = this.fiQ = 1.25;
    this.dist = this.distQ = 5;
    this.raio = 1;
    this.frente = 0;
    this.suavidade = 14;
    this.teclas = new Set();
    this.vel = new THREE.Vector3();
    this.velocidadeVoo = 1;
    this.ponteiros = new Map();
    this.modo = null;
    this.seguir = null;
    this.aoMexer = () => {};
    this.reancorar = null; // função(x, y) → ponto da superfície sob o cursor
    this.ultimaRoda = { t: 0, x: 0, y: 0 };
    this.#eventos();
  }

  get camera() { return this.ativa; }

  dir(t = this.teta, f = this.fi, v = new THREE.Vector3()) {
    return v.set(Math.sin(f) * Math.sin(t), Math.cos(f), Math.sin(f) * Math.cos(t));
  }

  #eventos() {
    const el = this.el;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (this.bloqueado?.(e)) return;
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
      this.ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.modo = e.pointerType === 'touch' ? 'toque' : e.button === 2 ? 'olhar' : e.button === 1 || e.shiftKey ? 'deslizar' : 'girar';
      if (e.button === 1) e.preventDefault();
      this.aoMexer();
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.ponteiros.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (this.modo === 'toque' && this.ponteiros.size === 2) {
        const [a, b] = [...this.ponteiros.values()];
        const antes = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const depois = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoom(antes / (depois || 1), (a.x + b.x) / 2, (a.y + b.y) / 2);
        this.deslizar(dx / 2, dy / 2);
        return;
      }
      p.x = e.clientX; p.y = e.clientY;
      if (this.modo === 'olhar') this.olhar(dx, dy);
      else if (this.modo === 'deslizar') this.deslizar(dx, dy);
      else this.girar(dx, dy);
    });
    const soltar = (e) => { this.ponteiros.delete(e.pointerId); if (!this.ponteiros.size) this.modo = null; };
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', soltar);
    el.addEventListener('lostpointercapture', soltar);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const passo = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      if (this.modo === 'olhar') { this.velocidadeVoo = THREE.MathUtils.clamp(this.velocidadeVoo * Math.exp(-passo * 0.0015), 0.05, 20); return; }
      this.#ancorar(e.clientX, e.clientY);
      this.zoom(Math.exp(THREE.MathUtils.clamp(passo, -300, 300) * 0.0014), e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
      if (/^Key[WASDQE]$/.test(e.code)) { this.teclas.add(e.code[3]); this.aoMexer(); }
      this.turbo = e.shiftKey;
    });
    window.addEventListener('keyup', (e) => { this.teclas.delete(e.code[3]); this.turbo = e.shiftKey; });
    window.addEventListener('blur', () => { this.teclas.clear(); this.ponteiros.clear(); this.modo = null; });
  }

  girar(dx, dy) {
    const k = 2 * Math.PI / this.el.clientHeight * 0.75;
    this.tetaQ -= dx * k;
    this.fiQ = THREE.MathUtils.clamp(this.fiQ - dy * k, EPS_POLO, Math.PI - EPS_POLO);
    this.aoMexer();
  }

  /** Olhar em volta a partir da posição atual da câmera, como em um motor de jogo. */
  olhar(dx, dy) {
    const olho = this.dir(this.tetaQ, this.fiQ).multiplyScalar(this.distQ).add(this.alvoQ);
    const k = 0.0032;
    this.tetaQ -= dx * k;
    this.fiQ = THREE.MathUtils.clamp(this.fiQ - dy * k, EPS_POLO, Math.PI - EPS_POLO);
    this.alvoQ.copy(olho).sub(this.dir(this.tetaQ, this.fiQ).multiplyScalar(this.distQ));
    // Olhar precisa ser imediato para a câmera não balançar em volta do alvo.
    this.teta = this.tetaQ; this.fi = this.fiQ; this.alvo.copy(this.alvoQ); this.dist = this.distQ;
    this.aoMexer();
  }

  porPixel(d = this.distQ) { return 2 * d * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2)) / this.el.clientHeight; }

  deslizar(dx, dy) {
    const k = this.porPixel();
    const e = this.ativa.matrixWorld.elements;
    this.alvoQ.addScaledVector(new THREE.Vector3(e[0], e[1], e[2]), -dx * k).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), dy * k);
    this.aoMexer();
  }

  /** Aproxima mantendo fixo na tela o ponto sob o cursor. */
  zoom(fator, x, y) {
    const novo = THREE.MathUtils.clamp(this.distQ * fator, this.raio * 1e-3, this.raio * 200);
    const real = novo / this.distQ;
    if (x !== undefined) {
      const ponto = this.#pontoSobCursor(x, y);
      if (ponto) this.alvoQ.lerp(ponto, 1 - real);
    }
    this.distQ = novo;
    this.aoMexer();
  }

  /** No começo de cada gesto de zoom, traz o alvo para a profundidade da superfície apontada (sem mover a câmera). */
  #ancorar(x, y) {
    const u = this.ultimaRoda, agora = performance.now();
    const novo = agora - u.t > 260 || Math.hypot(x - u.x, y - u.y) > 24;
    this.ultimaRoda = { t: agora, x: novo ? x : u.x, y: novo ? y : u.y };
    const p = novo && this.reancorar?.(x, y);
    if (!p) return;
    const f = this.dir().negate(), olho = this.dir().multiplyScalar(this.dist).add(this.alvo);
    const fundo = p.clone().sub(olho).dot(f);
    if (fundo < this.raio * 1e-3) return;
    const razao = fundo / this.dist;
    const olhoQ = this.dir(this.tetaQ, this.fiQ).multiplyScalar(this.distQ).add(this.alvoQ);
    this.dist = fundo; this.distQ *= razao;
    this.alvo.copy(olho).addScaledVector(f, this.dist);
    this.alvoQ.copy(olhoQ).addScaledVector(this.dir(this.tetaQ, this.fiQ), -this.distQ);
  }

  #pontoSobCursor(x, y) {
    const r = this.el.getBoundingClientRect();
    const nx = ((x - r.left) / r.width) * 2 - 1, ny = 1 - ((y - r.top) / r.height) * 2;
    // Ponto no plano do alvo, na pose para onde a câmera está indo.
    const f = this.dir(this.tetaQ, this.fiQ).negate();
    const direita = new THREE.Vector3(Math.cos(this.tetaQ), 0, -Math.sin(this.tetaQ));
    const cima = direita.clone().cross(f);
    const h = this.distQ * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    return this.alvoQ.clone().addScaledVector(direita, nx * h * (r.width / r.height)).addScaledVector(cima, ny * h);
  }

  focarPonto(p, dist) { this.alvoQ.copy(p); if (dist) this.distQ = dist; this.aoMexer(); }

  enquadrar(caixa, { imediato = false, folga = 1.15 } = {}) {
    if (caixa.isEmpty()) return;
    const s = caixa.getBoundingSphere(new THREE.Sphere());
    this.raio = Math.max(s.radius, 1e-5);
    const v = THREE.MathUtils.degToRad(this.persp.fov / 2), h = Math.atan(Math.tan(v) * this.persp.aspect);
    this.alvoQ.copy(s.center);
    this.distQ = this.raio / Math.sin(Math.min(v, h)) * folga;
    if (imediato) this.pular();
    this.aoMexer();
  }

  pular() { this.alvo.copy(this.alvoQ); this.teta = this.tetaQ; this.fi = this.fiQ; this.dist = this.distQ; this.atualizar(0); }

  vista(nome) {
    // "frente" e afins giram com o modelo (no Minecraft a frente é -Z); os nomes de eixo são absolutos.
    const h = Math.PI / 2, b = this.frente;
    const [t, f] = { frente: [b, h], tras: [b + Math.PI, h], direita: [b - h, h], esquerda: [b + h, h], cima: [b, EPS_POLO], baixo: [b, Math.PI - EPS_POLO],
      '+x': [h, h], '-x': [-h, h], '+z': [0, h], '-z': [Math.PI, h], '+y': [0, EPS_POLO], '-y': [0, Math.PI - EPS_POLO] }[nome];
    // Gira pelo caminho mais curto.
    const volta = 2 * Math.PI;
    this.tetaQ = this.teta + ((((t - this.teta) % volta) + volta * 1.5) % volta) - Math.PI;
    this.fiQ = f;
    this.aoMexer();
  }

  projecao(orto) { this.ativa = orto ? this.orto : this.persp; this.atualizar(0); this.aoMexer(); }

  redimensionar(w, h) { this.persp.aspect = w / h; this.atualizar(0); }

  /** Devolve true enquanto a câmera ainda está em movimento. */
  atualizar(dt) {
    if (this.teclas.size || this.vel.lengthSq() > 1e-12) {
      const f = this.dir().negate(), d = new THREE.Vector3(Math.cos(this.teta), 0, -Math.sin(this.teta));
      const quer = new THREE.Vector3();
      const t = this.teclas;
      if (t.has('W')) quer.add(f); if (t.has('S')) quer.sub(f);
      if (t.has('D')) quer.add(d); if (t.has('A')) quer.sub(d);
      if (t.has('E')) quer.y += 1; if (t.has('Q')) quer.y -= 1;
      if (quer.lengthSq()) quer.normalize().multiplyScalar(this.raio * 1.1 * this.velocidadeVoo * (this.turbo ? 3 : 1));
      this.vel.x = amortecer(this.vel.x, quer.x, 10, dt); this.vel.y = amortecer(this.vel.y, quer.y, 10, dt); this.vel.z = amortecer(this.vel.z, quer.z, 10, dt);
      if (!quer.lengthSq() && this.vel.length() < this.raio * 1e-3) this.vel.set(0, 0, 0);
      this.alvoQ.addScaledVector(this.vel, dt);
      this.alvo.addScaledVector(this.vel, dt);
    }
    if (this.seguir) {
      const p = this.seguir.getWorldPosition(new THREE.Vector3());
      if (this.ultimoSeguido) { p.sub(this.ultimoSeguido); this.alvo.add(p); this.alvoQ.add(p); this.ultimoSeguido.add(p); } else this.ultimoSeguido = p;
    } else this.ultimoSeguido = null;

    const s = this.suavidade;
    this.teta = amortecer(this.teta, this.tetaQ, s, dt);
    this.fi = amortecer(this.fi, this.fiQ, s, dt);
    this.dist = Math.exp(amortecer(Math.log(this.dist), Math.log(this.distQ), s, dt));
    this.alvo.lerp(this.alvoQ, 1 - Math.exp(-s * dt));

    const c = this.ativa;
    c.position.copy(this.dir()).multiplyScalar(this.dist).add(this.alvo);
    // Perto do polo o "para cima" fixo perde a referência; usa a direção horizontal da câmera.
    c.up.set(0, 1, 0);
    if (this.fi < 0.02) c.up.set(-Math.sin(this.teta), 0, -Math.cos(this.teta));
    else if (this.fi > Math.PI - 0.02) c.up.set(Math.sin(this.teta), 0, Math.cos(this.teta));
    c.lookAt(this.alvo);
    if (c.isPerspectiveCamera) {
      const centro = c.position.distanceTo(this.centro ?? this.alvo);
      c.near = Math.max(Math.min(this.dist * 0.02, this.raio * 0.02), this.raio * 1e-4);
      c.far = Math.max(centro, this.dist) + this.raio * 60;
    } else {
      const h = this.dist * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2)), w = h * this.persp.aspect;
      Object.assign(c, { left: -w, right: w, top: h, bottom: -h, near: -this.raio * 60, far: this.dist + this.raio * 60 });
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return this.teclas.size > 0 || this.vel.lengthSq() > 0 || Math.abs(this.teta - this.tetaQ) > 1e-4 || Math.abs(this.fi - this.fiQ) > 1e-4
      || Math.abs(Math.log(this.dist / this.distQ)) > 1e-4 || this.alvo.distanceTo(this.alvoQ) > this.dist * 1e-5;
  }
}
