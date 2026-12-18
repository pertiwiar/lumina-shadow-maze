'use strict';
/* ==========================================================================
   snake.js — Snake AI Arena: logika game, otak AI, render neon
   ========================================================================== */

const SW = 30, SH = 20, SC = 28;
const MODE_COLOR = { manual: '#ff7ac8', bfs: '#22e3ff', dfs: '#8b5cff', astar: '#ffc83d', fuzzy: '#b6ff3b' };
const MODE_HUE   = { manual: 325, bfs: 190, dfs: 265, astar: 42, fuzzy: 85 };
const MODE_NAME  = { manual: 'Manual', bfs: 'BFS', dfs: 'DFS', astar: 'A*', fuzzy: 'Fuzzy' };
const AI_MODES = ['bfs', 'dfs', 'astar', 'fuzzy'];

/* ------------------------------ LOGIKA GAME ----------------------------- */
const inb = (x, y) => x >= 0 && y >= 0 && x < SW && y < SH;

function newGame() {
  const cx = SW >> 1, cy = SH >> 1;
  const G = {
    snake: [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }],
    dir: [1, 0], food: null, score: 0, alive: true, won: false, reason: '',
    plan: [], explored: [], nodes: 0, pathLen: 0, hunger: 0, steps: 0,
    status: '', fuzzy: null, queue: [],
  };
  spawnFood(G);
  return G;
}

function spawnFood(G) {
  const occ = new Uint8Array(SW * SH);
  for (const s of G.snake) occ[s.y * SW + s.x] = 1;
  const free = [];
  for (let i = 0; i < occ.length; i++) if (!occ[i]) free.push(i);
  if (!free.length) { G.won = true; G.alive = false; G.reason = 'MENANG! Papan penuh 🏆'; return; }
  const i = free[(Math.random() * free.length) | 0];
  G.food = { x: i % SW, y: (i / SW) | 0 };
}

/** peta sel terblokir (badan ular; ekor dianggap bebas karena akan bergerak) */
function occupancy(G) {
  const occ = new Uint8Array(SW * SH);
  for (let i = 0; i < G.snake.length - 1; i++) occ[G.snake[i].y * SW + G.snake[i].x] = 1;
  return occ;
}

function bestSpaceDir(G, blocked) {
  const h = G.snake[0]; let best = null, bv = -1;
  for (const d of DIRS) {
    const nx = h.x + d[0], ny = h.y + d[1];
    if (!inb(nx, ny) || blocked(nx, ny)) continue;
    const v = floodCount(nx, ny, SW, SH, (x, y) => blocked(x, y) || (x === h.x && y === h.y));
    if (v > bv) { bv = v; best = d; }
  }
  return best;
}

function aiDir(G, mode) {
  const head = G.snake[0], occ = occupancy(G);
  const blocked = (x, y) => occ[y * SW + x] === 1;
  if (mode === 'fuzzy') return fuzzyDir(G, blocked);

  if (G.plan.length) {
    const n = G.plan[0];
    if (!inb(n.x, n.y) || blocked(n.x, n.y) || Math.abs(n.x - head.x) + Math.abs(n.y - head.y) !== 1) G.plan = [];
  }
  if (!G.plan.length) {
    const r = search(mode, head, G.food, SW, SH, blocked);
    G.explored = r.visited; G.nodes = r.visited.length;
    if (r.found) {
      G.plan = r.path.slice(1); G.pathLen = G.plan.length;
      G.status = `Jalur ke makanan ditemukan (${G.pathLen} langkah)`;
    } else {
      // tidak ada jalur ke makanan -> mode bertahan: ikuti ekor / ruang terluas
      const tail = G.snake[G.snake.length - 1];
      const r2 = search('bfs', head, tail, SW, SH, blocked);
      G.pathLen = 0;
      if (r2.found && r2.path.length > 1) { G.plan = [r2.path[1]]; G.status = '⚠ Tak ada jalur → mengikuti ekor'; }
      else {
        const d = bestSpaceDir(G, blocked);
        if (!d) return null;
        G.status = '⚠ Terjepit → cari ruang terluas';
        return d;
      }
    }
  }
  const n = G.plan.shift();
  return [n.x - head.x, n.y - head.y];
}

