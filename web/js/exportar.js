// Gera GIF, vídeo, GLB e imagens a partir do que está na tela. Tudo acontece no navegador.
import * as THREE from 'three';
import { BASE } from './files.js';

const respirar = () => new Promise((ok) => setTimeout(ok));
const par = (x) => Math.max(2, Math.round(x / 2) * 2);
export const tamanhoPara = (viewer, largura) => [par(largura), par((largura * viewer.altura) / viewer.largura)];

/** Percorre uma volta exata da animação (ou uma volta da câmera) e chama fn(canvas, i, total) em cada quadro. */
async function percorrer(viewer, player, { largura, fps, voltas = 1, giro = false, transparente = false, grade = true, aviso = () => {}, sinal }, fn) {
  const cam = viewer.cam, anda = !!player.clipe && player.fim - player.inicio > 1e-3;
  const rodar = giro || !anda;
  const dur = anda ? ((player.fim - player.inicio) / player.velocidade) * voltas : 4;
  const n = Math.max(2, Math.round(dur * fps)), antes = { tempo: player.tempo, tocando: player.tocando, teta: cam.teta, voltas: player.voltas };
  player.tocando = false;
  player.mistura = null;
  const [l, a] = tamanhoPara(viewer, largura);
  try {
    return await viewer.emTamanho(l, a, { transparente, grade }, async (quadro) => {
      for (let i = 0; i < n; i++) {
        if (sinal?.aborted) throw Object.assign(new Error('Cancelado.'), { cancelado: true });
        if (anda) {
          const f = ((i / n) * voltas) % 1;
          player.voltas = Math.floor((i / n) * voltas);
          player.tempo = player.inicio + (player.fim - player.inicio) * f;
          player.aplicar();
        }
        if (rodar) { cam.teta = cam.tetaQ = antes.teta + (2 * Math.PI * i) / n; }
        cam.atualizar(0);
        await fn(quadro, i, n, dur);
        if (i % 3 === 0) { aviso(i / n); await respirar(); }
      }
      return { largura: l, altura: a, quadros: n, duracao: dur };
    });
  } finally {
    cam.teta = cam.tetaQ = antes.teta;
    player.tempo = antes.tempo;
    player.voltas = antes.voltas;
    player.aplicar();
    player.tocando = antes.tocando;
    viewer.pedir(5);
  }
}

/** GIF com paleta própria por quadro. fps precisa dar um intervalo múltiplo de 10 ms, que é o que o formato guarda. */
export async function gerarGif(viewer, player, opcoes) {
  const { GIFEncoder, quantize, applyPalette } = await import(`${BASE}vendor/gifenc/gifenc.esm.js`);
  const gif = GIFEncoder(), { fps, transparente } = opcoes;
  const r = await percorrer(viewer, player, opcoes, (quadro) => {
    const c = quadro(), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const formato = transparente ? 'rgba4444' : 'rgb565';
    const paleta = quantize(px, 256, transparente ? { format: formato, oneBitAlpha: true } : { format: formato });
    const vazio = transparente ? paleta.findIndex((p) => p[3] === 0) : -1;
    gif.writeFrame(applyPalette(px, paleta, formato), c.width, c.height, { palette: paleta, delay: Math.round(1000 / fps), ...(vazio >= 0 ? { transparent: true, transparentIndex: vazio, dispose: 2 } : {}) });
  });
  gif.finish();
  return { ...r, blob: new Blob([gif.bytes()], { type: 'image/gif' }) };
}

