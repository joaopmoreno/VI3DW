// Posições de item do Minecraft: na mão, na cabeça, no inventário, no chão e na moldura, seguindo a mesma ordem de contas do jogo.
import * as THREE from 'three';

export const POSICOES = [['thirdperson_righthand', 'Na mão'], ['firstperson_righthand', 'Primeira pessoa'], ['head', 'Na cabeça'], ['gui', 'Inventário'], ['ground', 'No chão'], ['fixed', 'Na moldura']];
export const PADROES = {
  'item/generated': { ground: { translation: [0, 2, 0], scale: [0.5, 0.5, 0.5] }, head: { rotation: [0, 180, 0], translation: [0, 13, 7] }, thirdperson_righthand: { translation: [0, 3, 1], scale: [0.55, 0.55, 0.55] },
    firstperson_righthand: { rotation: [0, -90, 25], translation: [1.13, 3.2, 1.13], scale: [0.68, 0.68, 0.68] }, fixed: { rotation: [0, 180, 0] } },
  'block/block': { gui: { rotation: [30, 225, 0], scale: [0.625, 0.625, 0.625] }, ground: { translation: [0, 3, 0], scale: [0.25, 0.25, 0.25] }, fixed: { scale: [0.5, 0.5, 0.5] },
    thirdperson_righthand: { rotation: [75, 45, 0], translation: [0, 2.5, 0], scale: [0.375, 0.375, 0.375] }, firstperson_righthand: { rotation: [0, 45, 0], scale: [0.4, 0.4, 0.4] } },
};
PADROES['item/handheld'] = { ...PADROES['item/generated'], thirdperson_righthand: { rotation: [0, -90, 55], translation: [0, 4, 0.5], scale: [0.85, 0.85, 0.85] }, firstperson_righthand: { rotation: [0, -90, 25], translation: [1.13, 3.2, 1.13], scale: [0.68, 0.68, 0.68] } };

const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const S = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);
const R = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...[x, y, z].map(THREE.MathUtils.degToRad), 'XYZ'));
const junta = (...m) => m.reduce((a, b) => a.multiply(b), new THREE.Matrix4());

/** Matriz que leva o modelo (centrado em x e z, com y a partir de 0) para a posição pedida. */
export function matrizDoItem(display, posicao) {
  const d = display?.[posicao] ?? {}, r = d.rotation ?? [0, 0, 0], t = (d.translation ?? [0, 0, 0]).map((x) => Math.max(-80, Math.min(80, x)) / 16), e = (d.scale ?? [1, 1, 1]).map((x) => Math.min(4, x));
  const proprio = junta(T(...t), R(...r), S(...e), T(-0.5, -0.5, -0.5), T(0.5, 0, 0.5));
  const corpo = junta(S(-1, -1, 1), S(0.9375), T(0, -1.501, 0));
  if (posicao === 'thirdperson_righthand') return junta(corpo, T(-5 / 16, 2 / 16, 0), R(-18, 0, 0), R(-90, 0, 0), R(0, 180, 0), T(1 / 16, 2 / 16, -10 / 16), proprio);
  if (posicao === 'head') return junta(corpo, T(0, -0.25, 0), R(0, 180, 0), S(0.625, -0.625, -0.625), proprio);
  if (posicao === 'firstperson_righthand') return junta(T(0.56, -0.52, -0.72), proprio);
  if (posicao === 'ground') return junta(T(0, 0.25, 0), proprio);
  return proprio;
}
