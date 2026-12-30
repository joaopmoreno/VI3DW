"""Gera as paginas de ajuda do site e o mapa para os buscadores, a partir de textos.py.

Uso:
  python ferramentas/paginas/gerar.py              grava os .html e o sitemap.xml em web/
  python ferramentas/paginas/gerar.py --conferir   so confere se estao em dia (usado nos testes)
  python ferramentas/paginas/gerar.py --capturas   refaz tambem as imagens; aceita os nomes das paginas (requer testes/requisitos.txt)
"""
import html
import io
import os
import re
import sys
from urllib.parse import quote

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
WEB = os.path.join(RAIZ, "web")
sys.path.insert(0, AQUI)
sys.dont_write_bytecode = True
from textos import GERAIS, PAGINAS  # noqa: E402

SITE = "https://joaopmoreno.github.io/VI3DW/"
REPO = "https://github.com/joaopmoreno/VI3DW"
IDIOMAS = ("pt", "en")
TELA = (1200, 700)

# Como cada imagem e feita: animacao, instante, esqueleto, modo de exibicao, angulo da camera (graus) e zoom.
CAPTURAS = {
    "geral": ("Dance", 0.9, False, "textura", (28, 76), 0.95),
    "bbmodel": ("voar", 0.2, False, "textura", (-148, 72), 0.62),
    "geckolib": ("rugir", 1.0, True, "textura", (-128, 76), 0.6),
    "blend": ("andar", 0.0, False, "pesos", (38, 72), 0.7),
    "fbx": ("andar", 0.25, True, "textura", (42, 76), 0.72),
    "gltf": ("Wave", 0.8, False, "textura", (12, 80), 0.95),
}


def alternativas(p):
    linhas = ['<link rel="alternate" hreflang="%s" href="%s%s">' % (GERAIS[i]["lang"], SITE, p[i]["endereco"]) for i in IDIOMAS]
    return "\n".join(linhas + ['<link rel="alternate" hreflang="x-default" href="%s%s">' % (SITE, p["en"]["endereco"])])


def montar(ident, idioma):
    p, g = PAGINAS[ident], GERAIS[idioma]
    t = p[idioma]
    sobe = "../" * t["endereco"].count("/")
    e = lambda s: html.escape(s, quote=True)
    app = "%s?idioma=%s" % (sobe, idioma)
    arquivos, animacao = p["exemplo"]
    exemplo = e(app + "".join("&modelo=exemplos/" + a for a in arquivos) + "&animacao=" + quote(animacao))
    outro = "en" if idioma == "pt" else "pt"
    ajustar = lambda s: re.sub(r"\{pagina:(\w+)\}", lambda m: sobe + PAGINAS[m[1]][idioma]["endereco"], s).replace("{app}", app).replace("{repo}", REPO)
    secoes = "\n".join('<section>\n<h2>%s</h2>\n<div>\n%s\n</div>\n</section>' % (e(titulo), ajustar(corpo)) for titulo, corpo in t["secoes"])
    lista = "\n".join('<li><a href="%s%s">%s</a></li>' % (sobe, q[idioma]["endereco"], e(q[idioma]["curto"])) for k, q in PAGINAS.items() if k != ident)
    return """<!DOCTYPE html>
<!-- Pagina gerada por ferramentas/paginas/gerar.py. Mude textos.py e gere de novo. -->
<html lang="%(lang)s">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(titulo)s</title>
<meta name="description" content="%(descricao)s">
<link rel="canonical" href="%(url)s">
%(alternativas)s
<meta property="og:type" content="website"><meta property="og:site_name" content="VI3DW">
<meta property="og:title" content="%(h1)s"><meta property="og:description" content="%(descricao)s">
<meta property="og:url" content="%(url)s"><meta property="og:image" content="%(site)simagens/previa.png"><meta property="og:image:width" content="1280"><meta property="og:image:height" content="640">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#2a2733">
<link rel="icon" href="%(sobe)simagens/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="%(sobe)scss/paginas.css">
</head>
<body>
<header>
<a class="marca" href="%(app)s"><img src="%(sobe)simagens/icone.svg" alt="" width="26" height="26">VI3DW</a>
<a href="%(sobe)s%(outra)s" hreflang="%(lang_outro)s" lang="%(lang_outro)s">%(nome_outro)s</a>
</header>
<main>
<div class="abertura">
<h1>%(h1)s</h1>
<p>%(resumo)s</p>
<div class="acoes"><a class="principal" href="%(app)s">%(t_app)s</a><a href="%(exemplo)s">%(t_exemplo)s</a></div>
</div>
<a class="tela" href="%(exemplo)s"><img src="%(sobe)simagens/paginas/%(ident)s-%(idioma)s.webp" alt="%(alt)s" width="%(w)d" height="%(h)d"></a>
%(secoes)s
<nav aria-labelledby="outras">
<h2 id="outras">%(t_outras)s</h2>
<ul>
%(lista)s
</ul>
</nav>
</main>
<footer>
<p><a href="%(repo)s">%(t_codigo)s</a> <a href="%(repo)s/issues/new/choose">%(t_problema)s</a> <a href="%(repo)s/blob/main/LICENSE">%(t_licenca)s</a></p>
<p>%(t_sobre)s</p>
</footer>
</body>
</html>
""" % {"lang": g["lang"], "titulo": e(t["titulo"]), "descricao": e(t["descricao"]), "url": SITE + t["endereco"], "alternativas": alternativas(p), "h1": e(t["h1"]), "site": SITE, "sobe": sobe, "app": app,
       "outra": p[outro]["endereco"], "lang_outro": GERAIS[outro]["lang"], "nome_outro": g["idioma"], "resumo": e(t["resumo"]), "exemplo": exemplo, "ident": ident, "idioma": idioma, "alt": e(t["alt"]),
       "w": TELA[0], "h": TELA[1], "secoes": secoes, "lista": lista, "repo": REPO, **{"t_" + k: e(g[k]) for k in ("app", "exemplo", "outras", "codigo", "problema", "licenca", "sobre")}}


