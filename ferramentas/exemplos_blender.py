"""Monta o dragao de gerar_exemplos.py no Blender, com esqueleto de verdade, e salva em .blend e .fbx.

Uso, depois de gerar_exemplos.py: blender -b --factory-startup -P ferramentas/exemplos_blender.py
"""
import json
import math
import os
import re
import sys

import bpy
import numpy as np
import zstandard
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from gerar_exemplos import ANIMACOES, OSSOS, SAIDA  # noqa: E402

FPS, AMPLIAR = 24, 8
EIXOS = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0))).to_4x4() @ Matrix.Scale(1 / 16, 4)  # Blockbench para Blender, 16 unidades = 1 m
GIRO = EIXOS.to_3x3().normalized()
bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
cena.render.fps = FPS

# A textura tem um pixel por unidade. Ampliada, continua nitida em programas que suavizam as imagens.
menor = bpy.data.images.load(os.path.join(SAIDA, "dragao.png"))
lado = menor.size[0]
px = np.array(menor.pixels[:], np.float32).reshape(lado, lado, 4).repeat(AMPLIAR, 0).repeat(AMPLIAR, 1)
img = bpy.data.images.new("dragao", lado * AMPLIAR, lado * AMPLIAR, alpha=True)
img.pixels[:] = px.ravel()
arquivo = os.path.join(bpy.app.tempdir, "dragao.png")
img.filepath_raw, img.file_format = arquivo, "PNG"
img.save()
img = bpy.data.images.load(arquivo)
img.pack()
img.filepath = "//dragao.png"  # sem o caminho da pasta temporaria de quem gerou
opaco = np.array(menor.pixels[:], np.float32).reshape(lado, lado, 4)[::-1, :, 3] > 0.5
mat = bpy.data.materials.new("escamas")
mat.use_nodes = True
bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
tex.image, tex.interpolation = img, "Closest"
bsdf.inputs["Roughness"].default_value = 0.9
mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

# Malha: uma so, com um grupo de vertices por osso.
geo = {b["name"]: b for b in json.load(open(os.path.join(SAIDA, "dragao.geo.json"), encoding="utf-8"))["minecraft:geometry"][0]["bones"]}
verts, faces, uvs, donos = [], [], [], []
for nome, _, _, _, cubos in OSSOS:
    for (de, (w, h, d), _, *giro), cubo in zip(cubos, geo[nome].get("cubes", [])):
        u, v = cubo["uv"]
        m = Matrix.Translation(giro[0]) @ Euler([math.radians(a) for a in giro[1]], "XYZ").to_matrix().to_4x4() @ Matrix.Translation(-Vector(giro[0])) if giro else Matrix()
        x0, y0, z0, x1, y1, z1 = *de, de[0] + w, de[1] + h, de[2] + d
        # Cantos vistos de frente: cima-esquerda, baixo-esquerda, baixo-direita, cima-direita.
        lados = {"north": ([(x1, y1, z0), (x1, y0, z0), (x0, y0, z0), (x0, y1, z0)], (u + d, v + d, w, h)), "south": ([(x0, y1, z1), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1)], (u + 2 * d + w, v + d, w, h)),
                 "east": ([(x1, y1, z1), (x1, y0, z1), (x1, y0, z0), (x1, y1, z0)], (u, v + d, d, h)), "west": ([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], (u + d + w, v + d, d, h)),
                 "up": ([(x1, y1, z1), (x1, y1, z0), (x0, y1, z0), (x0, y1, z1)], (u + d, v, w, d)), "down": ([(x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y0, z0)], (u + d + w, v, w, d))}
        for f, (cantos, (a, b, fw, fh)) in lados.items():
            if not fw or not fh or (h == 0 and f == "down"):  # chapas sem espessura ficam com um lado so
                continue
            pedacos = [(0, 0, fw, fh)]
            if h == 0:  # membrana: so a parte pintada vira malha, para nao depender de transparencia
                pedacos = []
                for y in range(fh):
                    xs = [x for x in range(fw) if opaco[b + y, a + x]]
                    pedacos += [(x, y, x + 1, y + 1) for x in xs]
            # s cresce de cantos[0] para cantos[3], e t de cantos[0] para cantos[1].
            o, vs, vt = Vector(cantos[0]), Vector(cantos[3]) - Vector(cantos[0]), Vector(cantos[1]) - Vector(cantos[0])
            for sa, ta, sb, tb in pedacos:
                q = [(sa, ta), (sa, tb), (sb, tb), (sb, ta)]
                faces.append([len(verts) + i for i in range(4)])
                verts += [EIXOS @ (m @ (o + vs * (s / fw) + vt * (t / fh))) for s, t in q]
                donos += [nome] * 4
                uvs += [((a + s) / lado, 1 - (b + t) / lado) for s, t in q]
malha = bpy.data.meshes.new("dragao")
malha.from_pydata(verts, [], faces)
camada = malha.uv_layers.new(name="UV")
for laco in malha.loops:
    camada.data[laco.index].uv = uvs[laco.vertex_index]
