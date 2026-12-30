# Créditos

O VI3DW está sob a [GPL 3.0](LICENSE). Ele inclui trabalhos de outras pessoas, cada um com a própria licença. Os textos completos ficam na pasta de cada biblioteca, e a versão e a soma de verificação de cada pacote estão em [`web/vendor/versoes.json`](web/vendor/versoes.json).

| Trabalho | Uso no VI3DW | Licença |
| --- | --- | --- |
| [three.js](https://threejs.org) | Desenho 3D e parte dos leitores | MIT |
| [Blender](https://www.blender.org) e [blender-web](https://www.npmjs.com/package/@knervous/blender-web) | Converter `.blend` dentro do navegador | GPL 3.0 |
| [assimp](https://github.com/assimp/assimp) e [assimpjs](https://github.com/kovacsv/assimpjs) | Ler formatos mais raros | BSD de 3 cláusulas e MIT |
| [Wintersky](https://github.com/JannisX11/wintersky) e [MolangJS](https://github.com/JannisX11/MolangJS) | Partículas do Minecraft Bedrock | MIT |
| [TinyColor](https://github.com/bgrins/TinyColor) | Cores das partículas | MIT |
| [gifenc](https://github.com/mattdesl/gifenc) | Gerar GIF | MIT |
| [Draco](https://github.com/google/draco) e [Basis Universal](https://github.com/BinomialLLC/basis_universal) | Abrir glTF compactado | Apache 2.0 |
| [Archivo](https://github.com/Omnibus-Type/Archivo) | Fonte da interface | OFL 1.1 |
| [RobotExpressive](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive), de Tomás Laulhé, com mudanças de Don McCurdy | Modelo de exemplo | CC0 1.0 |

As partes menores que vêm dentro do three.js (fflate, KTX-Parse, meshoptimizer, UTIF, zstddec, Chevrotain, Draco e Basis Universal) têm os avisos e os textos de licença em [`web/vendor/LICENCAS.txt`](web/vendor/LICENCAS.txt).

## Código-fonte do Blender

O site distribui o Blender compilado para WebAssembly, sem mudanças em relação ao pacote `@knervous/blender-web` 0.0.5. O código-fonte dessa compilação está em:

- Blender: [HeyPuter/blender, revisão `6b031d3`](https://github.com/HeyPuter/blender/tree/6b031d3d41c392883e3c495aa72343e10d15b43d)
- Pacote e instruções de compilação: [knervous/blender-wasm, revisão `985ba1a`](https://github.com/knervous/blender-wasm/tree/985ba1a76b10257fb85327a7c93ae31e12b36de7)

As bibliotecas que ele inclui estão em [`web/vendor/blender/THIRD-PARTY-LICENSES.md`](web/vendor/blender/THIRD-PARTY-LICENSES.md).

## Blockbench

O leitor de `.bbmodel` (`web/js/loaders/blockbench.js`) segue as regras do [Blockbench](https://github.com/JannisX11/blockbench), de JannisX11 e colaboradores, também sob a GPL 3.0. São exemplos a ordem dos vértices de uma face, a cinemática inversa, as curvas e a malha feita a partir da textura. Foi escrito para o VI3DW, mas acompanha o código original de perto para que a animação fique igual.

## Mudanças em código de terceiros

- **three.js, `FBXLoader.js`**: junta todas as camadas de animação em vez de ler só a primeira. A mudança está em [`ferramentas/ajustes/fbx-camadas.json`](ferramentas/ajustes/fbx-camadas.json) e o script de atualização a aplica sozinho.

Os modelos em `testes/modelos/` e o dragão de `web/exemplos/` foram feitos para este projeto e seguem a mesma GPL 3.0.
