'use strict';
/* ==========================================================================
   LUMINA — kabur dari labirin bayangan
   Kamu = cahaya kecil. Kumpulkan kristal, masuk portal, jangan sampai
   tertangkap pemburu bayangan.
   (AI di balik layar: jalur pemburu = A*, kecepatannya diatur logika fuzzy,
    labirin dibuat dengan penelusuran DFS — lihat README.)
   ========================================================================== */

const GW = 25, GH = 17, CS = 36, VW = GW * CS, VH = GH * CS;
const $ = (id) => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
canvas.width = VW * 2; canvas.height = VH * 2; ctx.scale(2, 2);
const dark = document.createElement('canvas'); dark.width = VW; dark.height = VH;
const dctx = dark.getContext('2d');
const wallLayer = document.createElement('canvas'); wallLayer.width = VW * 2; wallLayer.height = VH * 2;

const HUES = [190, 265, 330, 150, 25, 210];
const GCFG = LUMINA_CONFIG.game, COSTS = LUMINA_CONFIG.biaya;
const PLAYER_SPEED = GCFG.kecepatanPemain, SPRINT_MULT = 1.65, LIGHT_R = CS * 5.4;

/* --------------------------------- suara -------------------------------- */
let actx = null, muted = false;
function beep(f, d, type = 'sine', vol = .08, slide = 0) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* audio tidak tersedia */ }
}
const sfx = {
  collect: (c) => beep(520 + c * 90, .14, 'triangle', .09, 380),
  pulse: () => { beep(200, .5, 'sawtooth', .07, 700); beep(900, .3, 'sine', .05, -500); },
  hit: () => beep(160, .45, 'sawtooth', .12, -110),
  eat: () => { beep(440, .1, 'square', .07, 440); setTimeout(() => beep(880, .15, 'square', .07), 90); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .22, 'triangle', .09), i * 110)),
  over: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, .3, 'sawtooth', .08), i * 160)),
  open: () => beep(660, .5, 'sine', .08, 660),
};

/* --------------------------------- state -------------------------------- */
let state = 'menu';            // menu | intro | play | paused | over
let level = 1, score = 0, lives = 3, best = 0, time = 0, introT = 0, shake = 0;
let walls, terr, wallHue = 190, shards = [], pulses = [], hunters = [], exit, player, spawn;
let energy = 100, exhausted = false, combo = 1, lastCollect = -9, totalShards = 0, exitOpen = false;
let particles = [], floaters = [], rings = [], trail = [];
const keys = { sprint: false };
let auto = false, autoPath = [], autoI = 0, autoOrder = [], autoT = 0, labOpen = false;
try { best = +localStorage.getItem('lumina-best') || 0; } catch (e) { /* abaikan */ }

const isFree = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && !walls[y * GW + x];
const rnd = (n) => (Math.random() * n) | 0;
const mk = (x, y) => ({ x, y, tx: x, ty: y, p: 0, moving: false, dir: [0, 0] });
const pos = (e) => ({ x: e.x + (e.tx - e.x) * e.p + .5, y: e.y + (e.ty - e.y) * e.p + .5 });
const cellOf = (e) => (e.moving && e.p >= .5) ? { x: e.tx, y: e.ty } : { x: e.x, y: e.y };

/* -------------------------------- labirin -------------------------------- */
function genMaze() {
  const w = new Uint8Array(GW * GH).fill(1), I = (x, y) => y * GW + x;
  // penelusuran DFS (recursive backtracker)
  const st = [[1, 1]]; w[I(1, 1)] = 0;
  while (st.length) {
    const [x, y] = st[st.length - 1];
    const o = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < GW - 1 && ny < GH - 1 && w[I(nx, ny)]);
    if (!o.length) { st.pop(); continue; }
    const [nx, ny, dx, dy] = o[rnd(o.length)];
    w[I(x + dx / 2, y + dy / 2)] = 0; w[I(nx, ny)] = 0; st.push([nx, ny]);
  }
  // buka beberapa dinding supaya ada jalur memutar (bisa kabur berputar)
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
    if (!w[I(x, y)]) continue;
    const h = !w[I(x - 1, y)] && !w[I(x + 1, y)], v = !w[I(x, y - 1)] && !w[I(x, y + 1)];
    if ((h || v) && Math.random() < .13) w[I(x, y)] = 0;
  }
  return w;
}

