"""Gera os modelos usados nos testes. Todos sao criados aqui, sem material de terceiros.

Uso: blender -b --factory-startup -P testes/gerar_modelos.py
"""
import json
import math
import os
import struct
import sys
import zlib

import bpy
from mathutils import Matrix, Vector

SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "modelos")
os.makedirs(SAIDA, exist_ok=True)
C = lambda *p: os.path.join(SAIDA, *p)


def png(caminho, larg, alt, cor):
    linhas = b"".join(b"\0" + b"".join(bytes(cor(x, y)) for x in range(larg)) for y in range(alt))
    bloco = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", struct.pack(">IIBBBBB", larg, alt, 8, 6, 0, 0, 0)) + bloco(b"IDAT", zlib.compress(linhas, 9)) + bloco(b"IEND", b""))


def gravar(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "w", encoding="utf-8", newline="\n") as f:
        f.write(dados if isinstance(dados, str) else json.dumps(dados, indent=1))


# ---------- Heroi feito no Blender: rig com lados, deslocamento na raiz, forma e textura ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
cena.render.fps = 30
png(C("heroi.png"), 16, 16, lambda x, y: (230, 150, 60, 255) if (x // 4 + y // 4) % 2 else (60, 110, 190, 255))
arm = bpy.data.armatures.new("Rig")
rig = bpy.data.objects.new("Rig", arm)
cena.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
OSSOS = [("raiz", None, (0, 0, 0), (0, 0.3, 0)), ("quadril", "raiz", (0, 0, 1), (0, 0, 1.3)), ("coluna", "quadril", (0, 0, 1.3), (0, 0, 1.9)), ("cabeca", "coluna", (0, 0, 1.9), (0, 0, 2.3)),
         ("braco_l", "coluna", (0.3, 0, 1.8), (0.75, 0, 1.8)), ("mao_l", "braco_l", (0.75, 0, 1.8), (1.1, 0, 1.8)), ("braco_r", "coluna", (-0.3, 0, 1.8), (-0.75, 0, 1.8)), ("mao_r", "braco_r", (-0.75, 0, 1.8), (-1.1, 0, 1.8)),
         ("perna_l", "quadril", (0.18, 0, 1), (0.18, 0, 0.05)), ("perna_r", "quadril", (-0.18, 0, 1), (-0.18, 0, 0.05))]
for n, pai, a, b in OSSOS:
    e = arm.edit_bones.new(n)
    e.head, e.tail = a, b
    e.parent = arm.edit_bones[pai] if pai else None
bpy.ops.object.mode_set(mode="OBJECT")
PARTES = {"quadril": ((0, 0, 1.12), (0.5, 0.3, 0.28)), "coluna": ((0, 0, 1.6), (0.56, 0.32, 0.62)), "cabeca": ((0, 0, 2.12), (0.36, 0.36, 0.36)), "braco_l": ((0.53, 0, 1.8), (0.44, 0.16, 0.16)), "mao_l": ((0.93, 0, 1.8), (0.34, 0.14, 0.14)),
          "braco_r": ((-0.53, 0, 1.8), (0.44, 0.16, 0.16)), "mao_r": ((-0.93, 0, 1.8), (0.34, 0.14, 0.14)), "perna_l": ((0.18, 0, 0.52), (0.2, 0.22, 1.0)), "perna_r": ((-0.18, 0, 0.52), (0.2, 0.22, 1.0))}
verts, faces, dono = [], [], []
for n, (c, t) in PARTES.items():
    i = len(verts)
    for z in (-0.5, 0.5):
        for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
            verts.append((c[0] + x * t[0], c[1] + y * t[1], c[2] + z * t[2]))
            dono.append(n)
    faces += [tuple(i + k for k in f) for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
malha = bpy.data.meshes.new("corpo")
malha.from_pydata(verts, [], faces)
corpo = bpy.data.objects.new("corpo", malha)
cena.collection.objects.link(corpo)
uv = malha.uv_layers.new(name="UV")
for p in malha.polygons:
    for k, l in enumerate(p.loop_indices):
        uv.data[l].uv = ((0, 0), (1, 0), (1, 1), (0, 1))[k]
mat = bpy.data.materials.new("pele")
mat.use_nodes = True
img = mat.node_tree.nodes.new("ShaderNodeTexImage")
img.image = bpy.data.images.load(C("heroi.png"))
img.interpolation = "Closest"
mat.node_tree.links.new(img.outputs[0], next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"])
malha.materials.append(mat)
for n in PARTES:
    corpo.vertex_groups.new(name=n).add([i for i, d in enumerate(dono) if d == n], 1, "REPLACE")
corpo.shape_key_add(name="Basis")
forma = corpo.shape_key_add(name="cabecao")
for i, d in enumerate(dono):
    if d == "cabeca":
        c = Vector(PARTES["cabeca"][0])
        forma.data[i].co = c + (Vector(verts[i]) - c) * 1.6
corpo.modifiers.new("Rig", "ARMATURE").object = rig
corpo.parent = rig
rig.animation_data_create()
for pb in rig.pose.bones:
    pb.rotation_mode = "XYZ"


def acao(nome, quadros):
    a = bpy.data.actions.new(nome)
    a.use_fake_user = True
    rig.animation_data.action = a
    for q, poses in quadros:
        for pb in rig.pose.bones:
            r, l = poses.get(pb.name, ((0, 0, 0), None))
            pb.rotation_euler = [math.radians(x) for x in r]
            pb.keyframe_insert("rotation_euler", frame=q)
            if pb.name == "raiz":
                pb.location = l or (0, 0, 0)
                pb.keyframe_insert("location", frame=q)
    return a


andar = acao("andar", [(1, {"perna_l": ((35, 0, 0), None), "perna_r": ((-35, 0, 0), None), "braco_l": ((0, 0, -20), None), "raiz": ((0, 0, 0), (0, 0, 0))}),
                       (16, {"perna_l": ((-35, 0, 0), None), "perna_r": ((35, 0, 0), None), "braco_l": ((0, 0, 20), None), "raiz": ((0, 0, 0), (0, 1, 0))}),
                       (31, {"perna_l": ((35, 0, 0), None), "perna_r": ((-35, 0, 0), None), "braco_l": ((0, 0, -20), None), "raiz": ((0, 0, 0), (0, 2, 0))})])
acao("acenar", [(1, {}), (10, {"braco_r": ((0, 0, -60), None)}), (20, {"braco_r": ((0, 0, -90), None)}), (31, {})])
rig.animation_data.action = andar
cena.frame_start, cena.frame_end = 1, 31
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=C("heroi.blend"), compress=False)
import re  # noqa: E402

import zstandard  # noqa: E402

with open(C("heroi.blend"), "rb") as f:  # tira as pastas de quem salvou, com texto do mesmo tamanho, e compacta
    limpo = re.sub(rb"[A-Za-z]:[\\/][ -~]{3,}|/(?:home|Users)/[ -~]+", lambda m: b"_" * len(m[0]), f.read())
with open(C("heroi.blend"), "wb") as f:
    f.write(zstandard.ZstdCompressor(level=19).compress(limpo))
try:
    os.remove(C("heroi.blend1"))
except OSError:
    pass
bpy.ops.export_scene.gltf(filepath=C("heroi.glb"), export_format="GLB")
bpy.ops.export_scene.gltf(filepath=C("separado", "heroi.gltf"), export_format="GLTF_SEPARATE")
bpy.ops.export_scene.fbx(filepath=C("heroi.fbx"), path_mode="COPY", embed_textures=True, bake_anim_simplify_factor=0)
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
bpy.ops.export_scene.fbx(filepath=C("so_movimento.fbx"), use_selection=True, bake_anim_simplify_factor=0)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_anim.bvh(filepath=C("heroi.bvh"), frame_start=1, frame_end=31)
rig.data.pose_position = "REST"
bpy.context.view_layer.update()
bpy.ops.wm.obj_export(filepath=C("obj", "heroi.obj"), export_animation=False, path_mode="COPY") if os.path.isdir(C("obj")) or not os.makedirs(C("obj")) else None
bpy.ops.wm.stl_export(filepath=C("heroi.stl"))
bpy.ops.wm.ply_export(filepath=C("heroi.ply"))
rig.data.pose_position = "POSE"
bpy.ops.wm.usd_export(filepath=C("heroi.usdc"), export_animation=False, export_armatures=False)

# ---------- FBX com duas camadas de animacao: metade das curvas vai para uma camada nova ----------
sys.path.insert(0, os.path.dirname(__import__("io_scene_fbx").__file__))
from io_scene_fbx import encode_bin, parse_fbx  # noqa: E402

raiz_fbx, versao = parse_fbx.parse(C("heroi.fbx"))


def refazer(e):
    n = encode_bin.FBXElem(e.id)
    juntar = {b"Y": "add_int16", b"C": "add_char", b"Z": "add_int8", b"B": "add_bool", b"I": "add_int32", b"F": "add_float32", b"D": "add_float64", b"L": "add_int64", b"R": "add_bytes", b"S": "add_string", b"f": "add_float32_array",
              b"i": "add_int32_array", b"d": "add_float64_array", b"l": "add_int64_array", b"b": "add_bool_array", b"c": "add_byte_array"}
    for tipo, v in zip(e.props_type, e.props):
        getattr(n, juntar[bytes([tipo])])(v)
    n.elems = [refazer(x) for x in e.elems if x]
    return n


novo = encode_bin.FBXElem(b"")
novo.elems = [refazer(e) for e in raiz_fbx.elems if e]
obj = next(e for e in raiz_fbx.elems if e and e.id == b"Objects")
con = next(e for e in raiz_fbx.elems if e and e.id == b"Connections")
camadas = [e.props[0] for e in obj.elems if e and e.id == b"AnimationLayer"]
nos = {e.props[0] for e in obj.elems if e and e.id == b"AnimationCurveNode"}
nome_de = {e.props[0]: e.props[1] for e in obj.elems if e and e.id == b"Model"}
osso_do_no = {c.props[1]: nome_de.get(c.props[2], b"") for c in con.elems if c.props[1] in nos and len(c.props) > 3}
objetos = next(e for e in novo.elems if e.id == b"Objects")
ligacoes = next(e for e in novo.elems if e.id == b"Connections")
ligacoes.elems = []
extra = {}
for i, c in enumerate(camadas):
    extra[c] = 990000 + i
    e = encode_bin.FBXElem(b"AnimationLayer")
    e.add_int64(extra[c]); e.add_string(b"Camada2\x00\x01AnimLayer"); e.add_string(b"")
    objetos.elems.append(e)
for c in con.elems:
    n = encode_bin.FBXElem(b"C")
    destino = extra[c.props[2]] if c.props[1] in nos and c.props[2] in extra and b"perna" in osso_do_no.get(c.props[1], b"") else c.props[2]
    n.add_string(c.props[0]); n.add_int64(c.props[1]); n.add_int64(destino)
    if len(c.props) > 3:
        n.add_string(c.props[3])
    ligacoes.elems.append(n)
    if c.props[1] in extra:
        n = encode_bin.FBXElem(b"C")
        n.add_string(b"OO"); n.add_int64(extra[c.props[1]]); n.add_int64(c.props[2])
        ligacoes.elems.append(n)
encode_bin.write(C("heroi_camadas.fbx"), novo, versao)

# ---------- IQM e MD3 escritos a partir da mesma animacao ----------
cena.frame_set(1)
tri = [t for f in faces for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
nomes = [o[0] for o in OSSOS]
rep = {b.name: b.matrix_local for b in arm.bones}
loc = lambda n, m: (m[arm.bones[n].parent.name].inverted() @ m[n]) if arm.bones[n].parent else m[n]


def trs(m):
    p, q, e = m.decompose()
    return [*p, q.x, q.y, q.z, q.w, *e]


texto = bytearray(b"\0")


def t(s):
    o = len(texto)
    texto.extend(s.encode() + b"\0")
    return o


juntas = b"".join(struct.pack("<Ii10f", t(n), nomes.index(arm.bones[n].parent.name) if arm.bones[n].parent else -1, *trs(loc(n, rep))) for n in nomes)
quadros = []
for q in range(1, 31):
    cena.frame_set(q)
    mp = {pb.name: pb.matrix.copy() for pb in rig.pose.bones}
    quadros.append([trs(loc(n, mp)) for n in nomes])
poses, dados = b"", [[] for _ in quadros]
for j, n in enumerate(nomes):
    mascara, base, esc = 0, [], []
    for k in range(10):
        v = [f[j][k] for f in quadros]
        mi, ma = min(v), max(v)
        base.append(mi)
        esc.append((ma - mi) / 65535)
        if ma - mi > 1e-7:
            mascara |= 1 << k
    poses += struct.pack("<iI20f", nomes.index(arm.bones[n].parent.name) if arm.bones[n].parent else -1, mascara, *base, *esc)
    for f, d in zip(quadros, dados):
        d += [round((f[j][k] - base[k]) / esc[k]) for k in range(10) if mascara >> k & 1]
canais = len(dados[0])
seg = {"text": None, "vp": b"".join(struct.pack("<3f", *v) for v in verts), "vt": b"".join(struct.pack("<2f", *((0, 1), (1, 1), (1, 0), (0, 0))[i % 4]) for i in range(len(verts))),
       "vn": b"".join(struct.pack("<3f", *(Vector(v) - Vector(PARTES[d][0])).normalized()) for v, d in zip(verts, dono)), "bi": b"".join(struct.pack("<4B", nomes.index(d), 0, 0, 0) for d in dono), "bw": b"\xff\0\0\0" * len(verts)}
malhas = struct.pack("<6I", t("corpo"), t("heroi.png"), 0, len(verts), 0, len(tri))
anims = struct.pack("<3IfI", t("andar"), 0, len(quadros), 30.0, 1)
seg["text"] = bytes(texto)
ordem = [("text", seg["text"]), ("meshes", malhas), ("va", None), ("vp", seg["vp"]), ("vt", seg["vt"]), ("vn", seg["vn"]), ("bi", seg["bi"]), ("bw", seg["bw"]), ("tris", b"".join(struct.pack("<3I", a, c, b) for a, b, c in tri)),
         ("joints", juntas), ("poses", poses), ("anims", anims), ("frames", b"".join(struct.pack("<%dH" % canais, *d) for d in dados))]
ofs, pos = {}, 16 + 27 * 4
for n, b in ordem:
    pos += -pos % 4
    ofs[n] = pos
    pos += 5 * 20 if n == "va" else len(b)
va = b"".join(struct.pack("<5I", tp, 0, fmt, tam, ofs[o]) for tp, fmt, tam, o in ((0, 7, 3, "vp"), (1, 7, 2, "vt"), (2, 7, 3, "vn"), (4, 1, 4, "bi"), (5, 1, 4, "bw")))
cab = [2, pos, 0, len(seg["text"]), ofs["text"], 1, ofs["meshes"], 5, len(verts), ofs["va"], len(tri), ofs["tris"], 0, len(nomes), ofs["joints"], len(nomes), ofs["poses"], 1, ofs["anims"], len(quadros), canais, ofs["frames"], 0, 0, 0, 0, 0]
buf = bytearray(b"INTERQUAKEMODEL\0" + struct.pack("<27I", *cab))
for n, b in ordem:
    buf.extend(b"\0" * (ofs[n] - len(buf)))
    buf.extend(va if n == "va" else b)
open(C("heroi.iqm"), "wb").write(buf)

grade = []
for q in range(1, 31, 3):
    cena.frame_set(q)
    av = corpo.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    grade.append([tuple(v.co) for v in av.vertices])
E10 = 20  # aumenta para caber na precisao do formato
sup_v = b"".join(struct.pack("<3hBB", *[max(-32768, min(32767, round(c * E10 * 64))) for c in v], 0, 0) for q in grade for v in q)
nome64 = lambda s: s.encode().ljust(64, b"\0")
o_tri = 108 + 68
o_sh, o_uv, o_v = 108, o_tri + len(tri) * 12, o_tri + len(tri) * 12 + len(verts) * 8
sup = struct.pack("<4s64s10i", b"IDP3", nome64("corpo"), 0, len(grade), 1, len(verts), len(tri), o_tri, o_sh, o_uv, o_v, o_v + len(sup_v)) + nome64("heroi.png") + struct.pack("<i", 0) + \
    b"".join(struct.pack("<3i", a, c, b) for a, b, c in tri) + b"".join(struct.pack("<2f", *((0, 1), (1, 1), (1, 0), (0, 0))[i % 4]) for i in range(len(verts))) + sup_v
fr = b"".join(struct.pack("<10f16s", *([-64] * 3 + [64] * 3 + [0] * 3 + [64]), b"quadro") for _ in grade)
o_fr = 108
o_su = o_fr + len(fr)
open(C("heroi.md3"), "wb").write(struct.pack("<4si64s9i", b"IDP3", 15, nome64("heroi"), 0, len(grade), 0, 1, 0, o_fr, o_su, o_su, o_su + len(sup)) + fr + sup)

# ---------- Formatos de texto e do Minecraft ----------
gravar(C("caixa.off"), "OFF\n8 6 0\n" + "".join("%g %g %g\n" % (x, y, z) for z in (0, 1) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))) + "4 3 2 1 0\n4 4 5 6 7\n4 0 1 5 4\n4 1 2 6 5\n4 2 3 7 6\n4 3 0 4 7\n")
gravar(C("caixa.dae"), """<?xml version="1.0"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1"><asset><contributor><authoring_tool>VI3DW testes</authoring_tool></contributor><up_axis>Y_UP</up_axis></asset>
<library_geometries><geometry id="g" name="caixa"><mesh><source id="p"><float_array id="pa" count="12">0 0 0 1 0 0 0 1 0 0 0 1</float_array><technique_common><accessor source="#pa" count="4" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
<vertices id="v"><input semantic="POSITION" source="#p"/></vertices><triangles count="4"><input semantic="VERTEX" source="#v" offset="0"/><p>0 2 1 0 1 3 0 3 2 1 2 3</p></triangles></mesh></geometry></library_geometries>
<library_animations><animation id="a"><source id="ai"><float_array id="aia" count="2">0 1</float_array><technique_common><accessor source="#aia" count="2"><param name="TIME" type="float"/></accessor></technique_common></source>
<source id="ao"><float_array id="aoa" count="6">0 0 0 0 2 0</float_array><technique_common><accessor source="#aoa" count="2" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source>
<source id="an"><Name_array id="ana" count="2">LINEAR LINEAR</Name_array><technique_common><accessor source="#ana" count="2"><param name="INTERPOLATION" type="name"/></accessor></technique_common></source>
<sampler id="as"><input semantic="INPUT" source="#ai"/><input semantic="OUTPUT" source="#ao"/><input semantic="INTERPOLATION" source="#an"/></sampler><channel source="#as" target="n/t"/></animation></library_animations>
<library_visual_scenes><visual_scene id="s"><node id="n" name="caixa"><translate sid="t">0 0 0</translate><instance_geometry url="#g"/></node></visual_scene></library_visual_scenes><scene><instance_visual_scene url="#s"/></scene></COLLADA>""")
gravar(C("caixa.x"), "xof 0303txt 0032\nFrame raiz {\n FrameTransformMatrix { 1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0;; }\n Mesh corpo {\n 4;\n 0.0;0.0;0.0;,\n 1.0;0.0;0.0;,\n 0.0;1.0;0.0;,\n 0.0;0.0;1.0;;\n 4;\n 3;0,2,1;,\n 3;0,1,3;,\n 3;0,3,2;,\n 3;1,2,3;;\n }\n}\n")
gravar(C("cena_three.json"), {"metadata": {"version": 4.6, "type": "Object", "generator": "Object3D.toJSON"}, "geometries": [{"uuid": "g1", "type": "BoxGeometry", "width": 1, "height": 2, "depth": 1}],
                              "materials": [{"uuid": "m1", "type": "MeshStandardMaterial", "color": 16744448}], "object": {"uuid": "o1", "type": "Group", "name": "cena", "children": [{"uuid": "o2", "type": "Mesh", "name": "caixa", "geometry": "g1", "material": "m1"}]}})
vox = b"XYZI" + struct.pack("<3i", 4 + 4 * 3, 0, 3) + bytes([0, 0, 0, 5, 1, 0, 0, 40, 0, 0, 1, 90])
vox = b"SIZE" + struct.pack("<5i", 12, 0, 2, 2, 2) + vox
open(C("caixa.vox"), "wb").write(b"VOX " + struct.pack("<i", 150) + b"MAIN" + struct.pack("<2i", 0, len(vox)) + vox)

# LWO2 minimo: um tetraedro com uma superficie laranja
par = lambda b: b + b"\0" * (len(b) % 2)
texto0 = lambda x: par(x.encode() + b"\0")
bloco = lambda n, b: n + struct.pack(">I", len(b)) + par(b)
tetra = [(0, 2, 1), (0, 1, 3), (0, 3, 2), (1, 2, 3)]
sup_l = texto0("laranja") + texto0("") + b"COLR" + struct.pack(">H3fH", 14, 1.0, 0.5, 0.1, 0)
corpo_l = b"LWO2" + bloco(b"TAGS", texto0("laranja")) + bloco(b"LAYR", struct.pack(">HH3f", 0, 0, 0, 0, 0) + texto0("camada")) + bloco(b"PNTS", b"".join(struct.pack(">3f", *v) for v in ((0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)))) + \
    bloco(b"POLS", b"FACE" + b"".join(struct.pack(">4H", 3, *f) for f in tetra)) + bloco(b"PTAG", b"SURF" + b"".join(struct.pack(">2H", i, 0) for i in range(4))) + bloco(b"SURF", sup_l)
open(C("caixa.lwo"), "wb").write(b"FORM" + struct.pack(">I", len(corpo_l)) + corpo_l)

png(C("minecraft", "criatura.png"), 64, 64, lambda x, y: ((x * 4) % 256, 120 + (y * 2) % 100, 90, 255) if y < 48 else (0, 0, 0, 0))
png(C("minecraft", "criatura_neve.png"), 64, 64, lambda x, y: (200 + x % 40, 220, 240, 255) if y < 48 else (0, 0, 0, 0))
cubo = lambda o, t, uv, **k: {"origin": o, "size": t, "uv": uv, **k}
gravar(C("minecraft", "criatura.geo.json"), {"format_version": "1.12.0", "minecraft:geometry": [{"description": {"identifier": "geometry.criatura", "texture_width": 64, "texture_height": 64}, "bones": [
    {"name": "corpo", "pivot": [0, 12, 0], "cubes": [cubo([-4, 12, -2], [8, 12, 4], [16, 16])]}, {"name": "cabeca", "parent": "corpo", "pivot": [0, 24, 0], "cubes": [cubo([-4, 24, -4], [8, 8, 8], [0, 0])], "locators": {"boca": [0, 26, -5]}},
    {"name": "braco_esquerdo", "parent": "corpo", "pivot": [5, 22, 0], "cubes": [cubo([4, 12, -2], [4, 12, 4], [40, 16], mirror=True)]}, {"name": "braco_direito", "parent": "corpo", "pivot": [-5, 22, 0], "cubes": [cubo([-8, 12, -2], [4, 12, 4], [40, 16])]},
    {"name": "perna_esquerda", "pivot": [2, 12, 0], "cubes": [cubo([0, 0, -2], [4, 12, 4], [0, 16], mirror=True)]}, {"name": "perna_direita", "pivot": [-2, 12, 0], "cubes": [cubo([-4, 0, -2], [4, 12, 4], [0, 16])]}]}]})
gravar(C("minecraft", "criatura.animation.json"), {"format_version": "1.8.0", "animations": {
    "parado": {"loop": True, "animation_length": 2, "bones": {"cabeca": {"rotation": ["query.target_x_rotation", "math.sin(query.anim_time * 180) * 10", 0]}, "corpo": {"position": {"0.0": [0, 0, 0], "1.0": {"post": [0, 1, 0], "lerp_mode": "catmullrom"}, "2.0": [0, 0, 0]}}}},
    "andar": {"loop": True, "animation_length": 1, "bones": {"perna_esquerda": {"rotation": {"0.0": [30, 0, 0], "0.5": {"vector": [-30, 0, 0], "easing": "easeInOutSine"}, "1.0": [30, 0, 0]}}, "perna_direita": {"rotation": {"0.0": [-30, 0, 0], "0.5": [30, 0, 0], "1.0": [-30, 0, 0]}},
                                                             "braco_esquerdo": {"rotation": {"0.0": [-20, 0, -10], "0.5": [20, 0, -10], "1.0": [-20, 0, -10]}}}},
    "ataque": {"animation_length": 0.5, "bones": {"braco_direito": {"rotation": {"0.0": [0, 0, 0], "0.25": {"pre": [-90, 0, 0], "post": [-60, 0, 0]}, "0.5": [0, 0, 0]}}}, "sound_effects": {"0.1": {"effect": "golpe"}}, "particle_effects": {"0.2": {"effect": "faisca", "locator": "boca"}}}}})
gravar(C("minecraft", "faisca.particle.json"), {"format_version": "1.10.0", "particle_effect": {"description": {"identifier": "vi3dw:faisca", "basic_render_parameters": {"material": "particles_alpha", "texture": "textures/particle/faisca"}},
       "components": {"minecraft:emitter_rate_instant": {"num_particles": 8}, "minecraft:emitter_lifetime_once": {"active_time": 0.5}, "minecraft:emitter_shape_sphere": {"radius": 0.2, "direction": "outwards"}, "minecraft:particle_lifetime_expression": {"max_lifetime": 0.6},
                      "minecraft:particle_initial_speed": 2, "minecraft:particle_motion_dynamic": {}, "minecraft:particle_appearance_billboard": {"size": [0.1, 0.1], "facing_camera_mode": "rotate_xyz", "uv": {"texture_width": 16, "texture_height": 16, "uv": [0, 0], "uv_size": [16, 16]}}}}})
png(C("minecraft", "textures", "particle", "faisca.png"), 16, 16, lambda x, y: (255, 220, 90, 255) if (x - 8) ** 2 + (y - 8) ** 2 < 40 else (0, 0, 0, 0))
amostras = bytes(int(128 + 90 * math.sin(i * 0.35) * (1 - i / 2205)) for i in range(2205))
open(C("minecraft", "golpe.wav"), "wb").write(b"RIFF" + struct.pack("<I", 36 + len(amostras)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 11025, 11025, 1, 8) + b"data" + struct.pack("<I", len(amostras)) + amostras)

png(C("minecraft", "textures", "block", "pedra.png"), 16, 16, lambda x, y: (110 + (x * 7 + y * 13) % 40,) * 3 + (255,))
png(C("minecraft", "textures", "item", "espada.png"), 16, 16, lambda x, y: (180, 200, 220, 255) if abs(x - (15 - y)) < 2 else (0, 0, 0, 0))
gravar(C("minecraft", "models", "block", "pedra.json"), {"parent": "minecraft:block/cube_all", "textures": {"all": "vi3dw:block/pedra"}})
gravar(C("minecraft", "models", "block", "porta.json"), {"parent": "minecraft:block/door_bottom_left", "textures": {"bottom": "vi3dw:block/pedra", "top": "vi3dw:block/pedra"}})
gravar(C("minecraft", "models", "block", "cerca.json"), {"parent": "block/fence_inventory", "textures": {"texture": "vi3dw:block/pedra"}})
gravar(C("minecraft", "models", "block", "lanterna.json"), {"parent": "minecraft:block/template_hanging_lantern", "textures": {"lantern": "vi3dw:block/pedra"}})
gravar(C("minecraft", "models", "item", "espada.json"), {"parent": "item/handheld", "textures": {"layer0": "vi3dw:item/espada"}})

faces6 = lambda uv, tex=0: {f: {"uv": uv, "texture": tex} for f in ("north", "south", "east", "west", "up", "down")}
import base64  # noqa: E402
fonte = "data:image/png;base64," + base64.b64encode(open(C("minecraft", "criatura.png"), "rb").read()).decode()
chave = lambda c, t, v, **k: {"channel": c, "time": t, "data_points": [dict(zip("xyz", v))], "interpolation": "linear", **k}
elem = [{"uuid": "e-corpo", "type": "cube", "name": "corpo", "from": [-4, 0, -4], "to": [4, 12, 4], "origin": [0, 0, 0], "faces": faces6([0, 0, 16, 16])},
        {"uuid": "e-l", "type": "cube", "name": "asa", "from": [4, 6, -1], "to": [12, 8, 1], "origin": [4, 7, 0], "faces": faces6([0, 0, 8, 4])}, {"uuid": "e-r", "type": "cube", "name": "asa", "from": [-12, 6, -1], "to": [-4, 8, 1], "origin": [-4, 7, 0], "faces": faces6([0, 0, 8, 4])},
        {"uuid": "e-m", "type": "mesh", "name": "piramide", "origin": [0, 12, 0], "rotation": [0, 0, 0], "vertices": {"a": [-3, 0, -3], "b": [3, 0, -3], "c": [3, 0, 3], "d": [-3, 0, 3], "t": [0, 5, 0]},
         "faces": {"1": {"vertices": ["a", "t", "b"], "uv": {"a": [0, 0], "t": [4, 8], "b": [8, 0]}, "texture": 0}, "2": {"vertices": ["b", "t", "c"], "uv": {"b": [0, 0], "t": [4, 8], "c": [8, 0]}, "texture": 0}, "3": {"vertices": ["c", "t", "d"], "uv": {"c": [0, 0], "t": [4, 8], "d": [8, 0]}, "texture": 0}, "4": {"vertices": ["d", "t", "a"], "uv": {"d": [0, 0], "t": [4, 8], "a": [8, 0]}, "texture": 0}}},
        {"uuid": "e-b", "type": "billboard", "name": "placa", "position": [0, 22, 0], "size": [6, 6], "offset": [0, 0], "facing_mode": "lookat", "faces": {"front": {"uv": [0, 0, 16, 16], "texture": 0}}},
        {"uuid": "e-t", "type": "texture_mesh", "name": "recorte", "texture_name": "criatura.png", "position": [30, 0, 0], "origin": [30, 0, 0], "rotation": [0, 0, 0], "local_pivot": [0, 0, 0], "scale": [0.2, 0.2, 0.2]},
        {"uuid": "e-s", "type": "spline", "name": "cauda", "origin": [0, 4, 4], "rotation": [0, 0, 0], "radial_resolution": 6, "tubular_resolution": 8, "radius_multiplier": 1, "uv_mode": "uniform",
         "vertices": {"p1": [0, 0, 0], "p2": [0, 0, 4], "p3": [0, 6, 6], "p4": [0, 8, 12], "k1": [0, 0, -4], "k4": [0, 10, 16]}, "handles": {"h1": {"control1": "k1", "joint": "p1", "control2": "p2", "tilt": 0, "size": 1.5}, "h2": {"control1": "p3", "joint": "p4", "control2": "k4", "tilt": 0, "size": 0.4}},
         "curves": {"c1": {"start_handle": "h1", "end_handle": "h2", "start": "p1", "start_ctrl": "p2", "end_ctrl": "p3", "end": "p4"}}},
        {"uuid": "e-loc", "type": "locator", "name": "bico", "position": [0, 10, -6]}]
gravar(C("ave.bbmodel"), {"meta": {"format_version": "5.0", "model_format": "free", "box_uv": False}, "name": "ave", "resolution": {"width": 16, "height": 16}, "elements": elem,
    "groups": [{"uuid": "g-raiz", "name": "raiz", "origin": [0, 0, 0], "rotation": [0, 0, 0]}, {"uuid": "g-l", "name": "asa_l", "origin": [4, 7, 0], "rotation": [0, 0, 0]}, {"uuid": "g-r", "name": "asa_r", "origin": [-4, 7, 0], "rotation": [0, 0, 0]}],
    "outliner": [{"uuid": "g-raiz", "children": ["e-corpo", "e-m", "e-b", "e-s", "e-loc", {"uuid": "g-l", "children": ["e-l"]}, {"uuid": "g-r", "children": ["e-r"]}]}, "e-t"],
    "textures": [{"uuid": "t0", "name": "criatura.png", "id": "0", "uv_width": 16, "uv_height": 16, "source": fonte}],
    "animations": [{"uuid": "a1", "name": "voar", "loop": "loop", "length": 1, "animators": {
        "g-l": {"name": "asa_l", "type": "bone", "keyframes": [chave("rotation", 0, ["0", "0", "0"]), chave("rotation", 0.5, ["0", "0", "40"]), chave("rotation", 1, ["0", "0", "0"])]},
        "g-raiz": {"name": "raiz", "type": "bone", "keyframes": [chave("position", 0, ["0", "math.sin(q.anim_time * 360) * 2", "-q.anim_time * 32"])]},
        "effects": {"name": "effects", "type": "effect", "keyframes": [{"channel": "sound", "time": 0.5, "data_points": [{"effect": "golpe", "file": "golpe.wav"}]}, {"channel": "particle", "time": 0.25, "data_points": [{"effect": "pena", "locator": "bico"}]}]}}},
      {"uuid": "a2", "name": "curvas", "loop": "once", "length": 2, "animators": {
        "g-l": {"name": "asa_l", "type": "bone", "keyframes": [chave("rotation", 0, ["0", "0", "0"], interpolation="bezier", bezier_right_time=[0.5, 0.5, 0.5], bezier_right_value=[0, 0, 0], bezier_left_time=[-0.1] * 3, bezier_left_value=[0] * 3), chave("rotation", 1, ["0", "0", "90"], interpolation="bezier", bezier_left_time=[-0.5] * 3, bezier_left_value=[0] * 3, bezier_right_time=[0.1] * 3, bezier_right_value=[0] * 3), chave("rotation", 2, ["0", "0", "0"])]},
        "g-r": {"name": "asa_r", "type": "bone", "keyframes": [chave("rotation", 0, ["0", "0", "0"], interpolation="step"), chave("rotation", 1, ["0", "0", "-45"], interpolation="step"), chave("scale", 0, ["1", "1", "1"]), chave("scale", 2, ["2", "2", "2"])]}}}]})
L = lambda x, n=1, est=1: {"stride": est, "count": len(x) // est, "array": x}
q = [(-0.25, 0, 0), (0.25, 0, 0), (0.25, 0, 1), (-0.25, 0, 1)]
gravar(C("minecraft", "armadura_epicfight.json"), {"vertices": {"positions": L([c for v in q for c in v], est=3), "uvs": L([0, 1, 1, 1, 1, 0, 0, 0], est=2), "normals": L([0, -1, 0] * 4, est=3), "vcounts": L([1] * 4), "weights": L([1.0]), "vindices": L([0, 0, 0, 0, 1, 0, 1, 0]), "parts": {"peito": L([0, 0, 0, 1, 1, 1, 2, 2, 2, 0, 0, 0, 2, 2, 2, 3, 3, 3], est=3)}},
    "armature": {"joints": ["Root", "Chest"], "hierarchy": [{"name": "Root", "transform": [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], "children": [{"name": "Chest", "transform": [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.5, 0, 0, 0, 1], "children": []}]}]}})
gravar(C("minecraft", "respirar_epicfight.json"), {"animation": [{"name": "Chest", "time": [0, 0.5, 1], "transform": [{"loc": [0, 0, z], "rot": [1, 0, 0, 0], "sca": [1, 1, 1]} for z in (0, 0.2, 0)]}]})
print("MODELOS", sum(len(f) for _, _, f in os.walk(SAIDA)))
