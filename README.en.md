<p align="center"><a href="https://joaopmoreno.github.io/VI3DW/?idioma=en"><img src="web/imagens/previa.png" alt="VI3DW: see game models and animations right in the browser" width="760"></a></p>

<p align="center">
  <a href="https://joaopmoreno.github.io/VI3DW/?idioma=en"><b>Open the viewer</b></a> &nbsp;|&nbsp;
  <a href="README.md">Português</a> &nbsp;|&nbsp;
  <a href="https://github.com/joaopmoreno/VI3DW/issues/new/choose">Report a problem</a>
</p>

# VI3DW, 3D viewer

Drop a game model on the page and watch its animation run, with bones, weights, textures and problems in plain sight. It works in the browser with nothing to install, and your files never leave your computer.

![VI3DW showing an animated robot, its skeleton and the details of one bone](docs/imagens/tela.png)

## What you can do

**Watch.** The animation loops until you pause it, with a free camera at all times. Change the speed, loop only a range, play several animations in order, blend between them, mirror them, or keep the character in place.

**Inspect.** Skeleton over the model, influence of each bone, UVs, normals, single maps, motion curves, bone trails and ghost frames. The Checks tab points out unweighted vertices, missing textures and loops that jump.

**Compare and measure.** Two models side by side in sync, distance between two points, notes pinned to the model and a player-size mannequin.

**Take it elsewhere.** GIF and video with an exact loop, images with a transparent background, `.glb` with the animations, links that open a model, and a text report to paste into an AI chat.

<p align="center"><img src="docs/imagens/robo.gif" alt="Robot walking, in a GIF exported by VI3DW" width="320"></p>

## Formats

| Format | What is read |
| --- | --- |
| `.bbmodel` | Full Blockbench projects: Molang, Bézier, Catmull-Rom, IK, meshes, billboards, splines, sounds and particles |
| `.geo.json` with `.animation.json` | Bedrock and GeckoLib, including GeckoLib easings |
| `.json` | Minecraft Java blocks and items, with hand, head, inventory and ground positions; also Epic Fight and three.js |
| `.blend` | Converted by Blender itself, running inside the browser |
| `.gltf` `.glb` `.vrm` `.fbx` `.dae` | Meshes, bones, textures, shape keys and animations |
| `.iqm` `.md3` `.md2` | Meshes and animations |
| `.obj` `.stl` `.ply` `.usdz` `.usdc` `.3ds` `.3mf` `.vox` `.off` `.wrl` `.bvh` | |
| `.x` `.b3d` `.ms3d` `.smd` `.md5mesh` `.lwo` `.ase` `.ac` and more | Read with assimp |

Step by step for each format: [.bbmodel](https://joaopmoreno.github.io/VI3DW/en/bbmodel-viewer/), [GeckoLib](https://joaopmoreno.github.io/VI3DW/en/geckolib-viewer/), [.blend](https://joaopmoreno.github.io/VI3DW/en/blend-viewer/), [FBX](https://joaopmoreno.github.io/VI3DW/en/fbx-viewer/) and [GLB](https://joaopmoreno.github.io/VI3DW/en/glb-viewer/).

If textures or animations are in separate files, drop everything together or use **Open folder**. With a model open, you can drop a texture or an animation on it, including Mixamo FBX files.

### Limits

- **`.blend`**: the first time, the site downloads Blender (33 MB). Materials made only of procedural nodes do not become textures; bake them first. Scripts in the file never run.
- **`.abc`** (Alembic) only opens in the desktop version.
- Each vertex uses up to 4 bones, as in most games.
- `.max`, `.ma`, `.mb` and `.c4d` are closed formats. Export to FBX or GLB.

## Offline use

On Windows, with Blender installed, download this repository and double-click **Iniciar Visualizador.bat**. On other systems, serve the `web/` folder:

```
python -m http.server 8730 --directory web
```

## Links, embedding and automation

`https://joaopmoreno.github.io/VI3DW/?modelo=ADDRESS` opens a model that is already online. The Export tab builds this link and the embed code for you. The page also has commands for scripts and WebMCP tools for browser AIs: see [docs/comandos.md](docs/comandos.md) (in Portuguese).

## License

[GPL 3.0](LICENSE). Third-party libraries, models and fonts are listed in [CREDITOS.md](CREDITOS.md).

VI3DW is an independent project, not affiliated with Mojang, Microsoft, Blender, Blockbench or GeckoLib. The interface, code and issues are in Portuguese, but issues in English are welcome.
