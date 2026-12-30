// Conteúdo das abas Animação e Exportar, e seções extras das abas Modelo e Materiais.
import { h, cru, num, medida, plural, avisar, baixar } from './dom.js';
import { secao, faixa, marcar } from './panels.js';
import { mapasDe } from '../shading.js';
import { IMAGENS, extensao } from '../files.js';
import { POSICOES } from '../itens.js';

const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const opcoes = (lista, atual, ao) => h('div.opcoes', {}, lista.map(([v, t]) => h('button.alterna', { 'aria-pressed': v === atual, onclick: () => ao(v) }, t)));

// ---------- Animação ----------

export function abaAnimacao(painel, app, a) {
  const { player, viewer } = app, c = player.clipe, sel = viewer.esqueleto.selecionado;
  if (!a.clipes.length) return [h('p.nota', {}, 'Este modelo não tem animações. Solte um arquivo de animação sobre ele ou use a lista à esquerda.')];
  const refazer = () => { painel.montar(); viewer.pedir(); };
  const ossosRaiz = [];
  const andar = (o, n) => { if (o.isBone) { ossosRaiz.push(o); n++; } if (n < 4) o.children.forEach((f) => andar(f, n)); };
  andar(a.raiz, 0);
  const valor = h('output', {}, player.transicao ? cru(`${num(player.transicao, 1)} s`) : 'desligada');
  return [
    secao('Movimento', null, h('div.ajustes', {},
      h('label.controle', {}, h('span', {}, 'Transição suave'), h('input', { type: 'range', min: 0, max: 1, step: 0.1, value: player.transicao, oninput: (e) => { player.transicao = +e.target.value; valor.replaceChildren(player.transicao ? cru(`${num(player.transicao, 1)} s`) : h('span', {}, 'desligada')); } }), valor),
      marcar('Manter no lugar', player.fixar, (v) => { player.ajustar({ fixar: v }); refazer(); }),
      player.fixar && ossosRaiz.length > 0 && h('label.controle', {}, h('span', {}, 'Osso que se desloca'), h('select', { onchange: (e) => { player.ajustar({ ossoFixo: ossosRaiz[e.target.selectedIndex - 1] ?? null }); refazer(); } },
        h('option', { selected: !player.ossoFixo }, 'Automático'), ossosRaiz.slice(0, 60).map((o) => h('option', { selected: player.ossoFixo === o }, cru(o.name))))),
      a.espelho ? marcar('Espelhar esquerda e direita', player.espelhar, (v) => { player.ajustar({ espelhar: v }); refazer(); }) : null,
      a.sons && marcar('Tocar os sons', viewer.efeitos.som, (v) => { viewer.efeitos.som = v; }))),
    secao('Repetir só um trecho', player.trecho && h('button.discreto', { onclick: () => { app.linha.definirTrecho(null); refazer(); } }, 'Limpar'),
      h('p.nota', {}, player.trecho ? cru(`${num(player.trecho[0], 2)} – ${num(player.trecho[1], 2)} s`) : 'Pare no ponto desejado e marque o começo e o fim. Também dá para arrastar com Shift na linha do tempo.'),
      h('div.opcoes', {}, h('button', { disabled: !c, onclick: () => { app.linha.definirTrecho(player.tempo, player.trecho?.[1] ?? c.duracao); refazer(); } }, 'Começa aqui'),
        h('button', { disabled: !c, onclick: () => { app.linha.definirTrecho(player.trecho?.[0] ?? 0, player.tempo); refazer(); } }, 'Termina aqui'))),
    secao('Sequência', player.sequencia.length > 0 && h('button.discreto', { onclick: () => { player.sequencia = []; player.emSequencia = false; refazer(); } }, 'Limpar'),
      h('p.nota', {}, 'Toca várias animações em ordem, como parado, andando e ataque.'),
      player.sequencia.length > 0 && h('ol.sequencia', {}, player.sequencia.map((x, i) => h('li', { 'aria-current': player.emSequencia && player.passo === i ? 'true' : null }, h('span', {}, cru(x.nome)), h('button.mais', { 'aria-label': 'Tirar da sequência', title: 'Tirar da sequência', onclick: () => { player.sequencia.splice(i, 1); if (!player.sequencia.length) player.emSequencia = false; refazer(); } }, '×')))),
      h('div.opcoes', {}, h('button', { disabled: !c, onclick: () => { player.sequencia.push(c); refazer(); } }, 'Adicionar a atual'),
        h('button', { disabled: player.sequencia.length < 2, onclick: () => { player.tocarSequencia(); refazer(); } }, 'Tocar sequência'))),
    secao('Ver o movimento', null, h('div.ajustes', {},
      marcar('Rastro do osso escolhido', viewer.rastro.ativo, (v) => { viewer.rastro.ativo = v; app.atualizarRastro(); refazer(); }),
      viewer.rastro.ativo && !sel && h('p.nota', {}, 'Escolha um osso no modelo ou na aba Ossos.'),
      marcar('Quadros-fantasma', viewer.fantasmas.ativo, (v) => { viewer.fantasmas.ativo = v; viewer.fantasmas.montar(a); refazer(); }),
      viewer.fantasmas.ativo && faixa('Quantidade', 1, 5, 1, viewer.fantasmas.quantos, (v) => { viewer.fantasmas.quantos = v; viewer.fantasmas.montar(a); viewer.pedir(); }),
      viewer.fantasmas.ativo && faixa('Distância entre eles', 0.02, 0.5, 0.01, viewer.fantasmas.passo, (v) => { viewer.fantasmas.passo = v; viewer.pedir(); }))),
  ];
}