function fuzzyDir(G, blocked) {
  const head = G.snake[0], f = G.food;
  const cands = [];
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = DIRS[i];
    if (dx === -G.dir[0] && dy === -G.dir[1]) { cands.push({ i, dead: true, score: -1 }); continue; }
    const nx = head.x + dx, ny = head.y + dy;
    if (!inb(nx, ny) || blocked(nx, ny)) { cands.push({ i, dead: true, score: -1 }); continue; }
    const blk = (x, y) => blocked(x, y) || (x === head.x && y === head.y);
    const fill = floodCount(nx, ny, SW, SH, blk) / G.snake.length;
    const nd = (Math.abs(nx - f.x) + Math.abs(ny - f.y)) / (SW + SH - 2);
    let ray = 0, rx = nx + dx, ry = ny + dy;
    while (ray < 6 && inb(rx, ry) && !blk(rx, ry)) { ray++; rx += dx; ry += dy; }
    const prog = (Math.abs(head.x - f.x) + Math.abs(head.y - f.y)) - (Math.abs(nx - f.x) + Math.abs(ny - f.y));
    const ev = fuzzyEvaluate(fill, nd, ray, prog);
    cands.push({ i, dead: false, score: ev.score - nd * 0.01, ev, fill, nd, ray });
  }
  let best = null;
  for (const c of cands) if (!c.dead && (!best || c.score > best.score)) best = c;
  G.fuzzy = { cands, best };
  G.explored = []; G.nodes = cands.filter(c => !c.dead).length; G.plan = [];
  G.pathLen = 0;
  if (!best) return null;
  G.status = `Fuzzy memilih ${['↑', '→', '↓', '←'][best.i]} (skor ${best.score.toFixed(0)})`;
  return DIRS[best.i];
}

/** satu langkah game. return 'eat' | 'die' | null */
function stepGame(G, mode) {
  if (!G.alive) return null;
  let d;
  if (mode === 'manual') {
    while (G.queue.length) {
      const q = G.queue.shift();
      if (!(q[0] === -G.dir[0] && q[1] === -G.dir[1])) { d = q; break; }
    }
    d = d || G.dir;
  } else d = aiDir(G, mode);

  G.steps++; G.hunger++;
  if (!d) { G.alive = false; G.reason = 'Terjebak: tidak ada gerakan aman'; return 'die'; }
  G.dir = d;
  const h = G.snake[0], nx = h.x + d[0], ny = h.y + d[1];
  const eating = nx === G.food.x && ny === G.food.y;
  if (!inb(nx, ny)) { G.alive = false; G.reason = 'Menabrak dinding'; return 'die'; }
  const body = eating ? G.snake : G.snake.slice(0, -1);
  if (body.some(s => s.x === nx && s.y === ny)) { G.alive = false; G.reason = 'Menabrak badan sendiri'; return 'die'; }

  G.snake.unshift({ x: nx, y: ny });
  if (eating) {
    G.score++; G.hunger = 0; G.plan = [];
    spawnFood(G);
    return 'eat';
  }
  G.snake.pop();
  if (G.hunger > SW * SH * 1.5) { G.alive = false; G.reason = 'Kelaparan (berputar-putar)'; return 'die'; }
  return null;
}

/* ------------------------------ STATISTIK -------------------------------- */
const STATS_KEY = 'ai-arena-stats-v1';
let stats = {};
try { stats = JSON.parse(localStorage.getItem(STATS_KEY)) || {}; } catch (e) { stats = {}; }
for (const m of ['manual', ...AI_MODES]) stats[m] = stats[m] || { games: 0, best: 0, total: 0 };
function recordGame(mode, score) {
  const s = stats[mode]; s.games++; s.total += score; s.best = Math.max(s.best, score);
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) { /* abaikan */ }
}

/* -------------------------------- RENDER -------------------------------- */
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

