"""Gera o dragao de exemplo em .bbmodel e em GeckoLib (.geo.json, .animation.json e .png).

Uso: python ferramentas/gerar_exemplos.py   (requer pillow)

O desenho e proprio do VI3DW, feito para as paginas de ajuda. As medidas seguem o Blockbench: 16 unidades = 1 bloco,
frente para -Z. No arquivo Bedrock, o eixo X e as rotacoes X e Y trocam de sinal.
"""
import base64
import io
import json
import os


SAIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "exemplos")
LADO = 128
VERDE, VERDE_ESC, VERDE_CLA = (58, 160, 142), (38, 116, 110), (96, 194, 168)
CREME, CREME_ESC = (243, 233, 210), (216, 196, 160)
CORAL, CORAL_ESC = (255, 122, 107), (204, 78, 78)
OSSO, PRETO, BRANCO = (236, 222, 190), (34, 28, 42), (255, 255, 255)

ruido = lambda x, y, s=0: ((x * 73856093 ^ y * 19349663 ^ s * 83492791) >> 4) % 7 - 3
tom = lambda c, n: tuple(max(0, min(255, v + n)) for v in c)


# Cada pintor recebe a face, a posicao na face, o tamanho da face e a semente do cubo.
def escama(barriga=False):
    def p(f, x, y, w, h, s):
        base = VERDE
        if f == "up":
            base = VERDE_ESC if abs(x - (w - 1) / 2) < 1.6 else VERDE
        elif f == "down":
            base = CREME if barriga else VERDE_ESC
            if barriga and y % 3 == 2:
                base = CREME_ESC
        elif barriga and y >= h - 2:
            base = CREME if (x + y) % 3 else CREME_ESC
        elif (x * 2 + y * 3 + s) % 11 == 0:
            base = VERDE_CLA
        elif y == 0:
            base = VERDE_CLA
        return tom(base, ruido(x, y, s) * 3)
    return p


def cabeca(f, x, y, w, h, s):
    if f in ("east", "west"):
        na_frente = (w - 1 - x) if f == "east" else x  # colunas contadas a partir do focinho
        if 2 <= y <= 4 and 1 <= na_frente <= 2:
            return BRANCO if (y == 2 and na_frente == 2) else PRETO
        if y == 1 and 1 <= na_frente <= 3:
            return VERDE_ESC
    if f == "up" and x in (2, 5) and y % 2 == 0:
        return VERDE_CLA
    return escama()(f, x, y, w, h, s)


def focinho(f, x, y, w, h, s):
    if f == "north" and y == 1 and x in (1, w - 2):
        return PRETO
    if f in ("north", "east", "west") and y == h - 1:
        return BRANCO if (x % 2 == 0) else VERDE_ESC
    return escama()(f, x, y, w, h, s)


def mandibula(f, x, y, w, h, s):
    return tom(CORAL_ESC if f == "up" else CREME, ruido(x, y, s) * 2)


def perna(f, x, y, w, h, s):
    if f in ("north", "east", "west", "south") and y == h - 1:
        return OSSO if (f == "north" and x % 2 == 0) or f != "north" and x == (w - 1 if f == "east" else 0) else VERDE_ESC
    return escama()(f, x, y, w, h, s)


osso = lambda f, x, y, w, h, s: tom(OSSO, ruido(x, y, s) * 4 - (14 if f == "down" else 0))
coral = lambda f, x, y, w, h, s: tom(CORAL, ruido(x, y, s) * 4)


