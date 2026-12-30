"""Bateria de testes do VI3DW em navegador de verdade.

Uso: python testes/testar.py [grupo ...] [--firefox | --webkit]
Requer: pip install -r testes/requisitos.txt && playwright install chromium
"""
import io
import json
import os
import re
import subprocess
import sys
from urllib.parse import unquote

from base import MODELOS, RAIZ, navegador, pagina, rodar  # noqa: F401
from PIL import Image

# arquivo principal, companheiros, triangulos, ossos, animacoes, texturas
FORMATOS = [
    (["heroi.glb"], 108, 10, 2, 1), (["separado/heroi.gltf", "separado/heroi.bin", "separado/heroi.png"], 108, 10, 2, 1), (["heroi.fbx"], 108, 15, 2, 1), (["heroi_camadas.fbx"], 108, 15, 2, 1),
    (["obj/heroi.obj", "obj/heroi.mtl", "heroi.png"], 108, 0, 0, 1), (["heroi.stl"], 108, 0, 0, 0), (["heroi.ply"], 108, 0, 0, 0), (["heroi.usdc", "textures/heroi.png"], 108, 1, 0, 1), (["heroi.iqm", "heroi.png"], 108, 10, 1, 1),
    (["heroi.md3", "heroi.png"], 108, 0, 1, 1), (["caixa.off"], 12, 0, 0, 0), (["caixa.dae"], 4, 0, 1, 0), (["caixa.lwo"], 4, 0, 0, 0), (["caixa.x"], 4, 0, 0, 0), (["cena_three.json"], 12, 0, 0, 0), (["caixa.vox"], 28, 0, 0, 0), (["ave.bbmodel"], 590, 3, 2, 1),
    (["minecraft/criatura.geo.json", "minecraft/criatura.animation.json", "minecraft/criatura.png"], 72, 6, 3, 1), (["minecraft/models/block/pedra.json", "minecraft/textures/block/pedra.png"], 12, 0, 0, 1),
    (["minecraft/models/block/porta.json", "minecraft/textures/block/pedra.png"], 10, 0, 0, 1), (["minecraft/models/block/cerca.json", "minecraft/textures/block/pedra.png"], 48, 0, 0, 1),
    (["minecraft/models/block/lanterna.json", "minecraft/textures/block/pedra.png"], 30, 0, 0, 1),
    (["minecraft/models/item/espada.json", "minecraft/textures/item/espada.png"], 132, 0, 0, 1), (["minecraft/armadura_epicfight.json", "minecraft/respirar_epicfight.json"], 2, 2, 1, 0),
]
RESUMO = "() => ({ tri: Math.round(v3d.medidas.triangulos), ossos: v3d.medidas.ossos, clipes: v3d.asset.clipes.length, tex: v3d.medidas.texturas.size, faltando: [...v3d.asset.faltando] })"


def formatos(t, b, base):
    pg = pagina(b, base)
    for arquivos, tri, ossos, clipes, tex in FORMATOS:
        r = pg.evaluate("(a) => abre(...a)", arquivos)
        d = pg.evaluate(RESUMO) if r == "ok" else {}
        t.ok(r == "ok" and (d["tri"], d["ossos"], d["clipes"], d["tex"]) == (tri, ossos, clipes, tex), arquivos[0], d or r)
        # Todos os modos de exibicao precisam desenhar sem erro.
        pg.evaluate("""() => { for (const m of ['semluz', 'argila', 'normais', 'uv', 'pesos', 'textura']) { v3d.modo(m); v3d.viewer.desenhar(); } v3d.viewer.sombreador.definirArame(true); v3d.viewer.desenhar(); v3d.viewer.sombreador.definirArame(false); v3d.ossos(false); }""")
    t.ok(pg.evaluate("v3d.modelos.length") == len(FORMATOS), "todos ficam na lista de modelos", pg.evaluate("v3d.modelos.length"))
    antes = pg.evaluate("v3d.asset.nome")
    for nome, conteudo, parte in (("quebrado.glb", "lixo", ""), ("foto.txt", "oi", "Nenhum modelo 3D"), ("ruim.json", "{", "Nenhum modelo 3D"), ("cena.max", "x", "Nenhum modelo 3D")):
        r = pg.evaluate("async ([n, c]) => { await v3d.receber([{ file: new File([c], n), caminho: n }]); return document.querySelector('#erro').innerText; }", [nome, conteudo])
        t.ok(parte in r and len(r) > 20, "erro claro para " + nome, r)
    t.ok(pg.evaluate("v3d.asset.nome") == antes, "o modelo anterior continua aberto depois de um erro")
    t.ok(not [e for e in pg.erros if "pagina:" in e], "sem erros de JavaScript", pg.erros)


def blender(t, b, base):
    pg = pagina(b, base)
    pg.evaluate("() => { pega('heroi.blend').then((f) => { window.pronto = v3d.receber(f); }); }")
    pg.click("dialog.pergunta button:has-text('Cancelar')", timeout=15000)
    pg.wait_for_timeout(400)
    t.ok(pg.evaluate("!v3d.asset && document.querySelector('#erro').hidden && document.querySelector('#carregando').hidden"), "cancelar o download nao mostra erro")
    pg.evaluate("() => { pega('heroi.blend').then((f) => { window.pronto = v3d.receber(f).then(() => { window.fim = 1; }); }); }")
    pg.click("dialog.pergunta button.principal", timeout=15000)
    pg.wait_for_function("window.fim === 1", timeout=90000)
    d = pg.evaluate(RESUMO)
    t.ok((d["tri"], d["ossos"], d["clipes"], d["tex"]) == (108, 10, 2, 1), ".blend convertido no navegador", [d, pg.evaluate("document.querySelector('#erro').innerText")])
    a = pg.evaluate("() => { v3d.player.escolher(clipe('acenar'), false); v3d.player.irPara(0.63); return onde('mao_r'); }")
    pg.evaluate("abre('heroi.glb')")
    c = pg.evaluate("() => { v3d.player.escolher(clipe('acenar'), false); v3d.player.irPara(0.63 + 1 / 30); return onde('mao_r'); }")
    t.perto(a, c, "a pose do .blend e igual a do .glb exportado pelo Blender", 0.02)
    r = pg.evaluate("async () => { await v3d.receber([{ file: new File(['lixo'], 'ruim.blend'), caminho: 'ruim.blend' }]); return document.querySelector('#erro').innerText; }")
    t.ok("não é um .blend válido" in r, "erro claro para .blend invalido", r)
    t.ok(not [e for e in pg.erros if "pagina:" in e], "sem erros de JavaScript", pg.erros)


