// Entrada do site: escolhe o idioma, confere se o navegador desenha em 3D e só então carrega o visualizador.
import { carregarIdioma, tr } from './idioma.js';

await carregarIdioma();
const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (andar.nextNode()) andar.currentNode.data = tr(andar.currentNode.data);
for (const a of ['title', 'aria-label', 'placeholder']) for (const e of document.querySelectorAll(`[${a}]`)) e.setAttribute(a, tr(e.getAttribute(a)));

let tem = false;
try { tem = !!document.createElement('canvas').getContext('webgl2'); } catch { /* tratado abaixo */ }
const impedir = (titulo, texto) => {
  const s = document.querySelector('#inicio');
  s.querySelector('h1').textContent = tr(titulo);
  s.querySelector('p').textContent = tr(texto);
  s.querySelector('.acoes').remove();
  document.querySelector('#topo .acoes').remove();
};
if (tem) {
  try { await import('./main.js'); } catch (e) {
    impedir('O site não carregou por completo', 'Confira a sua internet e recarregue a página.');
    throw e;
  }
} else impedir('Este navegador não mostra 3D', 'O visualizador precisa do WebGL 2. Atualize o navegador, ligue a aceleração de vídeo nas configurações dele ou tente no Chrome, Edge ou Firefox.');
