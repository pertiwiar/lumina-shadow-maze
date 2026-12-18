'use strict';
/* ==========================================================================
   maze.js — Maze Lab: generator labirin (DFS) + visualisasi BFS / DFS / A*
   ========================================================================== */

const MW = 31, MH = 21, MC = 27;
const MZ_COLOR = { bfs: '#22e3ff', dfs: '#8b5cff', astar: '#ffc83d' };
const MZ_HUE   = { bfs: 190, dfs: 265, astar: 42 };
const MZ_NAME  = { bfs: 'BFS', dfs: 'DFS', astar: 'A*' };

const MazeApp = (() => {
  let canvas, ctx, walls, start, goal, algo = 'bfs', anim = null, drag = null, speed = 6;
  let loops = true;
  const $ = (id) => document.getElementById(id);
  const idx = (x, y) => y * MW + x;

  function generate() {
    walls = new Uint8Array(MW * MH).fill(1);
    // Recursive backtracker = DFS: gali dibuat dengan menjelajah sedalam mungkin lalu backtrack
    const stack = [[1, 1]]; walls[idx(1, 1)] = 0;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const opts = [[2, 0], [-2, 0], [0, 2], [0, -2]]
        .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
        .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < MW - 1 && ny < MH - 1 && walls[idx(nx, ny)]);
      if (!opts.length) { stack.pop(); continue; }
      const [nx, ny, dx, dy] = opts[(Math.random() * opts.length) | 0];
      walls[idx(x + dx / 2, y + dy / 2)] = 0; walls[idx(nx, ny)] = 0;
      stack.push([nx, ny]);
    }
    if (loops) { // buka beberapa dinding agar ada banyak jalur alternatif (BFS vs A* jadi terlihat bedanya)
      for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
        if (!walls[idx(x, y)]) continue;
        const h = !walls[idx(x - 1, y)] && !walls[idx(x + 1, y)], v = !walls[idx(x, y - 1)] && !walls[idx(x, y + 1)];
        if ((h || v) && Math.random() < 0.14) walls[idx(x, y)] = 0;
      }
    }
    start = { x: 1, y: 1 }; goal = { x: MW - 2, y: MH - 2 };
    anim = null; clearStats();
  }

  function clearStats() { $('mz-nodes').textContent = '–'; $('mz-path').textContent = '–'; $('mz-time').textContent = '–'; }

  function run(a = algo) {
    const t0 = performance.now();
    const r = search(a, start, goal, MW, MH, (x, y) => walls[idx(x, y)] === 1);
    const ms = performance.now() - t0;
    anim = { algo: a, visited: r.visited, path: r.path, found: r.found, i: 0, p: 0, hold: 0 };
    $('mz-nodes').textContent = r.visited.length;
    $('mz-path').textContent = r.found ? r.path.length - 1 : 'Buntu!';
    $('mz-time').textContent = ms.toFixed(2) + ' ms';
  }

  function compare() {
    const rows = ['bfs', 'dfs', 'astar'].map(a => {
      const t0 = performance.now();
      const r = search(a, start, goal, MW, MH, (x, y) => walls[idx(x, y)] === 1);
      return { a, nodes: r.visited.length, len: r.found ? r.path.length - 1 : null, ms: performance.now() - t0 };
    });
    const minN = Math.min(...rows.map(r => r.nodes));
    const minL = Math.min(...rows.filter(r => r.len !== null).map(r => r.len));
    $('mz-table').innerHTML = rows.map(r =>
      `<tr><td><span class="dot" style="background:${MZ_COLOR[r.a]};box-shadow:0 0 8px ${MZ_COLOR[r.a]}"></span>${MZ_NAME[r.a]}</td>
       <td class="${r.nodes === minN ? 'good' : ''}">${r.nodes}</td>
       <td class="${r.len === minL ? 'good' : ''}">${r.len ?? '–'}</td>
       <td>${r.ms.toFixed(2)}</td></tr>`).join('');
  }

  function update() {
    if (!anim) return;
    const total = anim.visited.length;
    if (anim.i < total) anim.i = Math.min(total, anim.i + speed);
    else if (anim.found && anim.p < anim.path.length) anim.p += 1.2;
  }

  /* -------------------------------- gambar -------------------------------- */
  function draw(t) {
    const W = MW * MC, H = MH * MC;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a0d20'); bg.addColorStop(1, '#070812');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // sel yang sudah dikunjungi (gradasi urutan ekspansi)
    if (anim) {
      const n = anim.visited.length, hue = MZ_HUE[anim.algo];
      for (let k = 0; k < Math.floor(anim.i); k++) {
        const i = anim.visited[k], x = i % MW, y = (i / MW) | 0, fresh = Math.floor(anim.i) - k;
        const lit = fresh < 14 ? 1 - fresh / 14 : 0;
        ctx.fillStyle = `hsla(${hue + 50 * (k / n)}, 90%, ${48 + 22 * lit}%, ${.16 + .38 * (k / n) + .4 * lit})`;
        rrect(ctx, x * MC + 1.5, y * MC + 1.5, MC - 3, MC - 3, 6); ctx.fill();
      }
    }
    // dinding
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (!walls[idx(x, y)]) continue;
      const g = ctx.createLinearGradient(x * MC, y * MC, x * MC, y * MC + MC);
      g.addColorStop(0, '#242a5c'); g.addColorStop(1, '#141838');
      ctx.fillStyle = g; rrect(ctx, x * MC + 1, y * MC + 1, MC - 2, MC - 2, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(120,150,255,.22)'; ctx.lineWidth = 1; ctx.stroke();
    }
    // jalur akhir
    if (anim && anim.found && anim.p > 0) {
      const col = MZ_COLOR[anim.algo], n = Math.min(anim.path.length, Math.floor(anim.p));
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [w, a, c] of [[11, .22, col], [5, 1, '#ffffff']]) {
        ctx.lineWidth = w; ctx.strokeStyle = c === '#ffffff' ? c : rgba(c, a); ctx.shadowColor = col; ctx.shadowBlur = 18;
        ctx.beginPath();
        for (let k = 0; k < n; k++) { const p = anim.path[k]; k ? ctx.lineTo((p.x + .5) * MC, (p.y + .5) * MC) : ctx.moveTo((p.x + .5) * MC, (p.y + .5) * MC); }
        ctx.stroke();
      }
      ctx.restore();
    }
    if (anim && !anim.found && anim.i >= anim.visited.length) {
      ctx.fillStyle = '#ff3d9a'; ctx.font = '800 34px Orbitron, sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = '#ff3d9a'; ctx.shadowBlur = 20; ctx.fillText('TIDAK ADA JALUR', W / 2, H / 2); ctx.shadowBlur = 0;
    }
    orb(start, '#b6ff3b', t, 'S'); orb(goal, '#ff3d9a', t + 400, 'G');
  }

  function orb(c, color, t, label) {
    const x = (c.x + .5) * MC, y = (c.y + .5) * MC, p = 1 + Math.sin(t / 260) * .12;
    const g = ctx.createRadialGradient(x, y, 1, x, y, MC * .95 * p);
    g.addColorStop(0, '#fff'); g.addColorStop(.3, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, MC * .95 * p, 0, 7); ctx.fill();
    ctx.fillStyle = '#05060d'; ctx.font = '800 13px Orbitron, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 1); ctx.textBaseline = 'alphabetic';
  }

  /* ------------------------------ interaksi ------------------------------ */
  function cellAt(e) {
    const r = canvas.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) / r.width * MW), y: Math.floor((e.clientY - r.top) / r.height * MH) };
  }
  function pointerDown(e) {
    const c = cellAt(e); if (c.x < 0 || c.y < 0 || c.x >= MW || c.y >= MH) return;
    canvas.setPointerCapture(e.pointerId);
    if (c.x === start.x && c.y === start.y) drag = { type: 'start' };
    else if (c.x === goal.x && c.y === goal.y) drag = { type: 'goal' };
    else { const v = walls[idx(c.x, c.y)] ? 0 : 1; drag = { type: 'paint', v }; paint(c, v); }
  }
  function pointerMove(e) {
    if (!drag) return;
    const c = cellAt(e); if (c.x < 1 || c.y < 1 || c.x > MW - 2 || c.y > MH - 2) return;
    if (drag.type === 'paint') paint(c, drag.v);
    else if (!walls[idx(c.x, c.y)]) {
      const other = drag.type === 'start' ? goal : start;
      if (c.x === other.x && c.y === other.y) return;
      (drag.type === 'start' ? start : goal).x = c.x; (drag.type === 'start' ? start : goal).y = c.y;
      anim = null; clearStats();
    }
  }
  function paint(c, v) {
    if (c.x < 1 || c.y < 1 || c.x > MW - 2 || c.y > MH - 2) return;
    if ((c.x === start.x && c.y === start.y) || (c.x === goal.x && c.y === goal.y)) return;
    if (walls[idx(c.x, c.y)] !== v) { walls[idx(c.x, c.y)] = v; anim = null; clearStats(); }
  }

  function init() {
    canvas = $('mz-canvas'); canvas.width = MW * MC * 2; canvas.height = MH * MC * 2;
    ctx = canvas.getContext('2d'); ctx.scale(2, 2);
    document.querySelectorAll('#mz-algos .abtn').forEach(b => {
      b.style.setProperty('--c', MZ_COLOR[b.dataset.algo]);
      b.addEventListener('click', () => {
        algo = b.dataset.algo;
        document.querySelectorAll('#mz-algos .abtn').forEach(x => x.classList.toggle('active', x === b));
        run(algo);
      });
    });
    $('mz-run').addEventListener('click', () => run());
    $('mz-gen').addEventListener('click', () => { generate(); compare(); });
    $('mz-clear').addEventListener('click', () => {
      walls.fill(0);
      for (let x = 0; x < MW; x++) { walls[idx(x, 0)] = 1; walls[idx(x, MH - 1)] = 1; }
      for (let y = 0; y < MH; y++) { walls[idx(0, y)] = 1; walls[idx(MW - 1, y)] = 1; }
      anim = null; clearStats();
    });
    $('mz-compare').addEventListener('click', compare);
    $('mz-speed').addEventListener('input', e => { speed = +e.target.value; });
    $('mz-loops').addEventListener('change', e => { loops = e.target.checked; });
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    window.addEventListener('pointerup', () => { if (drag) { drag = null; compare(); } });
    generate(); compare();
  }
  return { init, update, draw };
})();