/** Medan berbiaya: kabut (biaya 2) dan lumpur bayangan (biaya 3) memperlambat siapa pun yang melewatinya. */
function genTerrain(w) {
  const t = new Uint8Array(GW * GH).fill(COSTS.normal);
  const blob = (cost, n) => {
    let x = 1 + rnd(GW - 2), y = 1 + rnd(GH - 2);
    for (let k = 0, put = 0; k < 80 && put < n; k++) {
      const i = y * GW + x;
      if (!w[i] && t[i] === COSTS.normal && !(x < 4 && y < 4)) { t[i] = cost; put++; }
      const [dx, dy] = DIRS[rnd(4)], nx = x + dx, ny = y + dy;
      if (nx > 0 && ny > 0 && nx < GW - 1 && ny < GH - 1) { x = nx; y = ny; }
    }
  };
  for (let i = 0; i < 5 + level; i++) blob(COSTS.kabut, 8);
  for (let i = 0; i < 2 + (level >> 1); i++) blob(COSTS.lumpur, 5);
  return t;
}
const costAt = (x, y) => (isFree(x, y) ? terr[y * GW + x] : Infinity);

function distMap(sx, sy) {
  const d = new Int16Array(GW * GH).fill(-1), q = [[sx, sy]]; d[sy * GW + sx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (isFree(nx, ny) && d[ny * GW + nx] < 0) { d[ny * GW + nx] = d[y * GW + x] + 1; q.push([nx, ny]); }
    }
  }
  return d;
}

function renderWalls() {
  const c = wallLayer.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0);
  const bg = c.createLinearGradient(0, 0, VW, VH);
  bg.addColorStop(0, '#0b0e22'); bg.addColorStop(1, '#070816'); c.fillStyle = bg; c.fillRect(0, 0, VW, VH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (walls[y * GW + x]) continue;
    c.fillStyle = (x + y) & 1 ? 'rgba(140,160,255,.035)' : 'rgba(140,160,255,.015)'; c.fillRect(x * CS, y * CS, CS, CS);
    const tc = terr[y * GW + x];
    if (tc > COSTS.normal) {
      const mud = tc >= COSTS.lumpur;
      c.fillStyle = mud ? 'rgba(255,160,60,.22)' : 'rgba(150,120,255,.17)'; c.fillRect(x * CS, y * CS, CS, CS);
      c.fillStyle = mud ? 'rgba(255,190,100,.35)' : 'rgba(200,180,255,.28)';
      for (let k = 0; k < (mud ? 6 : 4); k++) { c.beginPath(); c.arc(x * CS + 6 + ((k * 13 + x * 7 + y * 5) % (CS - 12)), y * CS + 6 + ((k * 17 + x * 3 + y * 11) % (CS - 12)), mud ? 2.2 : 3.2, 0, 7); c.fill(); }
    }
  }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!walls[y * GW + x]) continue;
    const g = c.createLinearGradient(0, y * CS, 0, y * CS + CS);
    g.addColorStop(0, `hsl(${wallHue},45%,22%)`); g.addColorStop(1, `hsl(${wallHue + 20},50%,11%)`);
    c.fillStyle = g; c.beginPath(); c.roundRect(x * CS + 1.5, y * CS + 1.5, CS - 3, CS - 3, 7); c.fill();
    c.strokeStyle = `hsla(${wallHue},90%,65%,.55)`; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.06)'; c.beginPath(); c.roundRect(x * CS + 5, y * CS + 4, CS - 10, 5, 3); c.fill();
  }
}

/* -------------------------------- level --------------------------------- */
function startLevel() {
  walls = genMaze(); terr = genTerrain(walls); wallHue = HUES[(level - 1) % HUES.length]; renderWalls();
  const dm = distMap(1, 1);
  let far = 0, farI = 0, cells = [];
  for (let i = 0; i < dm.length; i++) if (dm[i] >= 0) { cells.push(i); if (dm[i] > far) { far = dm[i]; farI = i; } }
  exit = { x: farI % GW, y: (farI / GW) | 0 };
  const pick = (pred) => { const c = cells.filter(pred); return c[rnd(c.length)]; };
  const used = new Set([exit.y * GW + exit.x, GW + 1]);
  const take = (pred) => { const i = pick((k) => !used.has(k) && pred(k)); used.add(i); return { x: i % GW, y: (i / GW) | 0 }; };

  totalShards = Math.min(7 + level * 2, 22);
  shards = Array.from({ length: totalShards }, () => ({ ...take((k) => dm[k] >= 3), t: Math.random() * 6 }));
  pulses = Array.from({ length: 2 }, () => ({ ...take((k) => dm[k] >= 6), t: Math.random() * 6 }));
  const nH = Math.min(1 + Math.floor(level / 2), 4);
  hunters = [];
  for (let i = 0; i < nH; i++) {
    const s = take((k) => dm[k] >= far * .55 && !hunters.some(h => Math.abs(h.sx - k % GW) + Math.abs(h.sy - ((k / GW) | 0)) < 7));
    const h = mk(s.x, s.y); Object.assign(h, { sx: s.x, sy: s.y, type: i % 2 ? 'ambush' : 'chase', stun: 2.2, mult: .8, seed: Math.random() * 9 });
    hunters.push(h);
  }
  player = mk(1, 1); Object.assign(player, { want: [0, 0], invuln: 0 });
  spawn = { x: 1, y: 1 };
  exitOpen = false; energy = 100; exhausted = false; combo = 1; time = 0; trail = []; particles = []; floaters = []; rings = [];
  autoPath = []; autoI = 0; autoOrder = [];
  state = 'intro'; introT = 1.7;
  banner(`LEVEL ${level}`, hunters.length > 1 ? `${hunters.length} pemburu mengintai…` : 'Kumpulkan semua kristal');
}

