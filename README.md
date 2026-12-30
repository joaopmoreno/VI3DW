# VI3DW: Visualizador 3D

Abre modelos de jogos e suas animações no navegador, sem precisar abrir o Blender ou o Blockbench.

## Usar online

**https://joaopmoreno.github.io/VI3DW/** abre em qualquer computador, sem instalar nada. Os modelos são lidos dentro do navegador e não são enviados para lugar nenhum.
A versão online não abre `.blend` nem `.abc`, que dependem do Blender: exporte como `.glb` ou use a versão do computador.

## Usar no computador

Dê dois cliques em **Iniciar Visualizador.bat**. O navegador abre sozinho em `http://localhost:8730`.
Deixe a janela preta aberta enquanto usa; para encerrar, feche essa janela.

Não precisa instalar nada além do Blender, que já traz o Python usado pelo servidor. Tudo roda no seu computador: nenhum modelo é enviado para a internet.

## O que ele abre

| Formato | Observações |
| --- | --- |
| `.bbmodel` | Animações calculadas como no Blockbench: Molang, Bézier, Catmull-Rom, step, easings do GeckoLib, IK, glowmask |
| `.json` | Bedrock/GeckoLib (`.geo.json` com `.animation.json`), blocos e itens Java, Epic Fight, glTF, three.js |
| `.blend` | Convertido pelo Blender instalado, em segundo plano; leva alguns segundos na primeira vez |
| `.iqm` | Malhas, ossos e todas as animações |
| `.fbx` `.dae` `.gltf` `.glb` `.vrm` `.usdz` | Com texturas, ossos e animações |
| `.obj` `.stl` `.ply` `.3ds` `.vox` `.lwo` `.bvh` `.md2` `.wrl` `.3mf` | |
| `.x` `.b3d` `.ms3d` `.smd` `.md3` `.md5mesh` `.ase` `.ac` e outros | Lidos com o assimp |

Se o modelo usa texturas ou animações em arquivos separados, solte **tudo junto** ou use **Abrir pasta**.
Depois de aberto, dá para soltar uma textura ou uma animação sobre o modelo (inclusive FBX do Mixamo).

## Limites

- **`.blend`**: materiais feitos só com nós procedurais não viram textura; asse (bake) antes. Texturas externas precisam ir junto ou estar empacotadas. Scripts do arquivo nunca são executados.
- **`.md3`**: abre parado; a animação por quadros desse formato não é lida.
- **`.bbmodel`**: partículas e sons aparecem só como marcas na linha do tempo; billboard, texture mesh e spline não são desenhados.
- Cada vértice usa no máximo 4 ossos, como na maioria dos jogos.
- `.max`, `.ma`, `.mb` e `.c4d` são fechados: exporte para FBX ou GLB.

## Pastas

- `web/`: o visualizador (JavaScript puro, sem etapa de compilação)
- `servidor/`: servidor local e a conversão pelo Blender
- `web/vendor/`: three.js e assimpjs, com as licenças
