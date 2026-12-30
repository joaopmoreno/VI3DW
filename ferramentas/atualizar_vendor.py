"""Confere e atualiza as bibliotecas de web/vendor a partir dos pacotes oficiais do npm.

  python ferramentas/atualizar_vendor.py                    compara web/vendor com as versoes registradas
  python ferramentas/atualizar_vendor.py --gravar           refaz os arquivos com as versoes registradas
  python ferramentas/atualizar_vendor.py three@0.189.0      passa para outra versao e refaz os arquivos

As versoes ficam em web/vendor/versoes.json. Cada pacote baixado tem o SHA-512 conferido.
Os arquivos de three/addons sao so os que o site usa, achados seguindo os imports de web/js.
Mudancas nossas em codigo de terceiros ficam em ferramentas/ajustes/*.json e sao reaplicadas aqui.
"""
import base64
import glob
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(RAIZ, "web")
REGISTRO = os.path.join(WEB, "vendor", "versoes.json")
TEXTO = (".js", ".md", ".txt", ".json")
sys.stdout.reconfigure(encoding="utf-8")


def ler(url):
    pedido = urllib.request.Request(url, headers={"User-Agent": "atualizar-vendor"})
    with urllib.request.urlopen(pedido, timeout=60) as r:
        return r.read()


def pacote(nome, info):
    """Baixa o pacote na versao pedida e devolve {caminho: bytes}."""
    dist = json.loads(ler("https://registry.npmjs.org/%s/%s" % (urllib.parse.quote(nome, safe="@"), info["versao"])))["dist"]
    dados = ler(dist["tarball"])
    soma = "sha512-" + base64.b64encode(hashlib.sha512(dados).digest()).decode()
    if soma != dist["integrity"] or info.get("integridade") not in (None, soma):
        raise SystemExit("%s: o pacote baixado nao confere com o registrado. Nada foi alterado." % nome)
    info["integridade"] = soma
    with tarfile.open(fileobj=io.BytesIO(dados)) as t:
        return {m.name.split("/", 1)[1]: t.extractfile(m).read() for m in t.getmembers() if m.isfile()}


def limpar(caminho, b):
    """Textos ficam com fim de linha LF e sem apontar para mapas de codigo que nao publicamos."""
    if not (caminho.endswith(TEXTO) or "LICENSE" in caminho):
        return b
    b = b.replace(b"\r\n", b"\n")
    return re.sub(rb"\n?//# sourceMappingURL=\S+\s*$", b"\n", b)


def usados(addons):
    """Segue os imports a partir de web/js e devolve os arquivos de three/addons necessarios."""
    padrao = re.compile(r"""(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"'\n]+)["']""")
    achados, fila = set(), []
    for f in glob.glob(os.path.join(WEB, "js", "**", "*.js"), recursive=True):
        with open(f, encoding="utf-8") as a:
            fila += [m[len("three/addons/"):] for m in padrao.findall(a.read()) if m.startswith("three/addons/")]
    while fila:
        f = fila.pop()
        if f in achados:
            continue
        if f not in addons:
            raise SystemExit("three/addons/%s nao existe nesta versao do three.js." % f)
        achados.add(f)
        fila += [os.path.normpath(os.path.join(os.path.dirname(f), m)).replace("\\", "/") for m in padrao.findall(addons[f].decode("utf-8")) if m.startswith(".") and m.endswith(".js")]
    return achados


def montar(registro):
    novos = {}
    for nome, info in registro.items():
        print("Baixando %s %s" % (nome, info["versao"]), flush=True)
        dentro = pacote(nome, info)
        for origem, destino in info["arquivos"].items():
            if origem not in dentro:
                raise SystemExit("%s: %s nao existe na versao %s." % (nome, origem, info["versao"]))
            novos[destino] = limpar(origem, dentro[origem])
        if nome == "three":
            addons = {c[len("examples/jsm/"):]: b for c, b in dentro.items() if c.startswith("examples/jsm/")}
            for f in usados(addons):
                novos["vendor/three/addons/" + f] = limpar(f, addons[f])
    for arq in sorted(glob.glob(os.path.join(RAIZ, "ferramentas", "ajustes", "*.json"))):
        with open(arq, encoding="utf-8") as f:
            ajuste = json.load(f)
        alvo = "vendor/" + ajuste["arquivo"]
        texto = novos[alvo].decode("utf-8")
        for antes, depois in ajuste["trocas"]:
            if texto.count(antes) != 1:
                raise SystemExit("O ajuste %s nao serve mais nesta versao: revise a mudanca." % os.path.basename(arq))
            texto = texto.replace(antes, depois)
        novos[alvo] = texto.encode("utf-8")
    return novos


def main():
    with open(REGISTRO, encoding="utf-8") as f:
        registro = json.load(f)
    gravar = "--gravar" in sys.argv
    for a in sys.argv[1:]:
        if not a.startswith("--"):
            nome, _, versao = a.rpartition("@")
            if nome not in registro:
                raise SystemExit("Use nome@versao com um destes nomes: " + ", ".join(registro))
            registro[nome].update(versao=versao, integridade=None)
            gravar = True
    novos = montar(registro)
    pastas = sorted({c.split("/")[0] + "/" + c.split("/")[1] if c.startswith("vendor/") else os.path.dirname(c) for c in novos})
    atuais = {os.path.relpath(f, WEB).replace("\\", "/") for p in pastas for f in glob.glob(os.path.join(WEB, p, "**", "*"), recursive=True) if os.path.isfile(f)}
    faltam, sobram = sorted(set(novos) - atuais), sorted(atuais - set(novos))
    mudaram = sorted(c for c in atuais & set(novos) if limpar(c, open(os.path.join(WEB, c), "rb").read()) != novos[c])
    for titulo, lista in (("Faltam", faltam), ("Diferentes", mudaram), ("Sem uso", sobram)):
        if lista:
            print("%s (%d):\n  %s" % (titulo, len(lista), "\n  ".join(lista)))
    if not gravar:
        print("Tudo confere com os pacotes oficiais." if not (faltam or mudaram or sobram) else "Rode com --gravar para refazer os arquivos.")
        return 1 if faltam or mudaram or sobram else 0
    for c in sobram:
        os.remove(os.path.join(WEB, c))
    for c, b in novos.items():
        destino = os.path.join(WEB, c)
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        with open(destino, "wb") as f:
            f.write(b)
    with open(REGISTRO, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(registro, indent=2, ensure_ascii=False) + "\n")
    print("Pronto: %d arquivos gravados, %d retirados. Rode os testes antes de publicar." % (len(novos), len(sobram)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
