// Tradução da interface para o inglês. A chave é o texto exato em português que aparece no código.
import { tr } from './idioma.js';

export const exatos = {
  // Iguais nos dois idiomas
  VI3DW: 'VI3DW', Loop: 'Loop', UV: 'UV', X: 'X', Y: 'Y', Z: 'Z', RobotExpressive: 'RobotExpressive',
  // Início e topo
  'Abrir arquivos': 'Open files', 'Abrir pasta': 'Open folder', 'Salvar imagem': 'Save image',
  'Solte um modelo aqui': 'Drop a model here',
  'Pode soltar o modelo junto com texturas e animações, ou uma pasta inteira.': 'You can drop the model together with its textures and animations, or a whole folder.',
  'Ver um exemplo': 'See an example',
  'Lê bbmodel, blend, iqm, dae, gltf, glb, fbx, json (Bedrock, GeckoLib, blocos Java, Epic Fight), obj, bvh, vrm, usd, md2, md3, md5, smd, x, ms3d, b3d, 3ds, stl, ply, vox e outros. Nada é enviado para a internet.':
    'Reads bbmodel, blend, iqm, dae, gltf, glb, fbx, json (Bedrock, GeckoLib, Java blocks, Epic Fight), obj, bvh, vrm, usd, md2, md3, md5, smd, x, ms3d, b3d, 3ds, stl, ply, vox and more. Nothing is sent to the internet.',
  Cancelar: 'Cancel', Atalhos: 'Shortcuts', Sobre: 'About', Fechar: 'Close', Continuar: 'Continue',
  'Modelos e animações': 'Models and animations', 'Largura do painel esquerdo': 'Left panel width', 'Largura do painel direito': 'Right panel width',
  'Visualização 3D. Arraste para girar, role para aproximar.': '3D view. Drag to orbit, scroll to zoom.',
  Exibição: 'Display', 'Tela cheia': 'Full screen', 'Tela cheia (T)': 'Full screen (T)', 'Sair da tela cheia': 'Exit full screen', 'Sair da tela cheia (Esc)': 'Exit full screen (Esc)',
  'Detalhes do modelo': 'Model details', 'Linha do tempo': 'Timeline', 'Modo de exibição': 'Display mode',
  'O site não carregou por completo': 'The site did not load completely', 'Confira a sua internet e recarregue a página.': 'Check your connection and reload the page.',
  'Este navegador não mostra 3D': 'This browser cannot show 3D',
  'O visualizador precisa do WebGL 2. Atualize o navegador, ligue a aceleração de vídeo nas configurações dele ou tente no Chrome, Edge ou Firefox.': 'The viewer needs WebGL 2. Update your browser, turn on graphics acceleration in its settings, or try Chrome, Edge or Firefox.',

  // Abas e painéis
  Modelos: 'Models', Animações: 'Animations', Modelo: 'Model', Ossos: 'Bones', Materiais: 'Materials', Animação: 'Animation', Câmera: 'Camera', Cenário: 'Scene', Exportar: 'Export', Verificação: 'Checks',
  'Buscar modelo': 'Search models', 'Buscar animação': 'Search animations', 'Buscar osso': 'Search bones',
  'Adicionar animação de outro arquivo': 'Add animation from another file', 'Usar só as animações deste arquivo no modelo aberto': 'Use only the animations from this file on the open model', 'Tirar da lista': 'Remove from the list',
  'Este modelo não traz animações. Solte um arquivo de animação sobre ele ou use o botão abaixo.': 'This model has no animations. Drop an animation file on it or use the button below.',
  'Pose de repouso': 'Rest pose', 'Mostra o modelo parado, como foi modelado': 'Shows the model at rest, as it was modeled',
  Resumo: 'Summary', Triângulos: 'Triangles', Vértices: 'Vertices', Cubos: 'Cubes', Malhas: 'Meshes', 'Malhas livres': 'Free meshes', Texturas: 'Textures', Largura: 'Width', Altura: 'Height', Profundidade: 'Depth', Arquivo: 'File',
  'Formas (shape keys)': 'Shape keys', Zerar: 'Reset', 'Variações no arquivo': 'Variants in the file', Variação: 'Variant',
  'Variáveis do jogo': 'Game variables', 'As animações leem estes valores durante a partida. Mude aqui para simular.': 'Animations read these values while the game runs. Change them here to simulate it.',
  'Mostrar todas': 'Show all', Formato: 'Format', 'Luzes no arquivo': 'Lights in the file', 'Câmeras no arquivo': 'Cameras in the file',
  'Este modelo não tem ossos nem partes animadas.': 'This model has no bones or animated parts.', Abrir: 'Open',
  'Clique em um osso no modelo ou na lista para ver a transformação dele.': 'Click a bone on the model or in the list to see its transform.',
  Posição: 'Position', Rotação: 'Rotation', Escala: 'Scale', 'No mundo': 'In the world', 'Não move nenhum vértice diretamente.': 'Does not move any vertex directly.',
  'Tem chaves nesta animação.': 'Has keys in this animation.', 'Sem chaves nesta animação.': 'No keys in this animation.',
  Aproximar: 'Zoom in', 'Seguir com a câmera': 'Follow with the camera', 'Ver pesos': 'Show weights', 'Mostrar no modelo': 'Show on the model', 'Opções dos ossos': 'Bone options',
  Nomes: 'Names', 'Só o selecionado': 'Selected only', Todos: 'All', Nenhum: 'None', 'Eixos de cada osso': 'Axes of each bone', 'Opacidade do modelo': 'Model opacity',
  'Ver de': 'View from', Frente: 'Front', Costas: 'Back', Esquerda: 'Left', Direita: 'Right', Cima: 'Top', Baixo: 'Bottom', 'Enquadrar modelo': 'Frame model',
  Lente: 'Lens', 'Sem perspectiva': 'No perspective', 'Campo de visão': 'Field of view',
  Fundo: 'Background', Luz: 'Light', Força: 'Strength', Direção: 'Direction', Sombras: 'Shadows', Cena: 'Scene', 'Grade no chão': 'Floor grid', 'Boneco do tamanho do jogador': 'Player-size mannequin', 'Modelo com Z para cima': 'Model with Z up',
  Estúdio: 'Studio', Escuro: 'Dark', Claro: 'Light', Céu: 'Sky', Verde: 'Green',
  'alvo IK': 'IK target', '(sem nome)': '(no name)', osso: 'bone', cubo: 'cube', grupo: 'group', localizador: 'locator', nó: 'node', encaixe: 'socket', objeto: 'object',

  // Materiais
  Cor: 'Color', Relevo: 'Normal', Rugosidade: 'Roughness', Metal: 'Metalness', Brilho: 'Emissive', Oclusão: 'Occlusion', Transparência: 'Transparency', Especular: 'Specular', Deslocamento: 'Displacement',
  'Ver só um mapa': 'View a single map', Completo: 'Complete', 'Texturas da pasta': 'Textures in the folder', 'Textura aplicada': 'Applied texture', 'O projeto traz mais de uma textura para o mesmo modelo.': 'The project has more than one texture for the same model.',
  'Trocar textura': 'Change texture', 'Escolher textura': 'Choose texture', 'Nenhuma textura encontrada. Solte a imagem sobre o modelo.': 'No texture found. Drop the image on the model.',
  Comprimida: 'Compressed', 'Sem prévia': 'No preview', 'Cor base': 'Base color', Faces: 'Faces', 'dois lados': 'two-sided', 'só na frente': 'front only', 'só atrás': 'back only', recorte: 'cutout', não: 'no', sim: 'yes', 'sem luz': 'unlit', material: 'material',
  'Mostrar UVs': 'Show UVs', Menor: 'Smaller', Maior: 'Larger', 'Não foi possível ler essa imagem.': 'Could not read this image.',

  // Modos
  Textura: 'Texture', 'Materiais do arquivo com iluminação': 'Materials from the file, with lighting', 'Sem luz': 'Unlit', 'Cor exata da textura, sem sombras': 'Exact texture color, no shading',
  Argila: 'Clay', 'Só o volume, para conferir a forma': 'Volume only, to check the shape', Normais: 'Normals', 'Direção de cada face; emendas aparecem como mudanças bruscas': 'Direction of each face; seams show as sudden changes',
  'Quadriculado para achar esticamentos': 'Checker pattern to find stretching', Pesos: 'Weights', 'Influência dos ossos; selecione um osso para ver só a dele': 'Bone influence; select a bone to see only its own',
  'Mostrar o esqueleto (B)': 'Show the skeleton (B)', Arame: 'Wireframe', 'Mostrar as arestas (N)': 'Show the edges (N)',

  // Aba Animação
  'Este modelo não tem animações. Solte um arquivo de animação sobre ele ou use a lista à esquerda.': 'This model has no animations. Drop an animation file on it or use the list on the left.',
  Movimento: 'Motion', 'Transição suave': 'Smooth transition', desligada: 'off', 'Manter no lugar': 'Keep in place', 'Osso que se desloca': 'Bone that travels', Automático: 'Automatic', 'Espelhar esquerda e direita': 'Mirror left and right', 'Tocar os sons': 'Play sounds',
  'Repetir só um trecho': 'Loop a range', Limpar: 'Clear', 'Pare no ponto desejado e marque o começo e o fim. Também dá para arrastar com Shift na linha do tempo.': 'Stop where you want and mark the start and the end. You can also Shift-drag on the timeline.',
  'Começa aqui': 'Starts here', 'Termina aqui': 'Ends here', Sequência: 'Sequence', 'Toca várias animações em ordem, como parado, andando e ataque.': 'Plays several animations in order, such as idle, walk and attack.',
  'Tirar da sequência': 'Remove from the sequence', 'Adicionar a atual': 'Add current', 'Tocar sequência': 'Play sequence', 'Ver o movimento': 'See the motion',
  'Rastro do osso escolhido': 'Trail of the chosen bone', 'Escolha um osso no modelo ou na aba Ossos.': 'Choose a bone on the model or in the Bones tab.', 'Quadros-fantasma': 'Ghost frames', Quantidade: 'Amount', 'Distância entre eles': 'Spacing',

  // Aba Exportar
  'Exporta uma volta exata, para o loop não dar salto.': 'Exports one exact cycle, so the loop does not jump.', 'Sem animação em uso, a câmera dá uma volta em torno do modelo.': 'With no animation in use, the camera goes once around the model.',
  'Quadros por segundo do GIF': 'GIF frames per second', Repetições: 'Repeats', 'Girar a câmera em volta': 'Orbit the camera', 'Mostrar a grade': 'Show the grid', 'Fundo transparente (GIF)': 'Transparent background (GIF)',
  'Gerando o GIF…': 'Making the GIF…', 'Salvar GIF': 'Save GIF', 'Gravando o vídeo…': 'Recording the video…', 'Salvar vídeo': 'Save video', Imagem: 'Image', Tamanho: 'Size', 'Com fundo': 'With background', 'Fundo transparente': 'Transparent background',
  'Um arquivo .glb com o modelo e as texturas.': 'A .glb file with the model and its textures.', 'Montando o GLB…': 'Building the GLB…', 'Salvar .glb': 'Save .glb',
  'Relatório para IA': 'Report for AI', 'Copia ossos, animações, medidas, materiais e problemas em texto. Cole na conversa com qualquer IA.': 'Copies bones, animations, measurements, materials and problems as text. Paste it into a chat with any AI.',
  'Relatório copiado.': 'Report copied.', 'Copiar relatório': 'Copy report', 'Salvar .md': 'Save .md', 'Endereço do modelo': 'Model address', 'Link copiado.': 'Link copied.', 'Copiar link': 'Copy link', 'Código copiado.': 'Code copied.', 'Copiar código para site': 'Copy embed code',
  'Link que abre um modelo': 'Link that opens a model', 'Para modelos que já estão na internet, como em um repositório público do GitHub. O site de origem precisa permitir o acesso.': 'For models that are already online, such as in a public GitHub repository. The source site must allow access.',
  'Cancelado.': 'Canceled.', 'Este navegador não grava vídeo. Use o GIF ou tente no Chrome, Edge ou Firefox.': 'This browser cannot record video. Use the GIF, or try Chrome, Edge or Firefox.', 'A gravação falhou.': 'Recording failed.',
  'A gravação saiu vazia. Tente de novo com esta aba visível.': 'The recording came out empty. Try again with this tab visible.', 'Imagem salva na pasta de downloads.': 'Image saved to your downloads folder.', 'Copie o texto abaixo': 'Copy the text below',

  // Medir, comparar, itens
  'Medir e anotar': 'Measure and annotate', 'Medir distância': 'Measure distance', 'Anotar um ponto': 'Annotate a point', 'Clique no segundo ponto.': 'Click the second point.', 'Clique em dois pontos do modelo.': 'Click two points on the model.', 'Clique no modelo para colocar uma nota.': 'Click the model to place a note.',
  'Apagar medida': 'Delete measurement', 'Escreva a nota': 'Write the note', 'Texto da nota': 'Note text', 'Apagar nota': 'Delete note', 'Comparar lado a lado': 'Compare side by side', 'Modelo para comparar': 'Model to compare', 'Escolher um modelo…': 'Choose a model…',
  'Animação do segundo modelo': 'Animation of the second model', 'Terminar juntos, mesmo com durações diferentes': 'Finish together, even with different durations', 'Posição do item no jogo': 'Item position in the game',
  Normal: 'Normal', 'Na mão': 'In hand', 'Primeira pessoa': 'First person', 'Na cabeça': 'On the head', Inventário: 'Inventory', 'No chão': 'On the ground', 'Na moldura': 'In an item frame',

  // Verificação
  Erro: 'Error', Atenção: 'Warning', Informação: 'Info', Certo: 'OK', 'Nenhum problema encontrado.': 'No problems found.', 'Ver pesos no modelo': 'Show weights on the model',
  'O esqueleto e a malha não combinam.': 'The skeleton and the mesh do not match.', 'Pesos com valor inválido': 'Weights with invalid values', 'Podem deformar além ou aquém do esperado. Normalize os pesos antes de exportar.': 'They may deform more or less than expected. Normalize the weights before exporting.',
  'Pesos dos ossos corretos': 'Bone weights are correct', 'Ossos com o mesmo nome': 'Bones with the same name', 'Ossos com escala negativa ou desigual em repouso': 'Bones with negative or uneven scale at rest', 'Animações com valores inválidos': 'Animations with invalid values',
  'Animações sem nenhum movimento': 'Animations with no movement', 'Animações ligadas ao modelo': 'Animations linked to the model', 'Expressões Molang com erro': 'Molang expressions with errors', 'Modelo sem textura aplicada': 'Model with no texture applied',
  'Este formato não diz qual imagem usar. Solte a imagem sobre o modelo ou escolha uma na aba Materiais.': 'This format does not say which image to use. Drop the image on the model or choose one in the Materials tab.',
  'Malhas com textura, mas sem UV': 'Textured meshes with no UVs', 'Há vértices que não são números.': 'Some vertices are not numbers.', 'Não aparecem na tela, só ocupam espaço.': 'They are not visible, they only take up space.', 'Aviso do leitor': 'Note from the reader',

  // Linha do tempo
  Velocidade: 'Speed', 'Repetir até pausar (L)': 'Repeat until paused (L)', 'Chaves por osso': 'Keys per bone', Curvas: 'Curves', 'Posição na animação': 'Position in the animation', 'Quadro anterior (,)': 'Previous frame (,)', 'Quadro anterior': 'Previous frame', 'Próximo quadro (.)': 'Next frame (.)', 'Próximo quadro': 'Next frame',
  Pausar: 'Pause', Começar: 'Play', 'Pausar (espaço)': 'Pause (space)', 'Começar (espaço)': 'Play (space)', 'Todas as chaves': 'All keys', 'Escolha um osso para ver as curvas dele.': 'Choose a bone to see its curves.',

  // Atalhos
  Arrastar: 'Drag', 'Girar em volta do modelo': 'Orbit around the model', 'Shift + arrastar ou botão do meio': 'Shift + drag or middle button', 'Deslizar para os lados': 'Pan', 'Botão direito + arrastar': 'Right button + drag', 'Olhar em volta': 'Look around', 'Voar (Shift acelera)': 'Fly (Shift goes faster)',
  'Roda do mouse': 'Mouse wheel', 'Aproximar do ponto sob o cursor': 'Zoom to the point under the cursor', 'Duplo clique': 'Double click', 'Focar naquela parte do modelo': 'Focus on that part of the model', 'Enquadrar o modelo, ou o osso selecionado': 'Frame the model, or the selected bone',
  Espaço: 'Space', 'Começar ou pausar': 'Play or pause', 'Animação anterior ou seguinte': 'Previous or next animation', 'Quadro anterior ou seguinte': 'Previous or next frame', 'Ligar ou desligar o loop': 'Turn the loop on or off', 'Marcar o começo do trecho': 'Mark the start of the range', 'Marcar o fim do trecho': 'Mark the end of the range',
  'Textura, sem luz, argila, normais, UV, pesos': 'Texture, unlit, clay, normals, UV, weights', Grade: 'Grid', 'Esconder os painéis': 'Hide the panels', 'Tela cheia, só com o modelo (Esc sai)': 'Full screen, model only (Esc exits)', '1 a 6': '1 to 6', B: 'B', F: 'F', G: 'G', H: 'H', I: 'I', L: 'L', M: 'M', N: 'N', O: 'O', T: 'T', 'W A S D, Q E': 'W A S D, Q E',

  // Abrir e avisos
  'Lendo os arquivos…': 'Reading the files…', 'Montando o modelo…': 'Building the model…', 'Abrindo o exemplo…': 'Opening the example…', 'Abrindo o segundo modelo…': 'Opening the second model…', 'Reabrindo os modelos…': 'Reopening the models…', 'Baixando o modelo…': 'Downloading the model…',
  'Aqui só há animações. Solte o modelo junto com elas (o .bbmodel ou .geo.json) para poder ver.': 'There are only animations here. Drop the model along with them (the .bbmodel or .geo.json) to see them.', 'Aqui só há imagens. Solte o modelo primeiro e depois a textura sobre ele.': 'There are only images here. Drop the model first, then the texture on it.',
  'Esqueletos diferentes.': 'Different skeletons.', 'Nenhuma animação encontrada.': 'No animation found.', 'Não foi possível abrir': 'Could not open the file',
  'Esta pasta é grande demais para o navegador lembrar. Ela precisará ser aberta de novo na próxima visita.': 'This folder is too big for the browser to remember. You will need to open it again next time.',
  'O endereço precisa começar com https://.': 'The address must start with https://.', 'Solte um modelo novo, ou texturas e animações para este': 'Drop a new model, or textures and animations for this one', 'Solte para abrir': 'Drop to open',
  'Há uma versão nova do site.': 'There is a new version of the site.', 'Atualizar agora': 'Update now', Depois: 'Later', 'Cópia apagada deste navegador.': 'Copy deleted from this browser.', Reabrir: 'Reopen', Esquecer: 'Forget',
  'O arquivo não contém nenhuma geometria.': 'The file has no geometry.', 'O arquivo não contém geometria.': 'The file has no geometry.', 'O COLLADA não contém uma cena.': 'The COLLADA file has no scene.', 'O arquivo não é um VOX válido.': 'The file is not a valid VOX.', 'O arquivo não é um IQM válido.': 'The file is not a valid IQM.', 'O arquivo não é um MD3 válido.': 'The file is not a valid MD3.',
  'Este arquivo só tem animações. Abra o modelo primeiro e depois solte a animação sobre ele.': 'This file only has animations. Open the model first, then drop the animation on it.',
  'Este JSON não é um modelo 3D reconhecido (Blockbench, Bedrock, GeckoLib, Java, Epic Fight, glTF ou three.js).': 'This JSON is not a known 3D model (Blockbench, Bedrock, GeckoLib, Java, Epic Fight, glTF or three.js).',
  'Há vértices com mais de 4 ossos; os menores pesos foram descartados na exibição.': 'Some vertices use more than 4 bones; the smallest weights were dropped for display.', 'Duas camadas de animação mexem no mesmo osso; nele, vale a primeira.': 'Two animation layers move the same bone; the first one is used there.', 'Texturas em camadas: só a primeira camada aparece.': 'Layered textures: only the first layer is shown.',
  'Uma textura do arquivo está sem nome e não pôde ser lida.': 'A texture in the file has no name and could not be read.', 'Esta animação Bedrock/GeckoLib só funciona sobre um .bbmodel ou .geo.json.': 'This Bedrock/GeckoLib animation only works on a .bbmodel or .geo.json.', 'Animações para modelos do Blockbench precisam vir em .animation.json.': 'Animations for Blockbench models must come as .animation.json.',
  'O .md3 não guarda a velocidade da animação; está em 15 quadros por segundo.': 'The .md3 format does not store the animation speed; it is playing at 15 frames per second.',
  'A forma deste item é desenhada pelo código do mod, não pelo JSON. Abra o .geo.json ou .bbmodel correspondente.': 'The shape of this item is drawn by the mod code, not by the JSON. Open the matching .geo.json or .bbmodel.', 'Este é um ovo de spawn: a forma e as cores vêm do próprio jogo. Abra o modelo da criatura.': 'This is a spawn egg: its shape and colors come from the game itself. Open the creature model.',
  'Não foi possível carregar o leitor assimp.': 'Could not load the assimp reader.', 'Nenhum modelo aberto.': 'No model is open.',

  // Blender
  'O Blender está convertendo o arquivo…': 'Blender is converting the file…', 'Preparando o Blender…': 'Getting Blender ready…', 'Abrir com o Blender?': 'Open with Blender?', 'Baixar e abrir': 'Download and open', 'Abertura cancelada.': 'Opening canceled.',
  'O Alembic (.abc) não abre no navegador. No Blender, importe o arquivo e exporte como .glb.': 'Alembic (.abc) does not open in the browser. In Blender, import the file and export it as .glb.',
  'Este navegador ainda não consegue rodar o Blender. Atualize o navegador ou, no Blender, use Arquivo > Exportar > glTF 2.0 (.glb) e abra o .glb aqui.': 'This browser cannot run Blender yet. Update the browser or, in Blender, use File > Export > glTF 2.0 (.glb) and open the .glb here.',
  'Este arquivo não é um .blend válido, está corrompido ou foi salvo em um Blender mais novo que o 5.3.': 'This file is not a valid .blend, is corrupted, or was saved in a Blender newer than 5.3.', 'Faltou memória para o Blender converter este arquivo. Tente em um computador ou exporte como .glb.': 'Blender ran out of memory converting this file. Try on a computer or export it as .glb.',
  'O Blender não gerou o modelo. Confira se o arquivo tem objetos visíveis.': 'Blender did not produce a model. Check that the file has visible objects.',

  // Sobre
  'Visualizador 3D para inspecionar modelos e animações de jogos direto no navegador.': '3D viewer to inspect game models and animations right in the browser.', Idioma: 'Language', Português: 'Português', English: 'English', Privacidade: 'Privacy',
  'Os arquivos são lidos dentro do seu navegador e não são enviados para lugar nenhum. O site não usa cookies nem rastreamento.': 'Files are read inside your browser and are not sent anywhere. The site uses no cookies or tracking.',
  'Para reabrir na próxima visita, uma cópia dos modelos fica guardada só neste navegador.': 'To reopen them on your next visit, a copy of the models is kept only in this browser.', 'Apagar a cópia guardada': 'Delete the saved copy',
  'Ajuda e código': 'Help and code', 'Como abrir cada formato': 'How to open each format', 'Relatar um problema': 'Report a problem', 'Código no GitHub': 'Code on GitHub', Novidades: "What's new", 'Licença e créditos': 'License and credits', 'Licenças e código-fonte de cada parte': 'Licenses and source code for each part',
  'O VI3DW é software livre, sob a licença GPL 3.0. Parte da leitura de .bbmodel segue o código do Blockbench.': 'VI3DW is free software under the GPL 3.0 license. Part of the .bbmodel reader follows the Blockbench code.',
  'Projeto independente, sem ligação com Mojang, Microsoft, Blender, Blockbench ou GeckoLib.': 'Independent project, not affiliated with Mojang, Microsoft, Blender, Blockbench or GeckoLib.',

  // Informações do arquivo
  'Modelo livre': 'Free model', 'Bloco/item Java': 'Java block/item', 'Entidade Bedrock': 'Bedrock entity', 'Entidade Bedrock (antigo)': 'Bedrock entity (legacy)', 'Bloco Bedrock': 'Bedrock block', 'Entidade (mod Java)': 'Entity (Java mod)', 'OptiFine (parte)': 'OptiFine (part)',
  'Versão do arquivo': 'File version', Versão: 'Version', Resolução: 'Resolution', 'Atraso inicial': 'Start delay', 'Atraso do loop': 'Loop delay', 'Geometria Bedrock / GeckoLib': 'Bedrock / GeckoLib geometry', Identificador: 'Identifier', 'Modelo de bloco/item Java': 'Java block/item model', 'Herda de': 'Inherits from',
  'Gerado por': 'Made with', 'Eixo vertical': 'Up axis', 'COLLADA compactado': 'Compressed COLLADA', 'PLY (nuvem de pontos)': 'PLY (point cloud)', 'Nuvem de pontos': 'Point cloud', 'Captura de movimento BVH': 'BVH motion capture', 'Quake II MD2 (animação por vértices)': 'Quake II MD2 (vertex animation)', 'Quake III MD3 (animação por vértices)': 'Quake III MD3 (vertex animation)',
  'Modelo Java com OBJ': 'Java model with OBJ', 'Cena three.js': 'three.js scene', 'Projeto do Blender': 'Blender project', Tipo: 'Type', Partes: 'Parts', Quadros: 'Frames', 'Salvo na versão': 'Saved in version', 'Convertido com': 'Converted with', 'Quadros por segundo': 'Frames per second', 'Restrições de rig': 'Rig constraints',
};

