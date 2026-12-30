"""Servidor local do Visualizador 3D.

Serve a pasta web/ e converte .blend (e outros formatos que so o Blender le) para GLB,
rodando o Blender instalado em segundo plano. Usa apenas a biblioteca padrao do Python.
"""
import glob
import hashlib
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ_WEB = os.path.join(os.path.dirname(AQUI), "web")
SCRIPT_BLENDER = os.path.join(RAIZ_WEB, "js", "loaders", "blend_para_glb.py")
CACHE = os.path.join(tempfile.gettempdir(), "visualizador3d-cache")
PORTA_PADRAO = 8730
TEMPO_MAX_CONVERSAO = 600
LIMITE_CACHE = 2 * 1024 ** 3
FORMATOS_BLENDER = {".blend", ".abc", ".usd", ".usda", ".usdc", ".usdz", ".fbx", ".obj", ".ply", ".stl", ".bvh"}

for ext, tipo in {
    ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm",
    ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".json": "application/json",
    ".css": "text/css", ".svg": "image/svg+xml", ".html": "text/html",
}.items():
    mimetypes.add_type(tipo, ext)

trava_blender = threading.Lock()


def achar_blender():
    """Devolve o blender.exe mais novo encontrado, ou None."""
    definido = os.environ.get("BLENDER_EXE")
    if definido and os.path.isfile(definido):
        return definido
    candidatos = []
    for base in (os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)"),
                 os.environ.get("LOCALAPPDATA"), "D:\\", "D:\\Program Files"):
        if base:
            candidatos += glob.glob(os.path.join(base, "Blender Foundation", "Blender*", "blender.exe"))
    for steam in (os.environ.get("ProgramFiles(x86)", "") + "\\Steam", "D:\\SteamLibrary"):
        candidatos += glob.glob(os.path.join(steam, "steamapps", "common", "Blender", "blender.exe"))
    if candidatos:
        def versao(p):
            return [int(n) for n in re.findall(r"\d+", os.path.basename(os.path.dirname(p)))] or [0]
        return max(candidatos, key=versao)
    return shutil.which("blender")


BLENDER = achar_blender()


def limpar_cache():
    """Remove as conversoes mais antigas quando o cache passa do limite."""
    try:
        pastas = []
        for nome in os.listdir(CACHE):
            p = os.path.join(CACHE, nome)
            if re.fullmatch(r"[0-9a-f]{32}", nome) and os.path.isdir(p):
                tam = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(p) for f in fs)
                pastas.append((os.path.getmtime(p), tam, p))
        total = sum(t for _, t, _ in pastas)
        for _, tam, p in sorted(pastas):
            if total <= LIMITE_CACHE:
                break
            shutil.rmtree(p, ignore_errors=True)
            total -= tam
    except OSError:
        pass


def caminho_seguro(base, relativo):
    """Resolve um caminho relativo garantindo que ele continue dentro de base."""
    partes = [p for p in re.split(r"[\\/]+", relativo) if p not in ("", ".", "..")]
    partes = [re.sub(r'[<>:"|?*\x00-\x1f]', "_", p).rstrip(". ") or "_" for p in partes]
    if not partes:
        raise ValueError("caminho vazio")
    final = os.path.abspath(os.path.join(base, *partes))
    if os.path.commonpath([os.path.abspath(base), final]) != os.path.abspath(base):
        raise ValueError("caminho fora da pasta")
    return final


