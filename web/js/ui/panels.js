// Painéis laterais: arquivos, animações, modelo, ossos, materiais e verificação.
import * as THREE from 'three';
import { h, cru, misto, icone, num, medida, tamanho, plural, avisar } from './dom.js';
import { abaAnimacao, abaExportar, secaoComparar, secaoMarcar, secaoItem, secaoMapas, secaoTexturas } from './abas.js';
import { FUNDOS } from '../viewer.js';
import { malhas } from '../shading.js';
import { paraCanvas, abrirTextura } from './textura.js';

const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const secao = (titulo, extra, ...c) => h('section', {}, h('header', {}, h('h2', {}, titulo), extra), ...c);

export class Esquerda {
  constructor(el, app) {
    this.app = app;
    this.busca = { arq: '', ani: '' };
    this.arquivos = h('div.lista.arquivos');
    this.animacoes = h('div.lista.animacoes');
    this.cArq = h('span.conta'); this.cAni = h('span.conta');
    this.bArq = h('input.busca', { type: 'search', placeholder: 'Buscar modelo', 'aria-label': 'Buscar modelo', oninput: (e) => { this.busca.arq = semAcento(e.target.value); this.listarArquivos(); } });
    this.bAni = h('input.busca', { type: 'search', placeholder: 'Buscar animação', 'aria-label': 'Buscar animação', oninput: (e) => { this.busca.ani = semAcento(e.target.value); this.listarAnimacoes(); } });
    this.sArq = secao('Modelos', this.cArq, this.bArq, this.arquivos);
    this.sAni = secao('Animações', this.cAni, this.bAni, this.animacoes, h('button.discreto', { onclick: () => app.pedirAnimacao() }, 'Adicionar animação de outro arquivo'));
    this.sArq.classList.add('s-modelos'); this.sAni.classList.add('s-animacoes');
    el.append(this.sArq, this.sAni);
    this.listarArquivos(); this.listarAnimacoes();
  }