// ---------- Exportar ----------

const estado = { largura: 480, fps: 20, grade: true, transparente: false, giro: false, voltas: 1, escala: 1, link: '' };

export function abaExportar(painel, app, a) {
  const { viewer, player } = app, refazer = () => painel.montar();
  const nome = `${a.nome}${player.clipe ? `_${player.clipe.nome}` : ''}`;
  const anda = player.clipe && player.fim - player.inicio > 1e-3, dur = anda ? ((player.fim - player.inicio) / player.velocidade) * estado.voltas : 4;
  const gerar = async (rotulo, f) => {
    const sinal = new AbortController();
    app.ocupar(rotulo, () => sinal.abort());
    try { await f(sinal.signal, (x) => app.ocupar(`${rotulo} ${num(x * 100)}%`, () => sinal.abort())); } catch (e) { if (!e.cancelado) { console.error(e); avisar(e.message, 'erro'); } } finally { app.ocupar(null); }
  };
  const mb = (b) => `${num(b.size / 1048576, 1)} MB`;
  const comuns = { largura: estado.largura, grade: estado.grade, giro: estado.giro, voltas: estado.voltas };
  const altura = Math.round((estado.largura * viewer.altura) / viewer.largura / 2) * 2;
  // Estimativa medida em testes: cerca de 0,12 byte por pixel por quadro.
  const estimado = (estado.largura * altura * dur * estado.fps * (estado.grade ? 0.13 : 0.085)) / 1048576;
  return [
    secao('Animação', null,
      h('p.nota', {}, anda ? 'Exporta uma volta exata, para o loop não dar salto.' : 'Sem animação em uso, a câmera dá uma volta em torno do modelo.'),
      h('div.ajustes', {},
        h('div', {}, h('span.rotulo', {}, 'Largura'), opcoes([[320, cru('320')], [480, cru('480')], [720, cru('720')], [1080, cru('1080')]], estado.largura, (v) => { estado.largura = v; refazer(); })),
        h('div', {}, h('span.rotulo', {}, 'Quadros por segundo do GIF'), opcoes([[10, cru('10')], [20, cru('20')], [25, cru('25')], [100 / 3, cru('33')]], estado.fps, (v) => { estado.fps = v; refazer(); })),
        anda && faixa('Repetições', 1, 6, 1, estado.voltas, (v) => { estado.voltas = v; }, (v) => num(v)),
        marcar('Girar a câmera em volta', estado.giro || !anda, (v) => { estado.giro = v; refazer(); }),
        marcar('Mostrar a grade', estado.grade, (v) => { estado.grade = v; refazer(); }),
        marcar('Fundo transparente (GIF)', estado.transparente, (v) => { estado.transparente = v; refazer(); })),
      h('p.nota', {}, `GIF de ${num(estado.largura)} × ${num(altura)}, cerca de ${num(estimado, 1)} MB.`),
      h('div.opcoes', {},
        h('button.principal', { onclick: () => gerar('Gerando o GIF…', async (sinal, aviso) => { const { gerarGif } = await import('../exportar.js'); const r = await gerarGif(viewer, player, { ...comuns, fps: estado.fps, transparente: estado.transparente, sinal, aviso }); baixar(r.blob, `${nome}.gif`); avisar(`GIF salvo: ${num(r.largura)} × ${num(r.altura)}, ${mb(r.blob)}.`); }) }, 'Salvar GIF'),
        h('button', { onclick: () => gerar('Gravando o vídeo…', async (sinal, aviso) => { const { gerarVideo } = await import('../exportar.js'); const r = await gerarVideo(viewer, player, { ...comuns, largura: Math.max(720, estado.largura), fps: 30, sinal, aviso }); baixar(r.blob, `${nome}.${r.ext}`); avisar(`Vídeo salvo: ${num(r.largura)} × ${num(r.altura)}, ${mb(r.blob)}.`); }) }, 'Salvar vídeo'))),
    secao('Imagem', null, h('div.ajustes', {}, h('div', {}, h('span.rotulo', {}, 'Tamanho'), opcoes([[1, cru('1×')], [2, cru('2×')], [4, cru('4×')]], estado.escala, (v) => { estado.escala = v; refazer(); }))),
      h('div.opcoes', {}, h('button', { onclick: () => app.salvarImagem({ escala: estado.escala }) }, 'Com fundo'), h('button', { onclick: () => app.salvarImagem({ escala: estado.escala, transparente: true }) }, 'Fundo transparente'))),
    secao('Modelo', null, h('p.nota', {}, a.clipes.length ? `Um arquivo .glb com o modelo, as texturas e ${plural(a.clipes.length, 'animação', 'animações')}.` : 'Um arquivo .glb com o modelo e as texturas.'),
      h('div.opcoes', {}, h('button', { onclick: () => gerar('Montando o GLB…', async (_, aviso) => { const { gerarGlb } = await import('../exportar.js'); const b = await gerarGlb(viewer, player, { aviso }); baixar(b, `${a.nome}.glb`); avisar(`GLB salvo: ${mb(b)}.`); }) }, 'Salvar .glb'))),
    secao('Relatório para IA', null, h('p.nota', {}, 'Copia ossos, animações, medidas, materiais e problemas em texto. Cole na conversa com qualquer IA.'),
      h('div.opcoes', {}, h('button', { onclick: async () => { const { relatorio } = await import('../relatorio.js'); await app.copiar(relatorio(app), 'Relatório copiado.'); } }, 'Copiar relatório'),
        h('button', { onclick: async () => { const { relatorio } = await import('../relatorio.js'); baixar(new Blob([relatorio(app)], { type: 'text/markdown' }), `${a.nome}_relatorio.md`); } }, 'Salvar .md'))),
    secaoLink(app),
  ];
}