/* ------------------------------ AI pemburu ------------------------------- */
/** Fuzzy Mamdani 3x3 (9 aturan): jarak ke pemain x kristal tersisa -> pengali kecepatan pemburu (lihat algorithms.js). */
function hunterSpeed(dist, remain) { return hunterMult(HUNTER_FUZZY.infer(dist, remain)); }

function hunterChoose(h) {
  if (h.stun > 0) return null;
  const pp = cellOf(player); let target = pp;
  if (h.type === 'ambush' && Math.abs(h.x - pp.x) + Math.abs(h.y - pp.y) > 6) {
    for (let k = 4; k > 0; k--) { // cegat: tuju beberapa petak di depan pemain
      const ax = pp.x + player.dir[0] * k, ay = pp.y + player.dir[1] * k;
      if (isFree(ax, ay)) { target = { x: ax, y: ay }; break; }
    }
  }
  const r = search('astar', { x: h.x, y: h.y }, target, GW, GH, costAt);
  if (!r.found || r.path.length < 2) return null;
  const remain = shards.length / totalShards;
  h.mult = hunterSpeed(Math.abs(h.x - pp.x) + Math.abs(h.y - pp.y), remain);
  const n = r.path[1]; return [n.x - h.x, n.y - h.y];
}

function playerChoose(e) {
  if (auto) return autoChoose(e);
  const w = e.want;
  if ((w[0] || w[1]) && isFree(e.x + w[0], e.y + w[1])) { e.dir = w; return w; }
  if ((e.dir[0] || e.dir[1]) && isFree(e.x + e.dir[0], e.y + e.dir[1])) return e.dir;
  return null;
}

function moveEntity(e, dt, speed, chooser) {
  let rem = dt * speed, guard = 0;
  while (rem > 0 && guard++ < 8) {
    if (e.moving) {
      const f = e.f || 1, need = (1 - e.p) / f;      // medan berbiaya c -> kecepatan 1/c
      if (rem >= need) { rem -= need; e.x = e.tx; e.y = e.ty; e.p = 0; e.moving = false; }
      else { e.p += rem * f; rem = 0; }
    }
    if (!e.moving && rem > 0) {
      const d = chooser(e);
      if (!d) break;
      e.tx = e.x + d[0]; e.ty = e.y + d[1]; e.moving = true; e.p = 0; e.dir = d; e.f = 1 / terr[e.ty * GW + e.tx];
    }
  }
}

