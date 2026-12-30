// Sons e partículas marcados nas animações do Blockbench/GeckoLib. Só toca o que veio junto nos arquivos abertos.
import * as THREE from 'three';
import { BASE, semExtensao } from './files.js';

const AUDIO = new Set(['ogg', 'mp3', 'wav', 'm4a', 'flac']);
const chave = (s) => semExtensao(String(s ?? '').replace(/^.*[:/\\]/, '')).toLowerCase().replace(/\.particle$/, '');

export class Efeitos {
  constructor(viewer) {
    this.viewer = viewer;
    this.som = false;
    this.ativos = [];
    this.pulsos = [];
    this.tocando = new Set();
  }

  /** Procura, entre os arquivos do modelo, os sons e as partículas que as animações citam. */
  async preparar(asset, conjunto) {
    this.parar();
    this.sons = new Map();
    this.particulas = new Map();
    this.conjunto = conjunto;
    const eventos = asset?.clipes.flatMap((c) => c.eventos ?? []) ?? [];
    if (!eventos.length) return;
    for (const f of conjunto.lista) if (AUDIO.has(f.ext)) this.sons.set(chave(f.nome), f);
    if (eventos.some((e) => e.tipo === 'particle')) {
      for (const f of conjunto.lista) {
        if (f.ext !== 'json' || f.file.size > 2e6 || !/particle/i.test(f.caminho)) continue;
        try { const j = JSON.parse(await f.file.text()); if (j.particle_effect) { this.particulas.set(chave(f.nome), j); this.particulas.set(chave(j.particle_effect.description?.identifier), j); } } catch { /* não é uma partícula */ }
      }
    }
    asset.sons = eventos.some((e) => e.tipo === 'sound' && this.somDe(e));
  }

  somDe(e) { return this.sons?.get(chave(e.arquivo)) ?? this.sons?.get(chave(e.texto)) ?? this.sons?.get(String(e.texto).split('.').pop().toLowerCase()); }

  disparar(e) {
    if (e.tipo === 'sound') {
      const f = this.som && this.somDe(e);
      if (!f) return;
      const a = new Audio(this.conjunto.url(f));
      this.tocando.add(a);
      a.onended = () => this.tocando.delete(a);
      a.play().catch(() => this.tocando.delete(a));
    } else if (e.tipo === 'particle') {
      const { asset } = this.viewer, no = asset.rig?.porNome.get(String(e.local ?? '').toLowerCase()) ?? asset.raiz, j = this.particulas?.get(chave(e.arquivo)) ?? this.particulas?.get(chave(e.texto));
      if (j) this.#emitir(j, no); else this.pulsos.push({ no, texto: chave(e.texto) || 'efeito', nasceu: performance.now() });
    }
    this.viewer.pedir();
  }

  async #emitir(json, no) {
    try {
      this.biblioteca ??= (await import(`${BASE}vendor/wintersky/wintersky.esm.js`)).default;
      if (!this.cena) {
        this.cena = new this.biblioteca.Scene({ fetchTexture: async (cfg) => {
          const f = this.conjunto.achar(`${String(cfg.texture?.image?.src ?? cfg.particle_texture_path ?? cfg.texture_path ?? '').replace(/\.png$/, '')}.png`);
          return f ? new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f.file); }) : undefined;
        } });
        this.viewer.cena.add(this.cena.space);
      }
      const em = new this.biblioteca.Emitter(this.cena, json, { loop_mode: 'once' });
      no.updateWorldMatrix(true, false);
      em.local_space.position.setFromMatrixPosition(no.matrixWorld);
      this.cena.space.add(em.local_space);
      this.ativos.push({ em, fim: performance.now() + 6000 });
      em.start();
    } catch (x) { console.info('Partícula não reproduzida:', x); }
  }

  /** Chamado a cada quadro. Devolve true enquanto houver algo para desenhar. */
  avancar(dt, camera) {
    const agora = performance.now();
    this.pulsos = this.pulsos.filter((p) => agora - p.nasceu < 900);
    for (const a of [...this.ativos]) {
      if (agora > a.fim) { a.em.delete(); this.ativos.splice(this.ativos.indexOf(a), 1); continue; }
      a.sobra = (a.sobra ?? 0) + dt;
      while (a.sobra > 1 / 30) { a.em.tick(); a.sobra -= 1 / 30; }
    }
    if (this.ativos.length) this.cena.updateFacingRotation(camera);
    return this.ativos.length + this.pulsos.length > 0;
  }

  desenhar(g, camera, largura, altura) {
    const v = new THREE.Vector3(), agora = performance.now();
    for (const p of this.pulsos) {
      v.setFromMatrixPosition(p.no.matrixWorld).project(camera);
      if (Math.abs(v.z) > 1) continue;
      const x = (v.x + 1) / 2 * largura, y = (1 - v.y) / 2 * altura, f = (agora - p.nasceu) / 900;
      g.globalAlpha = 1 - f;
      g.strokeStyle = '#7ed3c4'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 + f * 34, 0, 7); g.stroke();
      g.fillStyle = '#7ed3c4'; g.font = '600 12px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText(p.texto, x, y - 20 - f * 12); g.textAlign = 'left';
      g.globalAlpha = 1;
    }
  }

  parar() {
    for (const a of this.tocando) a.pause();
    this.tocando.clear();
    for (const a of this.ativos) a.em.delete();
    this.ativos = []; this.pulsos = [];
  }
}