function secaoLink(app) {
  const saida = h('div.opcoes', { hidden: true });
  const campo = h('input.busca', { type: 'url', placeholder: cru('https://…/modelo.glb'), 'aria-label': 'Endereço do modelo', value: estado.link, oninput: (e) => { estado.link = e.target.value.trim(); saida.hidden = !/^https?:\/\/\S+\.\w+/.test(estado.link); } });
  saida.hidden = !/^https?:\/\/\S+\.\w+/.test(estado.link);
  const link = (extra = '') => `${location.origin}${location.pathname}?modelo=${encodeURIComponent(estado.link)}${extra}`;
  saida.append(h('button', { onclick: () => app.copiar(link(), 'Link copiado.') }, 'Copiar link'),
    h('button', { onclick: () => app.copiar(`<iframe src="${link('&limpo=1')}" width="640" height="420" style="border:0" allow="fullscreen"></iframe>`, 'Código copiado.') }, 'Copiar código para site'));
  return secao('Link que abre um modelo', null, h('p.nota', {}, 'Para modelos que já estão na internet, como em um repositório público do GitHub. O site de origem precisa permitir o acesso.'), campo, saida);
}

// ---------- Seções da aba Modelo ----------

export function secaoMarcar(painel, app, a) {
  const { viewer } = app, m = viewer.marcacoes, refazer = () => { painel.montar(); viewer.pedir(); };
  const ferramenta = (id, t) => h('button.alterna', { 'aria-pressed': viewer.ferramenta === id, onclick: () => { viewer.usarFerramenta(viewer.ferramenta === id ? null : id); refazer(); } }, t);
  const tirar = (lista, i, t) => h('button.mais', { 'aria-label': t, title: t, onclick: () => { lista.splice(i, 1); app.lembrar(); refazer(); } }, '×');
  return secao('Medir e anotar', null, h('div.opcoes', {}, ferramenta('medir', 'Medir distância'), ferramenta('anotar', 'Anotar um ponto')),
    viewer.ferramenta && h('p.nota', {}, viewer.ferramenta === 'medir' ? (m.pendente ? 'Clique no segundo ponto.' : 'Clique em dois pontos do modelo.') : 'Clique no modelo para colocar uma nota.'),
    m.medidas.length > 0 && h('div.lista', {}, m.medidas.map((x, i) => h('div.linha', {}, h('b', {}, cru(`${medida(m.distancia(x))} ${a.unidade}`)), tirar(m.medidas, i, 'Apagar medida')))),
    m.notas.length > 0 && h('div.lista', {}, m.notas.map((n, i) => h('div.linha', {}, h('small', {}, cru(i + 1)), h('input.busca', { value: n.texto, placeholder: 'Escreva a nota', 'aria-label': 'Texto da nota', oninput: (e) => { n.texto = e.target.value; viewer.pedir(); }, onchange: () => app.lembrar() }), tirar(m.notas, i, 'Apagar nota')))));
}