/* --------------------- PEMANDU AI (autopilot kristal) --------------------- */
/** A* membuat matriks biaya -> fuzzy memberi prioritas tiap kristal -> urutan kunjungan dipilih dari biaya A* + prioritas -> jalur A* disambung. */
/** Biaya jalur Pemandu: biaya medan + penalti dekat pemburu aktif (hanya menambah, jadi h Manhattan tetap admissible). */
function autoCost(x, y) {
  const c = costAt(x, y); if (!isFinite(c)) return c;
  let pen = 0;
  for (const h of hunters) if (h.stun <= 0) { const hc = cellOf(h), d = Math.abs(hc.x - x) + Math.abs(hc.y - y); if (d <= 3) pen = Math.max(pen, (4 - d) * 4); }
  return c + pen;
}
const hunterNear = () => Math.min(99, ...hunters.filter((h) => h.stun <= 0).map((h) => { const hc = cellOf(h), pc = cellOf(player); return Math.abs(hc.x - pc.x) + Math.abs(hc.y - pc.y); }));
function planAuto() {
  const pc = cellOf(player), n = shards.length;
  const nodes = [pc, ...shards.map((s) => ({ x: s.x, y: s.y })), exit];
  const w = crystalWeights(nodes.slice(1, -1), hunters.map(cellOf), energy, true, LUMINA_CONFIG.ambangTegas);
  const m = buildMatrix(nodes, GW, GH, autoCost, 'astar');
  let order = [], note = 'menuju portal';
  if (n > 0) {
    order = pickOrder(m.D, w); note = 'urutan dari prioritas Fuzzy';
  }
  autoPath = []; let prev = 0;
  for (const j of [...order.map((j) => j + 1), n + 1]) { const leg = m.legs[prev + '>' + j]; autoPath.push(...(autoPath.length ? leg.path.slice(1) : leg.path)); prev = j; }
  autoI = 0; autoOrder = order.map((j) => ({ x: shards[j].x, y: shards[j].y }));
  const ai = $('ai-info'); if (ai) ai.textContent = `🧭 Pemandu AI · ${n} kristal · biaya rute ${routeCost(m.D, order)} · ${note} · A* ${m.expanded} simpul / ${m.ms.toFixed(0)} ms`;
}
function autoChoose(e) {
  if (!autoPath.length) planAuto();
  let k = -1;
  for (let i = autoI; i < autoPath.length; i++) if (autoPath[i].x === e.x && autoPath[i].y === e.y) { k = i; break; }
  if (k < 0) { planAuto(); k = 0; }
  const nx = autoPath[k + 1]; autoI = k;
  return nx ? [nx.x - e.x, nx.y - e.y] : null;
}
function toggleAuto(v) {
  auto = v === undefined ? !auto : v;
  $('auto-btn').classList.toggle('on', auto); $('auto-btn').textContent = auto ? '🧭 Pemandu: ON' : '🧭 Pemandu AI';
  if (auto) { autoPath = []; if (state === 'play' || state === 'intro') planAuto(); } else { $('ai-info').textContent = ''; player.want = [0, 0]; }
}
function setLabOpen(v) { labOpen = v; if (v && state === 'play') togglePause(); }

/* -------------------------------- update -------------------------------- */
function update(dt) {
  if (state === 'intro') { introT -= dt; if (introT <= 0) { state = 'play'; hideBanner(); } return; }
  if (state !== 'play') return;
  time += dt;
  if (auto) { autoT -= dt; if (autoT <= 0) { autoT = .6; planAuto(); } }

  // sprint
  const wantsRun = (keys.sprint || (auto && hunterNear() <= 4)) && !exhausted && (player.moving || player.want[0] || player.want[1]);
  if (wantsRun && energy > 0) { energy -= 38 * dt; if (energy <= 0) { energy = 0; exhausted = true; } }
  else energy = Math.min(100, energy + 17 * dt);
  if (exhausted && energy > 25) exhausted = false;
  const running = wantsRun && energy > 0;

  moveEntity(player, dt, PLAYER_SPEED * (running ? SPRINT_MULT : 1), playerChoose);
  player.invuln = Math.max(0, player.invuln - dt);
  const pp = pos(player);
  trail.push({ x: pp.x * CS, y: pp.y * CS, run: running }); if (trail.length > 16) trail.shift();

  // ambil benda
  const pc = { x: Math.round(pp.x - .5), y: Math.round(pp.y - .5) };
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    if (s.x === pc.x && s.y === pc.y) {
      shards.splice(i, 1);
      combo = (time - lastCollect < 2.4) ? Math.min(5, combo + 1) : 1; lastCollect = time;
      const pts = 10 * combo; score += pts; sfx.collect(combo);
      floaters.push({ x: s.x * CS + CS / 2, y: s.y * CS, text: `+${pts}`, life: 1, color: combo > 1 ? '#ffc83d' : '#7df3ff' });
      burst(s.x, s.y, wallHue + 20, 12); if (auto) planAuto();
      if (!shards.length) { exitOpen = true; sfx.open(); banner('PORTAL TERBUKA!', 'Cepat menuju cahaya ungu', 1.4); }
    }
  }
  for (let i = pulses.length - 1; i >= 0; i--) {
    const o = pulses[i];
    if (o.x === pc.x && o.y === pc.y) {
      pulses.splice(i, 1); sfx.pulse();
      for (const h of hunters) h.stun = 5;
      rings.push({ x: pp.x * CS, y: pp.y * CS, r: 10, life: 1 });
      floaters.push({ x: pp.x * CS, y: pp.y * CS - 14, text: 'PEMBURU MEMBEKU!', life: 1.4, color: '#b58cff' });
    }
  }
  if (exitOpen && pc.x === exit.x && pc.y === exit.y) return levelClear();

  // pemburu
  for (const h of hunters) {
    if (h.stun > 0) { h.stun -= dt; continue; }
    moveEntity(h, dt, (GCFG.kecepatanPemburu + level * .14) * h.mult, hunterChoose);
    const hp = pos(h), d = Math.hypot(hp.x - pp.x, hp.y - pp.y);
    if (d < .62 && player.invuln <= 0) { onHit(); return; }
  }
  // makan pemburu yang membeku
  for (const h of hunters) {
    if (h.stun > 0 && h.mult !== undefined) {
      const hp = pos(h);
      if (Math.hypot(hp.x - pp.x, hp.y - pp.y) < .6 && h.stun < 4.6) {
        score += 100; sfx.eat(); burst(Math.round(hp.x - .5), Math.round(hp.y - .5), 0, 22);
        floaters.push({ x: hp.x * CS, y: hp.y * CS, text: '+100', life: 1.2, color: '#ff7ac8' });
        Object.assign(h, { x: h.sx, y: h.sy, tx: h.sx, ty: h.sy, p: 0, moving: false, stun: 3 });
      }
    }
  }
  if (time - lastCollect > 2.4) combo = 1;
}

