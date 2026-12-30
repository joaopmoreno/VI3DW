"""Roda dentro do Blender: abre/importa um arquivo e exporta GLB com todas as animacoes.

Uso: blender -b --factory-startup --disable-autoexec --python blend_para_glb.py -- entrada saida.glb relatorio.json
"""
import json
import os
import sys

import bpy

entrada, saida, relatorio_caminho = sys.argv[sys.argv.index("--") + 1:][:3]
ext = os.path.splitext(entrada)[1].lower()
avisos = []


def importar():
    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=entrada, load_ui=False, use_scripts=False)
        return
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if ext == ".abc":
        bpy.ops.wm.alembic_import(filepath=entrada)
    elif ext in (".usd", ".usda", ".usdc", ".usdz"):
        bpy.ops.wm.usd_import(filepath=entrada)
    elif ext == ".fbx":
        bpy.ops.wm.fbx_import(filepath=entrada)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=entrada)
    elif ext == ".ply":
        bpy.ops.wm.ply_import(filepath=entrada)
    elif ext == ".stl":
        bpy.ops.wm.stl_import(filepath=entrada)
    elif ext == ".bvh":
        bpy.ops.import_anim.bvh(filepath=entrada)


def remendar_imagens():
    """Procura texturas externas pelo nome dentro da pasta enviada."""
    pasta = os.path.dirname(entrada)
    achados = {}
    for r, _, fs in os.walk(pasta):
        for f in fs:
            achados.setdefault(f.lower(), os.path.join(r, f))
    for img in bpy.data.images:
        if img.source not in {"FILE", "SEQUENCE", "TILED"} or img.packed_file:
            continue
        nome = os.path.basename(img.filepath.replace("\\", "/"))
        if not nome or os.path.isfile(bpy.path.abspath(img.filepath)):
            continue
        local = achados.get(nome.lower())
        if local:
            img.filepath = local
            img.reload()
        elif img.users:
            avisos.append("Textura externa não encontrada: %s. Envie-a junto com o .blend ou use "
                          "Arquivo > Dados externos > Empacotar recursos no Blender." % nome)


def subdividir(malha, niveis, simples, limite):
    """Catmull-Clark para versoes do Blender compiladas sem OpenSubdiv (a do navegador), onde o modificador nao faz nada."""
    import bmesh
    for nivel in range(niveis):
        bm = bmesh.new()
        bm.from_mesh(malha)
        pesos = bm.verts.layers.deform.active
        vinco = bm.edges.layers.float.get("crease_edge")
        originais, faces, arestas = list(bm.verts), list(bm.faces), list(bm.edges)
        centro = {f: f.calc_center_median() for f in faces}
        ponto = {}
        for v in originais:
            borda = [e for e in v.link_edges if len(e.link_faces) != 2 or (vinco and e[vinco] >= 0.5)]
            if simples or not v.link_faces or len(borda) > 2:
                ponto[v] = v.co.copy()
            elif len(borda) == 2:
                ponto[v] = v.co * 0.75 + (borda[0].other_vert(v).co + borda[1].other_vert(v).co) * 0.125
            else:
                n = len(v.link_edges)
                q = sum((centro[f] for f in v.link_faces), v.co * 0) / len(v.link_faces)
                r = sum(((e.verts[0].co + e.verts[1].co) / 2 for e in v.link_edges), v.co * 0) / n
                ponto[v] = (q + r * 2 + v.co * (n - 3)) / n
        alvo = []
        for e in arestas:
            a, b = e.verts
            meio = (a.co + b.co) / 2
            dura = simples or len(e.link_faces) != 2 or (vinco and e[vinco] >= 0.5)
            alvo.append(meio if dura else (a.co + b.co + centro[e.link_faces[0]] + centro[e.link_faces[1]]) / 4)
        media = {f: [] for f in faces}
        if pesos:
            for f in faces:
                soma = {}
                for v in f.verts:
                    for g, w in v[pesos].items():
                        soma[g] = soma.get(g, 0) + w / len(f.verts)
                media[f] = list(soma.items())
        meios = [bmesh.utils.edge_split(e, e.verts[0], 0.5)[1] for e in arestas]
        r = bmesh.ops.poke(bm, faces=faces)
        base = set(originais)
        for c, f in zip(r["verts"], faces):
            c.co = centro[f] if f in centro else c.co
            if pesos:
                c[pesos].clear()
                for g, w in media[f]:
                    c[pesos][g] = w
        bmesh.ops.dissolve_edges(bm, edges=[e for c in r["verts"] for e in c.link_edges if e.other_vert(c) in base], use_verts=False)
        for v, co in ponto.items():
            v.co = co
        for v, co in zip(meios, alvo):
            v.co = co
        if limite and not simples and nivel == niveis - 1:
            # Leva os vertices para a superficie final, como faz a opcao "Use Limit Surface".
            novo = {}
            for v in bm.verts:
                borda = [e for e in v.link_edges if len(e.link_faces) != 2 or (vinco and e[vinco] >= 0.5)]
                if len(borda) == 2:
                    novo[v] = (v.co * 4 + borda[0].other_vert(v).co + borda[1].other_vert(v).co) / 6
                elif not borda and v.link_faces:
                    n = len(v.link_edges)
                    perto = sum((e.other_vert(v).co for e in v.link_edges), v.co * 0)
                    vizinhos = {e.other_vert(v) for e in v.link_edges} | {v}
                    longe = sum((w.co for f in v.link_faces for w in f.verts if w not in vizinhos), v.co * 0)
                    novo[v] = (v.co * n * n + perto * 4 + longe) / (n * (n + 5))
            for v, co in novo.items():
                v.co = co
        bm.to_mesh(malha)
        bm.free()
        malha.update()


