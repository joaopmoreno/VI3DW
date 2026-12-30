// Cena, luzes, grade, seleção e o laço de renderização.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraLivre } from './camera.js';
import { Esqueleto } from './skeleton.js';
import { Sombreador, malhas } from './shading.js';
import { Player } from './player.js';
import { Rastro, Fantasmas, Marcas, ancorar, criarBoneco } from './analise.js';
import { matrizDoItem } from './itens.js';
import { Efeitos } from './efeitos.js';
import { medida } from './ui/dom.js';

export const FUNDOS = {
  estudio: ['Estúdio', '#6c6876', '#3b3843'], escuro: ['Escuro', '#26232c', '#17151b'], claro: ['Claro', '#f1eff4', '#c9c5d0'],
  ceu: ['Céu', '#6fa3d8', '#cfe2ee'], croma: ['Verde', '#19b34a', '#19b34a'],
};

export class Viewer {
  constructor(canvas, rotulos, player) {
    this.canvas = canvas;
    this.player = player;
    this.rotulos = rotulos;
    this.g2d = rotulos.getContext('2d');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.cena = new THREE.Scene();
    // posto (posição de item) > palco (eixo vertical e raiz fixa) > modelo
    this.posto = new THREE.Group();
    this.palco = new THREE.Group();
    this.posto.add(this.palco);
    this.cena.add(this.posto);
    this.cam = new CameraLivre(canvas);
    this.cam.aoMexer = () => this.pedir();
    this.esqueleto = new Esqueleto();
    this.cena.add(this.esqueleto.grupo);
    this.sombreador = new Sombreador();
    this.rastro = new Rastro();
    this.fantasmas = new Fantasmas();
    this.marcacoes = new Marcas();
    this.cena.add(this.rastro.grupo, this.fantasmas.grupo, this.marcacoes.linhas);
    this.efeitos = new Efeitos(this);
    this.player.addEventListener('evento', (e) => this.efeitos.disparar(e.detail));
    this.outro = null;
    this.ferramenta = null;
    this.posicao = null;
    this.relogio = 0;
    this.sujo = 2;
    this.fps = 0;
    this.aoSelecionarOsso = this.aoSelecionarMalha = this.aoQuadro = this.aoMarcar = () => {};
    this.#luzes();
    this.#chao();
    this.fundo('estudio');
    this.cam.reancorar = (x, y) => this.#superficie(x, y);
    this.#mouse();
    new ResizeObserver(() => this.redimensionar()).observe(canvas.parentElement);
    this.redimensionar();
    this.renderer.setAnimationLoop((t) => this.#quadro(t));
  }

  pedir(n = 2) { this.sujo = Math.max(this.sujo, n); }

  #luzes() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.ambiente = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.sol = new THREE.DirectionalLight(0xffffff, 1.6);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    this.sol.shadow.normalBias = 0.02;
    this.difusa = new THREE.HemisphereLight(0xffffff, 0xd8d2e0, 0);
    this.cena.add(this.sol, this.sol.target, this.difusa);
    this.luz = { giro: 0.7, forca: 1, exposicao: 1 };
  }

  iluminar(parcial = {}) {
    Object.assign(this.luz, parcial);
    const pixel = this.asset?.estilo === 'pixel', { giro, forca } = this.luz, r = this.cam.raio * 4;
    // Pixel art precisa da cor exata da textura; PBR usa reflexos de estúdio e tone mapping neutro.
    this.cena.environment = pixel ? null : this.ambiente;
    this.cena.environmentIntensity = 0.75 * forca;
    this.cena.environmentRotation.y = giro;
    this.sol.intensity = (pixel ? 1.5 : 1.7) * forca;
    this.difusa.intensity = pixel ? 2.0 * forca : 0.25 * forca;
    this.renderer.toneMapping = pixel ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = this.luz.exposicao;
    const c = this.centro ?? new THREE.Vector3();
    this.sol.target.position.copy(c);
    this.sol.position.set(Math.sin(giro), 1.25, Math.cos(giro)).normalize().multiplyScalar(r).add(c);
    const s = this.sol.shadow.camera, k = this.cam.raio * 1.6;
    Object.assign(s, { left: -k, right: k, top: k, bottom: -k, near: r * 0.1, far: r * 2.5 });
    s.updateProjectionMatrix();
    this.pedir();
  }