function onHit() {
  lives--; shake = 14; sfx.hit();
  burst(Math.round(pos(player).x - .5), Math.round(pos(player).y - .5), 340, 26);
  if (lives <= 0) return gameOver();
  Object.assign(player, mk(spawn.x, spawn.y), { want: [0, 0], invuln: 2.2 });
  for (const h of hunters) Object.assign(h, { x: h.sx, y: h.sy, tx: h.sx, ty: h.sy, p: 0, moving: false, stun: 2 });
  combo = 1; trail = [];
  banner('AUW!', `Sisa nyawa: ${lives}`, 1);
}

function levelClear() {
  const bonus = 100 * level + Math.max(0, Math.round((70 - time) * 4));
  score += bonus; sfx.win(); level++;
  saveBest();
  startLevel();
  banner(`LEVEL ${level - 1} SELESAI!  +${bonus}`, `Siap-siap level ${level}`, 1.9);
  introT = 1.9;
}

function gameOver() {
  state = 'over'; sfx.over(); saveBest();
  hideBanner();
  const newBest = score >= best && score > 0;
  setOverlay(`
    <h2 class="big bad">TERTANGKAP!</h2>
    <p class="lead">Kamu bertahan sampai <b>Level ${level}</b></p>
    <div class="scorebox"><div><span>SKOR</span><b>${score}</b></div><div><span>REKOR</span><b>${best}</b></div></div>
    ${newBest ? '<p class="newbest">🏆 Rekor baru!</p>' : ''}
    <button class="cta" id="again">MAIN LAGI</button>
    <p class="tiny">atau tekan Enter</p>`);
  $('again').onclick = newGame;
}

function saveBest() { if (score > best) { best = score; try { localStorage.setItem('lumina-best', best); } catch (e) { /* abaikan */ } } }

function newGame() { level = 1; score = 0; lives = 3; hideOverlay(); startLevel(); }

/* -------------------------------- efek ---------------------------------- */
function burst(cx, cy, hue, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 1 + Math.random() * 3.5;
    particles.push({ x: (cx + .5) * CS, y: (cy + .5) * CS, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, hue });
  }
}
let bannerTimer = 0;
function banner(t, s, secs) {
  const b = $('banner'); b.innerHTML = `<b>${t}</b><span>${s || ''}</span>`; b.classList.add('show');
  clearTimeout(bannerTimer); if (secs) bannerTimer = setTimeout(hideBanner, secs * 1000);
}
function hideBanner() { $('banner').classList.remove('show'); }
function setOverlay(html) { const o = $('overlay'); o.innerHTML = `<div class="panel">${html}</div>`; o.classList.remove('hidden'); }
function hideOverlay() { $('overlay').classList.add('hidden'); }

