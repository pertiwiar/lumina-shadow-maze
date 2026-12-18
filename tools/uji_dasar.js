const C = LUMINA_CONFIG, W = C.peta[0].length, H = C.peta.length, B = C.biaya;
const cost = (x, y) => ({ '#': Infinity, '~': B.kabut, '%': B.lumpur }[C.peta[y][x]] ?? B.normal);
const pos = {}, hunters = [];
C.peta.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'S' || ch === 'X' || /[1-8]/.test(ch)) pos[ch] = { x, y }; if (ch === 'H') hunters.push({ x, y }); }));
print('W,H=' + W + ',' + H + ' pos=' + JSON.stringify(pos));
for (const [a, b] of C.pasangan) print(a + '>' + b + ' ' + ALGOS.map((al) => { const r = search(al, pos[a], pos[b], W, H, cost); return ALGO_NAME[al] + ':c' + r.cost + '/s' + r.steps + '/n' + r.expanded; }).join('  '));
// optimalitas A* vs UCS(h=0)
let bad = 0, tot = 0; const keys = Object.keys(pos);
for (const a of keys) for (const b of keys) if (a !== b) { tot++; const x = search('astar', pos[a], pos[b], W, H, cost).cost, y = search('astar', pos[a], pos[b], W, H, cost, 0).cost; if (x !== y) bad++; }
print('A* vs Dijkstra tidak sama: ' + bad + '/' + tot);
// planner dua kondisi
const targets = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => pos[i]);
const nodes = [pos.S, ...targets, pos.X];
const m = buildMatrix(nodes, W, H, cost, 'astar');
for (const k of C.kondisi) {
  const hs = k.pemburu.map(([x, y]) => ({ x, y }));
  for (const fz of [true, false]) {
    const w = crystalWeights(targets, hs, k.energi, fz, C.ambangTegas), o = pickOrder(m.D, w);
    print(k.nama + ' fuzzy=' + fz + ' w=' + w.map((x) => x.toFixed(2)).join(',') + ' urutan=' + o.map((i) => i + 1).join('') + ' biaya=' + routeCost(m.D, o));
  }
}
