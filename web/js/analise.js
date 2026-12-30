// Ferramentas de análise desenhadas sobre a cena: rastro do osso, quadros-fantasma, medidas, anotações e boneco de escala.
import * as THREE from 'three';
import { malhas } from './shading.js';

const v = new THREE.Vector3(), w = new THREE.Vector3();
const visivel = (o, ate) => { for (let p = o; p && p !== ate; p = p.parent) if (!p.visible) return false; return true; };

/** Caminho que um osso percorre durante a animação. */
export class Rastro {
  constructor() {
    this.ativo = false;
    this.grupo = new THREE.Group();
    const mat = { vertexColors: true, depthTest: false, transparent: true, toneMapped: false };
    this.linha = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial(mat));
    this.pontos = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ ...mat, size: 5, sizeAttenuation: false }));
    for (const o of [this.linha, this.pontos]) { o.frustumCulled = false; o.renderOrder = 990; o.raycast = () => {}; this.grupo.add(o); }
    this.grupo.visible = false;
  }

  calcular(player, no) {
    const c = player.clipe, dur = player.fim - player.inicio;
    this.grupo.visible = !!(this.ativo && c && no && dur > 1e-3);
    if (!this.grupo.visible) return;
    const fps = Math.min(60, c.fpsProvavel?.() ?? 30), n = THREE.MathUtils.clamp(Math.round(dur * fps), 12, 600);
    const pos = new Float32Array((n + 1) * 3), cor = new Float32Array((n + 1) * 3), a = new THREE.Color('#6cb8ff'), b = new THREE.Color('#ff7a6b'), k = new THREE.Color();
    for (let i = 0; i <= n; i++) {
      player.posar(c, player.inicio + (dur * i) / n);
      player.prender();
      no.updateWorldMatrix(true, false);
      v.setFromMatrixPosition(no.matrixWorld).toArray(pos, i * 3);
      k.lerpColors(a, b, i / n).toArray(cor, i * 3);
    }
    player.aplicar();
    for (const o of [this.linha, this.pontos]) {
      o.geometry.dispose();
      o.geometry = new THREE.BufferGeometry();
      o.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      o.geometry.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    }
  }
}

/** Poses antes e depois da atual, translúcidas. Usa as malhas originais com um esqueleto congelado, sem copiar geometria. */
export class Fantasmas {
  constructor() {
    this.ativo = false;
    this.quantos = 2;
    this.passo = 0.1;
    this.grupo = new THREE.Group();
    this.poses = [];
  }

  limpar() {
    for (const p of this.poses) { p.mat.dispose(); for (const { c } of p.pares) c.skeleton?.dispose?.(); }
    this.grupo.clear();
    this.poses = [];
  }

