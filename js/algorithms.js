'use strict';
/* ==========================================================================
   algorithms.js  —  inti AI (tanpa DOM, bisa dites di Node)
   BFS · DFS · A* · Fuzzy Logic (Sugeno, fungsi keanggotaan trapesium)
   ========================================================================== */

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // atas, kanan, bawah, kiri

/**
 * Pencarian jalur pada grid W×H.
 * @param {'bfs'|'dfs'|'astar'} algo
 * @param {{x,y}} start  @param {{x,y}} goal
 * @param {(x,y)=>boolean} blocked  true bila sel tidak boleh dilewati
 * @returns {{visited:number[], path:{x,y}[], found:boolean}}
 *   visited = urutan sel yang DIEKSPANSI (indeks y*W+x), path = start..goal
 */
function search(algo, start, goal, W, H, blocked) {
  const N = W * H;
  const s = start.y * W + start.x;
  const g = goal.y * W + goal.x;
  const parent = new Int32Array(N).fill(-2);
  const visited = [];
  let found = false;

  const nbrs = (i) => {
    const x = i % W, y = (i / W) | 0, out = [];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (blocked(nx, ny)) continue;
      out.push(ny * W + nx);
    }
    return out;
  };

  if (algo === 'bfs') {
    // Antrian FIFO -> melebar level demi level, menjamin jalur terpendek
    const queue = [s]; parent[s] = -1;
    for (let head = 0; head < queue.length; head++) {
      const c = queue[head];
      visited.push(c);
      if (c === g) { found = true; break; }
      for (const n of nbrs(c)) if (parent[n] === -2) { parent[n] = c; queue.push(n); }
    }
  } else if (algo === 'dfs') {
    // Stack LIFO -> menyelam sedalam mungkin dulu, jalur TIDAK menjamin terpendek
    const seen = new Uint8Array(N);
    const stack = [[s, -1]];
    while (stack.length) {
      const [c, p] = stack.pop();
      if (seen[c]) continue;
      seen[c] = 1; parent[c] = p;
      visited.push(c);
      if (c === g) { found = true; break; }
      const ns = nbrs(c);
      for (let k = ns.length - 1; k >= 0; k--) if (!seen[ns[k]]) stack.push([ns[k], c]);
    }
  } else {
    // A*: f(n) = g(n) + h(n), h = jarak Manhattan (admissible untuk grid 4 arah)
    const gs = new Float64Array(N).fill(Infinity);
    const closed = new Uint8Array(N);
    const h = (i) => Math.abs((i % W) - goal.x) + Math.abs(((i / W) | 0) - goal.y);
    gs[s] = 0; parent[s] = -1;
    const open = [s];
    while (open.length) {
      let bi = 0, bf = Infinity, bh = Infinity;
      for (let k = 0; k < open.length; k++) {
        const hk = h(open[k]), fk = gs[open[k]] + hk;
        if (fk < bf || (fk === bf && hk < bh)) { bf = fk; bh = hk; bi = k; }
      }
      const c = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (closed[c]) continue;
      closed[c] = 1;
      visited.push(c);
      if (c === g) { found = true; break; }
      for (const n of nbrs(c)) {
        if (closed[n]) continue;
        const ng = gs[c] + 1;
        if (ng < gs[n]) { gs[n] = ng; parent[n] = c; open.push(n); }
      }
    }
  }

  const path = [];
  if (found) {
    for (let c = g; c !== -1; c = parent[c]) path.push({ x: c % W, y: (c / W) | 0 });
    path.reverse();
  }
  return { visited, path, found };
}

/** Jumlah sel yang bisa dijangkau dari (x,y) (flood fill / BFS). */
function floodCount(x, y, W, H, blocked) {
  const seen = new Uint8Array(W * H);
  const q = [y * W + x]; seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const c = q[h], cx = c % W, cy = (c / W) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const k = ny * W + nx;
      if (seen[k] || blocked(nx, ny)) continue;
      seen[k] = 1; q.push(k);
    }
  }
  return q.length;
}

/* ---------------------------- FUZZY LOGIC ------------------------------- */

/** Fungsi keanggotaan trapesium (a<b<=c<d). Segitiga bila b==c. */
const trap = (x, a, b, c, d) =>
  Math.max(0, Math.min(b > a ? (x - a) / (b - a) : 1, 1, d > c ? (d - x) / (d - c) : 1));

/**
 * Inferensi fuzzy (model Sugeno) untuk menilai satu langkah ular.
 *  fill : ruang bebas yang terjangkau / panjang ular
 *  nd   : jarak Manhattan ke makanan, dinormalisasi 0..1
 *  ray  : jumlah sel kosong lurus ke depan (0..6)
 *  prog : perubahan jarak ke makanan bila langkah diambil (+1 mendekat, -1 menjauh)
 * @returns {{score:number, rules:{name,strength,out}[], sets:object}}
 */
function fuzzyEvaluate(fill, nd, ray, prog = 0) {
  const space = {
    sempit: trap(fill, -1, 0, 1, 1.8),
    sedang: trap(fill, 1, 1.8, 2.5, 4),
    luas:   trap(fill, 2.5, 4, 1e9, 1e9 + 1),
  };
  const food = {
    dekat:  trap(nd, -1, 0, 0.1, 0.3),
    sedang: trap(nd, 0.1, 0.3, 0.4, 0.6),
    jauh:   trap(nd, 0.4, 0.6, 9, 10),
  };
  const front = {
    rapat: trap(ray, -1, 0, 0, 2),
    bebas: trap(ray, 1, 3, 9, 10),
  };
  const m = Math.min;
  const dir = { dekati: Math.max(0, Math.min(1, prog)), jauhi: Math.max(0, Math.min(1, -prog)) };
  const rules = [
    { name: 'Ruang SEMPIT → hindari',                 strength: space.sempit,                    out: 0 },
    { name: 'Ruang LUAS & makanan DEKAT → kejar',     strength: m(space.luas, food.dekat),       out: 100 },
    { name: 'Ruang LUAS & makanan SEDANG → maju',     strength: m(space.luas, food.sedang),      out: 75 },
    { name: 'Ruang LUAS & makanan JAUH → jelajah',    strength: m(space.luas, food.jauh),        out: 55 },
    { name: 'Ruang SEDANG & makanan DEKAT → hati2',   strength: m(space.sedang, food.dekat),     out: 70 },
    { name: 'Ruang SEDANG & makanan SEDANG',          strength: m(space.sedang, food.sedang),    out: 50 },
    { name: 'Ruang SEDANG & makanan JAUH → waspada',  strength: m(space.sedang, food.jauh),      out: 35 },
    { name: 'MENDEKATI makanan & ruang aman → ambil', strength: m(dir.dekati, 1 - space.sempit), out: 95 },
    { name: 'MENJAUHI makanan → kurangi',          strength: dir.jauhi,                       out: 25 },
    { name: 'Depan RAPAT → belok',                    strength: front.rapat,                     out: 20 },
    { name: 'Depan BEBAS & makanan DEKAT → gas',      strength: m(front.bebas, food.dekat),      out: 90 },
  ];
  let num = 0, den = 0;
  for (const r of rules) { num += r.strength * r.out; den += r.strength; }
  return { score: den > 0 ? num / den : 50, rules, sets: { space, food, front } };
}

if (typeof module !== 'undefined') module.exports = { DIRS, search, floodCount, trap, fuzzyEvaluate };