/* -------------------------------- gambar -------------------------------- */
function draw(t) {
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .87; if (shake < .4) shake = 0; }
  ctx.drawImage(wallLayer, 0, 0, VW, VH);
  const pp = pos(player), px = pp.x * CS, py = pp.y * CS;

  // portal
  const ex = (exit.x + .5) * CS, ey = (exit.y + .5) * CS, op = exitOpen;
  portal(ex, ey, t, op, 1);

  // kristal
  for (const s of shards) crystal((s.x + .5) * CS, (s.y + .5) * CS, t + s.t * 400, 1);
  // orb pembeku
  for (const o of pulses) orb((o.x + .5) * CS, (o.y + .5) * CS, t, 1);

  // pemburu
  for (const h of hunters) drawHunter(h, t);

  // jejak + pemain
  for (let i = 0; i < trail.length; i++) {
    const k = i / trail.length, tr = trail[i];
    ctx.fillStyle = tr.run ? `hsla(45,100%,65%,${k * .35})` : `hsla(${wallHue},100%,70%,${k * .28})`;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, 3 + k * 9, 0, 7); ctx.fill();
  }
  drawPlayer(px, py, t);

  // partikel & efek
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= .94; p.vy *= .94; p.life -= .028;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.fillStyle = `hsla(${p.hue},100%,68%,${p.life})`; ctx.beginPath(); ctx.arc(p.x, p.y, 3 * p.life + .6, 0, 7); ctx.fill();
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.r += 9; r.life -= .022;
    if (r.life <= 0) { rings.splice(i, 1); continue; }
    ctx.strokeStyle = `rgba(181,140,255,${r.life})`; ctx.lineWidth = 4 * r.life; ctx.shadowColor = '#b58cff'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
  }

  // kegelapan + senter
  dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, VW, VH);
  dctx.fillStyle = 'rgba(2,3,9,.955)'; dctx.fillRect(0, 0, VW, VH);
  dctx.globalCompositeOperation = 'destination-out';
  const R = LIGHT_R * (1 + Math.sin(t / 340) * .015), g = dctx.createRadialGradient(px, py, 8, px, py, R);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.94)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.fillStyle = g; dctx.beginPath(); dctx.arc(px, py, R, 0, 7); dctx.fill();
  ctx.drawImage(dark, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  const wg = ctx.createRadialGradient(px, py, 0, px, py, R * .8);
  wg.addColorStop(0, `hsla(${wallHue},100%,60%,.16)`); wg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wg; ctx.fillRect(px - R, py - R, R * 2, R * 2);
  ctx.globalCompositeOperation = 'source-over';

  // petunjuk redup di luar cahaya
  for (const s of shards) crystal((s.x + .5) * CS, (s.y + .5) * CS, t + s.t * 400, .32);
  for (const o of pulses) orb((o.x + .5) * CS, (o.y + .5) * CS, t, .45);
  portal(ex, ey, t, op, op ? 1 : .35);
  for (const h of hunters) {
    const hp = pos(h), hx = hp.x * CS, hy = hp.y * CS;
    if (Math.hypot(hx - px, hy - py) > R * .72) {
      const col = h.stun > 0 ? '#6ab4ff' : '#ff2e63';
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 12;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + s * 6, hy - 3, 3, 0, 7); ctx.fill(); }
      ctx.shadowBlur = 0;
    }
  }
  // rute Pemandu AI
  if (auto && autoPath.length && state !== 'menu') {
    ctx.save(); ctx.strokeStyle = 'rgba(34,227,255,.6)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t / 60;
    ctx.beginPath(); autoPath.slice(autoI).forEach((c, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (c.x + .5) * CS, (c.y + .5) * CS)); ctx.stroke();
    ctx.setLineDash([]); ctx.font = '800 12px Orbitron, sans-serif'; ctx.textAlign = 'center';
    autoOrder.forEach((c, i) => { ctx.fillStyle = 'rgba(6,7,15,.85)'; ctx.beginPath(); ctx.arc((c.x + .5) * CS + 11, (c.y + .5) * CS - 12, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#22e3ff'; ctx.fillText(i + 1, (c.x + .5) * CS + 11, (c.y + .5) * CS - 8); });
    ctx.restore();
  }
  // teks melayang
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.y -= .7; f.life -= .017;
    if (f.life <= 0) { floaters.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, f.life * 1.6); ctx.fillStyle = f.color; ctx.shadowColor = f.color; ctx.shadowBlur = 10;
    ctx.font = '800 17px Orbitron, Rajdhani, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
  ctx.restore();
  // layar merah saat hampir tertangkap
  let danger = 0;
  if (state === 'play') for (const h of hunters) if (h.stun <= 0) { const hp = pos(h), d = Math.hypot(hp.x - pp.x, hp.y - pp.y); danger = Math.max(danger, 1 - d / 5); }
  canvas.style.boxShadow = danger > 0 ? `0 0 ${40 * danger}px rgba(255,46,99,${.65 * danger}) inset` : 'none';
}

function crystal(x, y, t, a) {
  const w = Math.abs(Math.sin(t / 450)) * .55 + .45, h = 13;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y + Math.sin(t / 380) * 2.5);
  ctx.shadowColor = `hsl(${wallHue + 20},100%,65%)`; ctx.shadowBlur = 16;
  const g = ctx.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, `hsl(${wallHue + 20},100%,60%)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(9 * w, 0); ctx.lineTo(0, h); ctx.lineTo(-9 * w, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function orb(x, y, t, a) {
  ctx.save(); ctx.globalAlpha = a; const p = 1 + Math.sin(t / 260) * .12;
  const g = ctx.createRadialGradient(x, y, 1, x, y, 15 * p); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#b58cff'); g.addColorStop(1, 'rgba(139,92,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 15 * p, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(181,140,255,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 11 + Math.sin(t / 200) * 2, 0, 7); ctx.stroke();
  ctx.restore();
}
function portal(x, y, t, open, a) {
  ctx.save(); ctx.globalAlpha = a;
  const col = open ? '#b58cff' : '#4a4f7a', r = CS * (open ? .46 : .36);
  ctx.shadowColor = col; ctx.shadowBlur = open ? 28 : 6; ctx.strokeStyle = col; ctx.lineWidth = open ? 3.5 : 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(x, y, r * (1 - i * .24), r * (1 - i * .24) * .9, t / (open ? 500 : 1500) * (i % 2 ? -1 : 1), 0, Math.PI * 1.55); ctx.stroke();
  }
  if (open) { const g = ctx.createRadialGradient(x, y, 0, x, y, CS * 1.3); g.addColorStop(0, 'rgba(181,140,255,.45)'); g.addColorStop(1, 'rgba(181,140,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - CS * 1.5, y - CS * 1.5, CS * 3, CS * 3); }
  ctx.restore();
}

function drawPlayer(x, y, t) {
  if (player.invuln > 0 && ((t / 90) | 0) % 2) return;
  const run = keys.sprint && !exhausted && energy > 0, hue = run ? 45 : wallHue;
  ctx.save(); ctx.translate(x, y);
  const pulse = 1 + Math.sin(t / 180) * .06, R = CS * .34 * pulse;
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, R * 2.6);
  g.addColorStop(0, `hsla(${hue},100%,85%,.9)`); g.addColorStop(.3, `hsla(${hue},100%,60%,.45)`); g.addColorStop(1, `hsla(${hue},100%,50%,0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 2.6, 0, 7); ctx.fill();
  ctx.shadowColor = `hsl(${hue},100%,65%)`; ctx.shadowBlur = 20; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = `hsl(${hue},100%,70%)`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R + 4, t / 400, t / 400 + 4.4); ctx.stroke();
  ctx.restore();
}

