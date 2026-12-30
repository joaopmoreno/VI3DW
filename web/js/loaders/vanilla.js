// Modelos-base do Minecraft que os mods herdam. São só as formas; as texturas vêm sempre do arquivo do usuário.
const LADOS = ['north', 'south', 'west', 'east'];
const cubo = (from, to, t) => ({ from, to, faces: Object.fromEntries([['up', t.up], ['down', t.down], ...LADOS.map((l) => [l, t[l] ?? t.lado])].map(([f, x]) => [f, { texture: x }])) });
const T = { up: '#up', down: '#down', north: '#north', south: '#south', east: '#east', west: '#west' };
const P = { up: '#top', down: '#bottom', lado: '#side' };
const plano = (from, to, eixos, angulo) => ({ from, to, ...(angulo ? { rotation: { origin: [8, 8, 8], axis: 'y', angle: 45, rescale: true } } : {}), faces: Object.fromEntries(eixos.map((f) => [f, { uv: [0, 0, 16, 16], texture: angulo ? '#cross' : '#crop' }])) });
const cruz = { elements: [plano([0.8, 0, 8], [15.2, 16, 8], ['north', 'south'], true), plano([8, 0, 0.8], [8, 16, 15.2], ['west', 'east'], true)] };
const inteiro = [[0, 0, 0], [16, 16, 16]];
const base = cubo([0, 0, 0], [16, 8, 16], P);

export const VANILLA = {
  'block/cube': { elements: [cubo(...inteiro, T)] },
  'block/cube_all': { elements: [cubo(...inteiro, T)], textures: Object.fromEntries(Object.keys(T).map((k) => [k, '#all'])) },
  'block/cube_column': { elements: [cubo(...inteiro, { up: '#end', down: '#end', lado: '#side' })] },
  'block/cube_top': { elements: [cubo(...inteiro, { up: '#top', down: '#side', lado: '#side' })] },
  'block/cube_bottom_top': { elements: [cubo(...inteiro, P)] },
  'block/orientable': { elements: [cubo(...inteiro, { up: '#top', down: '#top', lado: '#side', north: '#front' })] },
  'block/orientable_with_bottom': { elements: [cubo(...inteiro, { up: '#top', down: '#bottom', lado: '#side', north: '#front' })] },
  'block/cross': cruz,
  'block/crop': { elements: [plano([4, -1, 0], [4, 15, 16], ['west', 'east']), plano([12, -1, 0], [12, 15, 16], ['west', 'east']), plano([0, -1, 4], [16, 15, 4], ['north', 'south']), plano([0, -1, 12], [16, 15, 12], ['north', 'south'])] },
  'block/slab': { elements: [base] },
  'block/slab_top': { elements: [cubo([0, 8, 0], [16, 16, 16], P)] },
  'block/stairs': { elements: [base, cubo([8, 8, 0], [16, 16, 16], P)] },
  'block/inner_stairs': { elements: [base, cubo([8, 8, 0], [16, 16, 16], P), cubo([0, 8, 8], [8, 16, 16], P)] },
  'block/outer_stairs': { elements: [base, cubo([8, 8, 8], [16, 16, 16], P)] },
  'block/carpet': { elements: [cubo([0, 0, 0], [16, 1, 16], { up: '#wool', down: '#wool', lado: '#wool' })] },
  'block/fence_post': { elements: [cubo([6, 0, 6], [10, 16, 10], { up: '#texture', down: '#texture', lado: '#texture' })] },
};
// Portas: uma folha de 3 pixels. As versões "aberta" e "direita" têm a mesma forma; o jogo só gira o modelo e espelha a textura.
const folha = (t, espelha) => ({ elements: [{ from: [0, 0, 0], to: [3, 16, 16], faces: {
  ...(t === '#top' ? { up: { uv: [13, 0, 16, 16], texture: '#bottom' } } : { down: { uv: [13, 0, 16, 16], texture: '#bottom' } }),
  north: { uv: [3, 0, 0, 16], texture: t }, south: { uv: [0, 0, 3, 16], texture: t },
  west: { uv: espelha ? [16, 0, 0, 16] : [0, 0, 16, 16], texture: t }, east: { uv: espelha ? [0, 0, 16, 16] : [16, 0, 0, 16], texture: t } } }] });
