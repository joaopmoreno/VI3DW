// Esqueleto sobreposto: ossos em octaedro, juntas de tamanho constante na tela, eixos e nomes.
import * as THREE from 'three';

const COR = { osso: 0xf3e9d2, sem: 0x9a8fae, sel: 0xff7a6b, sobre: 0xffffff, marcador: 0x7ed3c4 };
const v = new THREE.Vector3(), w = new THREE.Vector3(), y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), cor = new THREE.Color();

function octaedro() {
  const b = 0.16, p = [[0, 0, 0], [1, b, 0], [0, b, 1], [-1, b, 0], [0, b, -1], [0, 1, 0]];
  const tons = [0.62, 0.78, 0.55, 0.7, 1, 0.86, 0.72, 0.92];
  const pos = [], cores = [];
  [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]].forEach((f, i) => f.forEach((k) => { pos.push(...p[k]); cores.push(tons[i], tons[i], tons[i]); }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  return g;
}

/** O leitor de FBX cria cópias de um osso quando várias malhas o compartilham; todas representam o osso original. */
export function original(b) { while (b?.isBone && b.parent?.isBone && b.parent.name === b.name && b.position.lengthSq() < 1e-12) b = b.parent; return b; }

export class Esqueleto {
  constructor() {
    this.grupo = new THREE.Group();
    this.grupo.visible = false;
    this.nos = [];
    this.rotulos = 'selecao';
    this.eixos = false;
    this.selecionado = null;
    this.sobre = null;
    this.opacidade = 0.92;
  }

  definir(asset) {
    this.curto = null;
    for (const o of [...this.grupo.children]) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); this.grupo.remove(o); }
    this.nos = [];
    this.selecionado = this.sobre = null;
    this.tipo = 'ossos';
    if (!asset) return;
    const { raiz } = asset;
    raiz.traverse((o) => { if ((o.isBone && original(o) === o) || o.userData.marcador) this.nos.push(o); });
    if (!this.nos.some((n) => n.isBone)) {
      const an = new Set(asset.clipes.flatMap((c) => c.trilhas.map((t) => t.no)));
      an.forEach((o) => { if (!this.nos.includes(o)) this.nos.push(o); });
      this.tipo = an.size ? 'nós animados' : 'ossos';
    }
    this.indice = new Map(this.nos.map((n, i) => [n, i]));
    // Quais ossos realmente movem vértices.
    this.influencia = new Map();
    raiz.traverse((o) => {
      if (o.isSkinnedMesh && o.geometry.attributes.skinIndex) {
        const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
        for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) {
          if (sw.getComponent(i, k) > 0) { const b = original(o.skeleton.bones[si.getComponent(i, k)]); if (b) this.influencia.set(b, (this.influencia.get(b) ?? 0) + 1); }
        }
      } else if (o.isMesh && !o.userData.auxiliar) {
        let p = o.parent; while (p && !this.indice.has(p)) p = p.parent;
        if (p) this.influencia.set(p, (this.influencia.get(p) ?? 0) + o.geometry.attributes.position.count);
      }
    });
    const pai = (n) => { let p = n.parent; while (p && p !== raiz.parent) { if (this.indice.has(p)) return p; p = p.parent; } return null; };
    this.pais = this.nos.map(pai);
    this.filhos = new Map(this.nos.map((n) => [n, []]));
    this.pais.forEach((p, i) => p && this.filhos.get(p).push(this.nos[i]));
    this.ligacoes = this.nos.map((n, i) => [this.pais[i], n]).filter(([p]) => p);
    if (!this.nos.length) return;

    const mat = (extra) => new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, opacity: this.opacidade, toneMapped: false, fog: false, ...extra });
    this.barras = new THREE.InstancedMesh(octaedro(), mat({ vertexColors: true }), Math.max(1, this.ligacoes.length));
    this.barras.count = this.ligacoes.length;
    this.juntas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat(), this.nos.length);
    this.linhas = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false }));
    this.linhas.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.nos.length * 18), 3).setUsage(THREE.DynamicDrawUsage));
    const c = new Float32Array(this.nos.length * 18), rgb = [[1, 0.36, 0.4], [0.5, 0.85, 0.36], [0.36, 0.62, 1]];
    for (let i = 0; i < this.nos.length; i++) for (let e = 0; e < 3; e++) { c.set(rgb[e], i * 18 + e * 6); c.set(rgb[e], i * 18 + e * 6 + 3); }
    this.linhas.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
    [this.barras, this.linhas, this.juntas].forEach((o, i) => { o.frustumCulled = false; o.renderOrder = 1000 + i; o.raycast = () => {}; this.grupo.add(o); });
    this.tela = new Float32Array(this.nos.length * 3);
    this.pintar();
  }

  corDe(n) {
    if (n === this.selecionado) return COR.sel;
    if (n === this.sobre) return COR.sobre;
    if (!n.isBone && n.userData.marcador) return COR.marcador;
    return this.influencia.has(n) || !this.influencia.size || this.tipo !== 'ossos' ? COR.osso : COR.sem;
  }

  pintar() {
    if (!this.nos.length) return;
    this.nos.forEach((n, i) => this.juntas.setColorAt(i, cor.set(this.corDe(n))));
    this.ligacoes.forEach(([p], i) => this.barras.setColorAt(i, cor.set(this.corDe(p))));
    this.juntas.instanceColor.needsUpdate = true;
    if (this.barras.instanceColor) this.barras.instanceColor.needsUpdate = true;
  }

  /** Reposiciona tudo a partir das matrizes atuais. Chamar depois de atualizar a cena. */
  atualizar(camera, porPixel, altura, largura) {
    if (!this.grupo.visible || !this.nos.length) return;
    const pos = (n, r) => r.setFromMatrixPosition(n.matrixWorld);
    const px = (p) => (camera.isPerspectiveCamera ? porPixel(Math.max(1e-6, d.copy(p).sub(camera.position).dot(this.frente))) : porPixel());
    camera.getWorldDirection(this.frente ??= new THREE.Vector3());
    const curto = (this.curto ??= new Float32Array(this.nos.length)).fill(Infinity);
    this.ligacoes.forEach(([p, f], i) => {
      pos(p, v); pos(f, w);
      const passo = px(v);
      d.copy(w).sub(v);
      const len = d.length();
      if (len < 1e-7) { m.makeScale(0, 0, 0); } else {
        for (const n of [p, f]) { const k = this.indice.get(n); curto[k] = Math.min(curto[k], len); }
        q.setFromUnitVectors(y, d.divideScalar(len));
        const larg = Math.min(len * 0.1, passo * 9);
        m.compose(v, q, s.set(larg, len, larg));
      }
      this.barras.setMatrixAt(i, m);
    });
    q.identity();
    const eixo = this.linhas.geometry.attributes.position.array;
    this.nos.forEach((n, i) => {
      pos(n, v);
      const passo = px(v), sel = n === this.selecionado || n === this.sobre;
      m.compose(v, q, s.setScalar(sel ? passo * 5.5 : Math.min(passo * 3.2, Math.max(passo * 1.2, curto[i] * 0.16))));
      this.juntas.setMatrixAt(i, m);
      const mostrar = this.eixos || n === this.selecionado, tam = passo * (n === this.selecionado ? 46 : 20), e = n.matrixWorld.elements;
      for (let a = 0; a < 3; a++) {
        const o = i * 18 + a * 6, l = Math.hypot(e[a * 4], e[a * 4 + 1], e[a * 4 + 2]) || 1, k = mostrar ? tam / l : 0;
        eixo[o] = v.x; eixo[o + 1] = v.y; eixo[o + 2] = v.z;
        eixo[o + 3] = v.x + e[a * 4] * k; eixo[o + 4] = v.y + e[a * 4 + 1] * k; eixo[o + 5] = v.z + e[a * 4 + 2] * k;
      }
      w.copy(v).project(camera);
      this.tela[i * 3] = (w.x + 1) / 2 * largura; this.tela[i * 3 + 1] = (1 - w.y) / 2 * altura; this.tela[i * 3 + 2] = Math.abs(w.z) > 1 ? NaN : w.z;
    });
    this.barras.instanceMatrix.needsUpdate = this.juntas.instanceMatrix.needsUpdate = this.linhas.geometry.attributes.position.needsUpdate = true;
  }

  desenharRotulos(g, largura, altura) {
    if (!this.grupo.visible || this.rotulos === 'nenhum' || !this.nos.length) return;
    g.font = '500 11.5px Archivo, sans-serif';
    g.textBaseline = 'middle';
    const ocupado = [];
    const escrever = (i, forte) => {
      const x = this.tela[i * 3], yy = this.tela[i * 3 + 1];
      if (Number.isNaN(this.tela[i * 3 + 2]) || x < 0 || yy < 0 || x > largura || yy > altura) return;
      const t = this.nos[i].name || '(sem nome)', w2 = g.measureText(t).width + 10, r = [x + 9, yy - 9, w2, 18];
      if (!forte && ocupado.some((o) => r[0] < o[0] + o[2] && r[0] + r[2] > o[0] && r[1] < o[1] + o[3] && r[1] + r[3] > o[1])) return;
      ocupado.push(r);
      g.fillStyle = forte ? '#ff7a6b' : 'rgba(33,29,42,.82)';
      g.beginPath(); g.roundRect(...r, 4); g.fill();
      g.fillStyle = forte ? '#2a1512' : '#f3e9d2';
      g.fillText(t, r[0] + 5, yy + 0.5);
    };
    if (this.indice.has(this.selecionado)) escrever(this.indice.get(this.selecionado), true);
    if (this.indice.has(this.sobre) && this.sobre !== this.selecionado) escrever(this.indice.get(this.sobre), false);
    if (this.rotulos === 'todos') this.nos.map((_, i) => i).sort((a, b) => this.tela[a * 3 + 2] - this.tela[b * 3 + 2]).forEach((i) => { if (this.nos[i] !== this.selecionado) escrever(i, false); });
  }

  /** Osso mais próximo do cursor: primeiro as juntas, depois as barras. */
  pegar(x, yy) {
    if (!this.grupo.visible || !this.nos.length) return null;
    let melhor = null, dist = 11;
    for (let i = 0; i < this.nos.length; i++) {
      if (Number.isNaN(this.tela[i * 3 + 2])) continue;
      const k = Math.hypot(this.tela[i * 3] - x, this.tela[i * 3 + 1] - yy);
      if (k < dist) { dist = k; melhor = this.nos[i]; }
    }
    if (melhor) return melhor;
    dist = 6;
    for (const [p, f] of this.ligacoes) {
      const a = this.indice.get(p) * 3, b = this.indice.get(f) * 3, T = this.tela;
      if (Number.isNaN(T[a + 2]) || Number.isNaN(T[b + 2])) continue;
      const dx = T[b] - T[a], dy = T[b + 1] - T[a + 1], t = THREE.MathUtils.clamp(((x - T[a]) * dx + (yy - T[a + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const k = Math.hypot(T[a] + dx * t - x, T[a + 1] + dy * t - yy);
      if (k < dist) { dist = k; melhor = p; }
    }
    return melhor;
  }
}