  montar(asset) {
    this.limpar();
    if (!asset || !this.ativo) return;
    const ms = malhas(asset.raiz);
    for (let i = 1; i <= this.quantos; i++) for (const lado of [-1, 1]) {
      const mat = new THREE.MeshBasicMaterial({ color: lado < 0 ? 0x6cb8ff : 0xff7a6b, transparent: true, opacity: 0.26 / i ** 0.6, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const pares = ms.map((o) => {
        let c;
        if (o.isSkinnedMesh) {
          c = new THREE.SkinnedMesh(o.geometry, mat);
          const sk = new THREE.Skeleton(o.skeleton.bones, o.skeleton.boneInverses);
          sk.update = () => {}; // só muda quando a pose do fantasma muda
          c.bind(sk, o.bindMatrix);
        } else c = new THREE.Mesh(o.geometry, mat);
        if (o.morphTargetInfluences) { c.morphTargetInfluences = o.morphTargetInfluences.slice(); c.morphTargetDictionary = o.morphTargetDictionary; }
        c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
        c.frustumCulled = false;
        c.raycast = () => {};
        c.renderOrder = 3;
        this.grupo.add(c);
        return { o, c };
      });
      this.poses.push({ k: i * lado, mat, pares });
    }
  }

  atualizar(player, asset) {
    this.grupo.visible = !!(this.ativo && player.clipe && this.poses.length);
    if (!this.grupo.visible) return;
    const a = player.inicio, b = player.fim, d = b - a;
    for (const { k, pares } of this.poses) {
      let t = player.tempo + k * this.passo, fora = d <= 0;
      if (t < a || t > b) { if (player.loop && d > 0) t = a + ((((t - a) % d) + d) % d); else fora = true; }
      if (!fora) { player.posar(player.clipe, t); player.prender(); asset.raiz.updateWorldMatrix(true, true); }
      for (const { o, c } of pares) {
        c.visible = !fora && visivel(o, asset.raiz.parent);
        if (!c.visible) continue;
        c.matrixWorld.copy(o.matrixWorld);
        if (c.isSkinnedMesh) { c.bindMatrixInverse.copy(c.matrixWorld).invert(); THREE.Skeleton.prototype.update.call(c.skeleton); }
        if (c.morphTargetInfluences) o.morphTargetInfluences.forEach((x, i) => { c.morphTargetInfluences[i] = x; });
      }
    }
    player.aplicar();
    asset.raiz.updateWorldMatrix(true, true);
  }
}

/** Prende um ponto da superfície ao osso que mais o move, para acompanhar a animação. */
export function ancorar(acerto) {
  let no = acerto.object;
  if (no.isSkinnedMesh && acerto.face) {
    const g = no.geometry, i = acerto.face.a;
    let melhor = 0, osso = null;
    for (let k = 0; k < 4; k++) { const p = g.attributes.skinWeight.getComponent(i, k); if (p > melhor) { melhor = p; osso = no.skeleton.bones[g.attributes.skinIndex.getComponent(i, k)]; } }
    no = osso ?? no;
  }
  return { no, local: no.worldToLocal(acerto.point.clone()) };
}
const ponto = (a, r) => r.copy(a.local).applyMatrix4(a.no.matrixWorld);

/** Medidas e anotações presas ao modelo. */
export class Marcas {
  constructor() {
    this.medidas = [];
    this.notas = [];
    this.pendente = null;
    this.linhas = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf2b84b, depthTest: false, transparent: true, toneMapped: false }));
    this.linhas.frustumCulled = false; this.linhas.renderOrder = 995; this.linhas.raycast = () => {};
  }

  limpar() { this.medidas = []; this.notas = []; this.pendente = null; }
  distancia(m) { return ponto(m.a, v).distanceTo(ponto(m.b, w)); }

  atualizar() {
    const p = [];
    for (const m of this.medidas) p.push(...ponto(m.a, v).toArray(), ...ponto(m.b, w).toArray());
    this.linhas.visible = p.length > 0;
    if (!p.length) return;
    const g = this.linhas.geometry;
    if (g.attributes.position?.count !== p.length / 3) { g.dispose(); this.linhas.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); } else { g.attributes.position.array.set(p); g.attributes.position.needsUpdate = true; }
  }

  desenhar(g, camera, largura, altura, unidade, formatar) {
    const naTela = (q) => { q.project(camera); return Math.abs(q.z) > 1 ? null : [(q.x + 1) / 2 * largura, (1 - q.y) / 2 * altura]; };
    const etiqueta = (x, y, t, fundo, cor) => {
      const l = g.measureText(t).width + 12;
      g.fillStyle = fundo; g.beginPath(); g.roundRect(x, y - 10, l, 20, 5); g.fill();
      g.fillStyle = cor; g.fillText(t, x + 6, y + 0.5);
    };
    g.font = '600 12px Archivo, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const bola = (q, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(q[0], q[1], 4, 0, 7); g.fill(); };
    for (const m of this.medidas) {
      const d = this.distancia(m), a = naTela(ponto(m.a, v)), b = naTela(ponto(m.b, w));
      if (a) bola(a, '#f2b84b'); if (b) bola(b, '#f2b84b');
      if (a && b) etiqueta((a[0] + b[0]) / 2 + 6, (a[1] + b[1]) / 2, `${formatar(d)} ${unidade}`, '#f2b84b', '#2a2433');
    }
    if (this.pendente) { const a = naTela(ponto(this.pendente, v)); if (a) bola(a, '#f2b84b'); }
    this.notas.forEach((n, i) => {
      const a = naTela(ponto(n.ancora, v));
      if (!a) return;
      g.fillStyle = '#f3e9d2'; g.beginPath(); g.arc(a[0], a[1], 10, 0, 7); g.fill();
      g.fillStyle = '#2a2433'; g.textAlign = 'center'; g.fillText(String(i + 1), a[0], a[1] + 0.5); g.textAlign = 'left';
      if (n.texto) etiqueta(a[0] + 14, a[1], n.texto, 'rgba(33,29,42,.88)', '#f3e9d2');
    });
  }
}

/** Figura neutra com as medidas do jogador do Minecraft (1,875 bloco), olhando para -Z. */
export function criarBoneco() {
  const g = new THREE.Group(), u = 0.9375 / 16;
  g.name = 'boneco';
  const mat = new THREE.MeshStandardMaterial({ color: 0xb9b1c4, roughness: 0.9 });
  const parte = (t, p, pai = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...t.map((x) => x * u)), mat); m.position.set(...p.map((x) => x * u)); m.castShadow = true; m.raycast = () => {}; m.userData.auxiliar = true; pai.add(m); return m; };
  parte([8, 8, 8], [0, 28, 0]); parte([8, 12, 4], [0, 18, 0]);
  parte([3.9, 12, 3.9], [2, 6, 0]); parte([3.9, 12, 3.9], [-2, 6, 0]); parte([4, 12, 4], [-6, 18, 0]);
  const braco = new THREE.Group(); braco.position.set(5 * u, 22 * u, 0); g.add(braco); g.userData.braco = braco;
  parte([4, 12, 4], [1, -4, 0], braco);
  g.userData.auxiliar = true;
  return g;
}