  #chao() {
    this.sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.32 }));
    this.sombra.receiveShadow = true;
    this.grade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { passo: { value: 1 }, raio: { value: 10 }, tom: { value: new THREE.Color('#f3e9d2') }, forca: { value: 0.3 } },
      vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix*vec4(position,1.); p = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 p; uniform float passo, raio, forca; uniform vec3 tom;
        float linha(float s){ vec2 c = p.xz/s, f = fwidth(c); vec2 g = abs(fract(c-.5)-.5)/f; return (1.-min(min(g.x,g.y),1.))*(1.-smoothstep(.25,.6,max(f.x,f.y))); }
        void main(){
          float a = max(linha(passo)*.45, linha(passo*10.)*.9);
          vec2 e = abs(p.xz)/fwidth(p.xz); vec3 c = tom;
          if (e.y < 1.) { c = vec3(1.,.36,.4); a = 1.6; } if (e.x < 1.) { c = vec3(.36,.62,1.); a = 1.6; }
          a *= forca*(1.-smoothstep(raio*.35, raio, length(p.xz)));
          if (a < .003) discard; gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }` }));
    this.grade.renderOrder = -1;
    this.sombra.raycast = this.grade.raycast = () => {};
    this.cena.add(this.sombra, this.grade);
  }

  fundo(id, cor) {
    const [, a, b] = FUNDOS[id] ?? ['', cor, cor];
    this.fundoAtual = id;
    const c = document.createElement('canvas'); c.width = 4; c.height = 512;
    const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 512);
    d.addColorStop(0, a); d.addColorStop(1, b); g.fillStyle = d; g.fillRect(0, 0, 4, 512);
    this.cena.background?.dispose?.();
    this.cena.background = Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace });
    const claro = id === 'claro' || id === 'ceu';
    document.body.classList.toggle('fundo-claro', claro);
    this.grade.material.uniforms.tom.value.set(claro ? '#3d3547' : '#f3e9d2');
    this.grade.material.uniforms.forca.value = claro ? 0.45 : 0.3;
    this.pedir();
  }

  definir(asset) {
    this.efeitos.parar();
    this.comparar(null);
    this.posicaoItem(null, false);
    this.mostrarBoneco(false);
    this.marcacoes.limpar();
    this.rastro.grupo.visible = false;
    this.fantasmas.limpar();
    this.sombreador.limpar();
    if (this.asset) this.#descartar(this.asset);
    this.asset = asset;
    this.palco.clear();
    this.palco.rotation.set(0, 0, 0);
    this.palco.position.set(0, 0, 0);
    this.malhaSel = null;
    this.caixaSel?.removeFromParent();
    this.cam.seguir = null;
    if (!asset) { this.esqueleto.definir(null); this.pedir(); return; }
    this.palco.add(asset.raiz);
    if (asset.zParaCima) this.palco.rotation.x = -Math.PI / 2;
    asset.raiz.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isSkinnedMesh || o.morphTargetInfluences) o.frustumCulled = false;
      o.castShadow = o.receiveShadow = true;
      for (const m of [o.material].flat()) for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k]?.magFilter === THREE.LinearFilter) m[k].anisotropy = 8;
    });
    this.esqueleto.definir(asset);
    this.sombreador.definir(asset);
    this.fantasmas.montar(asset);
    this.renderer.compile(this.cena, this.cam.camera);
    this.assentar(true);
    this.pedir(30);
  }

  /** Mede o modelo, ajusta chão, luz e câmera. */
  assentar(imediato = false) {
    const caixa = this.medirTudo();
    this.caixa = caixa;
    this.centro = caixa.getCenter(new THREE.Vector3());
    this.cam.centro = this.centro;
    this.cam.vel.set(0, 0, 0);
    if (imediato) { this.cam.frente = this.asset.rig && !this.asset.clipes.some((c) => c.three) ? Math.PI : 0; this.cam.tetaQ = this.cam.teta = this.cam.frente + 0.6; this.cam.fiQ = this.cam.fi = 1.25; }
    this.cam.enquadrar(caixa, { imediato });
    const r = this.cam.raio, y = caixa.isEmpty() ? 0 : caixa.min.y;
    this.sombra.position.set(this.centro.x, y - r * 0.001, this.centro.z);
    this.sombra.scale.setScalar(r * 12);
    this.grade.position.y = y - r * 0.002;
    this.grade.scale.setScalar(r * 14);
    this.grade.material.uniforms.passo.value = 10 ** Math.floor(Math.log10(r * 1.2));
    this.grade.material.uniforms.raio.value = r * 12;
    this.iluminar();
  }

  /** Caixa de tudo o que está em cena: modelo, comparação e boneco. */
  medirTudo() {
    const c = this.medir();
    if (this.outro) c.union(this.medir(this.outro.palco));
    if (this.boneco) c.union(new THREE.Box3().setFromObject(this.boneco));
    return c;
  }

  medir(objeto = this.palco) {
    (objeto === this.palco ? this.posto : objeto).updateWorldMatrix(true, true);
    const caixa = new THREE.Box3(), b = new THREE.Box3();
    objeto.traverse((o) => {
      if (o.userData.auxiliar) return;
      if ((o.isMesh || o.isPoints || o.isLine) && visivel(o, this.palco) && o.geometry.attributes.position?.count) {
        if (o.isSkinnedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); }
        if (!b.isEmpty() && Number.isFinite(b.min.x + b.max.x)) caixa.union(b.applyMatrix4(o.matrixWorld));
      }
    });
    if (caixa.isEmpty()) objeto.traverse((o) => { if (o.isBone) caixa.expandByPoint(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)); });
    return caixa;
  }

  #descartar(asset) {
    asset.raiz.traverse((o) => {
      o.geometry?.dispose();
      o.skeleton?.dispose?.();
      for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
    });
  }

  redimensionar() {
    if (this.exportando) return;
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.rotulos.width = w * dpr; this.rotulos.height = h * dpr;
    this.g2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cam.redimensionar(w, h);
    this.largura = w; this.altura = h;
    this.pedir();
    if (this.asset) this.desenhar(); // mudar o tamanho apaga a tela; redesenha já para não piscar
  }

  #quadro(agora) {
    if (this.exportando) { this.antes = agora; return; }
    const dt = Math.min(0.1, Math.max(0, (agora - (this.antes ?? agora)) / 1000));
    this.antes = agora;
    this.relogio += dt;
    const mexeu = this.player.avancar(dt);
    if (this.asset?.aoAtualizar) { this.asset.aoAtualizar(this.relogio); this.pedir(); }
    if (mexeu) this.cena.updateMatrixWorld();
    if (this.efeitos.avancar(dt, this.cam.camera)) this.pedir();
    const camera = this.cam.atualizar(dt);
    if (!mexeu && !camera && this.sujo <= 0) { this.marcas = null; return; }
    this.sujo--;
    if (this.asset?.molang) this.asset.molang.distanciaCamera = this.cam.camera.position.length();
    this.desenhar();
    this.#medirFps(agora);
    this.aoQuadro(mexeu);
  }

  desenhar() {
    if (this.asset) {
      this.outro?.sincronizar();
      if (this.fantasmas.ativo) this.fantasmas.atualizar(this.player, this.asset);
    }
    this.#virarPlacas();
    this.cena.updateMatrixWorld();
    this.marcacoes.atualizar();
    this.esqueleto.atualizar(this.cam.camera, (d) => this.cam.porPixel(d ?? this.cam.dist), this.altura, this.largura);
    this.renderer.render(this.cena, this.cam.camera);
    this.g2d.clearRect(0, 0, this.largura, this.altura);
    this.esqueleto.desenharRotulos(this.g2d, this.largura, this.altura);
    this.efeitos.desenhar(this.g2d, this.cam.camera, this.largura, this.altura);
    if (this.asset) this.marcacoes.desenhar(this.g2d, this.cam.camera, this.largura, this.altura, this.asset.unidade, medida);
  }

  /** Billboards do Blockbench encaram a câmera a cada quadro: `lookat` mira nela, `rotate` só copia o giro. */
  #virarPlacas() {
    const placas = [...(this.asset?.placas ?? []), ...(this.outro?.asset.placas ?? [])];
    if (!placas.length) return;
    const pai = new THREE.Quaternion(), p = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0), cam = this.cam.camera;
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
    for (const { m, modo } of placas) {
      m.parent.updateWorldMatrix(true, false);
      m.parent.getWorldQuaternion(pai).invert();
      p.copy(m.position).applyMatrix4(m.parent.matrixWorld);
      const alvo = modo.startsWith('rotate') ? frente : p.subVectors(cam.position, p).normalize();
      if (modo.endsWith('_y')) m.quaternion.setFromAxisAngle(cima, Math.atan2(alvo.x, alvo.z));
      else if (alvo === frente) m.quaternion.copy(cam.quaternion);
      else m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(cam.position, p.subVectors(cam.position, alvo), cima));
      m.quaternion.premultiply(pai);
    }
  }

  // ---------- Comparar, boneco e posições de item ----------

  /** Mostra outro modelo ao lado, tocando em sincronia. null retira. */
  comparar(asset) {
    if (this.outro) {
      const { lado, sombreador, asset: velho } = this.outro;
      sombreador.limpar();
      lado.removeFromParent();
      this.#descartar(velho);
      this.outro = null;
    }
    if (!asset) { this.pedir(); return; }
    const lado = new THREE.Group(), palco = new THREE.Group(), player = new Player(), sombreador = new Sombreador();
    lado.add(palco); palco.add(asset.raiz);
    if (asset.zParaCima) palco.rotation.x = -Math.PI / 2;
    asset.raiz.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.isSkinnedMesh || o.morphTargetInfluences) o.frustumCulled = false; } });
    this.cena.add(lado);
    player.definirAsset(asset);
    const a = this.medir(), b = this.medir(palco), ta = a.getSize(new THREE.Vector3()), tb = b.getSize(new THREE.Vector3());
    lado.position.set(a.max.x - b.min.x + Math.max(ta.x, tb.x) * 0.25, a.min.y - b.min.y, a.getCenter(new THREE.Vector3()).z - b.getCenter(new THREE.Vector3()).z);
    sombreador.modo = this.sombreador.modo; sombreador.arame = this.sombreador.arame;
    sombreador.definir(asset);
    const principal = this.player;
    this.outro = {
      asset, lado, palco, player, sombreador, mesmoRitmo: false,
      escolher(c) { player.fixar = principal.fixar; player.espelhar = principal.espelhar; player.escolher(c, false); },
      sincronizar() {
        const d2 = player.clipe?.duracao ?? 0, d1 = principal.fim - principal.inicio;
        if (!(d2 > 0) || !principal.clipe) return;
        const t = principal.tempo - principal.inicio;
        player.tempo = this.mesmoRitmo && d1 > 0 ? (t / d1) * d2 : (principal.voltas * d1 + t) % d2;
        player.aplicar();
      },
    };
    this.assentar();
  }

  mostrarBoneco(liga, junto = true) {
    this.boneco?.removeFromParent();
    this.boneco = null;
    if (liga) {
      const c = this.medir();
      this.boneco = criarBoneco();
      if (junto) this.boneco.position.set(c.min.x - 0.75, c.min.y, (c.min.z + c.max.z) / 2);
      this.cena.add(this.boneco);
    }
    this.pedir();
  }

  /** Mostra um item do Minecraft como o jogo mostra. null volta ao normal. */
  posicaoItem(id, enquadrar = true) {
    if (!id && !this.posicao) return;
    const c = this.cam;
    if (this.fovAntes) { c.persp.fov = this.fovAntes; this.fovAntes = null; }
    this.posicao = id;
    this.posto.matrix.identity();
    if (id) this.posto.matrix.copy(matrizDoItem(this.asset.display, id));
    this.posto.matrix.decompose(this.posto.position, this.posto.quaternion, this.posto.scale);
    const comBoneco = id === 'thirdperson_righthand' || id === 'head';
    this.mostrarBoneco(comBoneco, false);
    if (comBoneco && id !== 'head') this.boneco.userData.braco.rotation.x = THREE.MathUtils.degToRad(18);
    if (!enquadrar) return;
    this.assentar(true);
    if (id === 'gui' || id === 'fixed') { c.vista(id === 'gui' ? '+z' : 'frente'); c.pular(); }
    if (id === 'firstperson_righthand') {
      this.fovAntes = c.persp.fov;
      c.persp.fov = 70;
      c.alvoQ.set(0, 0, -1); c.distQ = 1; c.tetaQ = 0; c.fiQ = Math.PI / 2;
      c.pular();
    }
    this.pedir(5);
  }

  #medirFps(t) {
    this.marcas ??= { t, n: 0 };
    this.marcas.n++;
    if (t - this.marcas.t >= 500) { this.fps = Math.round(((this.marcas.n - 1) * 1000) / (t - this.marcas.t)); this.marcas = { t, n: 1 }; }
  }

  // ---------- Mouse ----------

  #raio(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.cam.camera);
    return rc;
  }

  acertar(x, y) {
    if (!this.asset) return null;
    const alvos = malhas(this.asset.raiz).filter((o) => visivel(o, this.palco));
    for (const o of alvos) if (o.isSkinnedMesh) { o.boundingSphere = null; o.boundingBox = null; }
    return this.#raio(x, y).intersectObjects(alvos, false)[0] ?? null;
  }

  #superficie(x, y) { return this.triangulos > 400000 ? null : this.acertar(x, y)?.point ?? null; }

  #mouse() {
    let inicio = null;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { inicio = { x: e.clientX, y: e.clientY, b: e.button, t: performance.now() }; });
    c.addEventListener('pointerup', (e) => {
      if (!inicio || inicio.b !== 0 || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 4 || performance.now() - inicio.t > 400) return;
      const r = c.getBoundingClientRect();
      if (this.ferramenta) { this.#marcar(e.clientX, e.clientY); return; }
      if (this.esqueleto.grupo.visible) { this.aoSelecionarOsso(this.esqueleto.pegar(e.clientX - r.left, e.clientY - r.top)); return; }
      this.aoSelecionarMalha(this.acertar(e.clientX, e.clientY)?.object ?? null);
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.esqueleto.grupo.visible || this.cam.modo || this.ferramenta) return;
      const r = c.getBoundingClientRect(), o = this.esqueleto.pegar(e.clientX - r.left, e.clientY - r.top);
      if (o !== this.esqueleto.sobre) { this.esqueleto.sobre = o; this.esqueleto.pintar(); c.style.cursor = o ? 'pointer' : ''; this.pedir(); }
    });
    c.addEventListener('dblclick', (e) => {
      if (this.ferramenta) return;
      const a = this.acertar(e.clientX, e.clientY);
      if (!a) { this.assentarCamera(); return; }
      this.cam.focarPonto(a.point, Math.min(this.cam.distQ * 0.45, this.cam.raio * 1.2));
    });
  }

  usarFerramenta(nome) {
    this.ferramenta = nome;
    this.marcacoes.pendente = null;
    this.canvas.style.cursor = nome ? 'crosshair' : '';
    this.pedir();
  }

  #marcar(x, y) {
    const a = this.acertar(x, y);
    if (!a) return;
    const n = ancorar(a), m = this.marcacoes;
    if (this.ferramenta === 'medir') {
      if (m.pendente) { m.medidas.push({ a: m.pendente, b: n }); m.pendente = null; } else m.pendente = n;
    } else m.notas.push({ ancora: n, texto: '' });
    this.pedir();
    this.aoMarcar(this.ferramenta);
  }

  assentarCamera() { const c = this.medirTudo(); if (!c.isEmpty()) this.cam.enquadrar(c); }

  focarOsso(o) {
    const p = o.getWorldPosition(new THREE.Vector3());
    let alcance = 0;
    for (const f of this.esqueleto.filhos.get(o) ?? []) alcance = Math.max(alcance, p.distanceTo(f.getWorldPosition(new THREE.Vector3())));
    this.cam.focarPonto(p, Math.max(alcance * 4, this.cam.raio * 0.5));
  }

  marcarMalha(o) {
    this.caixaSel?.removeFromParent();
    this.malhaSel = o;
    if (o) {
      this.caixaSel = new THREE.Box3Helper(this.medir(o), 0xff7a6b);
      this.caixaSel.raycast = () => {};
      this.cena.add(this.caixaSel);
    }
    this.pedir();
  }

  /**
   * Desenha a cena em outro tamanho, chama fn(canvas) e volta ao normal.
   * O canvas recebido já junta a cena e as etiquetas.
   */
  async emTamanho(largura, altura, { transparente = false, grade = true } = {}, fn) {
    const { background } = this.cena, antes = { grade: this.grade.visible, sombra: this.sombra.visible, dpr: this.renderer.getPixelRatio(), l: this.largura, a: this.altura };
    const junto = document.createElement('canvas'); junto.width = largura; junto.height = altura;
    const g = junto.getContext('2d', { willReadFrequently: true });
    this.exportando = true;
    if (transparente) { this.cena.background = null; this.renderer.setClearColor(0, 0); }
    this.grade.visible = antes.grade && grade && !transparente;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(largura, altura, false);
    this.cam.redimensionar(largura, altura);
    try {
      return await fn(() => {
        this.desenhar();
        g.clearRect(0, 0, largura, altura);
        g.drawImage(this.canvas, 0, 0);
        g.drawImage(this.rotulos, 0, 0, largura, altura);
        return junto;
      });
    } finally {
      this.exportando = false;
      this.cena.background = background;
      this.grade.visible = antes.grade;
      this.renderer.setPixelRatio(antes.dpr);
      this.redimensionar();
    }
  }

  capturar({ transparente = false, escala = 1, grade = true } = {}) {
    const k = this.renderer.getPixelRatio() * escala;
    return this.emTamanho(Math.round(this.largura * k), Math.round(this.altura * k), { transparente, grade }, (quadro) => new Promise((ok) => quadro().toBlob(ok, 'image/png')));
  }
}

function visivel(o, ate) { for (let p = o; p && p !== ate; p = p.parent) if (!p.visible) return false; return true; }
