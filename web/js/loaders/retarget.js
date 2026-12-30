// Passa animações de um esqueleto para outro com ossos de mesmo nome, mesmo que eixos, escala ou proporções sejam diferentes.
import * as THREE from 'three';

export const chaveOsso = (n) => String(n).toLowerCase().replace(/^.*[:|]/, '').replace(/^mixamorig\d*/, '').replace(/[\s_.\-]/g, '');

const repouso = (raiz) => {
  // Matrizes de repouso relativas ao pai da raiz, sem depender de onde o modelo está na cena.
  const m = new Map();
  const andar = (o, pai) => { const l = new THREE.Matrix4().compose(o.position, o.quaternion, o.scale), w = pai ? pai.clone().multiply(l) : l; m.set(o, w); o.children.forEach((c) => andar(c, w)); };
  andar(raiz, null);
  return m;
};
const giro = (m) => { const q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
const lugar = (m) => new THREE.Vector3().setFromMatrixPosition(m);
const mediana = (a) => a.sort((x, y) => x - y)[a.length >> 1];

/** As duas raízes precisam estar em pose de repouso. Devolve { clipes, batem }. */
export function transferir(clipes, origem, destino) {
  const alvos = new Map();
  destino.traverse((o) => { const k = chaveOsso(o.name); if (o.name && (!alvos.has(k) || (o.isBone && !alvos.get(k).isBone))) alvos.set(k, o); });
  const S = repouso(origem), D = repouso(destino);
  const par = (o) => (o?.name ? alvos.get(chaveOsso(o.name)) : undefined);

  // O deslocamento de um osso no espaço do pai revela a convenção de eixos e não muda com a pose.
  const razoes = [];
  let iguais = 0, vistos = 0;
  origem.traverse((o) => {
    const d = par(o), dp = par(o.parent);
    if (!d || !dp || d === dp || d.parent !== dp) return;
    const ls = lugar(S.get(o)).distanceTo(lugar(S.get(o.parent))), ld = lugar(D.get(d)).distanceTo(lugar(D.get(dp)));
    if (ls < 1e-7 || ld < 1e-7) return;
    razoes.push(ld / ls);
    vistos++;
    if (o.position.angleTo(d.position) < 0.35) iguais++;
  });
  const razao = mediana(razoes) ?? 1, mesmosEixos = !vistos || iguais / vistos > 0.6;

  let ligadas = 0, total = 0;
  const prontos = clipes.map((clip) => {
    const trilhas = [];
    for (const t of clip.tracks) {
      const p = THREE.PropertyBinding.parseTrackName(t.name);
      const o = THREE.PropertyBinding.findNode(origem, p.nodeName);
      const d = o ? par(o) : alvos.get(chaveOsso(p.nodeName));
      total++;
      if (!d) continue;
      ligadas++;
      const n = t.clone();
      n.name = `${d.uuid}.${p.propertyName}${p.propertyIndex !== undefined ? `[${p.propertyIndex}]` : ''}`;
      if (o && d.parent && o.parent) {
        const raizDaCadeia = !(par(o.parent) && par(o.parent) === d.parent);
        const Ps = S.get(o.parent) ?? new THREE.Matrix4(), Pd = D.get(d.parent) ?? new THREE.Matrix4();
        const antes = giro(Pd).invert().multiply(giro(Ps));
        if (p.propertyName === 'quaternion' && (raizDaCadeia || !mesmosEixos)) {
          const depois = mesmosEixos ? new THREE.Quaternion() : giro(S.get(o)).invert().multiply(giro(D.get(d)));
          const q = new THREE.Quaternion();
          n.values = n.values.slice();
          for (let i = 0; i < n.values.length; i += 4) q.fromArray(n.values, i).premultiply(antes).multiply(depois).toArray(n.values, i);
        } else if (p.propertyName === 'position') {
          // Move a partir do repouso do destino, preservando as proporções dele.
          const v = new THREE.Vector3(), base = lugar(S.get(o)), alvo = lugar(D.get(d)), inv = Pd.clone().invert();
          n.values = n.values.slice();
          for (let i = 0; i < n.values.length; i += 3) v.fromArray(n.values, i).applyMatrix4(Ps).sub(base).multiplyScalar(razao).add(alvo).applyMatrix4(inv).toArray(n.values, i);
        } else if (p.propertyName === 'scale') {
          n.values = n.values.map((x, i) => (x / (o.scale.getComponent(i % 3) || 1)) * d.scale.getComponent(i % 3));
        }
      }
      trilhas.push(n);
    }
    const c = new THREE.AnimationClip(clip.name, clip.duration, trilhas);
    c.userData = { ...clip.userData };
    return c;
  }).filter((c) => c.tracks.length);
  return { clipes: prontos, batem: total ? ligadas / total : 0 };
}
