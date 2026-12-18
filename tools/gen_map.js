'use strict';
// Membuat peta lab deterministik (seed tetap) lalu mencetak baris peta ASCII untuk js/config.js
const W = 25, H = 17;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const seed = +ARGV[0] || 7, R = rng(seed), ri = (n) => Math.floor(R() * n);
const w = new Uint8Array(W * H).fill(1), I = (x, y) => y * W + x;
const st = [[1, 1]]; w[I(1, 1)] = 0;
while (st.length) {
  const [x, y] = st[st.length - 1];
  const o = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy])
    .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && w[I(nx, ny)]);
  if (!o.length) { st.pop(); continue; }
  const [nx, ny, dx, dy] = o[ri(o.length)]; w[I(x + dx / 2, y + dy / 2)] = 0; w[I(nx, ny)] = 0; st.push([nx, ny]);
}
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
  if (!w[I(x, y)]) continue;
  const h = !w[I(x - 1, y)] && !w[I(x + 1, y)], v = !w[I(x, y - 1)] && !w[I(x, y + 1)];
  if ((h || v) && R() < .34) w[I(x, y)] = 0;
}
const g = []; for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(w[I(x, y)] ? '#' : '.'); }
// medan: kabut (~) dan lumpur (%)
function blob(ch, n) {
  let x = 1 + ri(W - 2), y = 1 + ri(H - 2);
  for (let k = 0, put = 0; k < 80 && put < n; k++) {
    if (g[y][x] === '.') { g[y][x] = ch; put++; }
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][ri(4)];
    if (x + dx > 0 && x + dx < W - 1 && y + dy > 0 && y + dy < H - 1) { x += dx; y += dy; }
  }
}
for (let i = 0; i < 6; i++) blob('~', 9);
for (let i = 0; i < 4; i++) blob('%', 5);
// jarak BFS dari (1,1)
const d = new Int16Array(W * H).fill(-1), q = [[1, 1]]; d[I(1, 1)] = 0;
for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (g[ny][nx] !== '#' && d[I(nx, ny)] < 0) { d[I(nx, ny)] = d[I(x, y)] + 1; q.push([nx, ny]); } } }
let far = 0, fi = 0; q.forEach(([x, y]) => { if (d[I(x, y)] > far) { far = d[I(x, y)]; fi = I(x, y); } });
const mark = (x, y, c) => { g[y][x] = c; };
mark(1, 1, 'S'); mark(fi % W, (fi / W) | 0, 'X');
const placed = [[1, 1], [fi % W, (fi / W) | 0]];
const cand = q.map(([x, y]) => [x, y]).filter(([x, y]) => g[y][x] === '.' && d[I(x, y)] >= 4);
for (let n = 1; n <= 8; n++) {
  for (let tries = 0; tries < 500; tries++) {
    const [x, y] = cand[ri(cand.length)];
    if (g[y][x] !== '.' || placed.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < 5)) continue;
    mark(x, y, String(n)); placed.push([x, y]); break;
  }
}
for (let n = 0; n < 2; n++) for (let t = 0; t < 500; t++) {
  const [x, y] = cand[ri(cand.length)];
  if (g[y][x] !== '.' || d[I(x, y)] < far * .5) continue; mark(x, y, 'H'); break;
}
print(g.map((r) => r.join('')).join('\n'));