def animacao(t, b, base):
    pg = pagina(b, base)
    ev = pg.evaluate
    ev("abre('heroi.glb')")
    # Loop
    r = ev("async () => { const p = v3d.player; p.escolher(clipe('acenar'), true); for (let i = 0; i < 70; i++) p.avancar(0.05); const v = [p.voltas, p.tocando]; p.loop = false; for (let i = 0; i < 60; i++) p.avancar(0.05); const f = [p.tocando, p.tempo, p.clipe.duracao]; p.loop = true; return [v, f]; }")
    t.ok(r[0][0] >= 3 and r[0][1], "repete ate pausar", r)
    t.ok(not r[1][0] and abs(r[1][1] - r[1][2]) < 1e-6, "sem loop, para no ultimo quadro", r)
    # Manter no lugar
    r = ev("""() => { const p = v3d.player, a = () => [0, 0.5, 1].map((t) => { p.irPara(t); return onde('quadril'); }); p.escolher(clipe('andar'), false); const solto = a(); p.ajustar({ fixar: true }); const preso = a(), osso = p.raizMovel?.no.name; p.ajustar({ fixar: false }); return { solto, preso, osso, volta: a() }; }""")
    t.ok(abs(r["solto"][2][2] - r["solto"][0][2]) > 1.8, "a caminhada desloca o modelo", r["solto"])
    t.ok(all(abs(x[2] - r["preso"][0][2]) < 1e-3 for x in r["preso"]) and r["osso"] == "raiz", "manter no lugar prende a raiz", r)
    t.ok(r["volta"] == r["solto"], "desligar devolve o deslocamento")
    # Espelhar
    r = ev("""() => { const p = v3d.player; p.escolher(clipe('acenar'), false); p.irPara(0.7); const d = onde('mao_r'), e = onde('mao_l'); p.ajustar({ espelhar: true }); const d2 = onde('mao_r'), e2 = onde('mao_l'); p.ajustar({ espelhar: false }); return [d, e, d2, e2, onde('mao_r')]; }""")
    t.perto([-r[0][0], r[0][1], r[0][2]], r[3], "espelhar leva a mao direita para a esquerda", 2e-3)
    t.perto([-r[1][0], r[1][1], r[1][2]], r[2], "espelhar leva a mao esquerda para a direita", 2e-3)
    t.ok(r[4] == r[0], "desligar o espelho devolve a pose")
    # Transicao
    r = ev("""() => { const p = v3d.player; p.transicao = 0.5; p.escolher(clipe('acenar'), true); p.irPara(0.7); p.tocando = true; const antes = onde('mao_r'); p.escolher(clipe('andar'), true); const logo = onde('mao_r'); p.avancar(0.25); const meio = onde('mao_r'); p.avancar(0.3); const fim = onde('mao_r'); p.transicao = 0; p.irPara(p.tempo); const puro = onde('mao_r'); return { antes, logo, meio, fim, puro, m: p.mistura }; }""")
    t.perto(r["logo"], r["antes"], "a transicao comeca na pose anterior", 1e-3)
    t.ok(r["fim"] == r["puro"] and r["m"] is None, "a transicao termina na animacao nova", r)
    t.ok(r["meio"] != r["logo"] and r["meio"] != r["fim"], "no meio, a pose e intermediaria")
    # Trecho e sequencia
    r = ev("""() => { const p = v3d.player; p.escolher(clipe('andar'), true); v3d.linha.definirTrecho(0.3, 0.6); const v = []; for (let i = 0; i < 80; i++) { p.avancar(0.02); v.push(p.tempo); } const s = [Math.min(...v), Math.max(...v), p.voltas]; v3d.linha.definirTrecho(null); return [...s, p.trecho]; }""")
    t.ok(r[0] >= 0.3 - 1e-6 and r[1] <= 0.6 + 1e-6 and r[2] >= 3 and r[3] is None, "repete so o trecho marcado", r)
    r = ev("""() => { const p = v3d.player; p.sequencia = [clipe('acenar'), clipe('andar')]; p.tocarSequencia(); const v = [p.clipe.nome]; for (let i = 0; i < 90; i++) { p.avancar(0.05); if (v.at(-1) !== p.clipe.nome) v.push(p.clipe.nome); } p.escolher(clipe('andar'), false); return [v, p.emSequencia]; }""")
    t.ok(r[0][:4] == ["acenar", "andar", "acenar", "andar"] and not r[1], "a sequencia toca em ordem e repete", r)
    # Pose de repouso
    r = ev("() => { const p = v3d.player; p.escolher(null, false); const a = onde('mao_r'); p.escolher(clipe('acenar'), false); p.irPara(0.7); p.escolher(null, false); return [a, onde('mao_r')]; }")
    t.ok(r[0] == r[1], "a pose de repouso volta exatamente", r)
    # Camadas do FBX
    ev("abre('heroi.fbx')")
    q = "() => { const p = v3d.player; p.escolher(clipe('andar'), false); p.irPara(0.2); return [...osso('perna_l').quaternion.toArray(), ...osso('braco_l').quaternion.toArray()].map((x) => +x.toFixed(4)); }"
    a = ev(q)
    ev("abre('heroi_camadas.fbx')")
    t.perto(ev(q), a, "FBX com duas camadas anima como o de uma", 1e-3)
    # Bbmodel: curvas, degrau, escala, Molang
    ev("abre('ave.bbmodel')")
    r = ev("""() => { const p = v3d.player, G = 180 / Math.PI, g = (n) => osso(n).rotation.z * G; p.escolher(clipe('curvas'), false); const s = []; for (const t of [0.5, 0.99, 1, 1.5]) { p.irPara(t); s.push([g('asa_l'), g('asa_r'), osso('asa_r').scale.x]); } p.escolher(clipe('voar'), false); p.irPara(0.25); s.push([osso('raiz').position.y, osso('raiz').position.z, g('asa_l')]); return s; }""")
    t.perto(r[0], [45, 0, 1.25], "bezier no meio, degrau parado, escala linear", 0.2)
    t.perto(r[1][1], 0, "degrau so muda na chave", 1e-6)
    t.perto(r[2], [90, -45, 1.5], "valores exatos nas chaves", 1e-4)
    t.perto(r[4], [2, -8, 20], "Molang com seno e tempo", 1e-3)
    # Bedrock/GeckoLib
    ev("abre('minecraft/criatura.geo.json', 'minecraft/criatura.animation.json', 'minecraft/criatura.png', 'minecraft/faisca.particle.json', 'minecraft/golpe.wav', 'minecraft/textures/particle/faisca.png')")
    r = ev("""() => { const p = v3d.player, G = 180 / Math.PI, r = (n) => osso(n).rotation.toArray().slice(0, 3).map((x) => x * G); p.escolher(clipe('parado'), false); p.irPara(0.5); const s = [r('cabeca'), osso('corpo').position.y]; v3d.asset.molang.ajustes.set('query.target_x_rotation', 20); p.aplicar(); s.push(r('cabeca')); p.escolher(clipe('andar'), false); p.irPara(0.25); s.push(r('perna_esquerda')[0]); p.irPara(0.125); s.push(r('perna_esquerda')[0]); p.escolher(clipe('ataque'), false); p.irPara(0.2499); s.push(r('braco_direito')[0]); p.irPara(0.2501 + 0.001); s.push(r('braco_direito')[0]); return s; }""")
    t.perto(r[0], [0, -10, 0], "rotacao Molang do GeckoLib", 1e-3)
    t.perto(r[2][0], -20, "variavel do jogo ajustavel", 1e-3)
    t.perto(r[3], 0, "easing passa pelo meio", 1e-3)
    t.perto(r[4], -(30 - 60 * 0.1464), "easeInOutSine", 0.02)
    t.ok(r[5] > 89 and r[6] < 61, "chave com antes e depois", r[5:])
    # Som e particula
    r = ev("""async () => { const p = v3d.player, v = []; p.addEventListener('evento', (e) => v.push(e.detail.tipo + ':' + e.detail.texto)); p.escolher(clipe('ataque'), true); for (let i = 0; i < 6; i++) p.avancar(0.05); p.pausar(); await espera(400); return { v, sons: v3d.asset.sons, ativos: v3d.viewer.efeitos.ativos.length, pulsos: v3d.viewer.efeitos.pulsos.length }; }""")
    t.ok(r["v"] == ["sound:golpe", "particle:faisca"] and r["sons"], "som e particula disparam no tempo certo", r)
    t.ok(r["ativos"] == 1 and r["pulsos"] == 0, "a particula do arquivo e desenhada", r)
    # MD3 e animacao somente com movimento
    ev("abre('heroi.md3', 'heroi.png')")
    r = ev("() => { const p = v3d.player; p.escolher(v3d.asset.clipes[0], false); p.irPara(0.1); const w = v3d.asset.clipes[0].malhas[0].morphTargetInfluences; return [w.reduce((a, b) => a + b, 0), w[0], w[1]]; }")
    t.perto(r, [1, 0.5, 0.5], "MD3 mistura os quadros vizinhos", 1e-3)
    ev("abre('heroi.glb')")
    n = ev("async () => { const n = v3d.asset.clipes.length; await abre('so_movimento.fbx'); return [n, v3d.asset.clipes.length, v3d.asset.nome]; }")
    t.ok(n[0] == 2 and n[1] == 4 and n[2] == "heroi", "FBX so com movimento entra no personagem aberto", n)
    r = ev("() => { const p = v3d.player; const f = (c) => [0.1, 0.35, 0.7].map((t) => { p.escolher(c, false); p.irPara(t); return onde('mao_r'); }); const m = v3d.asset.clipes.filter((c) => c.nome.endsWith('acenar')); return m.map(f); }")
    t.ok(all(abs(x - y) < 0.05 for a, c in zip(r[0], r[1]) for x, y in zip(a, c)), "a animacao transferida bate com a original", r)
    t.ok(not pg.erros, "sem erros", pg.erros)


