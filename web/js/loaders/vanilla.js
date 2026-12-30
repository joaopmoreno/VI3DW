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
VANILLA['block/leaves'] = VANILLA['block/cube_all'];
VANILLA['block/tinted_cross'] = VANILLA['block/cross'];
VANILLA['block/cube_column_horizontal'] = VANILLA['block/cube_column'];

export const MOTIVOS = {
  'builtin/entity': 'A forma deste item é desenhada pelo código do mod, não pelo JSON. Abra o .geo.json ou .bbmodel correspondente.',
  'item/template_spawn_egg': 'Este é um ovo de spawn: a forma e as cores vêm do próprio jogo. Abra o modelo da criatura.',
};
