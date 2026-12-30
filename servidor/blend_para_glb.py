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
if com_chaves:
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
    export_apply=not com_chaves, export_yup=True,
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
