// Tiny spreadsheet evaluator: make.fun's formula subset (SPEC.md) with its coercions, errors and circular
// references. One run answers every instance under /input into /output/<id>/values.txt.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input', O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const E = {};
for (const c of ['#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#N/A', '#NUM!', '#CIRC!']) E[c] = { e: c };
const isE = (v) => !!v && typeof v === 'object' && typeof v.e === 'string';
const fl = Math.floor;

// ------------------------------------------------------------ parsing
const TOK = /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?)(?![A-Za-z0-9_.(])|([A-Za-z_][A-Za-z0-9_.]*)|(<>|<=|>=|[-+*/^&=<>%(),]))/y;
const cellOf = (s) => [s.charCodeAt(0) - 64, +s.slice(1)];
function tokenize(s) {
  const o = [];
  let at = 0;
  while (at < s.length) {
    if (/^\s*$/.test(s.slice(at))) break;
    TOK.lastIndex = at;
    const m = TOK.exec(s);
    if (!m) throw new Error('no token');
    at = TOK.lastIndex;
    if (m[1] !== undefined) o.push(['n', +m[1]]);
    else if (m[2] !== undefined) o.push(['s', m[2].slice(1, -1).replaceAll('""', '"')]);
    else if (m[3] !== undefined) o.push(['r', m[3].replaceAll('$', '')]);
    else if (m[4] !== undefined) o.push(['w', m[4].toUpperCase()]);
    else o.push(['o', m[5]]);
  }
  return o;
}
// Nodes: ['l',v] literal, ['c',c,r] ref, ['g',c1,r1,c2,r2] range, ['?'] bad name, ['n',a] negate,
// ['%',a] percent, ['f',name,args] call, ['b',op,a,b] binary.
function parse(src) {
  const ts = tokenize(src);
  let i = 0;
  const op = (v) => !!ts[i] && ts[i][0] === 'o' && ts[i][1] === v;
  const bin = (next, ops) => () => {
    let a = next();
    while (ts[i] && ts[i][0] === 'o' && ops.includes(ts[i][1])) {
      const o = ts[i++][1];
      a = ['b', o, a, next()];
    }
    return a;
  };
  function prim() {
    const t = ts[i++];
    if (t[0] === 'n' || t[0] === 's') return ['l', t[1]];
    if (t[0] === 'r') {
      const p = t[1].split(':'), A = cellOf(p[0]);
      if (p.length < 2) return ['c', A[0], A[1]];
      const B = cellOf(p[1]);
      return ['g', Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])];
    }
    if (t[0] === 'w') {
      if (op('(')) {
        i++;
        const a = [];
        if (!op(')')) {
          a.push(cmp());
          while (op(',')) { i++; a.push(cmp()); }
        }
        i++;
        return ['f', t[1], a];
      }
      return t[1] === 'TRUE' ? ['l', true] : t[1] === 'FALSE' ? ['l', false] : ['?'];
    }
    const e = cmp();
    i++;
    return e;
  }
  function un() {
    if (op('-')) { i++; return ['n', un()]; }
    if (op('+')) { i++; return un(); }
    return prim();
  }
  function pct() {
    let a = un();
    while (op('%')) { i++; a = ['%', a]; }
    return a;
  }
  const cmp = bin(bin(bin(bin(bin(pct, ['^']), ['*', '/']), ['+', '-']), ['&']), ['=', '<>', '<', '>', '<=', '>=']);
  return cmp();
}
function names(n, sg, rc) {
  const k = n[0];
  if (k === 'c') sg.push(n);
  else if (k === 'g') rc.push(n);
  else if (k === 'b') { names(n[2], sg, rc); names(n[3], sg, rc); }
  else if (k === 'n' || k === '%') names(n[1], sg, rc);
  else if (k === 'f') for (const a of n[2]) names(a, sg, rc);
}