const SnakeApp = (() => {
  let canvas, ctx, G, mode = 'astar', paused = false, acc = 0, particles = [], restartAt = 0;
  let showExplore = true, auto = true, tps = 14, shake = 0;
  const $ = (id) => document.getElementById(id);

  function reset() { G = newGame(); acc = 0; restartAt = 0; renderPanel(); }

  function burst(x, y, hue) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.2;
      particles.push({ x: (x + .5) * SC, y: (y + .5) * SC, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, hue });
    }
  }

  function finishIfDead() {
    if (!G.alive && !G.recorded) {
      G.recorded = true; recordGame(mode, G.score); renderBoard();
      if (!G.won) shake = 10;
      if (auto && mode !== 'manual') restartAt = performance.now() + 1100;
    }
  }

  function tick() {
    const r = stepGame(G, mode);
    if (r === 'eat') burst(G.snake[0].x, G.snake[0].y, MODE_HUE[mode]);
    finishIfDead();
    renderPanel();
  }

  function update(dt, now) {
    if (restartAt && now >= restartAt) reset();
    if (paused || !G.alive) return;
    acc += dt;
    const step = 1000 / tps;
    let n = 0;
    while (acc >= step && n++ < 6) { acc -= step; tick(); if (!G.alive) break; }
  }

  /* ------------------------------ gambar ------------------------------ */
  function draw(t) {
    const W = SW * SC, H = SH * SC, col = MODE_COLOR[mode], hue = MODE_HUE[mode];
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .86; if (shake < .4) shake = 0; }
    const bg = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * .65);
    bg.addColorStop(0, '#0d1024'); bg.addColorStop(1, '#05060d');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);

    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
      if ((x + y) & 1) { ctx.fillStyle = 'rgba(120,140,255,.028)'; ctx.fillRect(x * SC, y * SC, SC, SC); }
    }
    ctx.strokeStyle = 'rgba(120,140,255,.06)'; ctx.lineWidth = 1;
    ctx.strokeRect(.5, .5, W - 1, H - 1);

    // sel yang dieksplorasi algoritma
    if (showExplore && G.explored.length) {
      const n = G.explored.length;
      for (let k = 0; k < n; k++) {
        const i = G.explored[k], x = i % SW, y = (i / SW) | 0;
        ctx.fillStyle = rgba(col, .05 + .13 * (k / n));
        rrect(ctx, x * SC + 3, y * SC + 3, SC - 6, SC - 6, 7); ctx.fill();
      }
    }
    // jalur rencana
    if (G.plan.length && mode !== 'manual') {
      ctx.save();
      ctx.setLineDash([7, 9]); ctx.lineDashOffset = -t / 35;
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo((G.snake[0].x + .5) * SC, (G.snake[0].y + .5) * SC);
      for (const p of G.plan) ctx.lineTo((p.x + .5) * SC, (p.y + .5) * SC);
      ctx.stroke(); ctx.restore();
    }
    // arah kandidat fuzzy
    if (mode === 'fuzzy' && G.fuzzy && G.alive) {
      const h = G.snake[0];
      for (const c of G.fuzzy.cands) {
        if (c.dead) continue;
        const [dx, dy] = DIRS[c.i], isBest = c === G.fuzzy.best;
        const len = 8 + (c.score / 100) * 34;
        ctx.save(); ctx.strokeStyle = rgba(col, isBest ? .95 : .35); ctx.lineWidth = isBest ? 4 : 2; ctx.lineCap = 'round';
        ctx.shadowColor = col; ctx.shadowBlur = isBest ? 14 : 0;
        ctx.beginPath(); ctx.moveTo((h.x + .5) * SC, (h.y + .5) * SC);
        ctx.lineTo((h.x + .5) * SC + dx * len, (h.y + .5) * SC + dy * len); ctx.stroke(); ctx.restore();
      }
    }
    // makanan
    const f = G.food;
    if (f) {
      const pulse = 1 + Math.sin(t / 220) * .12, fx = (f.x + .5) * SC, fy = (f.y + .5) * SC;
      const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, SC * 1.1 * pulse);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.25, '#ff3d9a'); g.addColorStop(1, 'rgba(255,61,154,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, SC * 1.1 * pulse, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, fy, 4.5 * pulse, 0, 7); ctx.fill();
    }
    // ular
    const sn = G.snake, L = sn.length;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = L - 1; i >= 1; i--) {
      const a = sn[i], b = sn[i - 1], k = i / L;
      ctx.strokeStyle = `hsl(${hue + k * 40}, 90%, ${62 - 30 * k}%)`;
      ctx.shadowColor = `hsl(${hue}, 100%, 60%)`; ctx.shadowBlur = G.alive ? 12 : 0;
      ctx.lineWidth = SC * (.78 - .3 * k);
      ctx.beginPath(); ctx.moveTo((a.x + .5) * SC, (a.y + .5) * SC); ctx.lineTo((b.x + .5) * SC, (b.y + .5) * SC); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const h = sn[0], hx = (h.x + .5) * SC, hy = (h.y + .5) * SC;
    ctx.fillStyle = `hsl(${hue}, 95%, 70%)`; ctx.shadowColor = col; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(hx, hy, SC * .46, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    const [dx, dy] = G.dir, px = -dy, py = dx;
    for (const s of [-1, 1]) {
      const ex = hx + dx * 6 + px * s * 6, ey = hy + dy * 6 + py * s * 6;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 3.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#05060d'; ctx.beginPath(); ctx.arc(ex + dx * 1.3, ey + dy * 1.3, 1.8, 0, 7); ctx.fill();
    }
    // partikel
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= .95; p.vy *= .95; p.life -= .03;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.fillStyle = `hsla(${p.hue + 140 * (1 - p.life)}, 100%, 65%, ${p.life})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 * p.life + .5, 0, 7); ctx.fill();
    }
    ctx.restore();

    if (!G.alive) {
      ctx.fillStyle = 'rgba(4,5,12,.6)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = '800 54px Orbitron, Rajdhani, sans-serif'; ctx.fillStyle = G.won ? '#b6ff3b' : '#ff3d9a';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 24;
      ctx.fillText(G.won ? 'YOU WIN' : 'GAME OVER', W / 2, H / 2 - 8); ctx.shadowBlur = 0;
      ctx.font = '600 22px Rajdhani, sans-serif'; ctx.fillStyle = '#e8ecff';
      ctx.fillText(`${G.reason} · skor ${G.score}`, W / 2, H / 2 + 28);
      ctx.fillStyle = '#8a93b8'; ctx.font = '500 16px Rajdhani, sans-serif';
      ctx.fillText(mode === 'manual' ? 'Tekan Spasi / Enter untuk main lagi' : (auto ? 'Memulai ulang otomatis…' : 'Klik Reset untuk ulang'), W / 2, H / 2 + 56);
    } else if (paused) {
      ctx.fillStyle = 'rgba(4,5,12,.45)'; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.font = '800 40px Orbitron, sans-serif'; ctx.fillStyle = '#e8ecff'; ctx.fillText('PAUSE', W / 2, H / 2);
    }
  }

  /* ------------------------------ panel UI ------------------------------ */
  function renderPanel() {
    $('sn-score').textContent = G.score;
    $('sn-len').textContent = G.snake.length;
    $('sn-nodes').textContent = mode === 'manual' ? '–' : G.nodes;
    $('sn-path').textContent = G.pathLen || '–';
    $('sn-status').textContent = mode === 'manual' ? 'Kamu yang pegang kendali 🎮' : (G.status || '…');
    renderFuzzy();
  }

  function renderFuzzy() {
    const box = $('sn-fuzzy-card');
    box.style.display = mode === 'fuzzy' ? '' : 'none';
    if (mode !== 'fuzzy' || !G.fuzzy) return;
    const names = ['↑ Atas', '→ Kanan', '↓ Bawah', '← Kiri'];
    $('sn-fuzzy-moves').innerHTML = G.fuzzy.cands.map(c =>
      `<div class="bar ${c === G.fuzzy.best ? 'best' : ''} ${c.dead ? 'dead' : ''}"><span>${names[c.i]}</span><i><em style="width:${c.dead ? 100 : c.score}%"></em></i><span>${c.dead ? '✖' : c.score.toFixed(0)}</span></div>`).join('');
    const b = G.fuzzy.best;
    $('sn-fuzzy-rules').innerHTML = b ? b.ev.rules.filter(r => r.strength > 0.02).sort((x, y) => y.strength - x.strength).slice(0, 5).map(r =>
      `<div class="bar rule"><span>${r.name}</span><i><em style="width:${(r.strength * 100).toFixed(0)}%"></em></i><span>${r.strength.toFixed(2)}</span></div>`).join('') : '<div class="muted">Tidak ada langkah aman.</div>';
  }

  function renderBoard() {
    $('sn-board').innerHTML = ['manual', ...AI_MODES].map(m => {
      const s = stats[m];
      return `<tr><td><span class="dot" style="background:${MODE_COLOR[m]};box-shadow:0 0 8px ${MODE_COLOR[m]}"></span>${MODE_NAME[m]}</td><td>${s.games}</td><td class="${s.best ? 'good' : ''}">${s.best}</td><td>${s.games ? (s.total / s.games).toFixed(1) : '–'}</td></tr>`;
    }).join('');
  }

  function setMode(m) {
    mode = m;
    document.querySelectorAll('#sn-modes .abtn').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    reset(); paused = false; $('sn-pause').textContent = 'Pause';
  }

  function benchmark() {
    const btn = $('sn-bench'); btn.disabled = true; btn.textContent = 'Menghitung…';
    const GAMES = 8; let idx = 0;
    const runNext = () => {
      if (idx >= AI_MODES.length * GAMES) { btn.disabled = false; btn.textContent = '⚡ Benchmark'; renderBoard(); return; }
      const m = AI_MODES[(idx / GAMES) | 0]; idx++;
      const g = newGame(); let guard = 0;
      while (g.alive && guard++ < 25000) stepGame(g, m);
      recordGame(m, g.score);
      btn.textContent = `Menghitung ${idx}/${AI_MODES.length * GAMES}`;
      setTimeout(runNext, 0);
    };
    runNext();
  }

  function onKey(e) {
    const map = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };
    if (e.key in map) {
      if (mode === 'manual') { e.preventDefault(); if (G.queue.length < 3) G.queue.push(DIRS[map[e.key]]); }
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!G.alive) reset(); else if (e.key === ' ') togglePause();
    }
  }
  function togglePause() { paused = !paused; $('sn-pause').textContent = paused ? 'Lanjut' : 'Pause'; }

  function init() {
    canvas = $('sn-canvas'); canvas.width = SW * SC * 2; canvas.height = SH * SC * 2;
    ctx = canvas.getContext('2d'); ctx.scale(2, 2);
    document.querySelectorAll('#sn-modes .abtn').forEach(b => {
      b.style.setProperty('--c', MODE_COLOR[b.dataset.mode]);
      b.addEventListener('click', () => setMode(b.dataset.mode));
    });
    $('sn-speed').addEventListener('input', e => { tps = +e.target.value; });
    $('sn-explore').addEventListener('change', e => { showExplore = e.target.checked; });
    $('sn-auto').addEventListener('change', e => { auto = e.target.checked; });
    $('sn-pause').addEventListener('click', togglePause);
    $('sn-reset').addEventListener('click', reset);
    $('sn-bench').addEventListener('click', benchmark);
    $('sn-clear').addEventListener('click', () => { for (const m in stats) stats[m] = { games: 0, best: 0, total: 0 }; try { localStorage.removeItem(STATS_KEY); } catch (e) {} renderBoard(); });
    window.addEventListener('keydown', (e) => { if (document.getElementById('view-snake').classList.contains('active')) onKey(e); });
    // swipe (HP)
    let t0 = null;
    canvas.addEventListener('pointerdown', e => { t0 = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', e => {
      if (!t0 || mode !== 'manual') return;
      const dx = e.clientX - t0[0], dy = e.clientY - t0[1]; t0 = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      G.queue.push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS[1] : DIRS[3]) : (dy > 0 ? DIRS[2] : DIRS[0]));
    });
    setMode('astar'); renderBoard();
  }
  return { init, update, draw };
})();