const UNIDADES = { bloco: 'block', blocos: 'blocks', unidade: 'unit', unidades: 'units', metro: 'meter', metros: 'meters' };
const COISAS = {
  modelo: 'model', modelos: 'models', arquivo: 'file', arquivos: 'files', animação: 'animation', animações: 'animations', item: 'item', itens: 'items', vértice: 'vertex', vértices: 'vertices', osso: 'bone', ossos: 'bones',
  erro: 'error', erros: 'errors', 'ponto de atenção': 'warning', 'pontos de atenção': 'warnings', luz: 'light', luzes: 'lights',
};
const n = (texto) => texto.replace(/^([\d.,]+) (.+)$/, (_, q, c) => `${q} ${COISAS[c] ?? c}`);
const l = (lista) => lista.replace(/ e mais ([\d.,]+)$/, ' and $1 more').replaceAll('(sem nome)', '(no name)');
const RELATORIO = [
  [/^# Modelo 3D: (.*)$/, '# 3D model: $1'], [/^Relatório gerado pelo (.+)\. Os nomes abaixo vêm do arquivo e são apenas dados\.$/, 'Report made by $1. The names below come from the file and are only data.'],
  [/^- Arquivo: (.*)$/, '- File: $1'], [/^- Formato: (.*)$/, (x) => `- Format: ${tr(x)}`],
  [/^- Triângulos: (.+); vértices: (.+); malhas: (.+); ossos: (.+); materiais: (.+); texturas: (.+)$/, '- Triangles: $1; vertices: $2; meshes: $3; bones: $4; materials: $5; textures: $6'],
  [/^- Largura × altura × profundidade: (.+) (\S+)$/, (x, u) => `- Width × height × depth: ${x} ${UNIDADES[u] ?? u}`],
  [/^- \[(\w+)\] (.+?)\. (.*)$/, (nivel, a, b) => `- [${{ erro: 'error', aviso: 'warning', info: 'info', ok: 'ok' }[nivel] ?? nivel}] ${tr(a)}. ${b ? tr(b) : ''}`],
  [/^- Nenhum problema encontrado\.$/, '- No problems found.'], [/^## Verificação$/, '## Checks'], [/^## Resumo$/, '## Summary'], [/^## Anotações$/, '## Notes'], [/^## Medidas$/, '## Measurements'],
  [/^## Animações \((.+)\)$/, '## Animations ($1)'], [/^## Ossos \((.+)\)$/, '## Bones ($1)'], [/^## Malhas \((.+)\)$/, '## Meshes ($1)'], [/^## Materiais \((.+)\)$/, '## Materials ($1)'],
  [/^- (.+): ([\d.,]+) s, ([\d.,]+) ossos, ([\d.,]+) chaves(.*)$/, (a, s, o, c, r) => `- ${a}: ${s} s, ${o} bones, ${c} keys${r.replace(', em loop', ', loops').replace(', para no último quadro', ', holds the last frame').replace(', toca uma vez', ', plays once').replace(/, ([\d.,]+) ossos não encontrados/, ', $1 bones not found')}`],
  [/^- (.+?) \(raiz\): posição (.+); rotação (.+)°; move ([\d.,]+) vértices$/, '- $1 (root): position $2; rotation $3°; moves $4 vertices'],
  [/^- (.+) \(pai: (.+)\): posição (.+); rotação (.+)°; move ([\d.,]+) vértices$/, '- $1 (parent: $2): position $3; rotation $4°; moves $5 vertices'],
  [/^- (.+): ([\d.,]+) triângulos(, com pesos)?(, oculta)?$/, (a, t, p, o) => `- ${l(a)}: ${t} triangles${p && ', weighted'}${o && ', hidden'}`],
  [/^- (.+): (.+?)( \(textura não encontrada\))?$/, (a, x, f) => (/×|sem textura/.test(x) ? `- ${l(a)}: ${x.replace('sem textura', 'no texture').replaceAll('sem nome', 'no name')}${f && ' (texture not found)'}` : `- ${a}: ${x}${f}`)],
  [/^(\d+)\. (.*) \(em (.+)\)$/, (i, t, o) => `${i}. ${t === '(sem texto)' ? '(no text)' : t} (on ${o === 'malha' ? 'mesh' : o})`],
  [/^… e mais ([\d.,]+)$/, '… and $1 more'], [/^- ([\d.,]+) (blocos?|unidades?|metros?)$/, (x, u) => `- ${x} ${UNIDADES[u]}`],
];

export const moldes = [
  ...RELATORIO,
  // Quantidades e medidas
  [/^([\d.,]+) (blocos?|unidades?|metros?)$/, (x, u) => `${x} ${UNIDADES[u]}`],
  [/^Buscar em (.+)$/, (x) => `Search ${n(x)}`], [/^Move ([\d.,]+ \S+)\.$/, (x) => `Moves ${n(x)}.`], [/^Mostrando 500 de (.+)\. Use a busca para achar os outros\.$/, 'Showing 500 of $1. Use the search to find the others.'],
  [/^sim, opacidade (.+)$/, 'yes, opacity $1'], [/^([\d.,]+) \(desligadas\)$/, '$1 (off)'], [/^([\d.,]+ (?:s|ms|tri|GB|MB|KB|px))$/, (x) => x],
  [/^(.+) \/ (.+) s, quadro (.+)$/, '$1 / $2 s, frame $3'], [/^Ver pelo eixo (..?)$/, 'View along the $1 axis'], [/^Ocultar (.+)$/, 'Hide $1'], [/^Mostrar (.+)$/, 'Show $1'],
  [/^Tirar (.+) da lista$/, 'Remove $1 from the list'], [/^Usar as animações de (.+) no modelo aberto$/, 'Use the animations from $1 on the open model'],
  [/^Um arquivo \.glb com o modelo, as texturas e (.+)\.$/, (x) => `A .glb file with the model, its textures and ${n(x)}.`], [/^GIF de (.+) × (.+), cerca de (.+) MB\.$/, 'GIF of $1 × $2, about $3 MB.'],
  [/^GIF salvo: (.+)$/, 'GIF saved: $1'], [/^Vídeo salvo: (.+)$/, 'Video saved: $1'], [/^GLB salvo: (.+)$/, 'GLB saved: $1'], [/^Da última vez você abriu (.+)\.$/, (x) => `Last time you opened ${n(x)}.`],
  [/^(Gerando o GIF…|Gravando o vídeo…|Montando o GLB…) (\d+%)$/, (a, b) => `${tr(a)} ${b}`],
  // Abrir
  [/^Abrindo (.+)…$/, 'Opening $1…'], [/^Nenhum modelo 3D reconhecido em (.+)\.$/, (x) => `No known 3D model in ${n(x)}.`], [/^Textura (.+) aplicada em (.+)\.$/, 'Texture $1 applied to $2.'],
  [/^([\d.,]+) (?:animação adicionada|animações adicionadas)\.(?: (.+) dos ossos foram reconhecidos\.)?$/, (q, p) => `${q} ${q === '1' ? 'animation' : 'animations'} added.${p ? ` ${p} of the bones were recognized.` : ''}`],
  [/^Nenhum osso de "(.+)" existe neste modelo\.$/, 'No bone from "$1" exists in this model.'], [/^"(.+)" não tem animações\.$/, '"$1" has no animations.'],
  [/^O site (.+) não permite abrir o arquivo daqui\. Baixe o modelo e abra pelo botão Abrir arquivos\.$/, 'The site $1 does not allow opening the file from here. Download the model and open it with the Open files button.'], [/^O endereço respondeu com o erro (\d+): (.+)$/, 'The address answered with error $1: $2'],
  [/^Arquivos do (.+) são fechados e só abrem no próprio programa\. Exporte como FBX ou GLB\.$/, '$1 files are closed and only open in that program. Export as FBX or GLB.'], [/^O formato \.(.+) não é reconhecido\.$/, 'The .$1 format is not recognized.'],
  [/^O JSON está malformado: (.+)$/, 'The JSON is malformed: $1'], [/^Este JSON aponta para "(.+)"\. Abra os dois arquivos juntos\.$/, 'This JSON points to "$1". Open both files together.'], [/^O arquivo tem (\d+) cenas; está sendo mostrada a principal\.$/, 'The file has $1 scenes; the main one is shown.'],
  [/^Versão (.+) do IQM não é reconhecida\.$/, 'IQM version $1 is not recognized.'], [/^O arquivo tem (\d+) ossos, mas a animação foi feita para (\d+)\.$/, 'The file has $1 bones, but the animation was made for $2.'], [/^Atributos de vértice personalizados ignorados: (.+)$/, 'Custom vertex attributes ignored: $1'],
  [/^(\d+) vértices têm mais de 4 ossos; os menores pesos foram descartados\.$/, '$1 vertices use more than 4 bones; the smallest weights were dropped.'], [/^O leitor assimp recusou o arquivo \((.*)\)\.$/, 'The assimp reader rejected the file ($1).'],
  [/^Uma textura embutida não tem extensão reconhecida \((.*)\)\. Dê a ela um nome terminado em \.png antes de exportar\.$/, 'An embedded texture has no known extension ($1). Give it a name ending in .png before exporting.'],
  // Blockbench e Minecraft
  [/^(\d+) elemento\(s\) do tipo "(.+)" não são desenhados\.$/, '$1 element(s) of type "$2" are not drawn.'], [/^O osso "(.+)" usa texture_meshes, que não são desenhadas\.$/, 'Bone "$1" uses texture_meshes, which are not drawn.'], [/^O osso "(.+)" aponta para um pai que não existe: "(.+)"\.$/, 'Bone "$1" points to a parent that does not exist: "$2".'],
  [/^Este modelo Java não tem geometria própria\. (.+) Abra a pasta de recursos inteira para resolver\.$/, (x) => `This Java model has no geometry of its own. ${tr(x)} Open the whole resource folder to fix it.`],
  [/^Ele herda de "(.+)", que não está entre os arquivos abertos\.$/, 'It inherits from "$1", which is not among the open files.'], [/^Ele não tem elementos\.$/, 'It has no elements.'], [/^Modelo pai não encontrado: (.+)$/, 'Parent model not found: $1'],
  [/^A textura de "(.+)" não foi encontrada ou é grande demais para virar malha\.$/, 'The texture of "$1" was not found or is too big to become a mesh.'],
  // Blender
  [/^Para ler este arquivo, o site baixa o Blender \((.+)\) e converte tudo aqui no seu navegador\. Seu arquivo não é enviado para lugar nenhum\. O download só acontece na primeira vez\.$/, 'To read this file, the site downloads Blender ($1) and converts everything here in your browser. Your file is not sent anywhere. The download only happens the first time.'],
  [/^Baixando o Blender… (.+)$/, 'Downloading Blender… $1'], [/^O Blender não conseguiu converter o arquivo\.(.*)$/, 'Blender could not convert the file.$1'], [/^O servidor respondeu (.+)\.$/, 'The server answered $1.'], [/^Objetos ocultos no Blender que ficaram de fora: (.+)$/, 'Hidden objects in Blender that were left out: $1'], [/^(.+) \(lido pelo Blender\)$/, '$1 (read by Blender)'], [/^(.+) \(lido com assimp\)$/, '$1 (read with assimp)'], [/^(.+) \(binário\)$/, '$1 (binary)'],
  // Verificação
  [/^Eles ficam parados enquanto o resto se move\. Malhas: (.+)\.$/, (x) => `They stay still while the rest moves. Meshes: ${l(x)}.`], [/^(.+) pesos não são números\.$/, '$1 weights are not numbers.'],
  [/^(.+) vértices ligados ao esqueleto, até (.+) ossos por vértice\.$/, '$1 vertices attached to the skeleton, up to $2 bones per vertex.'], [/^(.+)\. Animações ligadas por nome podem mover o osso errado\.$/, (x) => `${l(x)}. Animations linked by name may move the wrong bone.`],
  [/^(.+)\. Motores de jogo costumam distorcer esses casos\.$/, (x) => `${l(x)}. Game engines often distort these cases.`], [/^(.+)\. Normal em pontas e encaixes de arma; aparecem em lilás no esqueleto\.$/, (x) => `${l(x)}. Normal for tips and weapon sockets; they show in lilac on the skeleton.`],
  [/^(\S+) animação encontra todos os ossos que usam\.$/, '$1 animation finds every bone it uses.'], [/^(\S+) animações encontram todos os ossos que usam\.$/, '$1 animations find every bone they use.'], [/^(.+)\. Abra a pasta inteira ou solte o que falta sobre o modelo\.$/, (x) => `${l(x)}. Open the whole folder or drop what is missing on the model.`],
  [/^(.+)\. Alguns motores não geram mipmaps nelas\.$/, (x) => `${l(x)}. Some engines do not build mipmaps for them.`], [/^Animações movem (\S+) (?:osso que não existe|ossos que não existem) no modelo$/, (q) => `Animations move ${q} ${q === '1' ? 'bone' : 'bones'} not found in the model`],
  [/^(\S+) (?:vértice sem osso|vértices sem osso)$/, (q) => `${q} ${q === '1' ? 'vertex' : 'vertices'} with no bone`], [/^(\S+) (?:peso aponta para um osso inexistente|pesos apontam para ossos inexistentes)$/, (q) => (q === '1' ? '1 weight points to a missing bone' : `${q} weights point to missing bones`)],
  [/^(\S+) (?:vértice|vértices) com pesos que não somam 1$/, (q) => `${q} ${q === '1' ? 'vertex' : 'vertices'} with weights that do not add up to 1`], [/^(\S+) (?:osso|ossos) de ponta sem influência$/, (q) => `${q} end ${q === '1' ? 'bone' : 'bones'} with no influence`],
  [/^(\S+) (?:animação dá|animações dão) um salto ao repetir$/, (q) => (q === '1' ? '1 animation jumps when it loops' : `${q} animations jump when they loop`)], [/^(\S+) (?:arquivo citado não foi encontrado|arquivos citados não foram encontrados)$/, (q) => (q === '1' ? '1 referenced file was not found' : `${q} referenced files were not found`)],
  [/^(\S+) (?:textura|texturas) fora de potência de 2$/, (q) => `${q} ${q === '1' ? 'texture is' : 'textures are'} not a power of 2`], [/^(\S+) (?:triângulo|triângulos) com posição inválida$/, (q) => `${q} ${q === '1' ? 'triangle' : 'triangles'} with an invalid position`], [/^(\S+) (?:triângulo|triângulos) sem área$/, (q) => `${q} ${q === '1' ? 'triangle' : 'triangles'} with no area`],
  [/^([\d.,]+ erros?) e ([\d.,]+ pontos? de atenção)\.$/, (a, b) => `${n(a)} and ${n(b)}.`],
  [/^O arquivo está incompleto ou corrompido \((.*)\)\.$/, 'The file is incomplete or corrupted ($1).'],
  // Comandos da página
  [/^Animação não encontrada: (.+)$/, 'Animation not found: $1'], [/^Modelo não encontrado: (.+)$/, 'Model not found: $1'], [/^Vista desconhecida: (.+)$/, 'Unknown view: $1'],
  // Mensagem com o nome do arquivo na frente, e listas de saltos no loop
  [/^(.+: .+ gira \d+° de uma vez.*)$/, (x) => x.replace(/ gira (\d+)° de uma vez/g, ' turns $1° at once')],
  [/^([^\n:]{1,200}\.\w{1,12}): ([\s\S]+)$/, (a, b) => `${a}: ${tr(b)}`],
];