def mapa():
    urls = ["  <url><loc>%s</loc></url>" % SITE]
    for p in PAGINAS.values():
        ligadas = "".join('<xhtml:link rel="alternate" hreflang="%s" href="%s%s"/>' % (GERAIS[i]["lang"], SITE, p[i]["endereco"]) for i in IDIOMAS)
        urls += ["  <url><loc>%s%s</loc>%s</url>" % (SITE, p[i]["endereco"], ligadas) for i in IDIOMAS]
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n%s\n</urlset>\n' % "\n".join(urls)


def arquivos():
    saida = {os.path.join(p[i]["endereco"], "index.html"): montar(k, i) for k, p in PAGINAS.items() for i in IDIOMAS}
    return {**saida, "sitemap.xml": mapa()}


def desatualizados():
    ruins = []
    for nome, texto in arquivos().items():
        try:
            with open(os.path.join(WEB, nome), encoding="utf-8") as f:
                if f.read() != texto:
                    ruins.append(nome)
        except OSError:
            ruins.append(nome)
    return ruins


def capturar():
    sys.path.insert(0, os.path.join(RAIZ, "testes"))
    from base import navegador, pagina, servir
    from PIL import Image

    pedidas = [a for a in sys.argv[1:] if a in CAPTURAS]
    base, pasta = servir(), os.path.join(WEB, "imagens", "paginas")
    os.makedirs(pasta, exist_ok=True)
    with navegador() as b:
        for ident, (anim, instante, ossos, modo, (teta, fi), zoom) in CAPTURAS.items():
            for idioma in IDIOMAS if not pedidas or ident in pedidas else ():
                pg = pagina(b, base, "?idioma=%s%s" % (idioma, "".join("&modelo=exemplos/" + a for a in PAGINAS[ident]["exemplo"][0])), tela=TELA, device_scale_factor=2)
                if ident == "blend":
                    pg.click("dialog.pergunta button.principal", timeout=20000)
                pg.wait_for_function("v3d.asset && document.querySelector('#carregando').hidden", timeout=90000)
                pg.evaluate("""([anim, t, ossos, modo, teta, fi, zoom]) => {
                  v3d.player.escolher(clipe(anim), false); v3d.player.irPara(t); v3d.modo(modo); VI3DW.ossos(ossos);
                  const c = v3d.viewer.cam; v3d.viewer.assentarCamera(); c.tetaQ = teta * Math.PI / 180; c.fiQ = fi * Math.PI / 180; c.distQ *= zoom; c.pular(); v3d.viewer.pedir(); }""", [anim, instante, ossos, modo, teta, fi, zoom])
                pg.wait_for_timeout(600)
                im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
                im.save(os.path.join(pasta, "%s-%s.webp" % (ident, idioma)), quality=78, method=6)
                pg.context.close()
                print("imagem", ident, idioma, flush=True)


def main():
    if "--conferir" in sys.argv:
        ruins = desatualizados()
        print("\n".join("desatualizado: " + r for r in ruins) or "paginas em dia")
        return 1 if ruins else 0
    if "--capturas" in sys.argv:
        capturar()
    for nome, texto in arquivos().items():
        caminho = os.path.join(WEB, nome)
        os.makedirs(os.path.dirname(caminho), exist_ok=True)
        with open(caminho, "w", encoding="utf-8", newline="\n") as f:
            f.write(texto)
    print(len(arquivos()), "arquivos gravados")
    return 0


if __name__ == "__main__":
    sys.exit(main())