for (const lado of ['left', 'right']) for (const aberta of ['', '_open']) {
  const e = (lado === 'right') !== (aberta !== '');
  VANILLA[`block/door_bottom_${lado}${aberta}`] = folha('#bottom', e);
  VANILLA[`block/door_top_${lado}${aberta}`] = folha('#top', e);
}
const todo = (from, to, t = '#texture') => cubo(from, to, { up: t, down: t, lado: t });
VANILLA['block/fence_side'] = { elements: [todo([7, 12, 0], [9, 15, 9]), todo([7, 6, 0], [9, 9, 9])] };
VANILLA['block/fence_inventory'] = { elements: [todo([6, 0, 0], [10, 16, 4]), todo([6, 0, 12], [10, 16, 16]), todo([7, 13, -2], [9, 15, 18]), todo([7, 5, -2], [9, 7, 18])] };
VANILLA['block/template_fence_gate'] = { elements: [todo([0, 5, 7], [2, 16, 9]), todo([14, 5, 7], [16, 16, 9]), todo([6, 6, 7], [8, 15, 9]), todo([8, 6, 7], [10, 15, 9]),
  todo([2, 6, 7], [6, 9, 9]), todo([2, 12, 7], [6, 15, 9]), todo([10, 6, 7], [14, 9, 9]), todo([10, 12, 7], [14, 15, 9])] };
VANILLA['block/template_wall_post'] = { elements: [todo([4, 0, 4], [12, 16, 12], '#wall')] };
VANILLA['block/template_wall_side'] = { elements: [todo([5, 0, 0], [11, 14, 8], '#wall')] };
VANILLA['block/wall_inventory'] = { elements: [todo([4, 0, 4], [12, 16, 12], '#wall'), todo([5, 0, 0], [11, 13, 16], '#wall')] };
for (const v of ['template_trapdoor', 'template_orientable_trapdoor']) {
  VANILLA[`block/${v}_bottom`] = { elements: [todo([0, 0, 0], [16, 3, 16])] };
  VANILLA[`block/${v}_top`] = { elements: [todo([0, 13, 0], [16, 16, 16])] };
  VANILLA[`block/${v}_open`] = { elements: [todo([0, 0, 13], [16, 16, 16])] };
}
VANILLA['block/pressure_plate_up'] = { elements: [todo([1, 0, 1], [15, 1, 15])] };
VANILLA['block/pressure_plate_down'] = { elements: [todo([1, 0, 1], [15, 0.5, 15])] };
VANILLA['block/button'] = { elements: [todo([5, 0, 6], [11, 2, 10])] };
VANILLA['block/button_inventory'] = { elements: [todo([5, 6, 6], [11, 10, 10])] };
VANILLA['block/template_torch'] = { elements: [{ from: [7, 0, 7], to: [9, 10, 9], faces: { down: { uv: [7, 13, 9, 15], texture: '#torch' }, up: { uv: [7, 6, 9, 8], texture: '#torch' } } },
  { from: [7, 0, 0], to: [9, 16, 16], faces: { west: { uv: [0, 0, 16, 16], texture: '#torch' }, east: { uv: [0, 0, 16, 16], texture: '#torch' } } }, { from: [0, 0, 7], to: [16, 16, 9], faces: { north: { uv: [0, 0, 16, 16], texture: '#torch' }, south: { uv: [0, 0, 16, 16], texture: '#torch' } } }] };

// Lanternas: corpo, tampa e a alça (ou corrente) em dois planos cruzados. h é a altura em que ficam.
const lanterna = (h, alca) => {
  const f = (uv) => ({ uv, texture: '#lantern' }), lados = (uv) => Object.fromEntries(LADOS.map((l) => [l, f(uv)])), giro = { origin: [8, 8, 8], axis: 'y', angle: 45 };
  return { elements: [
    { from: [5, h, 5], to: [11, h + 7, 11], faces: { down: f([0, 9, 6, 15]), up: f([0, 9, 6, 15]), ...lados([0, 2, 6, 9]) } },
    { from: [6, h + 7, 6], to: [10, h + 9, 10], faces: { up: f([1, 10, 5, 14]), ...lados([1, 0, 5, 2]) } },
    { from: [6.5, alca[0], 8], to: [9.5, alca[1], 8], rotation: giro, shade: false, faces: { north: f([14, 1, 11, 1 + alca[1] - alca[0]]), south: f([11, 1, 14, 1 + alca[1] - alca[0]]) } },
    { from: [8, alca[2], 6.5], to: [8, alca[3], 9.5], rotation: giro, shade: false, faces: { west: f([14, 12 - alca[3] + alca[2], 11, 12]), east: f([11, 12 - alca[3] + alca[2], 14, 12]) } },
  ] };
};
VANILLA['block/template_lantern'] = lanterna(0, [9, 11, 9, 11]);
VANILLA['block/template_hanging_lantern'] = lanterna(1, [11, 15, 10, 16]);

VANILLA['block/leaves'] = VANILLA['block/cube_all'];
VANILLA['block/tinted_cross'] = VANILLA['block/cross'];
VANILLA['block/cube_column_horizontal'] = VANILLA['block/cube_column'];

export const MOTIVOS = {
  'builtin/entity': 'A forma deste item é desenhada pelo código do mod, não pelo JSON. Abra o .geo.json ou .bbmodel correspondente.',
  'item/template_spawn_egg': 'Este é um ovo de spawn: a forma e as cores vêm do próprio jogo. Abra o modelo da criatura.',
};