export function secaoComparar(painel, app, a) {
  const { viewer, modelos } = app, o = viewer.outro;
  return secao('Comparar lado a lado', null, h('div.ajustes', {},
    h('select', { 'aria-label': 'Modelo para comparar', onchange: (e) => app.comparar(modelos[e.target.selectedIndex - 1] ?? null) }, h('option', { selected: !o }, 'Escolher um modelo…'),
      modelos.map((m) => h('option', { selected: o?.item === m }, cru(m.nome)))),
    o && o.asset.clipes.length > 0 && h('select', { 'aria-label': 'Animação do segundo modelo', onchange: (e) => { o.escolher(o.asset.clipes[e.target.selectedIndex - 1] ?? null); viewer.pedir(); } },
      h('option', { selected: !o.player.clipe }, 'Pose de repouso'), o.asset.clipes.map((c) => h('option', { selected: o.player.clipe === c }, cru(c.nome)))),
    o && o.asset.clipes.length > 0 && marcar('Terminar juntos, mesmo com durações diferentes', o.mesmoRitmo, (v) => { o.mesmoRitmo = v; viewer.pedir(); })));
}

export function secaoItem(painel, app, a) {
  if (!a.display) return null;
  return secao('Posição do item no jogo', null, opcoes([[null, 'Normal'], ...POSICOES], app.viewer.posicao, (v) => { app.viewer.posicaoItem(v); painel.montar(); }));
}

// ---------- Seções da aba Materiais ----------

export function secaoMapas(painel, app) {
  const mapas = mapasDe(app.medidas.materiais);
  if (!mapas.length) return null;
  const atual = app.viewer.sombreador.modo.startsWith('mapa:') ? app.viewer.sombreador.modo.slice(5) : null;
  return secao('Ver só um mapa', null, opcoes([[null, 'Completo'], ...mapas.map(([id, t]) => [id, t])], atual, (v) => { app.modo(v ? `mapa:${v}` : 'textura'); painel.montar(); }));
}

/** Troca rápida entre imagens da mesma pasta com nome parecido com o do modelo. */
export function secaoTexturas(painel, app, a) {
  if (a.estilo !== 'pixel' && ![...app.medidas.materiais].some((m) => m.userData.semTextura)) return null;
  const limpo = (s) => semAcento(s).replace(/\.\w+$/, '').replace(/[^a-z0-9]/g, ''), alvo = limpo(a.nome), alvoMat = [...app.medidas.materiais].find((m) => m.userData.semTextura) ?? [...app.medidas.materiais][0];
  const nota = (n) => { let i = 0; while (i < n.length && n[i] === alvo[i]) i++; return i; };
  const l = a.conjunto.lista.filter((x) => IMAGENS.has(x.ext ?? extensao(x.caminho))).map((x) => [x, nota(limpo(x.nome))]).filter(([, k]) => k >= Math.min(4, alvo.length)).sort((x, y) => y[1] - x[1]).slice(0, 12);
  if (!alvoMat || l.length < (alvoMat.userData.semTextura ? 1 : 2)) return null;
  return secao('Texturas da pasta', null, h('div.opcoes', {}, l.map(([x]) => h('button.alterna', { 'aria-pressed': alvoMat.map?.name === x.nome, onclick: () => app.aplicarTextura(alvoMat, x) }, cru(x.nome)))));
}