  listarArquivos() {
    const { modelos, atual, asset } = this.app;
    this.sArq.hidden = !modelos.length;
    this.cArq.textContent = num(modelos.length);
    this.bArq.hidden = modelos.length < 9;
    const achados = modelos.filter((m) => semAcento(m.caminho).includes(this.busca.arq));
    const repetidos = new Map(); modelos.forEach((m) => repetidos.set(m.nome, (repetidos.get(m.nome) ?? 0) + 1));
    this.arquivos.replaceChildren(...achados.slice(0, 500).map((m) => h('div.linha', { 'aria-current': m === atual ? 'true' : null },
      h('button.nome', { onclick: () => this.app.abrirItem(m), title: cru(m.caminho) }, m.miniatura && h('img', { src: m.miniatura, alt: '' }), h('b', {}, cru(m.nome.replace(/(\.geo)?\.[^.]+$/i, ''))), h('small', {}, cru(repetidos.get(m.nome) > 1 ? `${m.ext}, ${m.caminho.split('/').slice(-2, -1)[0] ?? ''}` : m.ext))),
      asset && m !== atual && !asset.rig && ['fbx', 'glb', 'gltf', 'dae', 'bvh', 'blend'].includes(m.ext) && h('button.mais', { title: 'Usar só as animações deste arquivo no modelo aberto', 'aria-label': `Usar as animações de ${m.nome} no modelo aberto`, onclick: () => this.app.somarAnimacoes([m]).catch((e) => avisar(e.message, 'erro')) }, '+'),
      h('button.mais', { title: 'Tirar da lista', 'aria-label': `Tirar ${m.nome} da lista`, onclick: () => this.app.fecharModelo(m) }, '×'))),
    achados.length > 500 && h('p.nota', {}, `Mostrando 500 de ${num(achados.length)}. Use a busca para achar os outros.`) || '');
    this.arquivos.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  listarAnimacoes() {
    const { asset, player } = this.app;
    const cs = asset?.clipes ?? [];
    this.sAni.hidden = !asset;
    this.cAni.textContent = cs.length ? num(cs.length) : '';
    this.bAni.hidden = cs.length < 12;
    if (!cs.length) { this.animacoes.replaceChildren(h('p.nota', {}, 'Este modelo não traz animações. Solte um arquivo de animação sobre ele ou use o botão abaixo.')); return; }
    const prefixo = prefixoComum(cs.map((c) => c.nome));
    const linha = (c, nome, dica) => h('button.linha.animacao', { 'aria-pressed': player.clipe === c, 'data-tocando': player.clipe === c && player.tocando ? '' : null, title: c ? cru(c.nome) : dica,
      onclick: () => { if (c && player.clipe === c) player.alternar(); else player.escolher(c, !!c); } },
    c ? icone(player.clipe === c && player.tocando ? 'pausar' : 'tocar') : icone('mira'), h('b', {}, c ? cru(nome) : nome), h('small', {}, c ? cru(`${num(c.duracao, 2)} s`) : ''));
    this.animacoes.replaceChildren(linha(null, 'Pose de repouso', 'Mostra o modelo parado, como foi modelado'),
      ...cs.filter((c) => semAcento(c.nome).includes(this.busca.ani)).map((c) => linha(c, c.nome.slice(prefixo.length) || c.nome)));
  }
}

function prefixoComum(nomes) {
  if (nomes.length < 2) return '';
  let p = nomes[0];
  for (const n of nomes) while (!n.startsWith(p)) p = p.slice(0, -1);
  const corte = Math.max(p.lastIndexOf('.'), p.lastIndexOf('|'), p.lastIndexOf(':'));
  return corte > 0 ? p.slice(0, corte + 1) : '';
}

const ABAS = [['modelo', 'Modelo'], ['ossos', 'Ossos'], ['materiais', 'Materiais'], ['animacao', 'Animação'], ['camera', 'Câmera'], ['cenario', 'Cenário'], ['exportar', 'Exportar'], ['verificacao', 'Verificação']];

/** Controle deslizante. `mostra` devolve o valor em texto, exibido ao lado. */
export const faixa = (t, min, max, passo, v, f, mostra) => {
  const valor = mostra && h('output', {}, cru(mostra(v)));
  return h('label.controle', {}, h('span', {}, t), h('input', { type: 'range', min, max, step: passo, value: v, oninput: (e) => { f(+e.target.value); if (valor) valor.textContent = mostra(+e.target.value); } }), valor);
};
export const marcar = (t, v, f) => h('label.marcar', {}, h('input', { type: 'checkbox', checked: v, onchange: (e) => f(e.target.checked) }), t);

export class Direita {
  constructor(el, app) {
    this.app = app;
    this.aba = 'modelo';
    this.buscaOsso = '';
    this.fechados = new Set();
    this.botoes = Object.fromEntries(ABAS.map(([id, t]) => [id, h('button', { role: 'tab', onclick: () => this.trocar(id) }, t)]));
    this.corpo = h('div.corpo', { role: 'tabpanel' });
    el.append(h('div.abas', { role: 'tablist' }, Object.values(this.botoes)), this.corpo);
  }

  trocar(id) { this.aba = id; this.corpo.scrollTop = 0; this.montar(); }

  montar() {
    const { asset, problemas = [] } = this.app;
    for (const [id, b] of Object.entries(this.botoes)) b.setAttribute('aria-selected', id === this.aba);
    const graves = problemas.filter((p) => p.nivel === 'erro').length, leves = problemas.filter((p) => p.nivel === 'aviso').length;
    this.botoes.verificacao.replaceChildren(misto('Verificação'), graves + leves ? h(`span.selo${graves ? '.erro' : ''}`, {}, String(graves + leves)) : '');
    this.vivo = null;
    this.corpo.replaceChildren(...(asset ? this[`_${this.aba}`](asset).filter(Boolean) : []));
  }

  quadro() { this.vivo?.(); }

  tabela(obj) { return h('dl', {}, Object.entries(obj).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [h('dt', {}, k), h('dd', {}, misto(v))])); }

  _animacao(a) { return abaAnimacao(this, this.app, a); }
  _exportar(a) { return abaExportar(this, this.app, a); }