def analise(t, b, base):
    pg = pagina(b, base)
    ev = pg.evaluate
    ev("abre('heroi.glb')")
    r = ev("""() => { const v = v3d.viewer, p = v3d.player; p.escolher(clipe('andar'), false); v.rastro.ativo = true; v3d.selecionarOsso(osso('quadril')); const g = v.rastro.linha.geometry.attributes.position, n = g.count; return [v.rastro.grupo.visible, n, g.getZ(n - 1) - g.getZ(0), p.tempo]; }""")
    t.ok(r[0] and r[1] > 20 and abs(abs(r[2]) - 2) < 0.02 and r[3] == 0, "rastro segue o osso pela animacao toda", r)
    r = ev("""() => { const v = v3d.viewer; v.rastro.ativo = false; v3d.atualizarRastro(); v3d.selecionarOsso(null); v.fantasmas.ativo = true; v.fantasmas.quantos = 2; v.fantasmas.montar(v3d.asset); v3d.player.irPara(0.5); v.desenhar(); const s = [v.fantasmas.grupo.visible, v.fantasmas.grupo.children.length, v3d.player.tempo]; const m = v.fantasmas.poses.map((p) => p.pares[0].c.skeleton.boneMatrices[14]); v.fantasmas.ativo = false; v.fantasmas.montar(v3d.asset); return [...s, new Set(m.map((x) => x.toFixed(3))).size, v.rastro.grupo.visible]; }""")
    t.ok(r[0] and r[1] == 4 and r[2] == 0.5 and r[3] == 4 and not r[4], "quadros-fantasma em quatro poses diferentes", r)
    # Medir clicando no modelo
    ev("abre('caixa.off')")
    ev("() => { v3d.viewer.cam.vista('frente'); v3d.viewer.cam.pular(); v3d.viewer.desenhar(); }")
    p = ev("""async () => { const T = await import('three'), v = v3d.viewer, r = v.canvas.getBoundingClientRect(); return [[0.1, 0.1, 1], [0.9, 0.1, 1]].map((q) => { const x = new T.Vector3(...q).project(v.cam.camera); return [r.left + (x.x + 1) / 2 * r.width, r.top + (1 - x.y) / 2 * r.height]; }); }""")
    ev("aba('Modelo')")
    pg.click("button:has-text('Medir distância')")
    for x, y in p:
        pg.mouse.click(x, y)
        pg.wait_for_timeout(120)
    t.perto(ev("v3d.viewer.marcacoes.medidas.map((m) => v3d.viewer.marcacoes.distancia(m))"), [0.8], "medida entre dois cliques", 0.01)
    pg.click("button:has-text('Anotar um ponto')")
    pg.mouse.click(*p[0])
    pg.wait_for_timeout(200)
    pg.keyboard.type("canto")
    pg.keyboard.press("Enter")
    t.ok(ev("v3d.viewer.marcacoes.notas[0]?.texto") == "canto", "nota escrita no modelo", ev("v3d.viewer.marcacoes.notas.length"))
    ev("v3d.viewer.usarFerramenta(null)")
    # Comparar
    ev("abre('heroi.glb')")
    r = ev("""async () => { const v = v3d.viewer, p = v3d.player; await v3d.comparar(v3d.modelos.find((m) => m.nome === 'heroi.glb')); const o = v.outro; o.escolher(o.asset.clipes.find((c) => c.nome === 'acenar')); p.escolher(clipe('acenar'), false); p.irPara(0.5); v.desenhar(); const a = onde('mao_r'), b = onde('mao_r', o.asset); const s = [o.player.tempo, a[1] - b[1], b[0] - a[0] > 1.5]; v3d.modo('argila'); s.push(o.sombreador.modo); v3d.modo('textura'); await v3d.comparar(null); s.push(v.outro, v3d.asset.nome); return s; }""")
    t.ok(abs(r[0] - 0.5) < 1e-6 and abs(r[1]) < 1e-3 and r[2] and r[3] == "argila" and r[4] is None and r[5] == "heroi", "comparacao em sincronia, ao lado e removivel", r)
    # Curvas
    r = ev("""() => { const l = v3d.linha; v3d.player.escolher(clipe('acenar'), false); v3d.selecionarOsso(osso('braco_r')); l.modo = 'curvas'; l.canal = 'rotation'; l.montar(); const c = l.curvas; const s = c && [c.no.name, c.max - c.min > 40, v3d.player.tempo]; l.modo = 'chaves'; l.montar(); const n = l.linhas.length; l.modo = ''; l.montar(); return [s, n]; }""")
    t.ok(r[0] and r[0][0] == "braco_r" and r[0][1] and r[1] >= 9, "curvas do osso escolhido e chaves por osso", r)
    # Mapas, boneco, itens
    r = ev("() => { v3d.modo('mapa:cor'); v3d.viewer.desenhar(); let m; v3d.asset.raiz.traverse((o) => { if (o.isMesh) m ??= o; }); const s = [m.material.type, !!m.material.map]; v3d.modo('textura'); return [...s, m.material.type]; }")
    t.ok(r == ["MeshBasicMaterial", True, "MeshStandardMaterial"], "ver so o mapa de cor e voltar", r)
    ev("abre('minecraft/models/item/espada.json', 'minecraft/textures/item/espada.png')")
    r = ev("""() => { const v = v3d.viewer, s = {}; for (const p of ['thirdperson_righthand', 'firstperson_righthand', 'head', 'gui', 'ground', 'fixed']) { v.posicaoItem(p); v.desenhar(); const c = v.medir(); s[p] = [...c.min.toArray(), ...c.max.toArray()].map((x) => +x.toFixed(2)).concat(!!v.boneco); } v.posicaoItem(null); s.normal = v.medir().getSize(v.centro.clone()).toArray().map((x) => +x.toFixed(2)); s.boneco = !!v.boneco; return s; }""")
    m = r["thirdperson_righthand"]
    t.ok(m[6] and 0.1 < m[0] and m[3] < 0.75 and 0.2 < m[1] and m[2] < -0.2, "item na mao direita do boneco", m)
    t.ok(r["head"][6] and r["head"][1] > 1, "item na cabeca", r["head"])
    t.ok(r["normal"] == [1, 1, 0.06] and not r["boneco"], "volta ao normal", r["normal"])
    # Placa que encara a camera
    ev("abre('ave.bbmodel')")
    r = ev("""async () => {
      const T = await import('three'), v = v3d.viewer, s = [], onde = [];
      for (const vista of ['frente', 'direita', 'cima']) {
        v.cam.vista(vista); v.cam.pular(); v.pedir(3); await espera(250);
        const c = v.cam.camera, p = v.asset.placas[0];
        onde.push(c.position.toArray().map((x) => x.toFixed(1)).join());
        for (const modo of ['lookat', 'rotate', 'lookat_y', 'rotate_y']) {
          p.modo = modo; v.desenhar(); p.m.updateWorldMatrix(true, false);
          const n = new T.Vector3(0, 0, 1).transformDirection(p.m.matrixWorld), alvo = modo.startsWith('rotate') ? new T.Vector3(0, 0, 1).applyQuaternion(c.quaternion) : c.position.clone().sub(new T.Vector3().setFromMatrixPosition(p.m.matrixWorld));
          if (modo.endsWith('_y')) { if (vista === 'cima') { s.push(Math.abs(n.y) < 1e-5 ? 1 : 0); continue; } alvo.y = 0; }
          s.push(+n.dot(alvo.normalize()).toFixed(4));
        }
      }
      v.asset.placas[0].modo = 'lookat';
      return [s, new Set(onde).size];
    }""")
    t.ok(r[1] == 3 and all(x > 0.999 for x in r[0]), "placa do Blockbench encara a camera de qualquer lado", r)
    t.ok(not pg.erros, "sem erros", pg.erros)