// ------------------------------------------------------------ dates (proleptic Gregorian, 1970 = 0)
const days = (y, m, d) => {
  y -= m <= 2 ? 1 : 0;
  const e = fl(y / 400), yo = y - e * 400;
  return e * 146097 + yo * 365 + fl(yo / 4) - fl(yo / 100) + fl((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1 - 719468;
};
const civil = (z) => {
  z += 719468;
  const e = fl(z / 146097), de = z - e * 146097, yo = fl((de - fl(de / 1460) + fl(de / 36524) - fl(de / 146096)) / 365);
  const dy = de - (365 * yo + fl(yo / 4) - fl(yo / 100)), mp = fl((5 * dy + 2) / 153), m = mp + (mp < 10 ? 3 : -9);
  return [yo + e * 400 + (m <= 2 ? 1 : 0), m, dy - fl((153 * mp + 2) / 5) + 1];
};
const EP = days(1899, 12, 30);

// ------------------------------------------------------------ one workbook
const constant = (s) => (s[0] === "'" ? s.slice(1) : s === 'TRUE' ? true : s === 'FALSE' ? false : /^-?\d+(\.\d+)?$/.test(s) ? +s : s);
function workbook(text) {
  const cells = new Map();
  for (const line of text.split('\n')) {
    if (!line) continue;
    const t = line.indexOf('\t'), ref = line.slice(0, t), s = line.slice(t + 1);
    const c = ref.charCodeAt(0) - 64, r = +ref.slice(1), x = { c, r, ref, f: s[0] === '=' };
    if (x.f) x.ast = parse(s.slice(1));
    else x.v = constant(s);
    cells.set(r * 32 + c, x);
  }
  const forms = [...cells.values()].filter((x) => x.f);
  // Static reference graph: a formula cell that can reach itself sits on a cycle and is #CIRC!.
  const dep = new Map();
  for (const f of forms) {
    const sg = [], rc = [], out = new Set();
    names(f.ast, sg, rc);
    for (const s of sg) {
      const g = cells.get(s[2] * 32 + s[1]);
      if (g && g.f) out.add(g);
    }
    for (const q of rc) for (const g of forms) if (g.c >= q[1] && g.c <= q[3] && g.r >= q[2] && g.r <= q[4]) out.add(g);
    dep.set(f, [...out]);
  }
  const circ = new Set();
  for (const f of forms) {
    const seen = new Set(), st = [...dep.get(f)];
    let hit = false;
    while (st.length) {
      const g = st.pop();
      if (g === f) { hit = true; break; }
      if (seen.has(g)) continue;
      seen.add(g);
      for (const h of dep.get(g)) st.push(h);
    }
    if (hit) circ.add(f);
  }
  const cv = (c, r) => {
    const x = cells.get(r * 32 + c);
    if (!x) return null;
    if (!x.f) return x.v;
    if (circ.has(x)) return E['#CIRC!'];
    if (!('v' in x)) {
      const v = ev(x.ast);
      x.v = v === null ? 0 : v;
    }
    return x.v;
  };
  // Coercions
  const NT = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/;
  const toN = (v) => {
    if (typeof v === 'number') return v;
    if (v === null) return 0;
    if (isE(v)) return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const m = NT.exec(v);
    if (!m) return E['#VALUE!'];
    return m[2] ? +m[1] / 100 : +m[1];
  };
  const toS = (v) => {
    if (typeof v === 'string') return v;
    if (v === null) return '';
    if (isE(v)) return v;
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return v === 0 ? '0' : String(Number(v.toPrecision(15)));
  };
  const toB = (v) => {
    if (typeof v === 'boolean') return v;
    if (isE(v)) return v;
    if (v === null) return false;
    if (typeof v === 'number') return v !== 0;
    const u = v.toUpperCase();
    return u === 'TRUE' ? true : u === 'FALSE' ? false : E['#VALUE!'];
  };
  const fin = (x) => (Number.isFinite(x) ? x : E['#NUM!']);
  const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
  function ord(a, b) {
    if (a === null || b === null) {
      if (a === null && b === null) return 0;
      if (a === null) a = typeof b === 'number' ? 0 : typeof b === 'string' ? '' : false;
      else b = typeof a === 'number' ? 0 : typeof a === 'string' ? '' : false;
    }
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    if (ra === 1) {
      const x = a.toLowerCase(), y = b.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    }
    const x = +a, y = +b;
    return x < y ? -1 : x > y ? 1 : 0;
  }
  const rect = (n) => (n[0] === 'g' ? n : n[0] === 'c' ? ['g', n[1], n[2], n[1], n[2]] : null);
  const all = (q) => {
    const o = [];
    for (let r = q[2]; r <= q[4]; r++) for (let c = q[1]; c <= q[3]; c++) o.push(cv(c, r));
    return o;
  };
  function nums(args) {
    const o = [];
    for (const a of args) {
      const q = rect(a);
      if (q) {
        for (const v of all(q)) {
          if (isE(v)) return v;
          if (typeof v === 'number') o.push(v);
        }
      } else {
        const v = toN(ev(a));
        if (isE(v)) return v;
        o.push(v);
      }
    }
    return o;
  }
  function look(v, list, t) {
    let f = -1;
    for (let k = 0; k < list.length; k++) {
      const x = list[k];
      if (x === null || isE(x) || rank(x) !== rank(v)) continue;
      const o = ord(x, v);
      if (t === 0) { if (o === 0) return k; }
      else if (t === 1 ? o <= 0 : o >= 0) f = k;
      else break;
    }
    return f;
  }
  const wh = (v) => (isE(v) ? v : Math.trunc(v));
  const sumOf = (xs) => { let s = 0; for (const x of xs) s += x; return s; };
  const side = (a, left) => {
    if (a.length < 1 || a.length > 2) return E['#VALUE!'];
    const t = toS(ev(a[0]));
    if (isE(t)) return t;
    const n = a.length === 2 ? wh(toN(ev(a[1]))) : 1;
    if (isE(n)) return n;
    if (n < 0) return E['#VALUE!'];
    return left ? t.slice(0, n) : n === 0 ? '' : t.slice(-n);
  };
  const part = (a, k) => {
    if (a.length !== 1) return E['#VALUE!'];
    let n = toN(ev(a[0]));
    if (isE(n)) return n;
    n = fl(n);
    return n < 61 || n > 2958465 ? E['#NUM!'] : civil(n + EP)[k];
  };
  const F = {
    SUM: (a) => { const xs = nums(a); return isE(xs) ? xs : fin(sumOf(xs)); },
    AVERAGE: (a) => { const xs = nums(a); return isE(xs) ? xs : xs.length === 0 ? E['#DIV/0!'] : fin(sumOf(xs) / xs.length); },
    MIN: (a) => { const xs = nums(a); if (isE(xs)) return xs; let m = xs.length ? xs[0] : 0; for (const x of xs) if (x < m) m = x; return m; },
    MAX: (a) => { const xs = nums(a); if (isE(xs)) return xs; let m = xs.length ? xs[0] : 0; for (const x of xs) if (x > m) m = x; return m; },
    COUNT: (a) => {
      let n = 0;
      for (const x of a) {
        const q = rect(x);
        if (q) { for (const v of all(q)) if (typeof v === 'number') n++; continue; }
        const v = ev(x);
        if (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && !isE(toN(v)))) n++;
      }
      return n;
    },
    IF: (a) => {
      if (a.length < 2 || a.length > 3) return E['#VALUE!'];
      const c = toB(ev(a[0]));
      if (isE(c)) return c;
      return c ? ev(a[1]) : a.length === 3 ? ev(a[2]) : false;
    },
    VLOOKUP: (a) => {
      if (a.length < 3 || a.length > 4) return E['#VALUE!'];
      const v = ev(a[0]);
      if (isE(v)) return v;
      if (v === null) return E['#N/A'];
      const q = rect(a[1]);
      if (!q) return E['#VALUE!'];
      const col = wh(toN(ev(a[2])));
      if (isE(col)) return col;
      const ap = a.length === 4 ? toB(ev(a[3])) : true;
      if (isE(ap)) return ap;
      if (col < 1) return E['#VALUE!'];
      if (col > q[3] - q[1] + 1) return E['#REF!'];
      const k = look(v, all(['g', q[1], q[2], q[1], q[4]]), ap ? 1 : 0);
      return k < 0 ? E['#N/A'] : cv(q[1] + col - 1, q[2] + k);
    },
    INDEX: (a) => {
      if (a.length < 2 || a.length > 3) return E['#VALUE!'];
      const q = rect(a[0]);
      if (!q) return E['#VALUE!'];
      let row = wh(toN(ev(a[1])));
      if (isE(row)) return row;
      let col = 1;
      if (a.length === 3) { col = wh(toN(ev(a[2]))); if (isE(col)) return col; }
      else if (q[2] === q[4] && q[3] > q[1]) { col = row; row = 1; }
      if (row < 1 || col < 1) return E['#VALUE!'];
      if (row > q[4] - q[2] + 1 || col > q[3] - q[1] + 1) return E['#REF!'];
      return cv(q[1] + col - 1, q[2] + row - 1);
    },
    MATCH: (a) => {
      if (a.length < 2 || a.length > 3) return E['#VALUE!'];
      const v = ev(a[0]);
      if (isE(v)) return v;
      if (v === null) return E['#N/A'];
      const q = rect(a[1]);
      if (!q) return E['#VALUE!'];
      let t = 1;
      if (a.length === 3) { t = wh(toN(ev(a[2]))); if (isE(t)) return t; t = Math.sign(t); }
      if (q[2] !== q[4] && q[1] !== q[3]) return E['#N/A'];
      const k = look(v, all(q), t);
      return k < 0 ? E['#N/A'] : k + 1;
    },
    CONCAT: (a) => {
      let s = '';
      for (const x of a) {
        const q = rect(x);
        for (const v of q ? all(q) : [ev(x)]) {
          const t = toS(v);
          if (isE(t)) return t;
          s += t;
        }
      }
      return s;
    },
    LEFT: (a) => side(a, true),
    RIGHT: (a) => side(a, false),
    LEN: (a) => { if (a.length !== 1) return E['#VALUE!']; const t = toS(ev(a[0])); return isE(t) ? t : t.length; },
    DATE: (a) => {
      if (a.length !== 3) return E['#VALUE!'];
      const p = [];
      for (const x of a) { const v = wh(toN(ev(x))); if (isE(v)) return v; p.push(v); }
      const [y, m, d] = p;
      if (y < 1900 || y > 9999) return E['#NUM!'];
      const mo = y * 12 + m - 1, yy = fl(mo / 12), s = days(yy, mo - yy * 12 + 1, 1) + d - 1 - EP;
      return s < 61 || s > 2958465 ? E['#NUM!'] : s;
    },
    YEAR: (a) => part(a, 0),
    MONTH: (a) => part(a, 1),
    DAY: (a) => part(a, 2),
  };
  function binop(op, a, b) {
    if (op === '&') {
      const s = toS(a);
      if (isE(s)) return s;
      const t = toS(b);
      return isE(t) ? t : s + t;
    }
    if (op === '=' || op === '<>' || op === '<' || op === '>' || op === '<=' || op === '>=') {
      if (isE(a)) return a;
      if (isE(b)) return b;
      const o = ord(a, b);
      return op === '=' ? o === 0 : op === '<>' ? o !== 0 : op === '<' ? o < 0 : op === '>' ? o > 0 : op === '<=' ? o <= 0 : o >= 0;
    }
    const x = toN(a);
    if (isE(x)) return x;
    const y = toN(b);
    if (isE(y)) return y;
    if (op === '+') return fin(x + y);
    if (op === '-') return fin(x - y);
    if (op === '*') return fin(x * y);
    if (op === '/') return y === 0 ? E['#DIV/0!'] : fin(x / y);
    if (x === 0 && y === 0) return E['#NUM!'];
    if (x === 0 && y < 0) return E['#DIV/0!'];
    const p = Math.pow(x, y);
    return Number.isNaN(p) ? E['#NUM!'] : fin(p);
  }
  function ev(n) {
    const k = n[0];
    if (k === 'l') return n[1];
    if (k === 'c') return cv(n[1], n[2]);
    if (k === 'g') return E['#VALUE!'];
    if (k === '?') return E['#NAME?'];
    if (k === 'n') { const x = toN(ev(n[1])); return isE(x) ? x : x === 0 ? 0 : -x; }
    if (k === '%') { const x = toN(ev(n[1])); return isE(x) ? x : x / 100; }
    if (k === 'f') return Object.hasOwn(F, n[1]) ? F[n[1]](n[2]) : E['#NAME?'];
    return binop(n[1], ev(n[2]), ev(n[3]));
  }
  const fmt = (v) => (isE(v) ? v.e : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'string' ? JSON.stringify(v) : v === null ? '0' : String(v === 0 ? 0 : v));
  return forms.map((f) => `${f.ref}\t${fmt(cv(f.c, f.r))}\n`).join('');
}

for (const id of readdirSync(I).sort()) {
  const p = join(I, id, 'workbook.txt');
  if (!existsSync(p)) continue;
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'values.txt'), workbook(readFileSync(p, 'utf8')));
}