def membrana(ponta):
    def p(f, x, y, w, h, s):
        if f not in ("up", "down"):
            return None
        fora = x if s % 2 == 0 else w - 1 - x  # distancia ate o corpo, igual nos dois lados
        limite = h - (2 if fora % 4 in (1, 2) else 0) - (fora * 6 // w if ponta else 0)
        if (y if f == "up" else h - 1 - y) >= limite:
            return None
        return tom(CORAL_ESC if fora % 4 == 0 else CORAL, ruido(x, y, s) * 3)
    return p


def seta(f, x, y, w, h, s):
    y = y if f == "up" else h - 1 - y
    return tom(CORAL, ruido(x, y, s) * 4) if f in ("up", "down") and abs(x - (w - 1) / 2) <= min(y + 0.5, h - y) else None


# nome, pai, pivo, rotacao, cubos (de, tamanho, pintor[, pivo, rotacao])
OSSOS = [
    ("raiz", None, (0, 0, 0), (0, 0, 0), []),
    ("corpo", "raiz", (0, 8, 1), (0, 0, 0), [((-4, 5, -5), (8, 7, 11), escama(True)), ((-0.5, 12, -3), (1, 2, 2), coral), ((-0.5, 12, 1), (1, 2, 2), coral)]),
    ("pescoco", "corpo", (0, 10, -4), (0, 0, 0), [((-2.5, 8, -8), (5, 7, 5), escama(True))]),
    ("cabeca", "pescoco", (0, 14, -6), (0, 0, 0), [((-4, 13, -13), (8, 7, 8), cabeca), ((-3, 14, -17), (6, 4, 4), focinho), ((-0.5, 20, -10), (1, 2, 3), coral),
                                                     ((2, 18, -6), (2, 2, 6), osso, (3, 19, -6), (28, 8, 0)), ((-4, 18, -6), (2, 2, 6), osso, (-3, 19, -6), (28, -8, 0))]),
    ("mandibula", "cabeca", (0, 14, -11), (0, 0, 0), [((-2.5, 13, -16.5), (5, 1, 5), mandibula)]),
    ("cauda1", "corpo", (0, 9, 5), (0, 0, 0), [((-2.5, 6, 5), (5, 5, 7), escama(True)), ((-0.5, 11, 7), (1, 2, 2), coral)]),
    ("cauda2", "cauda1", (0, 8, 12), (0, 0, 0), [((-1.5, 6.5, 11), (3, 3, 7), escama(True))]),
    ("cauda3", "cauda2", (0, 8, 18), (0, 0, 0), [((-1, 7, 17), (2, 2, 6), escama()), ((-3.5, 8, 22), (7, 0, 6), seta)]),
]
for lado, s in (("direita", 1), ("esquerda", -1)):
    x = lambda de, larg: de if s > 0 else -de - larg
    OSSOS += [
        ("asa_" + lado, "corpo", (4 * s, 11, -2), (0, 0, 0), [((x(4, 10), 10.5, -3), (10, 1, 1), osso), ((x(4, 10), 11, -2), (10, 0, 9), membrana(False))]),
        ("asa_ponta_" + lado, "asa_" + lado, (14 * s, 11, -2), (0, 0, 0), [((x(14, 10), 10.5, -3), (10, 1, 1), osso), ((x(14, 10), 11, -2), (10, 0, 9), membrana(True))]),
        ("perna_frente_" + lado, "corpo", (3.5 * s, 7, -3), (0, 0, 0), [((x(2, 3), 0, -5), (3, 7, 3), perna)]),
        ("perna_tras_" + lado, "corpo", (3.5 * s, 7, 4), (0, 0, 0), [((x(2, 3), 0, 2), (3, 8, 4), perna)]),
    ]

# Animacoes em unidades do Blockbench. Texto e Molang; dicionario {tempo: valor} e quadro-chave.
A = "query.anim_time"
seno = lambda graus, amp, fase=0: "math.sin(%s * %g%s) * %g" % (A, graus, " + %g" % fase if fase else "", amp)
espelho = lambda v: [v[0], negar(v[1]), negar(v[2])]


def negar(v):
    return "-(%s)" % v if isinstance(v, str) else -v if v else 0


def dos_lados(nome, rot):
    m = {t: espelho(v) for t, v in rot.items()} if isinstance(rot, dict) else espelho(rot)
    return {nome + "_direita": {"rotation": rot}, nome + "_esquerda": {"rotation": m}}


def cauda(vel, amp):
    return {"cauda%d" % (i + 1): {"rotation": [6 - i * 9, seno(vel, amp, -40 * i or 0), 0]} for i in range(3)}


passo = lambda a: {0: [a, 0, 0], 0.25: [0, 0, 0], 0.5: [-a, 0, 0], 0.75: [0, 0, 0], 1: [a, 0, 0]}
ANIMACOES = {
    "parado": (4, True, {"corpo": {"position": [0, seno(90, 0.25), 0]}, "pescoco": {"rotation": [seno(90, 2), 0, 0]}, "cabeca": {"rotation": [seno(90, -3), seno(90, 6, 45), 0]}, **cauda(90, 14),
                          **dos_lados("asa", [0, -48, "28 + " + seno(90, 3)]), **dos_lados("asa_ponta", [0, -52, 0])}),
    "voar": (1, True, {"raiz": {"position": [0, "14 + " + seno(360, -2, 40), 0]}, "corpo": {"rotation": [-8, 0, 0]}, "cabeca": {"rotation": ["6 + " + seno(360, 3), 0, 0]}, **cauda(360, 6),
                        **dos_lados("asa", [0, -8, "8 + " + seno(360, 42)]), **dos_lados("asa_ponta", [0, -6, seno(360, 34, -70)]), **dos_lados("perna_frente", [-52, 0, 0]), **dos_lados("perna_tras", [-64, 0, 0])}),
    "andar": (1, True, {"corpo": {"position": [0, seno(720, 0.3), 0], "rotation": [0, 0, seno(360, 2)]}, "cabeca": {"rotation": [seno(720, 2), 0, 0]}, **cauda(360, 12), **dos_lados("asa", [0, -48, "26 + " + seno(720, 2)]), **dos_lados("asa_ponta", [0, -52, 0]),
                         "perna_frente_direita": {"rotation": passo(28)}, "perna_tras_esquerda": {"rotation": passo(28)}, "perna_frente_esquerda": {"rotation": passo(-28)}, "perna_tras_direita": {"rotation": passo(-28)}}),
    "rugir": (2, False, {"pescoco": {"rotation": {0: [0, 0, 0], 0.5: [14, 0, 0], 0.9: [-16, 0, 0], 1.5: [-14, 0, 0], 2: [0, 0, 0]}}, "cabeca": {"rotation": {0: [0, 0, 0], 0.5: [12, 0, 0], 0.9: [22, 0, 0], 1.5: [20, 0, 0], 2: [0, 0, 0]}},
                          "mandibula": {"rotation": {0: [0, 0, 0], 0.6: [0, 0, 0], 0.9: [-34, 0, 0], 1.5: [-30, 0, 0], 2: [0, 0, 0]}}, "corpo": {"rotation": {0: [0, 0, 0], 0.5: [-4, 0, 0], 0.9: [6, 0, 0], 1.5: [5, 0, 0], 2: [0, 0, 0]}},
                          **dos_lados("asa", {0: [0, -48, 28], 0.5: [0, -60, 14], 0.9: [0, -6, 40], 1.5: [0, -8, 36], 2: [0, -48, 28]}), **dos_lados("asa_ponta", {0: [0, -52, 0], 0.5: [0, -60, 0], 0.9: [0, 0, 8], 1.5: [0, 0, 4], 2: [0, -52, 0]})}),
}


def main():
    from PIL import Image  # so aqui, para o Blender poder importar as medidas acima
    im = Image.new("RGBA", (LADO, LADO))
    cx = cy = alto = n = 0
    elementos, grupos, geo, uuid = [], {}, [], lambda *a: "vi3dw-dragao-" + "-".join(str(q) for q in a)
    cubos = [(nome, c) for nome, _, _, _, cs in OSSOS for c in cs]
    lugar = {}
    for i in sorted(range(len(cubos)), key=lambda i: -(cubos[i][1][1][1] + cubos[i][1][1][2])):  # os mais altos primeiro
        w, h, d = cubos[i][1][1]
        if cx + 2 * (w + d) > LADO:
            cx, cy, alto = 0, cy + alto, 0
        lugar[i] = (cx, cy)
        cx, alto = cx + 2 * (w + d), max(alto, h + d)
        assert cy + alto <= LADO, "a textura ficou pequena"
    for nome, pai, pivo, rot, cs in OSSOS:
        lista, filhos = [], []
        for de, (w, h, d), pintor, *giro in cs:
            u, v = lugar[n]
            areas = {"up": (u + d, v, w, d), "down": (u + d + w, v, w, d), "east": (u, v + d, d, h), "north": (u + d, v + d, w, h), "west": (u + d + w, v + d, d, h), "south": (u + 2 * d + w, v + d, w, h)}
            semente = 2 * n + (1 if nome.endswith("esquerda") else 0)
            for f, (fx, fy, fw, fh) in areas.items():
                for y in range(fh):
                    for x in range(fw):
                        c = pintor(f, x, y, fw, fh, semente)
                        if c:
                            im.putpixel((fx + x, fy + y), (*c, 255))
            faces = {f: {"uv": [a, b, a + fw, b + fh], "texture": 0} for f, (a, b, fw, fh) in areas.items()}
            for f in ("up", "down"):  # o Blockbench guarda estas faces viradas
                a, b, c, e = faces[f]["uv"]
                faces[f]["uv"] = [c, e, a, b] if f == "up" else [c, b, a, e]
            centro, angulo = (giro or (pivo, (0, 0, 0)))
            elementos.append({"uuid": uuid("cubo", n), "type": "cube", "name": nome, "box_uv": True, "uv_offset": [u, v], "from": list(de), "to": [de[0] + w, de[1] + h, de[2] + d], "origin": list(centro), "rotation": list(angulo), "faces": faces})
            cubo = {"origin": [-de[0] - w, de[1], de[2]], "size": [w, h, d], "uv": [u, v]}
            if giro:
                cubo.update(pivot=[-centro[0], *centro[1:]], rotation=[-angulo[0], -angulo[1], angulo[2]])
            lista.append(cubo)
            filhos.append(uuid("cubo", n))
            n += 1
        grupos[nome] = {"uuid": uuid(nome), "children": filhos}
        if pai:
            grupos[pai]["children"].append(grupos[nome])
        geo.append({"name": nome, **({"parent": pai} if pai else {}), "pivot": [-pivo[0] or 0, *pivo[1:]], **({"cubes": lista} if lista else {})})
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True)
    open(os.path.join(SAIDA, "dragao.png"), "wb").write(b.getvalue())

    def gravar(nome, dados):
        with open(os.path.join(SAIDA, nome), "w", encoding="utf-8", newline="\n") as f:
            json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")

    gravar("dragao.geo.json", {"format_version": "1.12.0", "minecraft:geometry": [{"description": {"identifier": "geometry.dragao", "texture_width": LADO, "texture_height": LADO, "visible_bounds_width": 4, "visible_bounds_height": 3, "visible_bounds_offset": [0, 1, 0]}, "bones": geo}]})
    trocar = lambda canal, v: [negar(v[0]), v[1] if canal == "position" else negar(v[1]), v[2]]
    bedrock, blockbench = {}, []
    for nome, (dur, loop, partes) in ANIMACOES.items():
        ossos, anim = {}, {}
        for osso_, canais in partes.items():
            quadros = []
            for canal, v in canais.items():
                chaves = v if isinstance(v, dict) else {0: v}
                ossos.setdefault(osso_, {})[canal] = {"%g" % t if t % 1 else "%.1f" % t: {"post": trocar(canal, q), "lerp_mode": "catmullrom"} for t, q in v.items()} if isinstance(v, dict) else trocar(canal, v)
                quadros += [{"channel": canal, "uuid": uuid(nome, osso_, canal, t), "time": t, "interpolation": "catmullrom" if len(chaves) > 1 else "linear", "data_points": [dict(zip("xyz", map(str, q)))]} for t, q in chaves.items()]
            anim[uuid(osso_)] = {"name": osso_, "type": "bone", "keyframes": quadros}
        bedrock[nome] = {"loop": loop, "animation_length": dur, "bones": ossos}
        blockbench.append({"uuid": uuid("animacao", nome), "name": nome, "loop": "loop" if loop else "once", "length": dur, "snapping": 20, "animators": anim})
    gravar("dragao.animation.json", {"format_version": "1.8.0", "animations": bedrock})
    gravar("dragao.bbmodel", {"meta": {"format_version": "5.0", "model_format": "bedrock", "box_uv": True}, "name": "dragao", "model_identifier": "dragao", "resolution": {"width": LADO, "height": LADO}, "elements": elementos,
        "groups": [{"uuid": uuid(nome), "name": nome, "origin": list(p), "rotation": list(r)} for nome, _, p, r, _ in OSSOS], "outliner": [grupos["raiz"]],
        "textures": [{"uuid": uuid("textura"), "id": "0", "name": "dragao.png", "width": LADO, "height": LADO, "uv_width": LADO, "uv_height": LADO, "source": "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()}], "animations": blockbench})
    print("dragao:", n, "cubos,", len(OSSOS), "ossos,", len(ANIMACOES), "animacoes")


if __name__ == "__main__":
    main()