def exportar(t, b, base):
    pg = pagina(b, base)
    ev = pg.evaluate
    ev("abre('heroi.glb')")
    ev("() => { v3d.player.escolher(clipe('acenar'), false); v3d.player.irPara(0.4); return aba('Exportar'); }")
    def baixar(botao, espera=60000):
        with pg.expect_download(timeout=espera) as d:
            pg.click(botao)
        return d.value.suggested_filename, open(d.value.path(), "rb").read()
    nome, dados = baixar("button:has-text('Salvar GIF')")
    g = Image.open(io.BytesIO(dados))
    n = round(ev("clipe('acenar').duracao") * 20)
    t.ok(nome == "heroi_acenar.gif" and g.n_frames == n and g.width == 480 and g.info["duration"] == 50 and g.info.get("loop") == 0, "GIF com uma volta exata", [nome, g.n_frames, n, g.size, g.info.get("duration")])
    g.seek(0); q0 = g.convert("RGB").tobytes(); g.seek(n // 2)
    t.ok(q0 != g.convert("RGB").tobytes(), "os quadros do GIF mudam")
    pg.click("label:has-text('Fundo transparente (GIF)')")
    nome, dados = baixar("button:has-text('Salvar GIF')")
    g = Image.open(io.BytesIO(dados)).convert("RGBA")
    t.ok(g.getpixel((3, 3))[3] == 0 and g.getextrema()[3][1] == 255, "GIF com fundo transparente", g.getpixel((3, 3)))
    if ev("typeof MediaRecorder !== 'undefined' && (MediaRecorder.isTypeSupported('video/mp4') || MediaRecorder.isTypeSupported('video/webm'))"):
        nome, dados = baixar("button:has-text('Salvar vídeo')")
        t.ok(nome.split(".")[-1] in ("mp4", "webm") and len(dados) > 5000 and (dados[4:8] == b"ftyp" or dados[:4] == b"\x1aE\xdf\xa3"), "video gravado", [nome, len(dados)])
    for botao, vazio in (("section:has(h2:text-is('Imagem')) button:has-text('Fundo transparente')", True), ("button:has-text('Com fundo')", False)):
        nome, dados = baixar(botao)
        im = Image.open(io.BytesIO(dados)).convert("RGBA")
        t.ok((im.getpixel((2, 2))[3] == 0) == vazio and im.getextrema()[3][1] == 255, "imagem %s" % ("transparente" if vazio else "com fundo"), im.getpixel((2, 2)))
    t.ok(abs(ev("v3d.player.tempo") - 0.4) < 1e-6 and ev("v3d.viewer.canvas.width") == ev("v3d.viewer.largura"), "exportar nao mexe no que esta na tela")
    # GLB: reabre e compara poses, inclusive de animacao com Molang
    for arquivos, ossos in ((["heroi.glb"], ["mao_r", "perna_l"]), (["ave.bbmodel"], ["asa_l", "asa_r", "raiz"]), (["minecraft/criatura.geo.json", "minecraft/criatura.animation.json", "minecraft/criatura.png"], ["cabeca", "perna_esquerda", "braco_direito"]), (["heroi.iqm", "heroi.png"], ["mao_l", "cabeca"])):
        ev("(a) => abre(...a)", arquivos)
        r = ev("""async (ossos) => {
          const { gerarGlb } = await import('/VI3DW/js/exportar.js'), p = v3d.player, G = (o) => { o.updateWorldMatrix(true, false); return o.matrixWorld.elements.slice(0, 15); };
          const amostra = () => v3d.asset.clipes.map((c) => [0.07, 0.31, 0.77].flatMap((f) => { p.escolher(c, false); p.irPara(f * c.duracao); return ossos.flatMap((n) => G(osso(n))); }));
          const a = amostra(), tri = v3d.medidas.triangulos, nomes = v3d.asset.clipes.map((c) => c.nome), b = await gerarGlb(v3d.viewer, p), depois = amostra();
          await v3d.receber([{ file: new File([b], 'volta.glb'), caminho: 'volta.glb' }]);
          const c = amostra(), dif = (x, y) => Math.max(...x.flat().map((v, i) => Math.abs(v - y.flat()[i])));
          return { erro: dif(a, c), mexeu: dif(a, depois), tri: [tri, v3d.medidas.triangulos], nomes: [nomes, v3d.asset.clipes.map((x) => x.nome)], kb: Math.round(b.size / 1024), tex: v3d.medidas.texturas.size };
        }""", ossos)
        t.ok(r["erro"] < 0.02 and r["mexeu"] < 1e-6 and r["nomes"][0] == r["nomes"][1] and r["tex"] >= 1, "GLB de %s reabre igual (%d KB)" % (arquivos[0], r["kb"]), r)
    r = ev("async () => { await abre('heroi.glb'); const { relatorio } = await import('/VI3DW/js/relatorio.js'); return relatorio(v3d); }")
    t.ok("mao_r (pai: braco_r)" in r and "- acenar:" in r and "Triângulos: 108" in r, "relatorio para IA completo", r[:300])
    t.ok(not pg.erros, "sem erros", pg.erros)


def interface(t, b, base):
    pg = pagina(b, base)
    ev = pg.evaluate
    ev("abre('heroi.glb')"); ev("abre('ave.bbmodel')")
    for aba in ("Modelo", "Ossos", "Materiais", "Animação", "Câmera", "Cenário", "Exportar", "Verificação"):
        ev("(a) => aba(a)", aba)
        t.ok(ev("document.querySelector('#direita .corpo').children.length") > 0 and ev("(a) => document.querySelector('.abas [aria-selected=true]').textContent.startsWith(a)", aba), "aba " + aba)
        t.ok(ev("[...document.querySelectorAll('#direita .corpo *')].filter((e) => e.getBoundingClientRect().right > document.querySelector('#direita').getBoundingClientRect().right + 1).length") == 0, "nada vaza na aba " + aba)
    # Modelos vinculados as animacoes
    pg.click(".arquivos .nome:has-text('heroi')")
    pg.wait_for_function("v3d.asset.nome === 'heroi'")
    t.ok(ev("[...document.querySelectorAll('.animacao b')].map((e) => e.textContent)") == ["Pose de repouso", "acenar", "andar"], "cada modelo mostra as proprias animacoes")
    pg.wait_for_function("document.querySelectorAll('.arquivos img').length === 2", timeout=5000)
    t.ok(True, "miniaturas na lista")
    # Teclado
    pg.click("#cena", position={"x": 20, "y": 500})
    pg.keyboard.press("Space"); a = ev("v3d.player.tocando"); pg.keyboard.press("Space")
    t.ok(a and not ev("v3d.player.tocando"), "espaco comeca e pausa")
    pg.keyboard.press("b"); a = ev("v3d.viewer.esqueleto.grupo.visible"); pg.keyboard.press("b"); pg.keyboard.press("3")
    t.ok(a and ev("v3d.viewer.sombreador.modo") == "argila", "B mostra ossos e 3 troca o modo"); pg.keyboard.press("1")
    pg.keyboard.press("ArrowDown"); t.ok(ev("v3d.player.clipe.nome") == "andar", "seta escolhe a proxima animacao")
    # Laterais
    x = ev("document.querySelector('#direita').getBoundingClientRect().left")
    pg.mouse.move(x, 400); pg.mouse.down(); pg.mouse.move(x - 120, 400, steps=5); pg.mouse.up()
    t.perto(ev("document.querySelector('#direita').getBoundingClientRect().width"), 436, "puxar a borda aumenta o painel", 3)
    x = ev("document.querySelector('#esquerda').getBoundingClientRect().right")
    pg.mouse.move(x, 400); pg.mouse.down(); pg.mouse.move(10, 400, steps=5); pg.mouse.up()
    t.perto(ev("document.querySelector('#esquerda').getBoundingClientRect().width"), 230, "o painel tem largura minima", 1)
    pg.dblclick("#divisa-esq"); t.perto(ev("document.querySelector('#esquerda').getBoundingClientRect().width"), 264, "duplo clique volta ao padrao", 1)
    pg.focus("#divisa-dir"); pg.keyboard.press("ArrowRight"); t.perto(ev("document.querySelector('#direita').getBoundingClientRect().width"), 420, "setas ajustam a largura", 3)
    # Tela cheia
    ev("() => { v3d.player.escolher(clipe('andar'), true); }")
    pg.click("#b-tela"); pg.wait_for_timeout(500)
    a = ev("[document.body.classList.contains('tela-cheia'), v3d.player.tocando, v3d.player.clipe.nome, !!document.fullscreenElement, v3d.viewer.largura === innerWidth, getComputedStyle(document.querySelector('#barra')).display]")
    t.ok(a[0] and a[1] and a[2] == "andar" and a[4] and a[5] == "none", "tela cheia so com o modelo, sem parar a animacao", a)
    pg.keyboard.press("t"); pg.wait_for_timeout(500)
    t.ok(not ev("document.body.classList.contains('tela-cheia')") and ev("v3d.player.tocando"), "sai da tela cheia tocando")
    # Lembrar modelos
    ev("() => { v3d.player.pausar(); v3d.viewer.marcacoes.notas.push({ texto: 'lembrete', ancora: { no: osso('cabeca'), local: osso('cabeca').position.clone() } }); v3d.lembrar(); }")
    pg.wait_for_timeout(1500)
    pg.reload(); pg.wait_for_function("!!window.VI3DW"); pg.wait_for_selector("#reabrir:not([hidden])", timeout=5000)
    t.ok("2 modelos" in pg.inner_text("#reabrir"), "oferece reabrir", pg.inner_text("#reabrir"))
    t.perto(ev("document.querySelector('#direita') ? parseFloat(getComputedStyle(document.body).getPropertyValue('--dir')) : 0"), 420, "lembra a largura do painel", 3)
    pg.click("#reabrir button:has-text('Reabrir')"); pg.wait_for_function("v3d.asset && v3d.modelos.length === 2 && document.querySelector('#carregando').hidden", timeout=15000)
    pg.evaluate("() => v3d.abrirItem(v3d.modelos.find((m) => m.nome === 'heroi.glb'))")
    t.ok(ev("v3d.viewer.marcacoes.notas.map((n) => n.texto)") == ["lembrete"], "reabre com as notas")
    # Tirar da lista ate voltar ao inicio
    for _ in range(2):
        pg.click(".arquivos [aria-current] .mais:last-child"); pg.wait_for_timeout(700)
    t.ok(ev("document.body.classList.contains('vazio') && !v3d.asset"), "tirar o ultimo modelo volta ao inicio")
    pg.wait_for_timeout(400); pg.reload(); pg.wait_for_function("!!window.VI3DW"); pg.wait_for_timeout(400)
    t.ok(ev("document.querySelector('#reabrir').hidden"), "modelos retirados nao voltam")
    # Sobre
    pg.click("#b-sobre"); t.ok("GPL 3.0" in pg.inner_text("#d-sobre") and "1." in pg.inner_text("#d-sobre"), "janela Sobre"); pg.click("#d-sobre button:has-text('Fechar')")
    pg.click("[data-abrir=exemplo]"); pg.wait_for_function("v3d.asset?.nome === 'RobotExpressive'", timeout=15000)
    t.ok(ev("v3d.asset.clipes.length") == 14, "exemplo abre")
    t.ok(not pg.erros, "sem erros", pg.erros)


def painel(t, b, base):
    """Usa os controles como uma pessoa: clicando, puxando e digitando."""
    pg = pagina(b, base)
    ev = pg.evaluate
    ev("abre('heroi.glb')")
    botao = lambda x: "#direita button:has-text('%s')" % x
    linha = ev("(() => { const r = document.querySelector('#linha canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
    tempo = lambda f: (linha[0] + 14 + f * (linha[2] - 28), linha[1] + 12)
    # Linha do tempo
    pg.click(".animacao:has-text('andar')"); t.ok(ev("v3d.player.tocando"), "clicar na animacao comeca a tocar")
    pg.click("#linha .tocar"); t.ok(not ev("v3d.player.tocando"), "botao pausa")
    pg.mouse.click(*tempo(0.5)); t.perto(ev("v3d.player.tempo / v3d.player.clipe.duracao"), 0.5, "clicar na linha do tempo leva ao instante", 0.02)
    x, y = tempo(0.5); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(*tempo(0.25), steps=6); pg.mouse.up()
    t.perto(ev("v3d.player.tempo / v3d.player.clipe.duracao"), 0.25, "arrastar move o instante", 0.02)
    q = ev("Math.round(v3d.player.tempo * v3d.linha.fps)"); pg.click("#linha [aria-label='Próximo quadro']")
    t.ok(ev("Math.round(v3d.player.tempo * v3d.linha.fps)") == q + 1, "proximo quadro"); pg.click("#linha [aria-label='Quadro anterior']")
    t.ok(ev("Math.round(v3d.player.tempo * v3d.linha.fps)") == q, "quadro anterior")
    pg.keyboard.down("Shift"); pg.mouse.move(*tempo(0.3)); pg.mouse.down(); pg.mouse.move(*tempo(0.7), steps=6); pg.mouse.up(); pg.keyboard.up("Shift")
    t.perto(ev("v3d.player.trecho.map((x) => x / v3d.player.clipe.duracao)"), [0.3, 0.7], "Shift e arrastar marca o trecho", 0.03)
    ev("aba('Animação')"); pg.click(botao("Limpar")); t.ok(ev("v3d.player.trecho") is None, "limpar o trecho")
    pg.mouse.click(*tempo(0.2)); pg.click(botao("Começa aqui")); pg.mouse.click(*tempo(0.6)); pg.click(botao("Termina aqui"))
    t.perto(ev("v3d.player.trecho.map((x) => x / v3d.player.clipe.duracao)"), [0.2, 0.6], "Comeca aqui e Termina aqui", 0.03); pg.click(botao("Limpar"))
    pg.click("#linha .velocidade button:has-text('0,5×')"); t.ok(ev("v3d.player.velocidade") == 0.5, "velocidade", ev("v3d.player.velocidade")); pg.click("#linha .velocidade button:text-is('1×')")
    pg.click("#linha button:has-text('Loop')"); a = ev("v3d.player.loop"); pg.click("#linha button:has-text('Loop')"); t.ok(not a and ev("v3d.player.loop"), "botao de loop")
    for m in ("Chaves por osso", "Curvas"):
        pg.click("#linha button:has-text('%s')" % m); a = ev("[v3d.linha.modo, document.querySelector('#linha canvas').getBoundingClientRect().height]"); pg.click("#linha button:has-text('%s')" % m)
        t.ok(a[0] and a[1] > 90 and not ev("v3d.linha.modo"), "abre e fecha " + m, a)
    # Aba Animacao
    pg.click("label:has-text('Manter no lugar')"); t.ok(ev("v3d.player.fixar"), "marcar Manter no lugar"); pg.select_option("label:has-text('Osso que se desloca') select", label="quadril"); t.ok(ev("v3d.player.ossoFixo?.name") == "quadril", "escolher o osso que se desloca"); pg.click("label:has-text('Manter no lugar')")
    pg.click("label:has-text('Espelhar')"); a = ev("v3d.player.espelhar"); pg.click("label:has-text('Espelhar')"); t.ok(a and not ev("v3d.player.espelhar"), "marcar Espelhar")
    pg.locator("label:has-text('Transição suave') input").fill("0.4"); t.perto(ev("v3d.player.transicao"), 0.4, "deslizar a transicao"); pg.locator("label:has-text('Transição suave') input").fill("0")
    pg.click(botao("Adicionar a atual")); pg.click(".animacao:has-text('acenar')"); pg.click(botao("Adicionar a atual")); pg.click(botao("Tocar sequência"))
    t.ok(ev("[v3d.player.emSequencia, v3d.player.clipe.nome, v3d.player.sequencia.length]") == [True, "andar", 2], "montar e tocar a sequencia"); pg.click("#linha .tocar")
    pg.click("label:has-text('Quadros-fantasma')"); pg.wait_for_timeout(150); a = ev("v3d.viewer.fantasmas.grupo.children.length"); pg.click("label:has-text('Quadros-fantasma')"); t.ok(a >= 2, "marcar Quadros-fantasma", a)
    pg.click("label:has-text('Rastro')"); ev("v3d.selecionarOsso(osso('mao_l'))"); pg.wait_for_timeout(200); t.ok(ev("v3d.viewer.rastro.grupo.visible"), "marcar Rastro"); pg.click("label:has-text('Rastro')")
    # Ossos
    ev("aba('Ossos')"); pg.fill("input[aria-label='Buscar osso']", "perna"); t.ok(ev("document.querySelectorAll('.osso').length") == 2, "buscar osso", ev("document.querySelectorAll('.osso').length")); pg.click(".osso:has-text('perna_l') .nome")
    t.ok(ev("v3d.viewer.esqueleto.selecionado?.name") == "perna_l", "selecionar osso na lista"); pg.click(botao("Aproximar")); pg.click(botao("Seguir com a câmera")); t.ok(ev("v3d.viewer.cam.seguir?.name") == "perna_l", "seguir com a camera"); pg.click(botao("Ver pesos")); t.ok(ev("v3d.viewer.sombreador.modo") == "pesos", "ver pesos do osso"); ev("() => { v3d.modo('textura'); v3d.selecionarOsso(null); }")
    # Camera e cenario
    ev("aba('Câmera')"); pos = []
    for v in ("Frente", "Costas", "Esquerda", "Direita", "Cima", "Baixo"):
        pg.click(botao(v)); pg.wait_for_timeout(60); ev("v3d.viewer.cam.pular()"); pg.wait_for_timeout(60); pos.append(ev("v3d.viewer.cam.camera.position.toArray().map((x) => Math.round(x)).join()"))
    t.ok(len(set(pos)) == 6, "seis vistas diferentes", pos)
    pg.click("label:has-text('Sem perspectiva')"); t.ok(ev("!!v3d.viewer.cam.camera.isOrthographicCamera"), "sem perspectiva"); pg.click("label:has-text('Sem perspectiva')"); pg.click(botao("Enquadrar modelo"))
    ev("aba('Cenário')"); pg.click("label:has-text('Sombras')"); pg.click("label:has-text('Grade no chão')"); a = ev("v3d.viewer.grade.visible"); pg.click("label:has-text('Grade no chão')"); pg.click("label:has-text('Sombras')"); t.ok(not a and ev("v3d.viewer.grade.visible"), "ligar e desligar a grade")
    t.ok(pg.locator("label:has-text('Boneco')").count() == 0, "boneco so aparece para modelos em blocos")
    # Modelo: formas, malhas e comparar
    ev("aba('Modelo')"); pg.locator("label:has-text('cabecao') input").fill("0"); a = ev("(() => { let v; v3d.asset.raiz.traverse((o) => { if (o.morphTargetInfluences) v = o.morphTargetInfluences[0]; }); return v; })()"); t.ok(a == 0, "deslizar a forma", a)
    ev("abre('ave.bbmodel')"); ev("aba('Cenário')")
    pg.click("label:has-text('Boneco')"); a = ev("!!v3d.viewer.boneco"); pg.click("label:has-text('Boneco')"); t.ok(a and not ev("!!v3d.viewer.boneco"), "boneco de escala")
    ev("aba('Modelo')")
    pg.click(".olho"); t.ok(ev("(() => { let v = 0; v3d.asset.raiz.traverse((o) => { if (o.isMesh && !o.visible) v++; }); return v; })()") == 1, "esconder malha"); pg.click(botao("Mostrar todas")); t.ok(ev("(() => { let v = 0; v3d.asset.raiz.traverse((o) => { if (o.isMesh && !o.visible) v++; }); return v; })()") == 0, "mostrar todas")
    pg.select_option("select[aria-label='Modelo para comparar']", label="heroi.glb"); pg.wait_for_function("!!v3d.viewer.outro", timeout=10000); pg.select_option("select[aria-label='Animação do segundo modelo']", label="andar")
    t.ok(ev("v3d.viewer.outro.player.clipe.nome") == "andar", "comparar pela lista"); pg.select_option("select[aria-label='Modelo para comparar']", index=0); pg.wait_for_function("!v3d.viewer.outro", timeout=5000)
    # Texturas: trocar por outra da pasta e soltar uma imagem sobre o modelo
    ev("abre('minecraft/criatura.geo.json', 'minecraft/criatura.animation.json', 'minecraft/criatura.png', 'minecraft/criatura_neve.png')"); ev("aba('Materiais')")
    mapa = "(() => { let v; v3d.asset.raiz.traverse((o) => { if (o.isMesh) v ??= o.material.map?.name; }); return v; })()"
    t.ok(ev(mapa) == "criatura.png", "textura com o nome do modelo entra sozinha", ev(mapa)); pg.click("section:has(h2:text-is('Texturas da pasta')) button:has-text('criatura_neve.png')"); pg.wait_for_timeout(300); t.ok(ev(mapa) == "criatura_neve.png", "trocar a textura com um clique", ev(mapa))
    ev("abre('heroi.png')"); pg.wait_for_timeout(200); t.ok(ev(mapa) == "heroi.png", "soltar uma imagem aplica no modelo", ev(mapa))
    pg.click(".mapa"); pg.wait_for_timeout(150); t.ok(ev("[...document.querySelectorAll('dialog')].some((d) => d.open)"), "abre a textura ampliada"); ev("[...document.querySelectorAll('dialog')].forEach((d) => d.open && d.close())")
    # Variaveis do jogo
    ev("aba('Modelo')"); pg.locator("label:has-text('target_x_rotation') input[type=range]").fill("30"); t.ok(ev("v3d.asset.molang.ajustes.get('query.target_x_rotation')") == 30, "variavel do jogo pelo painel")
    # Apagar a copia guardada
    pg.wait_for_timeout(1500); pg.click("#b-sobre"); pg.click("#d-sobre button:has-text('Apagar a cópia guardada')"); pg.wait_for_timeout(400); pg.reload(); pg.wait_for_function("!!window.VI3DW"); pg.wait_for_timeout(500)
    t.ok(ev("document.querySelector('#reabrir').hidden"), "apagar a copia guardada")
    t.ok(not pg.erros, "sem erros", pg.erros)


def celular(t, b, base):
    pg = pagina(b, base, tela=(390, 800), has_touch=True, device_scale_factor=2)
    ev = pg.evaluate
    t.ok(ev("document.documentElement.scrollWidth <= innerWidth"), "inicio cabe na largura")
    ev("abre('ave.bbmodel')"); pg.wait_for_timeout(300)
    t.ok(ev("document.documentElement.scrollWidth <= innerWidth"), "nada passa da largura", ev("document.documentElement.scrollWidth"))
    t.ok(ev("document.querySelector('#topo').getBoundingClientRect().height") < 60, "topo em uma linha so", ev("document.querySelector('#topo').getBoundingClientRect().height"))
    ev("() => document.querySelector('#direita').scrollIntoView()"); pg.wait_for_timeout(200)
    t.ok(ev("scrollY") > 300 and ev("document.querySelector('.abas').getBoundingClientRect().top") < 700, "a pagina rola ate os paineis", ev("scrollY"))
    pg.click(".abas button:has-text('Ossos')"); t.ok(ev("document.querySelectorAll('.osso').length") >= 3, "aba Ossos funciona no celular")
    ev("scrollTo(0, 0)")
    a = ev("[document.querySelector('#barra').getBoundingClientRect().height, document.querySelector('.modos-celular').getBoundingClientRect().width > 0, getComputedStyle(document.querySelector('#barra .grupo')).display]")
    t.ok(a[0] < 50 and a[1] and a[2] == "none", "barra compacta", a)
    pg.select_option(".modos-celular", index=2); t.ok(ev("v3d.viewer.sombreador.modo") == "argila", "modo pelo seletor")
    m = ev("Math.min(...[...document.querySelectorAll('.mais')].filter((e) => e.offsetParent).map((e) => Math.min(e.offsetWidth, e.offsetHeight)))")
    t.ok(m >= 32, "botoes grandes o bastante para o dedo", m)
    t.ok(not pg.erros, "sem erros", pg.erros)


def ligacoes(t, b, base):
    u = base + "/modelos/"
    pg = pagina(b, base, "?modelo=%sheroi.glb&animacao=andar" % u)
    pg.wait_for_function("v3d.asset?.nome === 'heroi'", timeout=15000); pg.wait_for_timeout(200)
    t.ok(pg.evaluate("[v3d.player.clipe.nome, v3d.player.tocando]") == ["andar", True], "link abre o modelo ja tocando")
    pg = pagina(b, base, "?limpo=1&modelo=%sminecraft/criatura.geo.json&modelo=%sminecraft/criatura.png&modelo=%sminecraft/criatura.animation.json" % (u, u, u))
    pg.wait_for_function("v3d.asset?.nome === 'criatura'", timeout=15000)
    r = pg.evaluate("[getComputedStyle(document.querySelector('#topo')).display, v3d.viewer.largura === innerWidth, v3d.asset.clipes.length, v3d.medidas.texturas.size]")
    t.ok(r == ["none", True, 3, 1], "modo para incorporar mostra so o modelo", r)
    pg = pagina(b, base, "?modelo=%snao-existe.glb" % u)
    pg.wait_for_selector("#erro:not([hidden])", timeout=10000)
    t.ok("404" in pg.inner_text("#erro"), "endereco errado explica o problema", pg.inner_text("#erro"))
    # Comandos e WebMCP
    antes = "window.toolManager = { l: [], registerTool(x) { this.l.push(x); return Promise.resolve(); } };"
    pg = pagina(b, base, antes=antes)
    ev = pg.evaluate
    ev("abre('heroi.glb')")
    r = ev("""async () => { const f = Object.fromEntries(toolManager.l.map((x) => [x.name, x])), c = (n, a) => f['vi3dw_' + n].execute(a, {}); const s = [Object.keys(f).length]; s.push((await c('play_animation', { name: 'acenar' })).result.animacao); s.push((await c('seek', { seconds: 0.5 })).result.instante); s.push((await c('describe_model')).result.ossos.length); const i = await c('screenshot', { width: 200 }); s.push(i.mimeType, i.base64.slice(0, 8)); let e = ''; try { await c('play_animation', { name: 'x' }); } catch (z) { e = z.message; } s.push(e); s.push(toolManager.l.every((x) => x.naturalLanguageProperties.description && x.naturalLanguageProperties.inputSchema && x.naturalLanguageProperties.outputSchema)); return s; }""")
    t.ok(r == [10, "acenar", 0.5, 10, "image/png", "iVBORw0K", "Animação não encontrada: x", True], "WebMCP registra e executa as ferramentas", r)
    r = ev("() => { VI3DW.camera('cima'); VI3DW.modo('uv'); VI3DW.ossos(true); const e = VI3DW.estado(); return [e.modo, e.ossosVisiveis, VI3DW.verificar().length > 0, VI3DW.listarAnimacoes().length, Object.isFrozen(VI3DW)]; }")
    t.ok(r == ["uv", True, True, 2, True], "comandos da pagina", r)
    # Versao nova
    c = b.new_context(locale="pt-BR")
    c.route("**/versao.json*", lambda r: r.fulfill(json={"versao": "99.0.0"}))
    pg = pagina(b, base, contexto=c)
    pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pg.wait_for_selector("#nova-versao", timeout=5000)
    t.ok("versão nova" in pg.inner_text("#nova-versao"), "avisa quando ha versao nova")
    # Parte do site nao baixou
    c = b.new_context(locale="pt-BR"); c.route("**/js/viewer.js", lambda r: r.abort()); pg = c.new_page()
    pg.goto(base + "/VI3DW/"); pg.wait_for_function("document.querySelector('#inicio h1').textContent.includes('completo')", timeout=8000)
    t.ok("recarregue a página" in pg.inner_text("#inicio"), "queda de internet no carregamento e explicada")
    # Sem WebGL
    c = b.new_context(locale="pt-BR"); pg = c.new_page()
    pg.add_init_script("HTMLCanvasElement.prototype.getContext = () => null;")
    pg.goto(base + "/VI3DW/"); pg.wait_for_timeout(1200)
    t.ok("não mostra 3D" in pg.inner_text("#inicio"), "sem WebGL, explica o que fazer", pg.inner_text("#inicio")[:80])


def ingles(t, b, base):
    pg = pagina(b, base, idioma="en-US")
    ev = pg.evaluate
    t.ok("Drop a model here" in pg.inner_text("#inicio") and ev("document.documentElement.lang") == "en-US", "comeca em ingles para quem nao usa portugues", pg.inner_text("#inicio")[:60])
    for arquivos in (["heroi.glb"], ["ave.bbmodel"], ["minecraft/criatura.geo.json", "minecraft/criatura.animation.json"], ["minecraft/models/item/espada.json", "minecraft/textures/item/espada.png"], ["heroi.md3"], ["heroi.stl"], ["minecraft/armadura_epicfight.json"]):
        ev("(a) => abre(...a)", arquivos)
        ev("""async () => { v3d.player.ajustar({ fixar: true }); v3d.player.trecho = null; v3d.viewer.rastro.ativo = v3d.viewer.fantasmas.ativo = true; for (const f of ['medir', 'anotar', null]) { v3d.viewer.usarFerramenta(f); v3d.direita?.montar?.(); await aba('Mod'); } for (const b of [...document.querySelectorAll('.abas button')]) { b.click(); await espera(20); document.querySelector('#direita summary')?.click(); } let o = null; v3d.asset.raiz.traverse((x) => { if (x.isBone) o ??= x; }); if (o) { v3d.ossos(true); v3d.selecionarOsso(o); for (const b of [...document.querySelectorAll('.abas button')]) { b.click(); await espera(20); } } for (const m of ['chaves', 'curvas', '']) { v3d.linha.modo = m; v3d.linha.montar(); } v3d.player.ajustar({ fixar: false }); v3d.viewer.rastro.ativo = v3d.viewer.fantasmas.ativo = false; }""")
    ev("abre('heroi.glb')"); quadro = pg.inner_text('#linha'); resumo = ev("aba('Model').then(() => document.querySelector('#direita').innerText)")
    t.ok(', frame ' in quadro and 'quadro' not in quadro, 'tempo da animacao em ingles', quadro[:80])
    t.ok(re.search(r'File\s+29 KB', resumo), 'tamanho do arquivo com a unidade', resumo[:300])
    for bt, fechar in (("#b-ajuda", "#d-ajuda"), ("#b-sobre", "#d-sobre")):
        pg.click(bt); pg.wait_for_timeout(100); ev("(d) => document.querySelector(d).close()", fechar)
    ev("async () => { await v3d.receber([{ file: new File(['x'], 'a.txt'), caminho: 'a.txt' }]); await v3d.receber([{ file: new File(['x'], 'a.glb'), caminho: 'a.glb' }]); }")
    ev("async () => { await abre('heroi.glb'); v3d.viewer.marcacoes.notas.push({ texto: '', ancora: { no: osso('cabeca'), local: osso('cabeca').position.clone() } }); }")
    r = ev("async () => (await import('/VI3DW/js/relatorio.js')).relatorio(v3d)")
    t.ok("## Bones (10)" in r and "- mao_r (parent: braco_r): position" in r and "- Triangles: 108;" in r and "- File: heroi.glb" in r and not [c for c in "ãõçéê" if c in r], "relatorio em ingles", r)
    faltas = ev("async () => [...(await import('/VI3DW/js/idioma.js')).faltas]")
    t.ok(not faltas, "todos os textos tem traducao", faltas)
    resto = ev("[...document.querySelectorAll('body *')].flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data)).filter((x) => /[ãõçáéíóúâêô]/i.test(x))")
    t.ok(not [x for x in resto if "Português" not in x], "nenhum texto em portugues na tela", resto)
    pg.click("#b-sobre"); pg.click("#d-sobre button:has-text('Português')"); pg.wait_for_function("!!window.VI3DW && document.documentElement.lang === 'pt-BR'", timeout=10000)
    t.ok("Solte um modelo aqui" in pg.inner_text("#inicio"), "troca para portugues e lembra")


def paginas(t, b, base):
    """Paginas de ajuda: textos em dia, sem link quebrado, legiveis no celular e com exemplo que abre."""
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "ferramentas", "paginas", "gerar.py"), "--conferir"], capture_output=True, text=True, encoding="utf-8")
    t.ok(r.returncode == 0, "paginas e mapa iguais aos textos", r.stdout + r.stderr)
    site = "https://joaopmoreno.github.io/VI3DW/"
    with open(os.path.join(RAIZ, "web", "sitemap.xml"), encoding="utf-8") as f:
        urls = re.findall(r"<loc>([^<]+)</loc>", f.read())
    t.ok(len(urls) == 13 and all(u.startswith(site) for u in urls), "mapa com a pagina inicial e 12 paginas", urls)
    c = b.new_context(viewport={"width": 1280, "height": 800})
    pg, ruins, vistos, links, exemplos = c.new_page(), [], {"title": set(), "desc": set()}, set(), set()
    pg.on("response", lambda r: r.status >= 400 and ruins.append("%d %s" % (r.status, r.url)))
    pg.on("pageerror", lambda e: ruins.append(str(e)))
    LER = """() => ({ lang: document.documentElement.lang, title: document.title, desc: document.querySelector('meta[name=description]').content, canon: document.querySelector('link[rel=canonical]').href,
      alt: Object.fromEntries([...document.querySelectorAll('link[hreflang][rel=alternate]')].map((l) => [l.hreflang, l.href])), h1: document.querySelectorAll('h1').length, h2: document.querySelectorAll('h2').length,
      palavras: document.querySelector('main').innerText.split(/\\s+/).length, img: [...document.images].every((i) => i.complete && i.naturalWidth > 0 && i.hasAttribute('alt')), largo: document.documentElement.scrollWidth > innerWidth,
      links: [...document.querySelectorAll('a')].map((a) => a.href), exemplo: document.querySelector('.tela').href, chaves: /[{}]/.test(document.querySelector('main').innerText) })"""
    for u in urls[1:]:
        caminho = u[len(site):]
        pg.set_viewport_size({"width": 1280, "height": 800})
        pg.goto(base + "/VI3DW/" + caminho, wait_until="load")
        d = pg.evaluate(LER)
        pg.set_viewport_size({"width": 360, "height": 740})
        estreito = pg.evaluate("document.documentElement.scrollWidth > innerWidth")
        idioma = "en" if caminho.startswith("en/") else "pt-BR"
        certo = d["lang"] == idioma and d["canon"] == u and d["alt"].get(idioma) == u and d["alt"]["x-default"] == d["alt"]["en"] and set(d["alt"].values()) <= set(urls)
        t.ok(certo and d["h1"] == 1 and d["h2"] >= 5 and d["img"] and not d["chaves"], caminho + ": idioma, enderecos e estrutura", d)
        t.ok(20 <= len(d["title"]) <= 65 and 100 <= len(d["desc"]) <= 165 and d["palavras"] > 230, caminho + ": titulo, descricao e texto", [len(d["title"]), len(d["desc"]), d["palavras"]])
        t.ok(not d["largo"] and not estreito, caminho + ": cabe no computador e no celular")
        vistos["title"].add(d["title"]); vistos["desc"].add(d["desc"]); links |= set(d["links"]); exemplos.add(d["exemplo"])
    t.ok(len(vistos["title"]) == len(vistos["desc"]) == 12, "nenhum titulo ou descricao repetido")
    internos = {x.split("?")[0].split("#")[0] for x in links if x.startswith(base)}
    quebrados = [x for x in internos if c.request.get(x).status != 200]
    t.ok(not quebrados and not ruins, "nenhum link quebrado", quebrados + ruins)
    c.close()
    # Cada exemplo abre no visualizador, na animacao anunciada. O .blend tem o proprio grupo de testes.
    for x in sorted(e for e in exemplos if "idioma=pt" in e and ".blend" not in e):
        pg = pagina(b, base, x.split("/VI3DW/")[1])
        pg.wait_for_function("v3d.asset && v3d.player.clipe", timeout=20000); pg.wait_for_timeout(200)
        d = pg.evaluate("[v3d.player.clipe.nome.split('|').pop(), v3d.player.tocando, v3d.problemas.filter((p) => p.nivel === 'erro').length, v3d.medidas.ossos, document.querySelector('#erro').innerText]")
        t.ok(d == [unquote(x.split("animacao=")[1]).split("|")[-1], True, 0, 43 if "Robot" in x else 16, ""] and not pg.erros, "exemplo " + x.split("modelo=exemplos/")[1].split("&")[0], [d, pg.erros])
        pg.context.close()
    # O mesmo dragao nos tres formatos precisa dar a mesma pose. No FBX a frente e +Z e a unidade e o centimetro.
    poses = {}
    pg = pagina(b, base)
    for nome, arquivos in (("bbmodel", ["dragao.bbmodel"]), ("geckolib", ["dragao.geo.json", "dragao.animation.json", "dragao.png"]), ("fbx", ["dragao.fbx"])):
        pg.evaluate("(l) => v3d.abrirEnderecos(l)", ["exemplos/" + a for a in arquivos])
        k = 0.01 if nome == "fbx" else 1
        lado = -k if nome == "fbx" else 1
        poses[nome] = [round(v * f, 4) for a, s in (("voar", 0.25), ("rugir", 0.9), ("andar", 0.0)) for o in ("mandibula", "asa_ponta_direita", "cauda3")
                       for v, f in zip(pg.evaluate("([a, s, o]) => { v3d.player.escolher(clipe(a), false); v3d.player.irPara(s); return onde(o); }", [a, s, o]), (lado, k, lado))]
    t.perto(poses["bbmodel"], poses["geckolib"], "dragao: .bbmodel e GeckoLib na mesma pose", 0.001)
    t.perto(poses["bbmodel"], poses["fbx"], "dragao: .bbmodel e .fbx na mesma pose", 0.07)
    pg.click("#b-sobre"); href = pg.get_attribute("#d-sobre a:has-text('Como abrir cada formato')", "href")
    t.ok(href.endswith("/VI3DW/visualizador-3d-online/"), "link na janela Sobre", href)


GRUPOS = {f.__name__: f for f in (formatos, blender, animacao, analise, exportar, interface, painel, celular, ligacoes, ingles, paginas)}
if __name__ == "__main__":
    sys.exit(rodar(GRUPOS))
