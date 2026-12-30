"""Textos das paginas de ajuda. Cada pagina tem uma versao por idioma, com o mesmo conteudo.

Campos: endereco, titulo (aba e buscadores), descricao, h1, resumo, exemplo (arquivos e animacao), alt da imagem e secoes (titulo, HTML).
Nos textos, {pagina:ID} vira o endereco de outra pagina no mesmo idioma.
"""

BB = ["dragao.bbmodel"]
GECKO = ["dragao.geo.json", "dragao.animation.json", "dragao.png"]

PAGINAS = {
    "geral": {
        "exemplo": (["RobotExpressive.glb"], "Dance"),
        "pt": {
            "endereco": "visualizador-3d-online/", "curto": "Visualizador 3D online",
            "titulo": "Visualizador 3D online grátis, com animações | VI3DW",
            "descricao": "Abra modelos 3D no navegador e veja a animação, os ossos e as texturas. GLB, FBX, OBJ, STL, blend, bbmodel e mais. Grátis, sem cadastro e sem enviar o arquivo.",
            "h1": "Visualizador 3D online",
            "resumo": "Solte um modelo 3D na página e veja a animação rodando, com ossos, pesos e texturas à vista. É grátis, não pede cadastro e o arquivo não sai do seu aparelho.",
            "alt": "Robô animado aberto no VI3DW, com a lista de animações à esquerda e a ficha do modelo à direita",
            "secoes": [
                ("Como abrir um modelo", """<ol>
<li>Abra o <a href="{app}">visualizador</a>.</li>
<li>Arraste o arquivo para a página ou clique em <b>Abrir arquivos</b>. Se as texturas ou as animações estão separadas, solte tudo junto ou use <b>Abrir pasta</b>.</li>
<li>Arraste para girar e role para aproximar. Dê dois cliques em uma parte do modelo para a câmera ir até ela.</li>
</ol>"""),
                ("Formatos que abrem", """<table><thead><tr><th>Arquivo</th><th>O que aparece</th></tr></thead><tbody>
<tr><td><a href="{pagina:gltf}">.glb e .gltf</a></td><td>Malhas, materiais, ossos, shape keys e animações</td></tr>
<tr><td><a href="{pagina:fbx}">.fbx</a></td><td>Malhas, ossos, texturas e animações, inclusive do Mixamo</td></tr>
<tr><td><a href="{pagina:blend}">.blend</a></td><td>O arquivo do Blender, sem precisar instalar o programa</td></tr>
<tr><td><a href="{pagina:bbmodel}">.bbmodel</a></td><td>Projetos do Blockbench, com as animações</td></tr>
<tr><td><a href="{pagina:geckolib}">.geo.json</a></td><td>Modelos Bedrock e GeckoLib</td></tr>
<tr><td>.dae, .iqm, .md3, .vrm</td><td>Personagens e animações de jogos</td></tr>
<tr><td>.obj, .stl, .ply, .3mf, .usdz, .vox</td><td>Modelos sem animação</td></tr>
</tbody></table>
<p>Também abre .bvh, .smd, .md5mesh, .ms3d, .b3d, .x, .3ds e outros formatos de jogos antigos.</p>"""),
                ("O que dá para conferir", """<ul>
<li>O esqueleto por cima do modelo e quanto cada osso puxa a malha.</li>
<li>Cada animação em loop, mais lenta, espelhada ou só em um trecho.</li>
<li>UV, normais, arame e cada mapa do material separado.</li>
<li>Número de triângulos, tamanho e distância entre dois pontos.</li>
<li>Problemas comuns, como vértice sem osso e textura que falta.</li>
</ul>
<p>Dá para salvar o resultado como GIF, vídeo, imagem sem fundo ou .glb.</p>"""),
                ("Privacidade", "<p>O modelo é lido pelo seu próprio navegador. Ele não é enviado para nenhum servidor, então serve também para trabalhos que ainda não podem ser mostrados. O código é aberto e está no <a href=\"{repo}\">GitHub</a>.</p>"),
                ("Limites", "<p>O VI3DW mostra e confere modelos, mas não edita a malha: para isso, use o Blender ou o Blockbench. Arquivos .max, .ma, .mb e .c4d são fechados e precisam ser exportados como FBX ou GLB antes.</p>"),
            ]},
        "en": {
            "endereco": "en/3d-model-viewer/", "curto": "Online 3D model viewer",
            "titulo": "Free online 3D model viewer with animations | VI3DW",
            "descricao": "Open 3D models in your browser and see their animations, bones and textures. GLB, FBX, OBJ, STL, blend, bbmodel and more. Free, no sign-up, no upload.",
            "h1": "Online 3D model viewer",
            "resumo": "Drop a 3D model on the page and watch its animation play, with bones, weights and textures in view. It is free, needs no account, and the file never leaves your device.",
            "alt": "Animated robot open in VI3DW, with the animation list on the left and model details on the right",
            "secoes": [
                ("How to open a model", """<ol>
<li>Open the <a href="{app}">viewer</a>.</li>
<li>Drag the file onto the page or click <b>Open files</b>. If textures or animations are in separate files, drop everything together or use <b>Open folder</b>.</li>
<li>Drag to orbit and scroll to zoom. Double-click a part of the model to move the camera to it.</li>
</ol>"""),
                ("Supported formats", """<table><thead><tr><th>File</th><th>What you see</th></tr></thead><tbody>
<tr><td><a href="{pagina:gltf}">.glb and .gltf</a></td><td>Meshes, materials, bones, shape keys and animations</td></tr>
<tr><td><a href="{pagina:fbx}">.fbx</a></td><td>Meshes, bones, textures and animations, including Mixamo files</td></tr>
<tr><td><a href="{pagina:blend}">.blend</a></td><td>Blender files, without installing Blender</td></tr>
<tr><td><a href="{pagina:bbmodel}">.bbmodel</a></td><td>Blockbench projects with their animations</td></tr>
<tr><td><a href="{pagina:geckolib}">.geo.json</a></td><td>Bedrock and GeckoLib models</td></tr>
<tr><td>.dae, .iqm, .md3, .vrm</td><td>Game characters and animations</td></tr>
<tr><td>.obj, .stl, .ply, .3mf, .usdz, .vox</td><td>Static models</td></tr>
</tbody></table>
<p>It also opens .bvh, .smd, .md5mesh, .ms3d, .b3d, .x, .3ds and other formats from older games.</p>"""),
                ("What you can check", """<ul>
<li>The skeleton on top of the model, and how much each bone pulls the mesh.</li>
<li>Every animation on a loop, slowed down, mirrored, or limited to one section.</li>
<li>UVs, normals, wireframe and each material map on its own.</li>
<li>Triangle count, size, and the distance between two points.</li>
<li>Common problems, such as vertices with no bone and missing textures.</li>
</ul>
<p>You can save the result as a GIF, a video, an image with no background, or a .glb.</p>"""),
                ("Privacy", "<p>Your own browser reads the model. It is not sent to any server, so you can use it for work you are not ready to show. The code is open source and lives on <a href=\"{repo}\">GitHub</a>.</p>"),
                ("Limits", "<p>VI3DW shows and checks models, but it does not edit the mesh. Use Blender or Blockbench for that. The .max, .ma, .mb and .c4d formats are closed, so export them to FBX or GLB first.</p>"),
            ]}},
    "bbmodel": {
        "exemplo": (BB, "voar"),
        "pt": {
            "endereco": "abrir-bbmodel/", "curto": "Abrir .bbmodel",
            "titulo": "Abrir .bbmodel online, com animações | VI3DW",
            "descricao": "Veja um arquivo .bbmodel no navegador, sem abrir o Blockbench. As animações tocam com Molang, curvas e cinemática inversa. Grátis e sem enviar o arquivo.",
            "h1": "Abrir .bbmodel online",
            "resumo": "O .bbmodel é o arquivo de projeto do Blockbench. O VI3DW abre esse arquivo direto no navegador e toca as animações, com as texturas que já vêm dentro dele.",
            "alt": "Dragão em cubos voando, aberto de um arquivo .bbmodel no VI3DW",
            "secoes": [
                ("Como abrir", """<ol>
<li>Abra o <a href="{app}">visualizador</a> e solte o .bbmodel na página.</li>
<li>Escolha uma animação na lista da esquerda. Ela repete até você pausar.</li>
<li>Clique em <b>Ossos</b> para ver os grupos do Blockbench como esqueleto.</li>
</ol>
<p>Pode soltar vários modelos de uma vez. Eles ficam na lista, e um clique troca de um para o outro.</p>"""),
                ("O que é lido do arquivo", """<ul>
<li>Cubos, malhas, billboards e splines, com UV por caixa ou por face.</li>
<li>Keyframes lineares, suaves (Catmull-Rom), Bézier e em degraus.</li>
<li>Expressões Molang, como <code>math.sin(query.anim_time * 360) * 10</code>.</li>
<li>Cinemática inversa, sons e partículas da linha do tempo.</li>
<li>Várias texturas no mesmo projeto, com troca pela aba <b>Materiais</b>.</li>
</ul>
<p>Funciona com projetos Bedrock, GeckoLib, Java, genéricos e de skin.</p>"""),
                ("Se algo não aparecer", """<ul>
<li><b>Modelo sem cor:</b> a textura não foi salva dentro do projeto. Solte o .png junto com o .bbmodel ou sobre o modelo já aberto.</li>
<li><b>Sem som ou partícula:</b> o projeto guarda só o nome desses arquivos. Use <b>Abrir pasta</b> para incluir tudo.</li>
<li><b>Animação que falta:</b> ela pode estar em um .animation.json separado. Solte esse arquivo sobre o modelo.</li>
</ul>"""),
                ("Para que serve", "<p>Para conferir um modelo recebido de outra pessoa, mostrar uma animação para quem não tem o Blockbench ou gerar um GIF do mod. Também dá para exportar o .bbmodel como .glb, com as animações, e usar em outros programas.</p><p>Se o seu modelo já foi exportado para o mod, veja como abrir <a href=\"{pagina:geckolib}\">arquivos GeckoLib</a>.</p>"),
            ]},
        "en": {
            "endereco": "en/bbmodel-viewer/", "curto": "BBModel viewer",
            "titulo": "BBModel viewer: open .bbmodel files online | VI3DW",
            "descricao": "View a .bbmodel file in your browser without opening Blockbench. Animations play with Molang, curves and inverse kinematics. Free, with no upload.",
            "h1": "BBModel viewer",
            "resumo": "A .bbmodel is a Blockbench project file. VI3DW opens it right in the browser and plays its animations, using the textures already stored inside.",
            "alt": "Cube-style dragon in flight, opened from a .bbmodel file in VI3DW",
            "secoes": [
                ("How to open one", """<ol>
<li>Open the <a href="{app}">viewer</a> and drop the .bbmodel on the page.</li>
<li>Pick an animation from the list on the left. It loops until you pause it.</li>
<li>Click <b>Bones</b> to see the Blockbench groups as a skeleton.</li>
</ol>
<p>You can drop several models at once. They stay in the list, and one click switches between them.</p>"""),
                ("What it reads", """<ul>
<li>Cubes, meshes, billboards and splines, with box or per-face UV.</li>
<li>Linear, smooth (Catmull-Rom), Bézier and step keyframes.</li>
<li>Molang expressions such as <code>math.sin(query.anim_time * 360) * 10</code>.</li>
<li>Inverse kinematics, plus sounds and particles on the timeline.</li>
<li>Several textures in one project, which you can swap in the <b>Materials</b> tab.</li>
</ul>
<p>It works with Bedrock, GeckoLib, Java, generic and skin projects.</p>"""),
                ("If something is missing", """<ul>
<li><b>No colors on the model:</b> the texture was not saved inside the project. Drop the .png along with the .bbmodel, or onto the open model.</li>
<li><b>No sound or particles:</b> the project only stores the names of those files. Use <b>Open folder</b> to include everything.</li>
<li><b>Missing animation:</b> it may be in a separate .animation.json. Drop that file onto the model.</li>
</ul>"""),
                ("When it helps", "<p>Use it to check a model someone sent you, show an animation to a person who does not have Blockbench, or make a GIF of your mod. You can also export the .bbmodel as a .glb with its animations and use it in other programs.</p><p>If your model has already been exported for the mod, see how to open <a href=\"{pagina:geckolib}\">GeckoLib files</a>.</p>"),
            ]}},
    "geckolib": {
        "exemplo": (GECKO, "rugir"),
        "pt": {
            "endereco": "geckolib/", "curto": "Visualizador GeckoLib",
            "titulo": "Visualizador GeckoLib: .geo.json e animações | VI3DW",
            "descricao": "Veja modelos e animações GeckoLib no navegador antes de abrir o Minecraft. Solte .geo.json, .animation.json e a textura. Confere ossos com nome errado.",
            "h1": "Visualizador de modelos GeckoLib",
            "resumo": "Veja a animação do seu mob antes de abrir o Minecraft. Solte o .geo.json, o .animation.json e a textura, e o VI3DW junta os três.",
            "alt": "Dragão rugindo com o esqueleto visível, aberto dos arquivos exportados para o GeckoLib",
            "secoes": [
                ("Quais arquivos soltar", """<table><thead><tr><th>Arquivo</th><th>Para que serve</th></tr></thead><tbody>
<tr><td>.geo.json</td><td>Ossos e cubos do modelo. É o único obrigatório</td></tr>
<tr><td>.animation.json</td><td>As animações</td></tr>
<tr><td>.png</td><td>A textura</td></tr>
</tbody></table>
<p>Solte os três juntos no <a href="{app}">visualizador</a>. Também dá para usar <b>Abrir pasta</b> e escolher a pasta <code>assets</code> do mod: cada modelo encontra a própria textura e as próprias animações.</p>"""),
                ("O que funciona como no jogo", """<ul>
<li>Todos os easings do GeckoLib, como <code>easeInOutSine</code> e <code>easeOutBounce</code>.</li>
<li>Expressões Molang na rotação, na posição e na escala.</li>
<li>Loop, tocar uma vez e parar no último quadro.</li>
<li>Localizadores, sons e partículas marcados na linha do tempo.</li>
</ul>"""),
                ("Erros que ele aponta", """<ul>
<li>Animação que cita um osso que não existe no modelo, quase sempre por causa de um nome trocado.</li>
<li>Loop que dá um salto, porque o último quadro é diferente do primeiro.</li>
<li>Textura com o nome errado ou que não foi encontrada.</li>
</ul>
<p>Tudo fica na aba <b>Verificação</b>, com o nome do osso ou do arquivo.</p>"""),
                ("O que só o jogo mostra", "<p>Transições controladas pelo código Java, camadas de renderização e a troca de animação pelo estado do mob dependem do mod rodando. No visualizador, dá para testar a troca entre duas animações com a opção <b>Transição suave</b>.</p><p>Ainda está no projeto do Blockbench? Veja como <a href=\"{pagina:bbmodel}\">abrir o .bbmodel</a> direto.</p>"),
            ]},
        "en": {
            "endereco": "en/geckolib-viewer/", "curto": "GeckoLib viewer",
            "titulo": "GeckoLib viewer: preview models and animations | VI3DW",
            "descricao": "Preview GeckoLib models and animations in your browser before launching Minecraft. Drop the .geo.json, .animation.json and texture. Finds misnamed bones.",
            "h1": "GeckoLib model and animation viewer",
            "resumo": "See your mob's animation before you launch Minecraft. Drop the .geo.json, the .animation.json and the texture, and VI3DW puts the three together.",
            "alt": "Roaring dragon with its skeleton visible, opened from files exported for GeckoLib",
            "secoes": [
                ("Which files to drop", """<table><thead><tr><th>File</th><th>What it is for</th></tr></thead><tbody>
<tr><td>.geo.json</td><td>The bones and cubes. This is the only required file</td></tr>
<tr><td>.animation.json</td><td>The animations</td></tr>
<tr><td>.png</td><td>The texture</td></tr>
</tbody></table>
<p>Drop all three on the <a href="{app}">viewer</a>. You can also click <b>Open folder</b> and choose your mod's <code>assets</code> folder: each model finds its own texture and animations.</p>"""),
                ("What works as it does in game", """<ul>
<li>Every GeckoLib easing, such as <code>easeInOutSine</code> and <code>easeOutBounce</code>.</li>
<li>Molang expressions for rotation, position and scale.</li>
<li>Loop, play once, and hold on the last frame.</li>
<li>Locators, sounds and particles placed on the timeline.</li>
</ul>"""),
                ("Mistakes it points out", """<ul>
<li>An animation that names a bone the model does not have, usually because of a typo.</li>
<li>A loop that jumps because the last frame differs from the first.</li>
<li>A texture with the wrong name, or one that was not found.</li>
</ul>
<p>Everything is in the <b>Checks</b> tab, with the name of the bone or file.</p>"""),
                ("What only the game shows", "<p>Transitions controlled by Java code, render layers, and animations that depend on the mob's state need the mod to be running. In the viewer you can still test the change between two animations with the <b>Smooth transition</b> option.</p><p>Still working on the Blockbench project? See how to <a href=\"{pagina:bbmodel}\">open the .bbmodel</a> directly.</p>"),
            ]}},
    "blend": {
        "exemplo": (["dragao.blend"], "andar"),
        "pt": {
            "endereco": "abrir-blend/", "curto": "Abrir .blend",
            "titulo": "Abrir arquivo .blend online, sem instalar o Blender | VI3DW",
            "descricao": "Abra um arquivo .blend no navegador, com ossos, texturas e animações, sem instalar o Blender. O arquivo é lido no seu aparelho e não é enviado.",
            "h1": "Abrir .blend online",
            "resumo": "Recebeu um arquivo .blend e não tem o Blender instalado? O VI3DW abre no navegador, com ossos, texturas e animações.",
            "alt": "Dragão aberto de um arquivo .blend, com cada cor mostrando o osso que move aquela parte",
            "secoes": [
                ("Como abrir", """<ol>
<li>Abra o <a href="{app}">visualizador</a> e solte o .blend na página.</li>
<li>Na primeira vez, aceite baixar o conversor, de 33 MB. Depois ele fica guardado no navegador.</li>
<li>Espere a conversão. Arquivos pequenos levam alguns segundos.</li>
</ol>
<p>Se as imagens estão fora do .blend, solte a pasta inteira. No Blender, <b>Arquivo &gt; Dados externos &gt; Empacotar recursos</b> guarda tudo em um arquivo só.</p>"""),
                ("Por que ele consegue abrir", "<p>O formato .blend muda a cada versão, e por isso quase nenhum site lê esse arquivo. O VI3DW não tenta adivinhar: ele roda o próprio Blender 5.3 dentro do navegador e pede a conversão para ele. Seu arquivo não é enviado, e scripts que estejam dentro dele nunca são executados.</p>"),
                ("O que aparece e o que não aparece", """<table><thead><tr><th>No arquivo</th><th>No visualizador</th></tr></thead><tbody>
<tr><td>Malhas, armações e pesos</td><td>Sim, com até 4 ossos por vértice</td></tr>
<tr><td>Ações e shape keys</td><td>Sim, cada ação vira uma animação da lista</td></tr>
<tr><td>Texturas em imagem</td><td>Sim</td></tr>
<tr><td>Materiais só com nós procedurais</td><td>Não. Faça o bake para uma imagem antes</td></tr>
<tr><td>Luzes, fumaça e composição</td><td>Não</td></tr>
</tbody></table>"""),
                ("Se não abrir", """<ul>
<li><b>Navegador antigo:</b> atualize. O conversor usa recursos recentes do WebAssembly.</li>
<li><b>Arquivo muito grande no celular:</b> pode faltar memória. Tente no computador.</li>
<li><b>Salvo em um Blender mais novo que o 5.3:</b> peça uma exportação em <a href="{pagina:gltf}">.glb</a>.</li>
</ul>"""),
            ]},
        "en": {
            "endereco": "en/blend-viewer/", "curto": "Blend file viewer",
            "titulo": "Open .blend files online without Blender | VI3DW",
            "descricao": "Open a .blend file in your browser, with bones, textures and animations, without installing Blender. It is read on your device and never uploaded.",
            "h1": "Open .blend files online",
            "resumo": "Got a .blend file but no Blender? VI3DW opens it in the browser, with its bones, textures and animations.",
            "alt": "Dragon opened from a .blend file, with each color showing the bone that moves that part",
            "secoes": [
                ("How to open one", """<ol>
<li>Open the <a href="{app}">viewer</a> and drop the .blend on the page.</li>
<li>The first time, accept the 33 MB converter download. Your browser keeps it for next time.</li>
<li>Wait for the conversion. Small files take a few seconds.</li>
</ol>
<p>If the images are outside the .blend, drop the whole folder. In Blender, <b>File &gt; External Data &gt; Pack Resources</b> puts everything in one file.</p>"""),
                ("Why it can read them", "<p>The .blend format changes with every version, which is why so few sites can read it. VI3DW does not guess: it runs Blender 5.3 itself inside your browser and asks it to convert the file. Your file is not uploaded, and scripts stored inside it are never run.</p>"),
                ("What shows up and what does not", """<table><thead><tr><th>In the file</th><th>In the viewer</th></tr></thead><tbody>
<tr><td>Meshes, armatures and weights</td><td>Yes, with up to 4 bones per vertex</td></tr>
<tr><td>Actions and shape keys</td><td>Yes, each action becomes an animation in the list</td></tr>
<tr><td>Image textures</td><td>Yes</td></tr>
<tr><td>Materials made only of procedural nodes</td><td>No. Bake them to an image first</td></tr>
<tr><td>Lights, smoke and compositing</td><td>No</td></tr>
</tbody></table>"""),
                ("If it does not open", """<ul>
<li><b>Old browser:</b> update it. The converter needs recent WebAssembly features.</li>
<li><b>Very large file on a phone:</b> it may run out of memory. Try a computer.</li>
<li><b>Saved in a Blender newer than 5.3:</b> ask for a <a href="{pagina:gltf}">.glb</a> export.</li>
</ul>"""),
            ]}},
    "fbx": {
        "exemplo": (["dragao.fbx"], "esqueleto|andar"),  # o FBX guarda o nome do esqueleto junto
        "pt": {
            "endereco": "visualizador-fbx/", "curto": "Visualizador de FBX",
            "titulo": "Visualizador de FBX online, com animação e ossos | VI3DW",
            "descricao": "Abra arquivos FBX no navegador e veja cada animação, os ossos e as texturas. Junte personagem e animações do Mixamo sem instalar nada.",
            "h1": "Visualizador de FBX com animação",
            "resumo": "Veja o que tem dentro de um .fbx antes de importar no jogo: as animações, o esqueleto, as texturas e o tamanho real do modelo.",
            "alt": "Dragão andando com o esqueleto por cima, aberto de um arquivo .fbx",
            "secoes": [
                ("Como abrir", """<ol>
<li>Abra o <a href="{app}">visualizador</a> e solte o .fbx na página.</li>
<li>Se as texturas vieram em outra pasta, solte as imagens junto.</li>
<li>Escolha a animação na lista e clique em <b>Ossos</b> para ver o esqueleto.</li>
</ol>"""),
                ("Animações do Mixamo", "<p>No Mixamo, cada animação costuma vir em um arquivo. Abra primeiro o personagem, baixado com a opção <i>With Skin</i>. Depois, solte sobre ele os outros .fbx, mesmo os baixados <i>Without Skin</i>. Cada um entra como mais uma animação na lista.</p><p>O visualizador casa os ossos pelo nome, então funciona melhor entre personagens que usam o mesmo esqueleto. A opção <b>Manter no lugar</b> prende o personagem quando a animação anda para a frente.</p>"),
                ("O que conferir antes de importar", """<ul>
<li><b>Tamanho:</b> muitos FBX usam centímetros. Se o modelo tem 180 unidades de altura, a escala do jogo precisa ser ajustada.</li>
<li><b>Pesos:</b> o modo Pesos mostra com cores quanto o osso escolhido puxa cada parte.</li>
<li><b>Loop:</b> a aba Verificação avisa quando o fim da animação não encaixa no começo.</li>
<li><b>Triângulos e materiais:</b> os totais ficam na aba Modelo.</li>
</ul>"""),
                ("Limites", "<p>Materiais próprios do 3ds Max ou do Maya aparecem de forma simplificada. O VI3DW não grava .fbx, mas exporta o modelo com as animações como <a href=\"{pagina:gltf}\">.glb</a>, que Godot e Blender importam direto.</p>"),
            ]},
        "en": {
            "endereco": "en/fbx-viewer/", "curto": "FBX viewer",
            "titulo": "Online FBX viewer with animations and bones | VI3DW",
            "descricao": "Open FBX files in your browser and see every animation, bone and texture. Combine a Mixamo character with its animations, with nothing to install.",
            "h1": "FBX viewer with animations",
            "resumo": "See what is inside an .fbx before you import it into your game: animations, skeleton, textures and the model's real size.",
            "alt": "Walking dragon with its skeleton on top, opened from an .fbx file",
            "secoes": [
                ("How to open one", """<ol>
<li>Open the <a href="{app}">viewer</a> and drop the .fbx on the page.</li>
<li>If the textures came in another folder, drop the images along with it.</li>
<li>Pick an animation from the list and click <b>Bones</b> to see the skeleton.</li>
</ol>"""),
                ("Mixamo animations", "<p>Mixamo usually gives you one file per animation. Open the character first, downloaded <i>With Skin</i>. Then drop the other .fbx files onto it, even the ones downloaded <i>Without Skin</i>. Each one joins the list as another animation.</p><p>The viewer matches bones by name, so it works best between characters that share a skeleton. The <b>Keep in place</b> option holds the character still when the animation moves forward.</p>"),
                ("What to check before importing", """<ul>
<li><b>Size:</b> many FBX files use centimeters. If the model is 180 units tall, your game needs a different import scale.</li>
<li><b>Weights:</b> the Weights mode uses color to show how much the selected bone pulls each part.</li>
<li><b>Loop:</b> the Checks tab warns you when the end of an animation does not line up with its start.</li>
<li><b>Triangles and materials:</b> the totals are in the Model tab.</li>
</ul>"""),
                ("Limits", "<p>Materials specific to 3ds Max or Maya are shown in a simplified form. VI3DW does not write .fbx files, but it can export the model and its animations as a <a href=\"{pagina:gltf}\">.glb</a>, which Godot and Blender import directly.</p>"),
            ]}},
    "gltf": {
        "exemplo": (["RobotExpressive.glb"], "Wave"),
        "pt": {
            "endereco": "visualizador-glb/", "curto": "Visualizador de GLB",
            "titulo": "Visualizador de GLB e glTF online | VI3DW",
            "descricao": "Abra .glb e .gltf no navegador, com animações, shape keys e materiais. Veja cada mapa separado e gere um link ou um código para o seu site.",
            "h1": "Visualizador de GLB e glTF",
            "resumo": "Abra um .glb ou .gltf e veja animações, expressões e cada mapa do material separado. Depois, gere um link para mostrar o modelo para outra pessoa.",
            "alt": "Robô acenando, aberto de um arquivo .glb, com a lista de animações",
            "secoes": [
                ("Diferença entre .glb e .gltf", "<p>Os dois são o mesmo formato. O .glb guarda tudo em um arquivo só. O .gltf é um texto que aponta para outros arquivos, normalmente um .bin e as imagens. Para abrir um .gltf, solte todos juntos ou use <b>Abrir pasta</b> no <a href=\"{app}\">visualizador</a>.</p>"),
                ("O que é lido", """<ul>
<li>Animações de ossos, de objetos e de shape keys.</li>
<li>Materiais PBR: cor, normal, rugosidade, metal, oclusão e emissão.</li>
<li>Arquivos compactados com Draco, Meshopt e KTX2.</li>
<li>Avatares .vrm, que usam o mesmo formato por dentro.</li>
</ul>"""),
                ("Compartilhar um modelo", "<p>Se o .glb já está na internet, a aba <b>Exportar</b> monta um link que abre o modelo direto, já na animação escolhida. Ela também gera o código para colocar o modelo dentro de outro site.</p><p>Um arquivo em um repositório público do GitHub funciona. Outros sites precisam permitir o acesso de fora (CORS).</p>"),
                ("Se algo não aparecer", """<ul>
<li><b>Aviso de arquivo que falta:</b> o .gltf foi solto sozinho. Junte o .bin e as imagens.</li>
<li><b>Modelo escuro demais:</b> use o modo <b>Sem luz</b> para ver só a cor da textura.</li>
<li><b>Parte invisível:</b> confira a lista de malhas na aba <b>Modelo</b>. O ícone de olho mostra e esconde cada uma.</li>
</ul>"""),
                ("Converter para .glb", "<p>O visualizador também serve de conversor. Abra um <a href=\"{pagina:fbx}\">.fbx</a>, um <a href=\"{pagina:blend}\">.blend</a> ou um <a href=\"{pagina:bbmodel}\">.bbmodel</a> e use <b>Exportar</b> para salvar em .glb, com as animações. A conversão acontece no seu aparelho.</p>"),
            ]},
        "en": {
            "endereco": "en/glb-viewer/", "curto": "GLB viewer",
            "titulo": "Online GLB and glTF viewer | VI3DW",
            "descricao": "Open .glb and .gltf files in your browser, with animations, shape keys and materials. View each map on its own and get a link or embed code.",
            "h1": "GLB and glTF viewer",
            "resumo": "Open a .glb or .gltf and see its animations, expressions and each material map on its own. Then create a link to show the model to someone else.",
            "alt": "Waving robot opened from a .glb file, with its list of animations",
            "secoes": [
                (".glb or .gltf?", "<p>They are the same format. A .glb keeps everything in one file. A .gltf is a text file that points to others, usually a .bin and the images. To open a .gltf, drop them all together or use <b>Open folder</b> in the <a href=\"{app}\">viewer</a>.</p>"),
                ("What it reads", """<ul>
<li>Bone, object and shape key animations.</li>
<li>PBR materials: color, normal, roughness, metalness, occlusion and emission.</li>
<li>Files compressed with Draco, Meshopt and KTX2.</li>
<li>.vrm avatars, which use the same format inside.</li>
</ul>"""),
                ("Share a model", "<p>If the .glb is already online, the <b>Export</b> tab builds a link that opens it directly, on the animation you chose. It also gives you the code to embed the model in another site.</p><p>A file in a public GitHub repository works. Other sites need to allow outside access (CORS).</p>"),
                ("If something is missing", """<ul>
<li><b>Missing file warning:</b> the .gltf was dropped on its own. Add the .bin and the images.</li>
<li><b>Model too dark:</b> switch to <b>Unlit</b> to see only the texture color.</li>
<li><b>Invisible part:</b> check the mesh list in the <b>Model</b> tab. The eye icon shows and hides each one.</li>
</ul>"""),
                ("Convert to .glb", "<p>The viewer is also a converter. Open an <a href=\"{pagina:fbx}\">.fbx</a>, a <a href=\"{pagina:blend}\">.blend</a> or a <a href=\"{pagina:bbmodel}\">.bbmodel</a> and use <b>Export</b> to save it as a .glb with its animations. The conversion happens on your device.</p>"),
            ]}},
}

GERAIS = {
    "pt": {"lang": "pt-BR", "app": "Abrir o visualizador", "exemplo": "Ver este exemplo", "outras": "Outros formatos", "idioma": "English", "sobre": "Projeto independente, sem ligação com Mojang, Microsoft, Blender, Blockbench, GeckoLib, Adobe ou Autodesk.", "codigo": "Código no GitHub", "problema": "Relatar um problema", "licenca": "Licença GPL 3.0"},
    "en": {"lang": "en", "app": "Open the viewer", "exemplo": "See this example", "outras": "Other formats", "idioma": "Português", "sobre": "An independent project, not affiliated with Mojang, Microsoft, Blender, Blockbench, GeckoLib, Adobe or Autodesk.", "codigo": "Code on GitHub", "problema": "Report a problem", "licenca": "GPL 3.0 license"},
}
