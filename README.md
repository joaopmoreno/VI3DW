<p align="center"><a href="https://joaopmoreno.github.io/VI3DW/"><img src="web/imagens/previa.png" alt="VI3DW: veja modelos e animações de jogos direto no navegador" width="760"></a></p>

<p align="center">
  <a href="https://joaopmoreno.github.io/VI3DW/"><b>Abrir o visualizador</b></a> &nbsp;|&nbsp;
  <a href="README.en.md">English</a> &nbsp;|&nbsp;
  <a href="CHANGELOG.md">Novidades</a> &nbsp;|&nbsp;
  <a href="https://github.com/joaopmoreno/VI3DW/issues/new/choose">Relatar um problema</a>
</p>

<p align="center">
  <a href="https://github.com/joaopmoreno/VI3DW/actions/workflows/publicar.yml"><img src="https://github.com/joaopmoreno/VI3DW/actions/workflows/publicar.yml/badge.svg" alt="Testes e publicação"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-GPL%203.0-f3e9d2" alt="Licença GPL 3.0"></a>
</p>

# VI3DW, visualizador 3D

Solte um modelo de jogo na página e veja a animação rodando, com ossos, pesos, texturas e problemas à vista. Funciona no navegador, sem instalar nada, e os arquivos não saem do seu computador.

![Tela do VI3DW com um robô animado, o esqueleto visível e a ficha de um osso](docs/imagens/tela.png)

## O que dá para fazer

**Assistir.** A animação repete até você pausar, com a câmera livre o tempo todo. Dá para mudar a velocidade, repetir só um trecho, tocar várias animações em sequência, suavizar a troca entre elas, espelhar e prender o personagem no lugar.

**Investigar.** Esqueleto por cima do modelo, influência de cada osso, UV, normais, mapas separados, curvas de movimento, rastro de um osso e quadros-fantasma. A aba Verificação avisa sobre vértice sem osso, textura que falta e loop que dá salto.

**Comparar e medir.** Dois modelos lado a lado em sincronia, distância entre dois pontos, notas presas ao modelo e um boneco do tamanho do jogador.

**Levar para fora.** GIF e vídeo com o loop exato, imagem com fundo transparente, `.glb` com as animações, link que já abre um modelo e um relatório em texto para colar em uma IA.

<p align="center"><img src="docs/imagens/robo.gif" alt="Robô caminhando, em um GIF exportado pelo próprio VI3DW" width="320"></p>

## Formatos

| Formato | O que é lido |
| --- | --- |
| `.bbmodel` | Blockbench completo: Molang, Bézier, Catmull-Rom, IK, malhas, billboard, spline, sons e partículas |
| `.geo.json` com `.animation.json` | Bedrock e GeckoLib, com os easings do GeckoLib |
| `.json` | Blocos e itens do Minecraft Java, com as posições de mão, cabeça, inventário e chão; também Epic Fight e three.js |
| `.blend` | Convertido pelo próprio Blender, que roda dentro do navegador |
| `.gltf` `.glb` `.vrm` `.fbx` `.dae` | Malhas, ossos, texturas, shape keys e animações |
| `.iqm` `.md3` `.md2` | Malhas e animações |
| `.obj` `.stl` `.ply` `.usdz` `.usdc` `.3ds` `.3mf` `.vox` `.off` `.wrl` `.bvh` | |
| `.x` `.b3d` `.ms3d` `.smd` `.md5mesh` `.lwo` `.ase` `.ac` e outros | Lidos com o assimp |

Passo a passo por formato: [.bbmodel](https://joaopmoreno.github.io/VI3DW/abrir-bbmodel/), [GeckoLib](https://joaopmoreno.github.io/VI3DW/geckolib/), [.blend](https://joaopmoreno.github.io/VI3DW/abrir-blend/), [FBX](https://joaopmoreno.github.io/VI3DW/visualizador-fbx/) e [GLB](https://joaopmoreno.github.io/VI3DW/visualizador-glb/).

Se as texturas ou animações estão em arquivos separados, solte tudo junto ou use **Abrir pasta**. Com um modelo aberto, dá para soltar uma textura ou uma animação sobre ele, inclusive FBX do Mixamo.

### Limites

- **`.blend`**: na primeira vez, o site baixa o Blender (33 MB). Materiais feitos só com nós procedurais não viram textura; faça o bake antes. Scripts do arquivo nunca são executados.
- **`.abc`** (Alembic) abre só pela versão do computador.
- Cada vértice usa no máximo 4 ossos, como na maioria dos jogos.
- `.max`, `.ma`, `.mb` e `.c4d` são fechados. Exporte para FBX ou GLB.

## Usar sem internet

No Windows, com o Blender instalado, baixe este repositório e dê dois cliques em **Iniciar Visualizador.bat**. O navegador abre em `http://localhost:8730`. Essa versão usa o Blender do seu computador, que converte `.blend` mais rápido e também abre `.abc`.

Em outros sistemas, sirva a pasta `web/` com qualquer servidor:

```
python -m http.server 8730 --directory web
```

## Link, incorporação e automação

`https://joaopmoreno.github.io/VI3DW/?modelo=ENDEREÇO` abre direto um modelo que já está na internet. A aba Exportar monta esse link e o código para colocar o modelo em outro site.

A página também oferece comandos para scripts e, nos navegadores com WebMCP, ferramentas para a IA do navegador. Veja [docs/comandos.md](docs/comandos.md).

## Desenvolver

É JavaScript puro, sem etapa de compilação: edite `web/` e recarregue a página. Os testes abrem 25 arquivos de modelo em Chromium, Firefox e WebKit e conferem poses, exportação e interface. O passo a passo está em [CONTRIBUTING.md](CONTRIBUTING.md).

| Pasta | Conteúdo |
| --- | --- |
| `web/` | O site |
| `web/vendor/` | Bibliotecas de terceiros, com versão e origem em `versoes.json` |
| `servidor/` | Servidor local do Windows |
| `testes/` | Testes automáticos e os modelos usados neles |
| `ferramentas/` | Atualização das bibliotecas, páginas de ajuda e modelos de exemplo |

## Licença

[GPL 3.0](LICENSE). Você pode usar, mudar e distribuir, desde que mantenha o código aberto sob a mesma licença. Bibliotecas, modelos e fontes de terceiros estão em [CREDITOS.md](CREDITOS.md).

O VI3DW é um projeto independente, sem ligação com Mojang, Microsoft, Blender, Blockbench ou GeckoLib.
