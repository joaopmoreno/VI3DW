// Operações sobre a pose inteira de um modelo: repouso, mistura entre animações, espelhamento e raiz fixa.
import * as THREE from 'three';

/** Guarda a pose original de todos os nós e devolve a função que volta a ela. */
export function criarRepouso(asset) {
  const animados = new Set(asset.clipes.flatMap((c) => c.trilhas.filter((t) => t.canal === 'morph').map((t) => t.no)));
  const nos = [];
  asset.raiz.traverse((o) => {
    if (o.userData.auxiliar) return;
    nos.push({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
    if (o.morphTargetInfluences) o.userData.formas = o.morphTargetInfluences.slice();
  });
  asset.nosRepouso = nos;
  return () => {
    for (const n of nos) {
      n.o.position.copy(n.p); n.o.quaternion.copy(n.q); n.o.scale.copy(n.s);
      if (n.o.morphTargetInfluences && animados.has(n.o)) n.o.userData.formas.forEach((v, i) => { n.o.morphTargetInfluences[i] = v; });
    }
  };
}

const nosDe = (asset) => asset.nosDePose ??= (() => {
  const l = [];
  asset.raiz.traverse((o) => { if (!o.userData.auxiliar && (o === asset.raiz ? false : !o.isMesh || o.morphTargetInfluences || asset.clipes.some((c) => c.trilhas.some((t) => t.no === o)))) l.push(o); });
  return l;
})();
export const esquecerNos = (asset) => { asset.nosDePose = null; };

/** Fotografia da pose atual, em um vetor plano reaproveitável. */
export function capturar(asset, destino = []) {
  let i = 0;
  for (const o of nosDe(asset)) {
    o.position.toArray(destino, i); o.quaternion.toArray(destino, i + 3); o.scale.toArray(destino, i + 7);
    i += 10;
    if (o.morphTargetInfluences) for (const v of o.morphTargetInfluences) destino[i++] = v;
  }
  return destino;
}

const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
/** Mistura a pose atual com uma fotografia: 0 = fotografia, 1 = pose atual. */
export function misturar(asset, foto, f) {
  let i = 0;
  for (const o of nosDe(asset)) {
    o.position.copy(p.fromArray(foto, i).lerp(o.position, f));
    o.quaternion.copy(q.fromArray(foto, i + 3).slerp(o.quaternion, f));
    o.scale.copy(s.fromArray(foto, i + 7).lerp(o.scale, f));
    i += 10;
    if (o.morphTargetInfluences) for (let k = 0; k < o.morphTargetInfluences.length; k++, i++) o.morphTargetInfluences[k] = foto[i] + (o.morphTargetInfluences[k] - foto[i]) * f;
  }
}

/** Nome do osso do outro lado (arm_l → arm_r, LeftArm → RightArm), ou null. */
export function nomeOposto(nome) {
  const troca = (re, mapa) => { let achou = false; const n = nome.replace(re, (...m) => { achou = true; return mapa(...m); }); return achou ? n : null; };
  const caixa = (de, para) => (de === de.toUpperCase() && de.length > 1 ? para.toUpperCase() : de[0] === de[0].toUpperCase() ? para[0].toUpperCase() + para.slice(1) : para);
  const pares = { left: 'right', right: 'left', esquerda: 'direita', direita: 'esquerda', esquerdo: 'direito', direito: 'esquerdo' };
  return troca(/left|right|esquerd[ao]|direit[ao]/i, (m) => caixa(m, pares[m.toLowerCase()]))
    ?? troca(/(^|[_.\-\s:])([lr])(?=$|[_.\-\s]|\d)/i, (_, a, b) => a + ({ l: 'r', r: 'l', L: 'R', R: 'L' })[b])
    ?? troca(/([a-z0-9])([LR])$/, (_, a, b) => a + (b === 'L' ? 'R' : 'L'));
}

/** Prepara o espelhamento de um modelo em repouso. Devolve null quando não há ossos em pares. */
export function criarEspelho(asset) {
  const nos = [], porNome = new Map(), indice = new Map();
  asset.raiz.traverse((o) => {
    if (o === asset.raiz || o.isMesh || o.userData.auxiliar || o.isLight || o.isCamera) return;
    indice.set(o, nos.length); nos.push(o);
    if (!porNome.has(o.name)) porNome.set(o.name, o);
  });
  const par = nos.map((o) => { const n = nomeOposto(o.name); const x = n && porNome.get(n); return x && x !== o ? indice.get(x) : -1; });
  if (!par.some((x) => x >= 0)) return null;
  // Repouso no espaço do modelo.
  const R = [], RP = [], P0 = nos.map((o) => o.position.clone()), pos = [];
  const mundoDe = (o, cache) => (indice.has(o) ? cache[indice.get(o)] : new THREE.Quaternion());
  const mp = [];
  nos.forEach((o, i) => {
    RP[i] = mundoDe(o.parent, R).clone();
    R[i] = RP[i].clone().multiply(o.quaternion);
    const mpai = indice.has(o.parent) ? mp[indice.get(o.parent)] : new THREE.Matrix4();
    mp[i] = mpai.clone().multiply(new THREE.Matrix4().compose(o.position, o.quaternion, o.scale));
    pos[i] = new THREE.Vector3().setFromMatrixPosition(mp[i]);
  });
  const soma = new THREE.Vector3();
  par.forEach((j, i) => { if (j > i) { const d = pos[i].clone().sub(pos[j]); soma.x += Math.abs(d.x); soma.y += Math.abs(d.y); soma.z += Math.abs(d.z); } });
  const eixo = soma.x >= soma.y && soma.x >= soma.z ? 'x' : soma.z >= soma.y ? 'z' : 'y';
  // Um osso sem par dentro de um membro (um punho, um anel) acompanha o membro sem ser espelhado sozinho.
  const solto = nos.map((o, i) => { if (par[i] >= 0) return false; for (let k = o.parent; indice.has(k); k = k.parent) if (par[indice.get(k)] >= 0) return true; return false; });
  const virarQ = (x) => { if (eixo !== 'x') x.x = -x.x; if (eixo !== 'y') x.y = -x.y; if (eixo !== 'z') x.z = -x.z; return x; };
  const W = nos.map(() => new THREE.Quaternion()), N = nos.map(() => new THREE.Quaternion()), saida = nos.map(() => ({ p: new THREE.Vector3(), s: new THREE.Vector3() }));
  const t = new THREE.Quaternion(), d = new THREE.Vector3();
  return () => {
    nos.forEach((o, i) => { W[i].copy(mundoDe(o.parent, W)).multiply(o.quaternion); });
    nos.forEach((o, i) => {
      if (solto[i]) { N[i].copy(mundoDe(o.parent, N)).multiply(o.quaternion); saida[i].p.copy(o.position); saida[i].s.copy(o.scale); return; }
      const j = par[i] >= 0 ? par[i] : i;
      N[i].copy(virarQ(t.copy(W[j]).multiply(q.copy(R[j]).invert()))).multiply(R[i]);
      d.copy(nos[j].position).sub(P0[j]).applyQuaternion(RP[j]);
      d[eixo] = -d[eixo];
      saida[i].p.copy(d.applyQuaternion(q.copy(RP[i]).invert())).add(P0[i]);
      saida[i].s.copy(nos[j].scale);
    });
    nos.forEach((o, i) => {
      o.quaternion.copy(q.copy(mundoDe(o.parent, N)).invert()).multiply(N[i]);
      o.position.copy(saida[i].p); o.scale.copy(saida[i].s);
    });
  };
}