def converter(pasta, principal):
    entrada = caminho_seguro(os.path.join(pasta, "arquivos"), principal)
    if not os.path.isfile(entrada):
        raise RuntimeError("O arquivo principal não chegou ao servidor.")
    if os.path.splitext(entrada)[1].lower() not in FORMATOS_BLENDER:
        raise RuntimeError("O Blender não converte esse tipo de arquivo.")
    if not BLENDER:
        raise RuntimeError("Blender não encontrado neste computador. Instale o Blender ou defina a variável "
                           "BLENDER_EXE com o caminho do blender.exe.")
    saida = os.path.join(pasta, "modelo.glb")
    relatorio = os.path.join(pasta, "relatorio.json")
    # --disable-autoexec: scripts embutidos no .blend nunca rodam.
    comando = [BLENDER, "--background", "--factory-startup", "--disable-autoexec",
               "--python-exit-code", "7", "--python", SCRIPT_BLENDER, "--", entrada, saida, relatorio]
    with trava_blender:
        proc = subprocess.run(comando, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                              timeout=TEMPO_MAX_CONVERSAO,
                              creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    log = proc.stdout.decode("utf-8", "replace")
    with open(os.path.join(pasta, "blender.log"), "w", encoding="utf-8") as f:
        f.write(log)
    if proc.returncode != 0 or not os.path.isfile(saida):
        if re.search(r"not a blend file|file format is not supported|failed to read blend", log, re.I):
            raise RuntimeError("Este arquivo não é um .blend válido, está corrompido ou foi salvo em um Blender mais novo que o instalado (%s)."
                               % os.path.basename(os.path.dirname(BLENDER)))
        erros = [l.strip() for l in log.splitlines() if re.search(r"error|exception", l, re.I) and "script failed" not in l]
        raise RuntimeError("O Blender não conseguiu converter o arquivo. " + (erros[-1] if erros else log[-400:]))
    with open(relatorio, encoding="utf-8") as f:
        return json.load(f)


class Manipulador(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *a, **k):
        super().__init__(*a, directory=RAIZ_WEB, **k)

    def log_message(self, formato, *args):
        if args and str(args[1] if len(args) > 1 else "").startswith(("4", "5")):
            super().log_message(formato, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def _host_local(self):
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        return host in ("localhost", "127.0.0.1")

    def _json(self, codigo, dados):
        corpo = json.dumps(dados, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        if not self._host_local():
            return self._json(403, {"erro": "Acesso permitido apenas neste computador."})
        url = urllib.parse.urlsplit(self.path)
        if url.path == "/api/status":
            versao = os.path.basename(os.path.dirname(BLENDER)) if BLENDER else None
            return self._json(200, {"app": "visualizador3d", "blender": versao,
                                    "formatosBlender": sorted(FORMATOS_BLENDER)})
        m = re.fullmatch(r"/api/resultado/([0-9a-f]{32})\.glb", url.path)
        if m:
            arquivo = os.path.join(CACHE, m.group(1), "modelo.glb")
            if not os.path.isfile(arquivo):
                return self._json(404, {"erro": "Conversão não encontrada."})
            self.send_response(200)
            self.send_header("Content-Type", "model/gltf-binary")
            self.send_header("Content-Length", str(os.path.getsize(arquivo)))
            self.end_headers()
            with open(arquivo, "rb") as f:
                shutil.copyfileobj(f, self.wfile)
            return None
        if url.path.startswith("/api/"):
            return self._json(404, {"erro": "Rota desconhecida."})
        return super().do_GET()

    def do_POST(self):
        tamanho = int(self.headers.get("Content-Length") or 0)
        # O cabecalho proprio obriga outros sites a pedir permissao (CORS), que nunca e dada.
        if not self._host_local() or self.headers.get("X-Visualizador") != "1":
            self.close_connection = True
            return self._json(403, {"erro": "Pedido recusado."})
        url = urllib.parse.urlsplit(self.path)
        q = dict(urllib.parse.parse_qsl(url.query))
        trabalho = q.get("id", "")
        if not re.fullmatch(r"[0-9a-f]{32}", trabalho):
            self.close_connection = True
            return self._json(400, {"erro": "Identificador inválido."})
        pasta = os.path.join(CACHE, trabalho)
        try:
            if url.path == "/api/enviar":
                destino = caminho_seguro(os.path.join(pasta, "arquivos"), q.get("caminho", ""))
                os.makedirs(os.path.dirname(destino), exist_ok=True)
                falta = tamanho
                with open(destino, "wb") as f:
                    while falta > 0:
                        bloco = self.rfile.read(min(1 << 20, falta))
                        if not bloco:
                            raise RuntimeError("Envio interrompido.")
                        f.write(bloco)
                        falta -= len(bloco)
                return self._json(200, {"ok": True})
            if url.path == "/api/converter":
                self.rfile.read(tamanho)
                pronto = os.path.join(pasta, "relatorio.json")
                with open(SCRIPT_BLENDER, "rb") as f:
                    versao = hashlib.sha256(f.read() + str(BLENDER).encode()).hexdigest()
                marca = os.path.join(pasta, "versao.txt")
                valido = (os.path.isfile(pronto) and os.path.isfile(os.path.join(pasta, "modelo.glb"))
                          and os.path.isfile(marca) and open(marca).read() == versao)
                inicio = time.time()
                if valido:
                    with open(pronto, encoding="utf-8") as f:
                        relatorio = json.load(f)
                else:
                    relatorio = converter(pasta, q.get("principal", ""))
                    with open(marca, "w") as f:
                        f.write(versao)
                relatorio["segundos"] = round(time.time() - inicio, 1)
                relatorio["url"] = "/api/resultado/%s.glb" % trabalho
                # Os originais enviados nao sao mais necessarios depois da conversao.
                shutil.rmtree(os.path.join(pasta, "arquivos"), ignore_errors=True)
                threading.Thread(target=limpar_cache, daemon=True).start()
                return self._json(200, relatorio)
            return self._json(404, {"erro": "Rota desconhecida."})
        except subprocess.TimeoutExpired:
            return self._json(500, {"erro": "A conversão passou de %d minutos e foi cancelada."
                                            % (TEMPO_MAX_CONVERSAO // 60)})
        except Exception as e:  # o navegador mostra a mensagem ao usuario
            self.close_connection = True
            return self._json(500, {"erro": str(e)})


class Servidor(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False


def ja_rodando(porta):
    try:
        with urllib.request.urlopen("http://127.0.0.1:%d/api/status" % porta, timeout=1) as r:
            return json.load(r).get("app") == "visualizador3d"
    except Exception:
        return False


def main():
    abrir = "--sem-navegador" not in sys.argv
    os.makedirs(CACHE, exist_ok=True)
    servidor = None
    for porta in range(PORTA_PADRAO, PORTA_PADRAO + 20):
        if abrir and ja_rodando(porta):
            print("O Visualizador já está aberto em http://localhost:%d" % porta)
            webbrowser.open("http://localhost:%d" % porta)
            return
        try:
            servidor = Servidor(("127.0.0.1", porta), Manipulador)
            break
        except OSError:
            continue
    if servidor is None:
        print("Nenhuma porta livre entre %d e %d." % (PORTA_PADRAO, PORTA_PADRAO + 19))
        sys.exit(1)
    endereco = "http://localhost:%d" % porta
    print("Visualizador 3D aberto em " + endereco)
    print("Blender: " + (BLENDER or "não encontrado (arquivos .blend não vão abrir)"))
    print("Deixe esta janela aberta enquanto usa. Para encerrar, feche a janela.", flush=True)
    if abrir:
        threading.Timer(0.4, webbrowser.open, [endereco]).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
