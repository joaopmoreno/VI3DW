"""Apoio dos testes: servidor estatico igual ao GitHub Pages, navegador e contagem de resultados."""
import contextlib
import functools
import http.server
import json
import os
import sys
import threading
import traceback

from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELOS = os.path.join(RAIZ, "testes", "modelos")
sys.stdout.reconfigure(encoding="utf-8")


class Pagina(http.server.SimpleHTTPRequestHandler):
    """Serve web/ em /VI3DW/ (mesmo subendereco do site) e os modelos em /modelos/."""

    def log_message(self, *a):
        pass

    def translate_path(self, caminho):
        caminho = caminho.split("?")[0].split("#")[0]
        for prefixo, pasta in (("/VI3DW/", os.path.join(RAIZ, "web")), ("/modelos/", MODELOS)):
            if caminho.startswith(prefixo):
                self.directory = pasta
                return super().translate_path("/" + caminho[len(prefixo):])
        return os.path.join(RAIZ, "nao-existe")

    def end_headers(self):
        if self.path.startswith("/modelos/"):
            self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()


def servir():
    http.server.ThreadingHTTPServer.request_queue_size = 256  # o padrao (5) recusa parte dos modulos pedidos juntos
    sv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Pagina))
    threading.Thread(target=sv.serve_forever, daemon=True).start()
    return "http://localhost:%d" % sv.server_address[1]


AJUDA = """
window.pega = (...ns) => Promise.all(ns.map(async (n) => ({ file: new File([await (await fetch('/modelos/' + n)).blob()], n.split('/').pop()), caminho: n })));
window.abre = async (...ns) => { await v3d.receber(await pega(...ns)); const e = document.querySelector('#erro'); return e.hidden ? 'ok' : e.innerText; };
window.espera = (ms) => new Promise((r) => setTimeout(r, ms));
window.osso = (nome, a = v3d.asset) => { let x = null; a.raiz.traverse((o) => { if (o.name === nome && (!x || (o.isBone && !x.isBone))) x = o; }); return x; };
window.onde = (nome, a) => { const o = osso(nome, a); o.updateWorldMatrix(true, false); return o.matrixWorld.elements.slice(12, 15).map((x) => +x.toFixed(4)); };
window.clipe = (nome) => v3d.asset.clipes.find((c) => c.nome.endsWith(nome));
window.aba = async (t) => { [...document.querySelectorAll('.abas button')].find((b) => b.textContent.startsWith(t)).click(); await espera(30); };
"""


class Teste:
    def __init__(self, nome):
        self.nome, self.feitos, self.falhas = nome, 0, []

    def ok(self, condicao, texto, detalhe=""):
        self.feitos += 1
        if not condicao:
            self.falhas.append("%s %s" % (texto, detalhe))
        print("  %s %s%s" % ("ok   " if condicao else "FALHA", texto, "" if condicao else "  -> %s" % (detalhe,)), flush=True)

    def perto(self, a, b, texto, tol=0.01):
        a, b = (a if isinstance(a, list) else [a]), (b if isinstance(b, list) else [b])
        self.ok(len(a) == len(b) and all(abs(x - y) <= tol for x, y in zip(a, b)), texto, "%s, esperado %s" % (a, b))


@contextlib.contextmanager
def navegador(tipo="chromium"):
    with sync_playwright() as p:
        # Servidores sem placa de video precisam de ajuda para oferecer WebGL: o Chromium so usa o SwiftShader
        # quando autorizado, e o Firefox so desenha com uma tela (no GitHub, a virtual do xvfb-run).
        opcoes = {"chromium": {"args": ["--enable-unsafe-swiftshader"]}, "webkit": {}, "firefox": {}}[tipo]
        if tipo == "firefox" and os.environ.get("GITHUB_ACTIONS"):
            opcoes = {"headless": False, "firefox_user_prefs": {"webgl.force-enabled": True}}
        b = getattr(p, tipo).launch(**opcoes)
        try:
            yield b
        finally:
            b.close()


def pagina(b, base, consulta="", idioma="pt-BR", tela=(1366, 820), contexto=None, antes=None, **opcoes):
    c = contexto or b.new_context(locale=idioma, viewport={"width": tela[0], "height": tela[1]}, accept_downloads=True, **opcoes)
    pg = c.new_page()
    pg.set_default_timeout(12000)
    pg.erros = []
    pg.on("pageerror", lambda e: pg.erros.append("pagina: " + str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and pg.erros.append("console: " + m.text[:200]))
    pg.on("response", lambda r: r.status >= 400 and pg.erros.append("%d %s" % (r.status, r.url)))
    if antes:
        pg.add_init_script(antes)
    pg.goto(base + "/VI3DW/" + consulta)
    try:
        pg.wait_for_function("!!window.VI3DW", timeout=30000)
    except Exception:
        raise RuntimeError("o site nao iniciou. Tela: %s | %s" % (pg.inner_text("#inicio")[:200], pg.erros))
    pg.evaluate(AJUDA + "; 0")  # sem o 0, o Playwright chamaria a ultima funcao
    return pg


def rodar(grupos):
    """Roda os grupos pedidos na linha de comando (ou todos) e devolve o codigo de saida."""
    pedidos = [a for a in sys.argv[1:] if not a.startswith("-")] or list(grupos)
    motor = next((a[2:] for a in sys.argv if a in ("--firefox", "--webkit", "--chromium")), "chromium")
    base, falhas, total = servir(), [], 0
    for nome in pedidos:
        print("== %s (%s)" % (nome, motor), flush=True)
        t = Teste(nome)
        try:
            with navegador(motor) as b:
                grupos[nome](t, b, base)
        except Exception as e:
            onde = [q for q in traceback.extract_tb(e.__traceback__) if q.filename.endswith("testar.py")]
            t.falhas.append("parou na linha %s (%s): %s" % (onde[-1].lineno if onde else "?", onde[-1].line[:160] if onde else "", str(e)[:500]))
            print("  PAROU", t.falhas[-1])
        total += t.feitos
        falhas += ["[%s] %s" % (nome, f) for f in t.falhas]
    print("\n%d verificacoes, %d falhas" % (total, len(falhas)))
    for f in falhas:
        print(" -", f)
    if os.environ.get("GITHUB_ACTIONS"):  # aparece na pagina da execucao, sem precisar abrir o log
        for f in falhas[:9]:
            print("::error title=%s::%s" % (motor, f[:900].replace("%", "%25").replace("\r", "").replace("\n", "%0A")))
    return 1 if falhas else 0
