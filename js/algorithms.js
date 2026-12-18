'use strict';
/* ==========================================================================
   algorithms.js — inti AI LUMINA (tanpa DOM; dipakai game, Lab, dan pengujian)
   1. Pencarian jalur berbobot : BFS · DFS · A*
   2. Logika Fuzzy Mamdani     : mesin generik 2 masukan x 3 himpunan, 9 aturan
   3. Perencana kristal        : matriks biaya A* + prioritas Fuzzy -> urutan kunjungan
   Semua ditulis sendiri (tanpa library).
   ========================================================================== */

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // atas, kanan, bawah, kiri
const ALGOS = ['bfs', 'dfs', 'astar'];
const ALGO_NAME = { bfs: 'BFS', dfs: 'DFS', astar: 'A*' };
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/* ------------------------------ min-heap -------------------------------- */
class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(key, tie, val) {
    const a = this.a; a.push([key, tie, val]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] < a[i][0] || (a[p][0] === a[i][0] && a[p][1] <= a[i][1])) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        const lt = (x, y) => a[x][0] < a[y][0] || (a[x][0] === a[y][0] && a[x][1] < a[y][1]);
        if (l < a.length && lt(l, m)) m = l;
        if (r < a.length && lt(r, m)) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; i = m;
      }
    }
    return top;
  }
}

/* ------------------------- pencarian jalur berbobot ---------------------- */
/**
 * @param {'bfs'|'dfs'|'astar'} algo
 * @param {{x,y}} start  @param {{x,y}} goal   grid W x H, gerak 4 arah
 * @param {(x,y)=>number} cost  biaya MEMASUKI sel (Infinity = dinding)
 * @param {number} hmin  biaya langkah terkecil di peta (default 1) -> h = Manhattan x hmin (admissible)
 * @returns {{algo,found,path:{x,y}[],visited:number[],steps,cost,expanded,ms}}
 */
function search(algo, start, goal, W, H, cost, hmin = 1) {
  const t0 = nowMs(), N = W * H, s = start.y * W + start.x, g = goal.y * W + goal.x;
  const parent = new Int32Array(N).fill(-2), visited = [];
  const cx = (i) => i % W, cy = (i) => (i / W) | 0;
  const nbrs = (i) => {
    const x = cx(i), y = cy(i), out = [];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (!isFinite(cost(nx, ny))) continue;
      out.push(ny * W + nx);
    }
    return out;
  };
  const h = (i) => (Math.abs(cx(i) - goal.x) + Math.abs(cy(i) - goal.y)) * hmin;
  let found = false;

  if (algo === 'bfs') {                       // antrian FIFO: langkah paling sedikit (abaikan biaya medan)
    const q = [s]; parent[s] = -1;
    for (let k = 0; k < q.length; k++) {
      const c = q[k]; visited.push(c);
      if (c === g) { found = true; break; }
      for (const n of nbrs(c)) if (parent[n] === -2) { parent[n] = c; q.push(n); }
    }
  } else if (algo === 'dfs') {                // tumpukan LIFO: menyelam dulu, tidak menjamin terpendek
    const seen = new Uint8Array(N), stack = [[s, -1]];
    while (stack.length) {
      const [c, p] = stack.pop();
      if (seen[c]) continue;
      seen[c] = 1; parent[c] = p; visited.push(c);
      if (c === g) { found = true; break; }
      const ns = nbrs(c);
      for (let k = ns.length - 1; k >= 0; k--) if (!seen[ns[k]]) stack.push([ns[k], c]);
    }
  } else if (algo === 'astar') {              // f = g + h, h = Manhattan x biaya minimum (admissible)
    const gs = new Float64Array(N).fill(Infinity), closed = new Uint8Array(N), pq = new MinHeap(); let tie = 0;
    gs[s] = 0; parent[s] = -1; pq.push(h(s), tie++, s);
    while (pq.size) {
      const [, , c] = pq.pop();
      if (closed[c]) continue;
      closed[c] = 1; visited.push(c);
      if (c === g) { found = true; break; }
      for (const n of nbrs(c)) {
        const ng = gs[c] + cost(cx(n), cy(n));
        if (ng < gs[n]) { gs[n] = ng; parent[n] = c; pq.push(ng + h(n), tie++, n); }
      }
    }
  } else throw new Error('algoritma tidak dikenal: ' + algo);

  const path = []; let total = 0;
  if (found) {
    for (let c = g; c !== -1; c = parent[c]) { path.push({ x: cx(c), y: cy(c) }); if (c !== s) total += cost(cx(c), cy(c)); }
    path.reverse();
  }
  return { algo, found, path, visited, steps: found ? path.length - 1 : 0, cost: found ? total : Infinity, expanded: visited.length, ms: nowMs() - t0 };
}

/* ------------------------------ FUZZY MAMDANI ---------------------------- */
/** Fungsi keanggotaan trapesium (a<=b<=c<=d); segitiga bila b==c; bahu bila a==b atau c==d. */
const trap = (x, a, b, c, d) => Math.max(0, Math.min(b > a ? (x - a) / (b - a) : 1, 1, d > c ? (d - x) / (d - c) : 1));

/**
 * Sistem fuzzy Mamdani: 2 masukan x 3 himpunan -> 1 keluaran x 3 himpunan, 9 aturan (semua kombinasi).
 * AND = min, implikasi = min, agregasi = max, defuzzifikasi = centroid.
 */
