// Compilador de Molang (Bedrock / GeckoLib / Blockbench) para funções JavaScript, sem eval.
const RAD = Math.PI / 180;
const lim = (v, a, b) => Math.min(Math.max(v, a), b);
const rnd = (a, b) => a + Math.random() * (b - a);

const MATH = {
  sin: (a) => Math.sin(a * RAD), cos: (a) => Math.cos(a * RAD), tan: (a) => Math.tan(a * RAD),
  asin: (a) => Math.asin(a) / RAD, acos: (a) => Math.acos(a) / RAD, atan: (a) => Math.atan(a) / RAD,
  atan2: (a, b) => Math.atan2(a, b) / RAD,
  abs: Math.abs, ceil: Math.ceil, floor: Math.floor, round: Math.round, trunc: Math.trunc, sign: Math.sign,
  exp: Math.exp, ln: Math.log, sqrt: Math.sqrt, pow: Math.pow, mod: (a, b) => a % b,
  min: Math.min, max: Math.max, clamp: lim, copy_sign: (a, b) => Math.abs(a) * (b < 0 ? -1 : 1),
  lerp: (a, b, t) => a + (b - a) * t,
  lerprotate: (a, b, t) => {
    const r = (x) => ((((x + 180) % 360) + 180) % 360) ;
    let d = r(b) - r(a);
    if (d > 180) d -= 360; else if (d < -180) d += 360;
    return a + d * t;
  },
  inverse_lerp: (a, b, v) => (v - a) / (b - a),
  hermite_blend: (t) => 3 * t * t - 2 * t * t * t,
  min_angle: (a) => { a = ((a % 360) + 360) % 360; return a > 180 ? a - 360 : a; },
  random: rnd, random_integer: (a, b) => Math.round(rnd(a, b)),
  die_roll: (n, a, b) => { let s = 0; while (n-- > 0) s += rnd(a, b); return s; },
  die_roll_integer: (n, a, b) => { let s = 0; while (n-- > 0) s += Math.round(rnd(a, b)); return s; },
};
const ALIAS = { q: 'query', v: 'variable', t: 'temp', c: 'context' };

// Curvas math.ease_* e as mesmas curvas usadas como "easing" nos keyframes do GeckoLib.
const quique = (t) => {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
};
const BASES = {
  sine: () => (t) => 1 - Math.cos(t * Math.PI / 2),
  quad: () => (t) => t * t, cubic: () => (t) => t ** 3, quart: () => (t) => t ** 4, quint: () => (t) => t ** 5,
  expo: () => (t) => (t === 0 ? 0 : 2 ** (10 * (t - 1))),
  circ: () => (t) => 1 - Math.sqrt(Math.max(0, 1 - t * t)),
  back: (s) => (t) => t * t * (((s ?? 1) * 1.70158 + 1) * t - (s ?? 1) * 1.70158),
  elastic: (n) => { const p = (n ?? 1) * Math.PI; return (t) => 1 - Math.cos(t * Math.PI / 2) ** 3 * Math.cos(t * p); },
  bounce: () => (t) => 1 - quique(1 - t),
};
export function curva(nome, arg) {
  const n = String(nome ?? 'linear').toLowerCase().replace(/[^a-z]/g, '');
  if (n === 'linear') return null;
  if (n === 'step') { const s = Math.max(2, arg ?? 5); return (t) => Math.floor(lim(t, 0, 0.999999) * s) / (s - 1); }
  const m = /^ease(inout|in|out)([a-z]+)$/.exec(n);
  const base = m && BASES[m[2]]?.(arg);
  if (!base) return null;
  if (m[1] === 'in') return base;
  if (m[1] === 'out') return (t) => 1 - base(1 - t);
  return (t) => (t < 0.5 ? base(t * 2) / 2 : 1 - base((1 - t) * 2) / 2);
}
for (const b of Object.keys(BASES)) for (const m of ['in', 'out', 'in_out']) {
  const f = curva(`ease_${m}_${b}`);
  MATH[`ease_${m}_${b}`] = (a, z, t) => a + (z - a) * f(lim(t, 0, 1));
}