  _modelo(a) {
    const m = this.app.medidas, t = m.tamanho, u = a.unidade;
    const ms = malhas(a.raiz);
    const morphs = new Map();
    for (const o of ms) for (const [nome, i] of Object.entries(o.morphTargetDictionary ?? {})) { if (!morphs.has(nome)) morphs.set(nome, []); morphs.get(nome).push([o, i]); }
    const vars = a.molang?.ajustaveis() ?? [];
    return [
      secao('Resumo', null, this.tabela({
        Triângulos: num(Math.round(m.triangulos)), Vértices: num(m.vertices), ...(m.pontos ? { Pontos: num(m.pontos) } : {}), ...Object.fromEntries(Object.entries(a.contagem).map(([k, v]) => [k, num(v)])),
        Malhas: num(m.malhas), Ossos: num(m.ossos), Materiais: num(m.materiais.size), Texturas: num(m.texturas.size), ...(m.morphs ? { 'Formas (shape keys)': num(morphs.size) } : {}),
        Largura: `${medida(t.x)} ${u}`, Altura: `${medida(t.y)} ${u}`, Profundidade: `${medida(t.z)} ${u}`, Arquivo: tamanho(a.tamanho) })),
      a.variantes?.length > 1 && secao('Variações no arquivo', null, h('select', { 'aria-label': 'Variação', onchange: (e) => this.app.abrirItem(a.item, { variante: e.target.selectedIndex }) }, a.variantes.map((v, i) => h('option', { selected: i === (a.variante ?? 0) }, cru(v))))),
      vars.length > 0 && secao('Variáveis do jogo', null, h('p.nota', {}, 'As animações leem estes valores durante a partida. Mude aqui para simular.'), vars.map((n) => this.variavel(a, n))),
      morphs.size > 0 && secao('Formas (shape keys)', h('button.discreto', { onclick: () => { for (const l of morphs.values()) for (const [o, i] of l) this.forma(o, i, 0); this.app.viewer.pedir(); this.montar(); } }, 'Zerar'),
        [...morphs].slice(0, 200).map(([nome, l]) => h('label.controle', {}, h('span', {}, cru(nome)), h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: l[0][0].morphTargetInfluences[l[0][1]], oninput: (e) => { for (const [o, i] of l) this.forma(o, i, +e.target.value); this.app.viewer.pedir(); } })))),
      secaoItem(this, this.app, a),
      secaoMarcar(this, this.app, a),
      secaoComparar(this, this.app, a),
      secao('Malhas', ms.length > 1 && h('button.discreto', { onclick: () => { ms.forEach((o) => { o.visible = true; }); this.app.viewer.pedir(); this.montar(); } }, 'Mostrar todas'),
        h('div.lista.malhas', {}, ms.slice(0, 600).map((o) => h('div.linha', { 'aria-current': this.app.viewer.malhaSel === o ? 'true' : null },
          h('button.olho', { 'aria-label': o.visible ? `Ocultar ${o.name}` : `Mostrar ${o.name}`, 'aria-pressed': o.visible, onclick: (e) => { o.visible = !o.visible; e.currentTarget.replaceChildren(icone(o.visible ? 'olho' : 'oculto')); e.currentTarget.setAttribute('aria-pressed', o.visible); this.app.viewer.pedir(); } }, icone(o.visible ? 'olho' : 'oculto')),
          h('button.nome', { onclick: () => this.app.selecionarMalha(o, true) }, h('b', {}, o.name ? cru(o.name) : '(sem nome)'), h('small', {}, `${num(Math.round((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3))} tri`)))))),
      secao('Formato', null, this.tabela({ ...a.info, ...(a.luzes ? { 'Luzes no arquivo': `${a.luzes} (desligadas)` } : {}), ...(a.cameras ? { 'Câmeras no arquivo': a.cameras } : {}) })),
    ];
  }

  /** A forma escolhida à mão vira o novo repouso, para a animação não apagá-la. */
  forma(o, i, v) { o.morphTargetInfluences[i] = v; if (o.userData.formas) o.userData.formas[i] = v; }

  variavel(a, nome) {
    const muda = (v) => { a.molang.ajustes.set(nome, v); this.app.player.aplicar(); this.app.viewer.pedir(); };
    const v = a.molang.ajustes.get(nome) ?? 0;
    if (/\.(is|has|can)_/.test(nome)) return h('label.marcar', {}, h('input', { type: 'checkbox', checked: !!v, onchange: (e) => muda(+e.target.checked) }), cru(nome));
    const campo = h('input', { type: 'number', step: 'any', value: v, oninput: (e) => { faixa.value = e.target.value; muda(+e.target.value || 0); } });
    const faixa = h('input', { type: 'range', min: -90, max: 90, step: 0.5, value: v, 'aria-label': cru(nome), oninput: (e) => { campo.value = e.target.value; muda(+e.target.value); } });
    return h('label.controle', {}, h('span', {}, cru(nome)), faixa, campo);
  }

  _ossos(a) {
    const { esqueleto: e, cam } = this.app.viewer;
    if (!e.nos.length) return [h('p.nota', {}, 'Este modelo não tem ossos nem partes animadas.')];
    const sel = e.selecionado, filtro = this.buscaOsso;
    const itens = [];
    const andar = (n, nivel) => {
      const filhos = e.filhos.get(n), bate = !filtro || semAcento(n.name).includes(filtro);
      if (bate) itens.push(h('div.linha.osso', { 'aria-current': n === sel ? 'true' : null, style: { paddingLeft: `${filtro ? 6 : Math.min(nivel, 14) * 11}px` } },
        filhos.length && !filtro ? h('button.dobra', { 'aria-label': this.fechados.has(n) ? 'Abrir' : 'Fechar', 'aria-expanded': !this.fechados.has(n), onclick: () => { if (!this.fechados.delete(n)) this.fechados.add(n); this.montar(); } }, icone('seta')) : h('i.dobra'),
        h(`button.nome${e.influencia.has(n) || e.tipo !== 'ossos' ? '' : '.apagado'}`, { onclick: () => this.app.selecionarOsso(n === sel ? null : n), ondblclick: () => this.app.viewer.focarOsso(n) }, h('b', {}, n.name ? cru(n.name) : '(sem nome)'), n.userData.marcador && h('small', {}, n.userData.marcador === 'locator' ? 'localizador' : 'alvo IK'))));
      if (!this.fechados.has(n) || filtro) filhos.forEach((f) => andar(f, nivel + 1));
    };
    e.nos.filter((n, i) => !e.pais[i]).forEach((n) => andar(n, 0));
    const lista = h('div.lista.ossos', {}, itens);
    queueMicrotask(() => { if (this.rolarOsso) { lista.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); this.rolarOsso = false; } });
    let ficha = h('p.nota', {}, 'Clique em um osso no modelo ou na lista para ver a transformação dele.');
    if (sel) {
      const cel = [0, 1, 2, 3].map(() => [h('td'), h('td'), h('td')]);
      const eu = new THREE.Euler(), p = new THREE.Vector3();
      this.vivo = () => {
        eu.setFromQuaternion(sel.quaternion, sel.rotation.order);
        const G = THREE.MathUtils.RAD2DEG, g = [sel.position.toArray(), a.rig ? [sel.rotation.x * G, sel.rotation.y * G, sel.rotation.z * G] : [eu.x * G, eu.y * G, eu.z * G], sel.scale.toArray(), p.setFromMatrixPosition(sel.matrixWorld).toArray()];
        g.forEach((l, i) => l.forEach((x, k) => { cel[i][k].textContent = i === 1 ? `${num(x, 1)}°` : num(x, i === 2 ? 3 : Math.abs(x) >= 100 ? 1 : 3); }));
      };
      this.vivo();
      const inf = e.influencia.get(sel) ?? 0, clipe = this.app.player.clipe;
      ficha = h('div.ficha', {}, h('h3', {}, sel.name ? cru(sel.name) : '(sem nome)'),
        h('table', {}, h('tr', {}, h('th'), ['X', 'Y', 'Z'].map((x) => h(`th.${x.toLowerCase()}`, {}, x))), ['Posição', 'Rotação', 'Escala', 'No mundo'].map((n, i) => h('tr', {}, h('th', {}, n), cel[i]))),
        h('p', {}, inf ? `Move ${plural(inf, 'vértice', 'vértices')}.` : 'Não move nenhum vértice diretamente.', clipe ? ` ${clipe.trilhas.some((t) => t.no === sel) ? 'Tem chaves nesta animação.' : 'Sem chaves nesta animação.'}` : ''),
        h('div.acoes', {}, h('button', { onclick: () => this.app.viewer.focarOsso(sel) }, 'Aproximar'),
          h('button.alterna', { 'aria-pressed': cam.seguir === sel, onclick: () => { cam.seguir = cam.seguir === sel ? null : sel; this.montar(); this.app.viewer.pedir(); } }, 'Seguir com a câmera'),
          h('button.alterna', { 'aria-pressed': this.app.viewer.sombreador.modo === 'pesos', onclick: () => this.app.modo(this.app.viewer.sombreador.modo === 'pesos' ? 'textura' : 'pesos') }, 'Ver pesos')));
    }
    return [this.opcoesOssos(e), ficha, h('div.filtro', {}, h('input.busca', { type: 'search', placeholder: `Buscar em ${plural(e.nos.length, 'item', 'itens')}`, 'aria-label': 'Buscar osso', value: this.buscaOsso, oninput: (ev) => { this.buscaOsso = semAcento(ev.target.value); this.montar(); const c = this.corpo.querySelector('.filtro input'); c.focus(); c.setSelectionRange(99, 99); } }),
      !e.grupo.visible && h('button', { onclick: () => this.app.ossos(true) }, 'Mostrar no modelo')), lista];
  }

  opcoesOssos(e) {
    const { viewer } = this.app;
    return h('details', { open: !!this.opcoesAbertas, ontoggle: (x) => { this.opcoesAbertas = x.target.open; } }, h('summary', {}, 'Opções dos ossos'), h('div.menu', {},
      h('fieldset', {}, h('legend', {}, 'Nomes'), [['selecao', 'Só o selecionado'], ['todos', 'Todos'], ['nenhum', 'Nenhum']].map(([v, t]) => h('label.marcar', {}, h('input', { type: 'radio', name: 'rot', checked: e.rotulos === v, onchange: () => { e.rotulos = v; viewer.pedir(); } }), t))),
      marcar('Eixos de cada osso', e.eixos, (v) => { e.eixos = v; viewer.pedir(); }),
      faixa('Opacidade do modelo', 0.1, 1, 0.05, this.app.opacidade, (v) => this.app.transparencia(v))));
  }

  _camera() {
    const { viewer } = this.app, c = viewer.cam;
    return [
      secao('Ver de', null, h('div.vistas', {}, [['frente', 'Frente'], ['tras', 'Costas'], ['esquerda', 'Esquerda'], ['direita', 'Direita'], ['cima', 'Cima'], ['baixo', 'Baixo']].map(([v, t]) => h('button', { onclick: () => c.vista(v) }, t)), h('button.largo', { onclick: () => viewer.assentarCamera() }, 'Enquadrar modelo'))),
      secao('Lente', null, h('div.ajustes', {}, marcar('Sem perspectiva', c.camera === c.orto, (v) => c.projecao(v)),
        faixa('Campo de visão', 15, 90, 1, c.persp.fov, (v) => { const k = Math.tan(c.persp.fov * Math.PI / 360); c.persp.fov = v; c.distQ *= k / Math.tan(v * Math.PI / 360); c.dist = c.distQ; viewer.pedir(); }, (v) => `${num(v)}°`))),
    ];
  }

  _cenario() {
    const { viewer } = this.app;
    return [
      secao('Fundo', null, h('div.fundos', {}, Object.entries(FUNDOS).map(([id, [t, a, b]]) => h('button', { 'aria-pressed': viewer.fundoAtual === id, style: { background: `linear-gradient(${a},${b})` }, title: t, 'aria-label': t, onclick: () => { viewer.fundo(id); localStorage.setItem('v3d.fundo', id); this.montar(); } })))),
      secao('Luz', null, h('div.ajustes', {}, faixa('Força', 0, 2.5, 0.05, viewer.luz.forca, (v) => viewer.iluminar({ forca: v })), faixa('Direção', -3.14, 3.14, 0.02, viewer.luz.giro, (v) => viewer.iluminar({ giro: v })),
        marcar('Sombras', viewer.sombra.visible, (v) => { viewer.sombra.visible = viewer.sol.castShadow = v; viewer.pedir(); }))),
      secao('Cena', null, h('div.ajustes', {}, marcar('Grade no chão', viewer.grade.visible, (v) => { viewer.grade.visible = v; viewer.pedir(); }),
        this.app.asset.unidade === 'blocos' && !viewer.posicao && marcar('Boneco do tamanho do jogador', !!viewer.boneco, (v) => { viewer.mostrarBoneco(v); viewer.assentarCamera(); }),
        marcar('Modelo com Z para cima', viewer.palco.rotation.x !== 0, (v) => { viewer.palco.rotation.x = v ? -Math.PI / 2 : 0; viewer.assentar(); }))),
    ];
  }

  _materiais(a) {
    const SLOTS = { map: 'Cor', normalMap: 'Relevo', bumpMap: 'Altura', roughnessMap: 'Rugosidade', metalnessMap: 'Metal', emissiveMap: 'Brilho', aoMap: 'Oclusão', alphaMap: 'Transparência', specularMap: 'Especular', lightMap: 'Luz', displacementMap: 'Deslocamento' };
    const troca = a.texturasDisponiveis;
    return [
      troca.length > 1 && secao('Textura aplicada', null, h('p.nota', {}, 'O projeto traz mais de uma textura para o mesmo modelo.'), h('div.opcoes', {}, troca.map((t) => h('button.alterna', { 'aria-pressed': [...this.app.medidas.materiais].some((m) => m.map === t.tex), onclick: () => { a.escolherTextura(t); this.app.remodo(); this.montar(); } }, cru(t.nome))))),
      secaoMapas(this, this.app),
      secaoTexturas(this, this.app, a),
      ...[...this.app.medidas.materiais].map((m) => {
        const vistos = new Set();
        const mapas = Object.entries(SLOTS).filter(([s]) => m[s] && !vistos.has(m[s]) && vistos.add(m[s]));
        return h('section.material', {}, h('header', {}, h('h2', {}, m.name ? cru(m.name) : '(sem nome)'), h('button.discreto', { onclick: () => this.app.pedirTextura(m) }, m.map ? 'Trocar textura' : 'Escolher textura')),
          m.userData.semTextura && h('p.nota.alerta', {}, 'Nenhuma textura encontrada. Solte a imagem sobre o modelo.'),
          mapas.length > 0 && h('div.mapas', {}, mapas.map(([s, r]) => {
            const t = m[s], c = paraCanvas(t, 160);
            return h('button.mapa', { title: cru(t.name || r), onclick: () => abrirTextura(a, m, r, t) }, c ? Object.assign(c, { className: 'pixelada' }) : h('i.sem', {}, t.isCompressedTexture ? 'Comprimida' : 'Sem prévia'), h('b', {}, r), h('small', {}, t.image?.width ? `${t.image.width} × ${t.image.height}` : ''));
          })),
          this.tabela({
            'Cor base': m.color ? `#${m.color.getHexString()}` : undefined, Metal: m.metalness !== undefined ? num(m.metalness, 2) : undefined, Rugosidade: m.roughness !== undefined ? num(m.roughness, 2) : undefined,
            Transparência: m.transparent ? `sim, opacidade ${num(m.opacity, 2)}` : m.alphaTest > 0.1 ? 'recorte' : 'não', Faces: m.side === THREE.DoubleSide ? 'dois lados' : m.side === THREE.BackSide ? 'só atrás' : 'só na frente',
            ...(m.userData.brilho ? { Glowmask: m.userData.brilho } : {}) }));
      })];
  }

  _verificacao() {
    const R = { erro: 'Erro', aviso: 'Atenção', info: 'Informação', ok: 'Certo' };
    const l = this.app.problemas;
    const graves = l.filter((p) => p.nivel === 'erro').length, leves = l.filter((p) => p.nivel === 'aviso').length;
    return [h('p.resumo', {}, graves || leves ? `${plural(graves, 'erro', 'erros')} e ${plural(leves, 'ponto de atenção', 'pontos de atenção')}.` : 'Nenhum problema encontrado.'),
      ...l.map((p) => h(`article.item.${p.nivel}`, {}, h('span', {}, R[p.nivel]), h('h3', {}, p.titulo), h('p', {}, p.detalhe), p.acao === 'pesos' && h('button.discreto', { onclick: () => this.app.modo('pesos') }, 'Ver pesos no modelo')))];
  }
}