importar()
if bpy.context.mode != "OBJECT" and bpy.context.object:
    bpy.ops.object.mode_set(mode="OBJECT")
remendar_imagens()

cena = bpy.context.scene
# Formas usadas so para desenhar controles do rig nao fazem parte do modelo.
formas = {pb.custom_shape.name for o in bpy.data.objects if o.type == "ARMATURE"
          for pb in o.pose.bones if pb.custom_shape}
exportaveis, ocultos, modificadores, restricoes = [], [], {}, 0
camada = bpy.context.view_layer
for obj in cena.objects:
    if obj.name in formas or obj.type in {"CAMERA", "LIGHT", "SPEAKER", "LIGHT_PROBE"}:
        continue
    if obj.name not in camada.objects or (obj.hide_render and not obj.visible_get()):
        ocultos.append(obj.name)
        continue
    exportaveis.append(obj)
    if obj.modifiers:
        modificadores[obj.name] = [m.type for m in obj.modifiers]
    if obj.type == "ARMATURE":
        restricoes += sum(len(pb.constraints) for pb in obj.pose.bones)

# Aplicar modificadores no exportador apaga shape keys; nesse caso aplica malha a malha.
com_chaves = [o for o in exportaveis if o.type == "MESH" and o.data.shape_keys]
sem_subdivisao = not getattr(bpy.app.build_options, "opensubdiv", True) and any(
    m.type in {"SUBSURF", "MULTIRES"} for o in exportaveis for m in o.modifiers)
if com_chaves or sem_subdivisao:
    for obj in exportaveis:
        extras = [m for m in obj.modifiers if m.type != "ARMATURE" and m.show_viewport]
        if obj.type != "MESH" or not extras:
            continue
        if obj.data.shape_keys:
            avisos.append("%s tem shape keys e modificadores (%s): os modificadores não foram aplicados."
                          % (obj.name, ", ".join(m.type.title() for m in extras)))
            continue
        obj.hide_set(False)
        obj.data = obj.data.copy()
        for m in extras:
            if sem_subdivisao and m.type == "SUBSURF":
                if len(obj.data.polygons) * 4 ** m.levels > 400000:
                    avisos.append("%s: a subdivisao foi pulada por gerar faces demais para o navegador." % obj.name)
                else:
                    subdividir(obj.data, m.levels, m.subdivision_type == "SIMPLE", m.use_limit_surface)
                obj.modifiers.remove(m)
                continue
            if sem_subdivisao and m.type == "MULTIRES":
                avisos.append("%s: a escultura do Multires nao aparece; so a malha de base." % obj.name)
                obj.modifiers.remove(m)
                continue
            try:
                with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
                    bpy.ops.object.modifier_apply(modifier=m.name)
            except RuntimeError as e:
                avisos.append("%s: modificador %s não aplicado (%s)" % (obj.name, m.name, str(e).strip()))

for obj in camada.objects:
    obj.select_set(False)
for obj in exportaveis:
    obj.hide_viewport = False
    obj.hide_select = False
    obj.hide_set(False)
    obj.select_set(True)

if not exportaveis:
    print("Error: o arquivo nao tem objetos visiveis para exportar")
    sys.exit(7)

opcoes = dict(
    filepath=saida, export_format="GLB", use_selection=True,
    export_apply=not (com_chaves or sem_subdivisao), export_yup=True,
    export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True,
    export_optimize_animation_size=False, export_anim_slide_to_zero=True,
    export_morph=True, export_skins=True, export_def_bones=False,
    export_cameras=False, export_lights=False, export_extras=True, export_tangents=False,
)
validas = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
bpy.ops.export_scene.gltf(**{k: v for k, v in opcoes.items() if k in validas})

with open(relatorio_caminho, "w", encoding="utf-8") as f:
    json.dump({
        "blender": bpy.app.version_string,
        "arquivoSalvoNa": ".".join(str(n) for n in bpy.data.version) if ext == ".blend" else None,
        "fps": cena.render.fps / cena.render.fps_base,
        "objetos": len(exportaveis),
        "ocultos": ocultos,
        "acoes": [{"nome": a.name, "inicio": a.frame_range[0], "fim": a.frame_range[1]} for a in bpy.data.actions],
        "modificadores": modificadores,
        "restricoes": restricoes,
        "avisos": avisos,
    }, f, ensure_ascii=False)