function drawHunter(h, t) {
  const p = pos(h), x = p.x * CS, y = p.y * CS, r = CS * .38, stunned = h.stun > 0;
  const col = stunned ? '#6ab4ff' : (h.type === 'ambush' ? '#ff8a3d' : '#ff2e63');
  ctx.save(); ctx.translate(x, y + Math.sin(t / 250 + h.seed) * 2);
  ctx.globalAlpha = stunned ? .8 : 1;
  ctx.shadowColor = col; ctx.shadowBlur = stunned ? 8 : 22;
  const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, stunned ? '#9fd0ff' : col); g.addColorStop(1, stunned ? '#3d6aa8' : '#2a0414');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -2, r, Math.PI, 0);
  const wob = Math.sin(t / 110 + h.seed) * 2;
  for (let i = 0; i <= 4; i++) ctx.lineTo(r - i * (r / 2), r * .8 + (i % 2 ? -5 : 3) + (i % 2 ? wob : -wob));
  ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  const dx = h.dir[0] * 2.2, dy = h.dir[1] * 2.2;
  for (const s of [-1, 1]) {
    if (stunned) { ctx.strokeStyle = '#06101f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 6 - 3, -7); ctx.lineTo(s * 6 + 3, -1); ctx.moveTo(s * 6 + 3, -7); ctx.lineTo(s * 6 - 3, -1); ctx.stroke(); }
    else {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 6, -4, 4.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#12020a'; ctx.beginPath(); ctx.arc(s * 6 + dx, -4 + dy, 2.2, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

/* -------------------------------- HUD ----------------------------------- */
function hud() {
  $('h-level').textContent = level; $('h-score').textContent = score; $('h-best').textContent = best;
  $('h-lives').textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
  $('h-shards').textContent = state === 'menu' ? '–' : `${totalShards - shards.length}/${totalShards}`;
  const e = $('h-energy'); e.style.width = energy + '%'; e.classList.toggle('low', exhausted);
  const c = $('h-combo'); c.textContent = combo > 1 ? `COMBO ×${combo}` : ''; c.classList.toggle('on', combo > 1);
}

/* ------------------------------- kontrol -------------------------------- */
function setWant(d) {
  if (!player || state === 'over' || state === 'menu') return;
  player.want = d;
  if (player.moving && d[0] === -player.dir[0] && d[1] === -player.dir[1]) { // putar balik di tengah jalan
    [player.x, player.tx] = [player.tx, player.x]; [player.y, player.ty] = [player.ty, player.y];
    player.p = 1 - player.p; player.dir = d; player.f = 1 / terr[player.ty * GW + player.tx];
  }
}
function togglePause() {
  if (state === 'play') { state = 'paused'; setOverlay('<h2 class="big">PAUSE</h2><p class="lead">Tekan P atau klik untuk lanjut</p><button class="cta" id="resume">LANJUT</button>'); $('resume').onclick = togglePause; }
  else if (state === 'paused') { state = 'play'; hideOverlay(); }
}
const KEYDIR = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0] };
window.addEventListener('keydown', (e) => {
  if (labOpen) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k in KEYDIR) { e.preventDefault(); if (auto) toggleAuto(false); setWant(KEYDIR[k]); }
  else if (k === 'g') toggleAuto();
  else if (k === 'l') { $('lab-btn').click(); }
  else if (k === ' ' || k === 'Shift') { e.preventDefault(); keys.sprint = true; }
  else if (k === 'Enter') { if (state === 'menu' || state === 'over') newGame(); }
  else if (k === 'p' || k === 'Escape') togglePause();
  else if (k === 'm') { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; }
});
window.addEventListener('keyup', (e) => {
  if (labOpen) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === ' ' || k === 'Shift') keys.sprint = false;
  // lepas tombol arah -> berhenti di petak berikutnya
  if (k in KEYDIR && player && player.want === KEYDIR[k]) player.want = [0, 0];
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });

