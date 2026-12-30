# Como contribuir

Problemas e ideias entram por [Issues](https://github.com/joaopmoreno/VI3DW/issues/new/choose), em português ou inglês. Para código, abra um pull request pequeno, com uma mudança por vez.

## Rodar o projeto

O site não tem etapa de compilação. Sirva a pasta `web/` e recarregue a página depois de cada mudança:

```
python -m http.server 8730 --directory web
```

No Windows, `Iniciar Visualizador.bat` faz isso e ainda usa o Blender instalado para converter `.blend`.

## Testes

```
pip install -r testes/requisitos.txt
playwright install chromium firefox webkit
python testes/testar.py                      # tudo, no Chromium
python testes/testar.py animacao exportar    # só alguns grupos
python testes/testar.py formatos --firefox   # em outro navegador
```

Os grupos são `formatos`, `blender`, `animacao`, `analise`, `exportar`, `interface`, `painel`, `celular`, `ligacoes`, `ingles` e `paginas`. O site só é publicado quando todos passam.

Os modelos de teste são gerados pelo Blender. Não envie modelos que não sejam seus:

```
blender -b --factory-startup -P testes/gerar_modelos.py
```

## Onde fica cada coisa

| Arquivo | Papel |
| --- | --- |
| `web/js/main.js` | Junta tudo: abrir arquivos, atalhos, lista de modelos |
| `web/js/viewer.js`, `camera.js`, `shading.js`, `skeleton.js` | Cena, câmera, modos de exibição e ossos |
| `web/js/player.js`, `pose.js` | Tocar, misturar, espelhar e prender animações |
| `web/js/analise.js`, `itens.js`, `efeitos.js` | Medidas, rastro, comparação, posições de item, sons e partículas |
| `web/js/exportar.js`, `relatorio.js`, `ia.js` | GIF, vídeo, GLB, relatório e comandos |
| `web/js/loaders/` | Um leitor por formato |
| `web/js/ui/` | Painéis, linha do tempo e janelas |
| `web/js/en.js` | Tradução para o inglês |

## Adicionar um formato

1. Escreva o leitor em `web/js/loaders/`, devolvendo `{ raiz, clipes, info }`: um objeto do three.js, a lista de animações e os dados que aparecem na aba Modelo.
2. Registre a extensão em `LEITORES`, em `web/js/loaders/index.js`.
3. Gere um modelo pequeno em `testes/gerar_modelos.py` e inclua a linha dele em `FORMATOS`, em `testes/testar.py`.
4. Acrescente o formato nas tabelas do `README.md` e do `README.en.md`.

## Textos da interface

O texto em português fica no código. A tradução vai em `web/js/en.js`, com a frase em português como chave. O teste `ingles` falha se alguma ficar sem tradução. Nomes que vêm de arquivos passam por `cru()`, para não serem traduzidos.

## Páginas de ajuda

As páginas por formato, como `web/abrir-bbmodel/`, e o `web/sitemap.xml` são gerados. Mude os textos em `ferramentas/paginas/textos.py`, nos dois idiomas, e gere de novo:

```
python ferramentas/paginas/gerar.py              # só os textos
python ferramentas/paginas/gerar.py --capturas   # também as imagens
```

O dragão de exemplo sai de `ferramentas/gerar_exemplos.py` e, para `.blend` e `.fbx`, de `ferramentas/exemplos_blender.py`.

## Bibliotecas

Não edite `web/vendor/` à mão. Use `python ferramentas/atualizar_vendor.py nome@versão`. Se precisar mudar código de terceiros, registre a troca em `ferramentas/ajustes/`.

## Commits e versões

Escreva o que muda para quem usa: "Corrige textura invertida no .dae", e não "fix dae". Mudanças visíveis entram no topo do [CHANGELOG.md](CHANGELOG.md).

Para lançar uma versão, atualize `web/js/versao.js`, `web/versao.json` e o CHANGELOG, e envie uma tag como `v1.1.0`. A página da versão é criada sozinha.

Ao contribuir, você concorda em publicar o seu código sob a [GPL 3.0](LICENSE).