export function formatoDeVideo() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  return [['video/mp4;codecs=avc1.640028', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm', 'webm']].find(([t]) => MediaRecorder.isTypeSupported(t)) ?? null;
}

/** Grava em tempo real, no ritmo da animação. */
export async function gerarVideo(viewer, player, opcoes) {
  const [tipo, ext] = formatoDeVideo() ?? [];
  if (!tipo) throw new Error('Este navegador não grava vídeo. Use o GIF ou tente no Chrome, Edge ou Firefox.');
  let gravador, trilha, inicio, fim;
  const partes = [];
  const r = await percorrer(viewer, player, opcoes, async (quadro, i, n) => {
    const c = quadro();
    if (!gravador) {
      const fluxo = c.captureStream(0);
      trilha = fluxo.getVideoTracks()[0];
      if (!trilha.requestFrame) { trilha = null; }
      gravador = new MediaRecorder(trilha ? fluxo : c.captureStream(opcoes.fps), { mimeType: tipo, videoBitsPerSecond: 14e6 });
      gravador.ondataavailable = (e) => e.data.size && partes.push(e.data);
      fim = new Promise((ok, erro) => { gravador.onstop = ok; gravador.onerror = (e) => erro(e.error ?? new Error('A gravação falhou.')); });
      gravador.start();
      inicio = performance.now();
    }
    trilha?.requestFrame();
    const proximo = inicio + ((i + 1) * 1000) / opcoes.fps, falta = proximo - performance.now();
    if (falta > 0) await new Promise((ok) => setTimeout(ok, falta));
    if (i === n - 1) gravador.stop();
  }).catch((e) => { if (gravador?.state === 'recording') gravador.stop(); throw e; });
  await fim;
  const blob = new Blob(partes, { type: tipo.split(';')[0] });
  if (blob.size < 200) throw new Error('A gravação saiu vazia. Tente de novo com esta aba visível.');
  return { ...r, blob, ext };
}

// ---------- GLB ----------

/** Tira as chaves que a interpolação linear já reproduz. */
function reduzir(trilha, eps) {
  const t = trilha.times, v = trilha.values, k = v.length / t.length, quat = k === 4 && trilha.name.endsWith('.quaternion');
  if (t.length < 3) return trilha;
  const a = new THREE.Quaternion(), b = new THREE.Quaternion(), c = new THREE.Quaternion();
  const serve = (i, j) => { // dá para ir de i a j sem as chaves do meio?
    for (let m = i + 1; m < j; m++) {
      const f = (t[m] - t[i]) / (t[j] - t[i]);
      if (quat) { if (a.fromArray(v, i * 4).slerp(b.fromArray(v, j * 4), f).angleTo(c.fromArray(v, m * 4)) > eps) return false; } else for (let e = 0; e < k; e++) if (Math.abs(v[i * k + e] + (v[j * k + e] - v[i * k + e]) * f - v[m * k + e]) > eps) return false;
    }
    return true;
  };
  const fica = [0];
  let i = 0;
  while (i < t.length - 1) { let j = i + 1; while (j + 1 < t.length && j - i < 90 && serve(i, j + 1)) j++; fica.push(j); i = j; }
  if (fica.length === 2 && serve(0, t.length - 1) && [...Array(k).keys()].every((e) => Math.abs(v[e] - v[(t.length - 1) * k + e]) <= eps)) fica.pop();
  const nova = trilha.clone();
  nova.times = Float32Array.from(fica, (x) => t[x]);
  nova.values = Float32Array.from(fica.flatMap((x) => [...v.subarray ? v.subarray(x * k, x * k + k) : v.slice(x * k, x * k + k)]));
  return nova;
}

/** Transforma um clipe calculado (Molang, curvas do Blockbench) em quadros gravados. */
function assar(player, clipe, fps, escala) {
  const nos = [...new Set(clipe.itens.map((i) => i.no).concat(clipe.rig.ik.length ? clipe.rig.nos : []))], n = Math.max(1, Math.round(clipe.duracao * fps));
  const t = Float32Array.from({ length: n + 1 }, (_, i) => (i / n) * clipe.duracao), P = nos.map(() => []), Q = nos.map(() => []), S = nos.map(() => []);
  const ant = nos.map(() => null);
  for (const x of t) {
    player.asset.repouso();
    clipe.avaliar(x);
    nos.forEach((o, i) => {
      const q = o.quaternion.clone();
      if (ant[i] && q.dot(ant[i]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      ant[i] = q;
      P[i].push(...o.position.toArray()); Q[i].push(...q.toArray()); S[i].push(...o.scale.toArray());
    });
  }
  player.asset.repouso();
  const trilhas = nos.flatMap((o, i) => [
    reduzir(new THREE.VectorKeyframeTrack(`${o.uuid}.position`, t, P[i]), 2e-3 * escala), reduzir(new THREE.QuaternionKeyframeTrack(`${o.uuid}.quaternion`, t, Q[i]), 1e-3),
    reduzir(new THREE.VectorKeyframeTrack(`${o.uuid}.scale`, t, S[i]), 1e-3),
  ]).filter((tr) => {
    // Uma única chave igual ao repouso não acrescenta nada.
    if (tr.times.length > 1) return true;
    const o = player.asset.raiz.getObjectByProperty('uuid', tr.name.split('.')[0]), r = tr.name.endsWith('position') ? o.position : tr.name.endsWith('scale') ? o.scale : o.quaternion;
    return r.toArray().slice(0, tr.values.length).some((v, i) => Math.abs(v - tr.values[i]) > 1e-4);
  });
  return new THREE.AnimationClip(clipe.nome, clipe.duracao, trilhas);
}

export async function gerarGlb(viewer, player, { aviso = () => {}, clipes = player.asset.clipes } = {}) {
  const [{ GLTFExporter }, utils] = await Promise.all([import('three/addons/exporters/GLTFExporter.js'), import('three/addons/utils/WebGLTextureUtils.js')]);
  const { asset } = player, sombra = viewer.sombreador, modo = sombra.modo, arame = sombra.arame, antes = { clipe: player.clipe, tempo: player.tempo, tocando: player.tocando };
  player.tocando = false;
  player.mistura = null;
  viewer.exportando = true;
  sombra.definirArame(false);
  sombra.restaurar();
  viewer.palco.position.set(0, 0, 0);
  asset.repouso();
  try {
    const prontos = [], escala = asset.rig ? 1 : 0;
    for (const [i, c] of clipes.entries()) {
      aviso(i / clipes.length);
      await respirar();
      prontos.push(c.three ?? assar(player, c, 30, escala || 1));
    }
    asset.repouso();
    const nome = viewer.palco.name;
    viewer.palco.name = asset.nome;
    const b = await new GLTFExporter().setTextureUtils(utils).parseAsync(viewer.palco, { binary: true, animations: prontos.filter((c) => c.tracks.length), onlyVisible: true });
    viewer.palco.name = nome;
    return new Blob([b], { type: 'model/gltf-binary' });
  } finally {
    viewer.exportando = false;
    sombra.aplicar(modo);
    sombra.definirArame(arame);
    player.clipe = antes.clipe;
    player.tempo = antes.tempo;
    player.aplicar();
    player.tocando = antes.tocando;
    viewer.pedir(5);
  }
}