let t0 = null;
canvas.addEventListener('pointerdown', (e) => { t0 = [e.clientX, e.clientY]; });
canvas.addEventListener('pointermove', (e) => {
  if (!t0 || state !== 'play') return;
  const dx = e.clientX - t0[0], dy = e.clientY - t0[1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) { setWant(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? [1, 0] : [-1, 0]) : (dy > 0 ? [0, 1] : [0, -1])); t0 = [e.clientX, e.clientY]; }
});
window.addEventListener('pointerup', () => { t0 = null; });
const sb = $('sprintBtn');
sb.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.sprint = true; });
window.addEventListener('pointerup', () => { keys.sprint = false; });
$('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? '🔇' : '🔊'; });

/* ------------------------------- main loop ------------------------------ */
function showMenu() {
  setOverlay(`
    <div class="logo2">LUMINA</div>
    <p class="lead">Kamu adalah cahaya terakhir di labirin bayangan.<br>Kumpulkan semua kristal, lalu kabur lewat portal.</p>
    <ul class="how">
      <li><span class="k">←↑↓→</span> / <span class="k">WASD</span> atau swipe — bergerak</li>
      <li><span class="k">Spasi</span> / <span class="k">Shift</span> — lari (energi terbatas)</li>
      <li><span class="o"></span> Orb ungu — bekukan pemburu 5 detik, tabrak mereka untuk bonus!</li>
      <li>Kristal beruntun cepat = <b>combo</b> poin berlipat</li>
      <li>Kabut ungu &amp; lumpur oranye memperlambat — pemburu pun begitu</li>
      <li><span class="k">G</span> Pemandu AI otomatis · <span class="k">L</span> Lab AI (eksperimen)</li>
    </ul>
    <button class="cta" id="start">MULAI</button>
    <p class="tiny">atau tekan Enter · P = pause · M = suara</p>`);
  $('start').onclick = newGame;
}

walls = new Uint8Array(GW * GH).fill(1); exit = { x: 1, y: 1 }; player = mk(1, 1); player.want = [0, 0]; player.invuln = 0;
startLevel(); state = 'menu'; hideBanner(); showMenu();

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt); draw(now); hud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