const TOKEN = /\s*(?:(\d+(?:\.\d*)?(?:e[-+]?\d+)?f?|\.\d+f?)|('[^']*')|([a-z_][\w.]*)|(\?\?|&&|\|\||[<>=!]=|[-+*/%<>=!?:;,(){}[\]]))/iy;

function tokens(fonte) {
  const lista = [];
  TOKEN.lastIndex = 0;
  const f = fonte.trim();
  while (TOKEN.lastIndex < f.length) {
    const m = TOKEN.exec(f);
    if (!m) throw new Error('símbolo inesperado');
    if (m[1] !== undefined) lista.push({ n: parseFloat(m[1]) });
    else if (m[2] !== undefined) lista.push({ s: m[2].slice(1, -1) });
    else if (m[3] !== undefined) lista.push({ id: m[3].toLowerCase() });
    else lista.push({ op: m[4] });
  }
  return lista;
}

const RETORNO = Symbol('retorno');
const BINARIOS = [['??'], ['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
const FUNCOES = {
  '||': (a, b) => (c) => (a(c) || b(c) ? 1 : 0), '&&': (a, b) => (c) => (a(c) && b(c) ? 1 : 0),
  '==': (a, b) => (c) => (a(c) === b(c) ? 1 : 0), '!=': (a, b) => (c) => (a(c) !== b(c) ? 1 : 0),
  '<': (a, b) => (c) => (a(c) < b(c) ? 1 : 0), '>': (a, b) => (c) => (a(c) > b(c) ? 1 : 0),
  '<=': (a, b) => (c) => (a(c) <= b(c) ? 1 : 0), '>=': (a, b) => (c) => (a(c) >= b(c) ? 1 : 0),
  '+': (a, b) => (c) => a(c) + b(c), '-': (a, b) => (c) => a(c) - b(c),
  '*': (a, b) => (c) => a(c) * b(c), '/': (a, b) => (c) => { const d = b(c); return d ? a(c) / d : 0; },
  '%': (a, b) => (c) => a(c) % b(c),
};

function analisar(fonte, usadas) {
  const t = tokens(fonte);
  let i = 0;
  const op = (o) => t[i]?.op === o && (i++, true);
  const exigir = (o) => { if (!op(o)) throw new Error(`esperado "${o}"`); };

  const nomeCompleto = (id) => {
    const [a, ...r] = id.split('.');
    return [ALIAS[a] && r.length ? ALIAS[a] : a, ...r].join('.');
  };

  function programa(ateChave) {
    const passos = [];
    while (i < t.length && !(ateChave && t[i].op === '}')) {
      if (op(';')) continue;
      passos.push(instrucao());
    }
    if (passos.length === 1 && !passos[0].retorna) return passos[0];
    return (c) => {
      let v = 0;
      for (const p of passos) { v = p(c); if (c[RETORNO]) break; }
      return v;
    };
  }

  function instrucao() {
    if (t[i].id === 'return') {
      i++;
      const e = t[i] && t[i].op !== ';' ? expressao() : () => 0;
      const f = (c) => { const v = e(c); c[RETORNO] = true; return v; };
      f.retorna = true;
      return f;
    }
    if (t[i].id && t[i + 1]?.op === '=') {
      const nome = nomeCompleto(t[i].id);
      i += 2;
      const e = expressao();
      usadas.atribuidas.add(nome);
      return (c) => { c.vars.set(nome, e(c)); return 0; };
    }
    return expressao();
  }

  function expressao() {
    const cond = nivel(0);
    if (!op('?')) return cond;
    const sim = expressao();
    if (!op(':')) return (c) => (cond(c) ? sim(c) : 0);
    const nao = expressao();
    return (c) => (cond(c) ? sim(c) : nao(c));
  }

  function nivel(n) {
    if (n === BINARIOS.length) return unario();
    let a = nivel(n + 1);
    while (t[i]?.op && BINARIOS[n].includes(t[i].op)) {
      const o = t[i++].op;
      const b = nivel(n + 1);
      if (o === '??') { const x = a, nome = a.nome; a = (c) => (nome && !c.tem(nome) ? b(c) : x(c)); }
      else a = FUNCOES[o](a, b);
    }
    return a;
  }

  function unario() {
    if (op('-')) { const a = unario(); return (c) => -a(c); }
    if (op('+')) return unario();
    if (op('!')) { const a = unario(); return (c) => (a(c) ? 0 : 1); }
    return primario();
  }

  function argumentos() {
    const args = [];
    if (op('(')) {
      while (!op(')')) { args.push(expressao()); op(','); if (i >= t.length) throw new Error('parêntese aberto'); }
    }
    return args;
  }

  function primario() {
    const k = t[i++];
    if (!k) throw new Error('expressão incompleta');
    if (k.n !== undefined) { const v = k.n; return () => v; }
    if (k.s !== undefined) { const v = k.s; return () => v; }
    if (k.op === '(') { const e = expressao(); exigir(')'); return e; }
    if (k.op === '{') { const e = programa(true); exigir('}'); return e; }
    if (!k.id) throw new Error(`"${k.op}" fora de lugar`);
    if (k.id === 'true') return () => 1;
    if (k.id === 'false') return () => 0;
    const nome = nomeCompleto(k.id);
    if (nome.startsWith('math.')) {
      const fn = nome.slice(5);
      if (fn === 'pi') { argumentos(); return () => Math.PI; }
      const f = MATH[fn];
      if (!f) throw new Error(`função ${nome} desconhecida`);
      const a = argumentos();
      if (a.length === 1) { const x = a[0]; return (c) => f(x(c)); }
      if (a.length === 2) { const [x, y] = a; return (c) => f(x(c), y(c)); }
      return (c) => f(...a.map((x) => x(c)));
    }
    const args = argumentos();
    usadas.lidas.add(nome);
    const ler = (c) => c.ler(nome, args);
    ler.nome = nome;
    return ler;
  }

  const r = programa(false);
  if (i < t.length) throw new Error('sobra de texto');
  return r;
}

/** Estado compartilhado por um modelo: relógio, variáveis e valores ajustáveis pelo usuário. */
export class Molang {
  constructor() {
    this.cache = new Map();
    this.vars = new Map();
    this.ajustes = new Map();
    this.usadas = { lidas: new Set(), atribuidas: new Set() };
    this.erros = new Map();
    this.animTime = 0;
    this.atual = 0;
    this.distanciaCamera = 0;
    this.pivos = new Map();
  }

  /** Aceita número, texto numérico ou expressão. Devolve número puro ou função(contexto). */
  compilar(v) {
    if (typeof v === 'number') return v;
    if (v === undefined || v === null || v === '') return 0;
    if (typeof v === 'boolean') return +v;
    const s = String(v).trim();
    if (s === '') return 0;
    if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?f?$/i.test(s)) return parseFloat(s);
    let f = this.cache.get(s);
    if (f === undefined) {
      try { f = analisar(s, this.usadas); }
      catch (e) { this.erros.set(s, e.message); f = 0; }
      this.cache.set(s, f);
    }
    return f;
  }

  avaliar(f) {
    if (typeof f === 'number') return f;
    this[RETORNO] = false;
    const v = f(this);
    return Number.isFinite(v) ? v : 0;
  }

  tem(nome) { return this.vars.has(nome) || this.ajustes.has(nome) || EMBUTIDAS.has(nome); }

  ler(nome, args) {
    switch (nome) {
      case 'query.anim_time': return this.animTime;
      case 'query.life_time': case 'time': return this.animTime;
      case 'query.time_stamp': return Math.floor(this.animTime * 20);
      case 'query.delta_time': return 1 / 60;
      case 'this': return this.atual;
      case 'query.distance_from_camera': return this.distanciaCamera;
      case 'query.model_scale': return 1 / 16;
      case 'query.get_default_bone_pivot': {
        const p = this.pivos.get(String(args[0]?.(this)).toLowerCase());
        const eixo = args[1]?.(this) ?? 0;
        return p ? (eixo === 0 ? -p[0] : p[eixo]) : 0;
      }
      default: {
        const v = this.vars.get(nome) ?? this.ajustes.get(nome);
        if (v !== undefined) return v;
        // Mesmo valor padrão que o Blockbench usa para pré-visualizar ciclos de caminhada.
        return nome === 'query.modified_distance_moved' ? this.animTime * 8 : 0;
      }
    }
  }

  /** Nomes que dependem do jogo e que a interface oferece como controles. */
  ajustaveis() {
    return [...this.usadas.lidas].filter((n) => /^(query|variable|context)\./.test(n)
      && !EMBUTIDAS.has(n) && !this.usadas.atribuidas.has(n)).sort();
  }
}
const EMBUTIDAS = new Set(['query.anim_time', 'query.life_time', 'query.time_stamp', 'query.delta_time',
  'query.distance_from_camera', 'query.model_scale', 'query.get_default_bone_pivot', 'time', 'this']);
