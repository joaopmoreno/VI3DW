// Janela "Sobre": o que é, privacidade, idioma, licença, créditos e contato.
import { h, cru, $ } from './dom.js';
import { VERSAO } from '../versao.js';
import { idioma, trocarIdioma } from '../idioma.js';
import { BASE } from '../files.js';

export const REPOSITORIO = 'https://github.com/joaopmoreno/VI3DW';
const link = (href, texto) => h('a', { href, target: '_blank', rel: 'noopener' }, texto);
const CREDITOS = [['three.js', 'https://threejs.org', 'MIT'], ['Blockbench', 'https://github.com/JannisX11/blockbench', 'GPL 3.0'], ['Blender', 'https://www.blender.org', 'GPL 3.0'], ['blender-web', 'https://github.com/knervous/blender-wasm', 'GPL 3.0'],
  ['assimpjs', 'https://github.com/kovacsv/assimpjs', 'MIT'], ['Wintersky', 'https://github.com/JannisX11/wintersky', 'MIT'], ['gifenc', 'https://github.com/mattdesl/gifenc', 'MIT'], ['Archivo', 'https://github.com/Omnibus-Type/Archivo', 'OFL 1.1']];

export function abrirSobre(app) {
  const d = $('#d-sobre');
  d.replaceChildren(
    h('header', {}, h('strong', {}, cru('VI3DW')), h('span', {}, cru(VERSAO)), h('button', { onclick: () => d.close() }, 'Fechar')),
    h('div.sobre', {},
      h('p', {}, 'Visualizador 3D para inspecionar modelos e animações de jogos direto no navegador.'),
      h('section', {}, h('h2', {}, 'Idioma'), h('div.opcoes', {}, [['pt', 'Português'], ['en', 'English']].map(([id, t]) => h('button.alterna', { 'aria-pressed': idioma === id, onclick: () => idioma !== id && trocarIdioma(id) }, cru(t))))),
      h('section', {}, h('h2', {}, 'Privacidade'), h('p', {}, 'Os arquivos são lidos dentro do seu navegador e não são enviados para lugar nenhum. O site não usa cookies nem rastreamento.'),
        h('p', {}, 'Para reabrir na próxima visita, uma cópia dos modelos fica guardada só neste navegador.'),
        h('div.opcoes', {}, h('button', { onclick: () => app.esquecer() }, 'Apagar a cópia guardada'))),
      h('section', {}, h('h2', {}, 'Ajuda e código'), h('div.opcoes', {}, link(`${BASE}${idioma === 'pt' ? 'visualizador-3d-online/' : 'en/3d-model-viewer/'}`, 'Como abrir cada formato'), link(`${REPOSITORIO}/issues/new/choose`, 'Relatar um problema'), link(REPOSITORIO, 'Código no GitHub'), link(`${REPOSITORIO}/blob/main/CHANGELOG.md`, 'Novidades'))),
      h('section', {}, h('h2', {}, 'Licença e créditos'), h('p', {}, 'O VI3DW é software livre, sob a licença GPL 3.0. Parte da leitura de .bbmodel segue o código do Blockbench.'),
        h('ul.creditos', {}, CREDITOS.map(([n, u, l]) => h('li', {}, link(u, cru(n)), h('small', {}, cru(l))))),
        h('div.opcoes', {}, link(`${REPOSITORIO}/blob/main/CREDITOS.md`, 'Licenças e código-fonte de cada parte')),
        h('p.nota', {}, 'Projeto independente, sem ligação com Mojang, Microsoft, Blender, Blockbench ou GeckoLib.'))));
  d.showModal();
}