function makeFuzzy(def) {
  const ys = Array.from({ length: 101 }, (_, i) => i);   // keluaran 0..100
  const [n1, n2] = def.inputs;
  return {
    def,
    infer(v1, v2) {
      const mu = [n1, n2].map((inp, i) => {
        const o = {}; for (const k in inp.sets) o[k] = trap([v1, v2][i], ...inp.sets[k]); return o;
      });
      const agg = new Float64Array(101), fired = [];
      for (const a in n1.sets) for (const b in n2.sets) {
        const w = Math.min(mu[0][a], mu[1][b]), out = def.rules[a][b];
        if (w > 0) {
          fired.push({ a, b, out, w });
          for (let k = 0; k <= 100; k++) agg[k] = Math.max(agg[k], Math.min(w, trap(ys[k], ...def.out[out])));
        }
      }
      let num = 0, den = 0; for (let k = 0; k <= 100; k++) { num += agg[k] * ys[k]; den += agg[k]; }
      return { crisp: den ? num / den : 50, fired, mu, agg };
    }
  };
}

const OUT3 = { rendah: [0, 0, 20, 50], sedang: [20, 50, 50, 80], tinggi: [50, 80, 100, 100] };

/** Kecepatan pemburu: jarak ke pemain x kristal tersisa -> (lambat/sedang/cepat) -> pengali 0.62..1.04 */
const HUNTER_FUZZY = makeFuzzy({
  inputs: [
    { name: 'jarak', unit: 'petak', range: [0, 30], sets: { dekat: [0, 0, 3, 7], sedang: [3, 7, 7, 12], jauh: [7, 12, 30, 30] } },
    { name: 'kristal tersisa', unit: 'rasio', range: [0, 1], sets: { sedikit: [0, 0, .2, .5], sedang: [.2, .5, .5, .8], banyak: [.5, .8, 1, 1] } }
  ],
  out: { lambat: OUT3.rendah, sedang: OUT3.sedang, cepat: OUT3.tinggi },
  rules: {
    dekat:  { sedikit: 'sedang', sedang: 'sedang', banyak: 'lambat' },
    sedang: { sedikit: 'cepat',  sedang: 'sedang', banyak: 'lambat' },
    jauh:   { sedikit: 'cepat',  sedang: 'cepat',  banyak: 'sedang' }
  }
});
const hunterMult = (r) => 0.62 + 0.42 * r.crisp / 100;

/** Prioritas kristal untuk perencana rute: bahaya (jarak kristal ke pemburu terdekat) x energi lari -> prioritas */
const PLANNER_FUZZY = makeFuzzy({
  inputs: [
    { name: 'jarak ke pemburu', unit: 'petak', range: [0, 30], sets: { dekat: [0, 0, 3, 7], sedang: [3, 7, 7, 12], jauh: [7, 12, 30, 30] } },
    { name: 'energi lari', unit: '%', range: [0, 100], sets: { rendah: [0, 0, 20, 50], sedang: [20, 50, 50, 80], tinggi: [50, 80, 100, 100] } }
  ],
  out: OUT3,
  rules: {
    dekat:  { rendah: 'rendah', sedang: 'rendah', tinggi: 'sedang' },
    sedang: { rendah: 'rendah', sedang: 'sedang', tinggi: 'tinggi' },
    jauh:   { rendah: 'sedang', sedang: 'tinggi', tinggi: 'tinggi' }
  }
});

/* --------------------- perencana rute: matriks biaya + urutan ------------- */
/** nodes[0]=awal, nodes[1..n]=kristal, nodes[n+1]=portal. D[i][j] = biaya jalur i->j (i dalam 0..n, j dalam 1..n+1) */
function buildMatrix(nodes, W, H, cost, algo) {
  const n = nodes.length - 2, D = Array.from({ length: n + 2 }, () => new Array(n + 2).fill(0));
  const legs = {}; let expanded = 0, ms = 0;
  for (let i = 0; i <= n; i++) for (let j = 1; j <= n + 1; j++) {
    if (i === j) continue;
    const r = search(algo, nodes[i], nodes[j], W, H, cost);
    legs[i + '>' + j] = r; D[i][j] = r.cost; expanded += r.expanded; ms += r.ms;
  }
  return { D, legs, expanded, ms, n };
}

const routeCost = (D, order) => { let t = 0, prev = 0; for (const j of order) { t += D[prev][j + 1]; prev = j + 1; } return t + D[prev][order.length + 1]; };

/** Urutan kunjungan kristal. Tiap langkah memilih kristal dengan skor terkecil:
 *  skor = biaya jalur A* dari posisi sekarang / (0.05 + prioritas Fuzzy)^3. Prioritas tinggi => skor kecil => didatangi lebih dulu. */
function pickOrder(D, w) {
  const left = new Set(w.map((_, i) => i)), order = []; let prev = 0;
  while (left.size) {
    let best = -1, bs = Infinity;
    for (const j of left) { const sc = D[prev][j + 1] / (0.05 + w[j]) ** 3; if (sc < bs) { bs = sc; best = j; } }
    order.push(best); left.delete(best); prev = best + 1;
  }
  return order;
}

/** Prioritas -> bobot 0..1. Fuzzy: dari PLANNER_FUZZY. Tanpa fuzzy: ambang tegas (aman = 1, bahaya = 0). */
function crystalWeights(targets, hunters, energi, useFuzzy, ambang) {
  return targets.map((t) => {
    const d = hunters.length ? Math.min(...hunters.map((h) => Math.abs(h.x - t.x) + Math.abs(h.y - t.y))) : 30;
    return useFuzzy ? PLANNER_FUZZY.infer(d, energi).crisp / 100 : (d >= ambang ? 1 : 0);
  });
}

if (typeof module !== 'undefined') module.exports = { DIRS, ALGOS, ALGO_NAME, search, trap, makeFuzzy, HUNTER_FUZZY, PLANNER_FUZZY, hunterMult, buildMatrix, routeCost, pickOrder, crystalWeights };