malha.materials.append(mat)
corpo = bpy.data.objects.new("dragao", malha)
cena.collection.objects.link(corpo)

# Esqueleto: todos os ossos apontam para cima no repouso, com a ponta a uma distancia curta.
arm = bpy.data.objects.new("esqueleto", bpy.data.armatures.new("esqueleto"))
cena.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for nome, pai, pivo, _, _ in OSSOS:
    e = arm.data.edit_bones.new(nome)
    e.head = EIXOS @ Vector(pivo)
    e.tail = e.head + Vector((0, 0, 0.2))
    e.parent = arm.data.edit_bones.get(pai) if pai else None
bpy.ops.object.mode_set(mode="OBJECT")
corpo.parent = arm
corpo.modifiers.new("esqueleto", "ARMATURE").object = arm
for nome in dict.fromkeys(donos):
    corpo.vertex_groups.new(name=nome).add([i for i, d in enumerate(donos) if d == nome], 1, "REPLACE")

calcular = lambda expr, t: eval(re.sub(r"math\.sin\(", "sen(", expr), {"__builtins__": {}, "sen": lambda g: math.sin(math.radians(g)), "query": type("Q", (), {"anim_time": t})})
numero = lambda v, t: float(calcular(v, t)) if isinstance(v, str) else float(v)


def valor(canal, t):
    if not isinstance(canal, dict):
        return Vector([numero(v, t) for v in canal])
    ts = sorted(canal)
    a = max((k for k in ts if k <= t), default=ts[0])
    b = min((k for k in ts if k > a), default=a)
    k = (t - a) / (b - a) if b > a else 0
    return Vector(canal[a]).lerp(Vector(canal[b]), k * k * (3 - 2 * k))


arm.animation_data_create()
rep = {b.name: b.matrix_local.copy() for b in arm.data.bones}
for nome, (dur, _, partes) in ANIMACOES.items():
    acao = bpy.data.actions.new(nome)
    acao.use_fake_user = True
    arm.animation_data.action = acao
    for q in range(round(dur * FPS) + 1):
        pose = {}
        for osso, pai, pivo, _, _ in OSSOS:
            c = partes.get(osso, {})
            pos, rot = valor(c.get("position", (0, 0, 0)), q / FPS), valor(c.get("rotation", (0, 0, 0)), q / FPS)
            local = Euler([math.radians(a) for a in rot], "XYZ").to_matrix()  # gira em x, depois y, depois z, como o Blockbench
            desloca = Matrix.Translation(EIXOS @ (Vector(pivo) + pos)) @ (GIRO @ local @ GIRO.transposed()).to_4x4() @ Matrix.Translation(-(EIXOS @ Vector(pivo)))
            pose[osso] = (pose[pai] if pai else Matrix()) @ desloca
            base = (rep[osso].inverted() @ desloca @ rep[osso])
            pb = arm.pose.bones[osso]
            pb.rotation_mode = "QUATERNION"
            anterior = pb.rotation_quaternion.copy()
            pb.location, pb.rotation_quaternion = base.to_translation(), base.to_quaternion()
            if q and anterior.dot(pb.rotation_quaternion) < 0:
                pb.rotation_quaternion.negate()
            if osso in partes:
                pb.keyframe_insert("rotation_quaternion", frame=q)
                if "position" in c:
                    pb.keyframe_insert("location", frame=q)
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
arm.animation_data.action = bpy.data.actions["parado"]
cena.frame_start, cena.frame_end = 0, 4 * FPS
cena.frame_set(0)
bpy.ops.export_scene.fbx(filepath=os.path.join(SAIDA, "dragao.fbx"), bake_anim_use_nla_strips=False, add_leaf_bones=False, path_mode="COPY", embed_textures=True, bake_anim_simplify_factor=0.5)
caminho = os.path.join(SAIDA, "dragao.fbx")
with open(caminho, "rb") as f:
    dados = f.read()
pasta = (SAIDA + os.sep).encode()  # o FBX guarda a pasta de quem exportou; troca por texto do mesmo tamanho
with open(caminho, "wb") as f:
    f.write(dados.replace(pasta, b"_" * len(pasta)))
bpy.context.preferences.filepaths.save_version = 0
menor.user_clear()
bpy.data.images.remove(menor)
caminho = os.path.join(SAIDA, "dragao.blend")
bpy.ops.wm.save_as_mainfile(filepath=caminho, compress=False)
with open(caminho, "rb") as f:
    dados = f.read()
# O .blend guarda pastas de quem salvou (Documentos, temporarios). Troca por texto do mesmo tamanho e compacta.
dados = re.sub(rb"[A-Za-z]:[\\/][ -~]{3,}|/(?:home|Users)/[ -~]+", lambda m: b"_" * len(m[0]), dados)
with open(caminho, "wb") as f:
    f.write(zstandard.ZstdCompressor(level=19).compress(dados))
print("ACOES", [a.name for a in bpy.data.actions], len(verts))
