'use strict';
/* ==========================================================================
   lab.js — Lab AI: jalankan & lihat eksperimen Bagian V langsung di browser
   Tab: Pencarian · Fuzzy · Terpadu (bukti fuzzy) · Animasi · Konfigurasi
   Fungsi eksperimen (exp*) murni dan dipakai juga untuk membuat laporan (LAB.runAll()).
   ========================================================================== */
(function () {
  const q = (id) => document.getElementById(id);
  let cfg = JSON.parse(JSON.stringify(LUMINA_CONFIG)), M = parse(cfg);
  const st = { tab: 'cari', energi: cfg.energi, fuzzy: true, algo: 'astar' };
  const f1 = (v) => (+v).toFixed(1), f0 = (v) => (+v).toFixed(0);
  const orderStr = (o) => o.map((i) => i + 1).join('');

  /* --------------------------- model peta dari config -------------------- */
  function parse(c) {
    const rows = c.peta, H = rows.length, W = rows[0].length, B = c.biaya, pos = {}, hunters = [];
    if (rows.some((r) => r.length !== W)) throw new Error('Semua baris peta harus sama panjang');
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === 'S' || ch === 'X' || /[1-9]/.test(ch)) pos[ch] = { x, y };
      if (ch === 'H') hunters.push({ x, y });
    }));
    if (!pos.S || !pos.X) throw new Error("Peta wajib punya 'S' (awal) dan 'X' (portal)");
    const targets = []; for (let i = 1; pos[i]; i++) targets.push({ id: String(i), ...pos[i] });
    if (targets.length < 2) throw new Error('Minimal 2 kristal bernomor 1,2,3…');
    const cost = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? Infinity : ({ '#': Infinity, '~': B.kabut, '%': B.lumpur }[rows[y][x]] ?? B.normal));
    return { W, H, rows, pos, hunters, targets, cost };
  }
  const P = (id) => M.pos[id];
  const nodesOf = () => [M.pos.S, ...M.targets, M.pos.X];
  const matCache = {};
  const matrix = (algo) => (matCache[algo + JSON.stringify(cfg.peta) + JSON.stringify(cfg.biaya)] ||= buildMatrix(nodesOf(), M.W, M.H, M.cost, algo));

  /* ------------------------------- eksperimen ---------------------------- */
  function expSearch() {
    const rows = [], worse = [];
    for (const [a, b] of cfg.pasangan) {
      const res = {};
      for (const al of ALGOS) {
        const r = search(al, P(a), P(b), M.W, M.H, M.cost); let tot = 0;
        for (let k = 0; k < 10; k++) tot += search(al, P(a), P(b), M.W, M.H, M.cost).ms;
        res[al] = r; rows.push({ pair: a + '→' + b, algo: ALGO_NAME[al], steps: r.steps, cost: r.cost, expanded: r.expanded, ms: tot / 10 });
      }
      for (const al of ['bfs', 'dfs']) if (res[al].cost > res.astar.cost) worse.push({ pair: a + '→' + b, algo: ALGO_NAME[al], cost: res[al].cost, astar: res.astar.cost, steps: res[al].steps, astarSteps: res.astar.steps });
    }
    const avg = ALGOS.map((al) => { const rr = rows.filter((r) => r.algo === ALGO_NAME[al]); const m = (k) => rr.reduce((s, r) => s + r[k], 0) / rr.length; return { algo: ALGO_NAME[al], cost: m('cost'), expanded: m('expanded'), ms: m('ms') }; });
    // verifikasi admissible: A* (h Manhattan) == UCS (h = 0) untuk semua pasangan titik
    const ids = Object.keys(M.pos); let bad = 0, tot = 0;
    for (const a of ids) for (const b of ids) if (a !== b) { tot++; if (search('astar', P(a), P(b), M.W, M.H, M.cost).cost !== search('astar', P(a), P(b), M.W, M.H, M.cost, 0).cost) bad++; }
    return { rows, worse, avg, admissible: { pairs: tot, notOptimal: bad } };
  }

  const FZ_TESTS = {
    perencana: [[0, 0], [0, 100], [3, 20], [7, 50], [12, 80], [30, 0], [30, 100], [5, 35], [10, 65]],
    pemburu: [[0, 0], [0, 1], [3, .2], [7, .5], [12, .8], [30, 0], [30, 1], [5, .35], [10, .65]]
  };
  function expFuzzy() {
    const out = {};
    for (const [name, sys, conv] of [['perencana', PLANNER_FUZZY, (c) => c], ['pemburu', HUNTER_FUZZY, (c) => hunterMult({ crisp: c })]]) {
      out[name] = FZ_TESTS[name].map(([a, b]) => { const r = sys.infer(a, b); return { in1: a, in2: b, crisp: r.crisp, nilai: conv(r.crisp), aturan: r.fired.map((x) => `${x.a}&${x.b}→${x.out}(${x.w.toFixed(2)})`).join('; ') }; });
    }
    return out;
  }

  function planner(algo, hunters, energi, useFuzzy) {
    const m = matrix(algo), w = crystalWeights(M.targets, hunters, energi, useFuzzy, cfg.ambangTegas);
    return { m, w, order: pickOrder(m.D, w) };
  }
  const hObjs = (arr) => arr.map((h) => (Array.isArray(h) ? { x: h[0], y: h[1] } : h));

  /** Biaya rute minimum sebenarnya (brute force semua n! urutan) sebagai pembanding urutan dari perencana. */
  function minRoute(D, n) {
    const a = Array.from({ length: n }, (_, i) => i); let best = Infinity;
    (function perm(k) {
      if (k === n) { const c = routeCost(D, a); if (c < best) best = c; return; }
      for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(k + 1); [a[k], a[i]] = [a[i], a[k]]; }
    })(0);
    return best;
  }
  function expKondisi() {
    const rows = [];
    const run = (nama, energi, pem, fz) => { const hs = hObjs(pem), pl = planner('astar', hs, energi, fz); rows.push({ nama, energi, pemburu: pem.map((p) => `(${p[0]},${p[1]})`).join(' '), fuzzy: fz, w: pl.w, order: orderStr(pl.order), cost: routeCost(pl.m.D, pl.order), opt: minRoute(pl.m.D, M.targets.length), best: pl.order, m: pl.m }); };
    for (const k of cfg.kondisi) run(k.nama + ' (Fuzzy)', k.energi, k.pemburu, true);
    const k = cfg.kondisi[0]; run(k.nama + ' (ambang tegas, tanpa Fuzzy)', k.energi, k.pemburu, false);
    return rows;
  }
  function expAlgoTerpadu() {
    const k = cfg.kondisi[0];
    return ALGOS.map((al) => { const pl = planner(al, hObjs(k.pemburu), k.energi, true); return { algo: ALGO_NAME[al], order: orderStr(pl.order), cost: routeCost(pl.m.D, pl.order), expanded: pl.m.expanded, ms: pl.m.ms }; });
  }
  function runAll() {
    const kon = expKondisi();
    return { judul: cfg.judul, peta: cfg.peta, biaya: cfg.biaya, pasangan: cfg.pasangan,
      cari: expSearch(), fuzzy: expFuzzy(), kondisi: kon.map((r) => ({ ...r, m: undefined })), terpadu: expAlgoTerpadu(),
      mf: { perencana: PLANNER_FUZZY.def, pemburu: HUNTER_FUZZY.def } };
  }

  /* ----------------------------- gambar: peta ---------------------------- */
  function drawMap(cv, o = {}) {
    const C = Math.floor(cv.width / M.W), c = cv.getContext('2d'); cv.height = C * M.H;
    c.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      const ch = M.rows[y][x]; c.fillStyle = ch === '#' ? '#2b2f55' : ch === '~' ? '#3b2f6b' : ch === '%' ? '#6b4a1f' : '#0e1230';
      c.fillRect(x * C, y * C, C - 1, C - 1);
    }
    if (o.visited) { c.fillStyle = o.vcolor || 'rgba(34,227,255,.18)'; for (const i of o.visited) c.fillRect((i % M.W) * C, ((i / M.W) | 0) * C, C - 1, C - 1); }
    (o.paths || []).forEach((p) => {
      c.strokeStyle = p.color; c.lineWidth = p.w || 3; c.setLineDash(p.dash || []); c.beginPath();
      p.path.forEach((s, i) => (i ? c.lineTo : c.moveTo).call(c, (s.x + .5) * C, (s.y + .5) * C)); c.stroke(); c.setLineDash([]);
    });
    c.font = `700 ${C * .55}px Rajdhani, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const dot = (x, y, col, txt) => { c.fillStyle = col; c.beginPath(); c.arc((x + .5) * C, (y + .5) * C, C * .4, 0, 7); c.fill(); c.fillStyle = '#05060f'; c.fillText(txt, (x + .5) * C, (y + .55) * C); };
    for (const h of (o.hunters || M.hunters)) dot(h.x, h.y, '#ff2e63', 'H');
    dot(M.pos.S.x, M.pos.S.y, '#3ddc97', 'S'); dot(M.pos.X.x, M.pos.X.y, '#b58cff', 'X');
    M.targets.forEach((t, i) => dot(t.x, t.y, '#22e3ff', o.labels ? o.labels[i] : t.id));
  }
  const COLORS = ['#22e3ff', '#ffc83d', '#ff7ac8', '#7dff9a', '#b58cff', '#ff8a3d', '#6ab4ff', '#ff5d5d', '#e0e0e0'];
  function routePaths(m, order) {
    const out = []; let prev = 0;
    order.forEach((j, k) => { out.push({ path: m.legs[prev + '>' + (j + 1)].path, color: COLORS[k % COLORS.length], w: 3 }); prev = j + 1; });
    out.push({ path: m.legs[prev + '>' + (order.length + 1)].path, color: '#b58cff', w: 3, dash: [6, 4] });
    return out;
  }
  function mfChart(cv, sys, vals) {
    const c = cv.getContext('2d'), w = cv.width, h = cv.height, defs = [...sys.def.inputs, { name: 'keluaran (0–100)', range: [0, 100], sets: sys.def.out }], gw = w / 3;
    c.clearRect(0, 0, w, h); c.font = '11px Rajdhani'; c.textAlign = 'center';
    defs.forEach((d, i) => {
      const [lo, hi] = d.range, x0 = i * gw + 12, pw = gw - 24, ph = h - 34; c.fillStyle = '#8a93b8'; c.fillText(d.name, x0 + pw / 2, h - 4);
      Object.keys(d.sets).forEach((k, j) => {
        c.strokeStyle = COLORS[j]; c.lineWidth = 2; c.beginPath();
        for (let s = 0; s <= 100; s++) { const v = lo + (hi - lo) * s / 100, y = 8 + ph * (1 - trap(v, ...d.sets[k])); (s ? c.lineTo : c.moveTo).call(c, x0 + pw * s / 100, y); } c.stroke();
        c.fillStyle = COLORS[j]; c.fillText(k, x0 + 20 + j * 46, 14);
      });
      if (vals && vals[i] != null) { const px = x0 + pw * (vals[i] - lo) / (hi - lo); c.strokeStyle = '#fff'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(px, 8); c.lineTo(px, 8 + ph); c.stroke(); c.setLineDash([]); }
    });
  }

  /* ------------------------------ UI helper ------------------------------ */
  const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const num = (id, label, v, step = 1) => `<label>${label}<input type="number" id="${id}" value="${v}" step="${step}"></label>`;
  const algoSel = (id, cur) => `<select id="${id}">${ALGOS.map((a) => `<option value="${a}" ${a === cur ? 'selected' : ''}>${ALGO_NAME[a]}</option>`).join('')}</select>`;

  const TABS = [['cari', '🧭 Pencarian'], ['fuzzy', '🌫 Fuzzy'], ['terpadu', '🔗 Terpadu'], ['anim', '🎬 Animasi'], ['cfg', '⚙ Konfigurasi']];
  function build() {
    q('lab').innerHTML = `<div class="lab-card">
      <div class="lab-head"><h2>🔬 Lab AI</h2><div class="tabs">${TABS.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><button class="x" id="lab-close" title="Tutup (Esc)">✕</button></div>
      <div class="lab-body"><div class="lab-left"><canvas id="lab-map" width="650"></canvas><div class="lab-leg"><i style="background:#2b2f55"></i>dinding <i style="background:#0e1230"></i>normal (${cfg.biaya.normal}) <i style="background:#3b2f6b"></i>kabut (${cfg.biaya.kabut}) <i style="background:#6b4a1f"></i>lumpur (${cfg.biaya.lumpur}) · S awal · X portal · 1–${M.targets.length} kristal · H pemburu</div><div id="lab-note" class="note"></div></div>
      <div class="lab-right" id="lab-pane"></div></div></div>`;
    q('lab-close').onclick = close;
    document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => show(b.dataset.t)));
  }
  function show(t) {
    st.tab = t; document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    cancelAnimationFrame(animId); drawMap(q('lab-map')); q('lab-note').textContent = ''; PANES[t]();
  }

  let animId = 0;
  const PANES = {
    anim() {
      q('lab-pane').innerHTML = `<p class="hint">Balapan 3 algoritma pada pasangan titik yang sama: sel yang menyala = simpul yang sedang diperiksa, garis kuning = jalur akhir.</p>
        <div class="row"><label>Pasangan<select id="a-pair">${cfg.pasangan.map(([a, b], i) => `<option value="${i}">${a} → ${b}</option>`).join('')}</select></label>
        <label>Kecepatan<input type="range" id="a-sp" min="1" max="14" value="4"></label><button class="btn pri" id="a-play">▶ Balapan algoritma</button></div>
        <div class="four">${ALGOS.map((a) => `<div><div class="alab">${ALGO_NAME[a]}</div><canvas id="a-${a}" width="300"></canvas><div class="note" id="an-${a}">&nbsp;</div></div>`).join('')}</div>`;
      const HUE = { bfs: 'rgba(34,227,255,.33)', dfs: 'rgba(181,140,255,.38)', astar: 'rgba(125,255,154,.36)' };
      const blank = () => ALGOS.forEach((a) => drawMap(q('a-' + a), {}));
      blank();
      q('a-play').onclick = () => {
        cancelAnimationFrame(animId);
        const [a, b] = cfg.pasangan[+q('a-pair').value], rs = {}; ALGOS.forEach((al) => (rs[al] = search(al, P(a), P(b), M.W, M.H, M.cost)));
        let k = 0;
        const step = () => {
          k += +q('a-sp').value * .6; let alive = false;
          ALGOS.forEach((al) => {
            const r = rs[al], n = Math.min(r.visited.length, Math.floor(k)), done = n >= r.visited.length; if (!done) alive = true;
            drawMap(q('a-' + al), { visited: r.visited.slice(0, n), vcolor: HUE[al], paths: done ? [{ path: r.path, color: '#ffc83d', w: 3 }] : [] });
            q('an-' + al).textContent = done ? `✔ ${r.expanded} simpul · ${r.steps} langkah · biaya ${r.cost}` : `${n} simpul…`;
          });
          if (alive) animId = requestAnimationFrame(step);
        };
        step();
      };
    },
    cari() {
      q('lab-pane').innerHTML = `<p class="hint">BFS, DFS, A* ditulis sendiri. Biaya = total biaya medan sepanjang jalur. Waktu = rata-rata 10× eksekusi.</p>
        <div class="row"><label>Pasangan<select id="s-pair">${cfg.pasangan.map(([a, b], i) => `<option value="${i}">${a} → ${b}</option>`).join('')}</select></label>
        <label>Tampilkan<select id="s-algo">${ALGOS.map((a) => `<option value="${a}" ${a === 'astar' ? 'selected' : ''}>${ALGO_NAME[a]}</option>`).join('')}</select></label>
        <button class="btn" id="s-view">Lihat jalur</button><button class="btn pri" id="s-run">Jalankan semua pasangan</button></div><div id="s-out"></div>`;
      const view = () => { const [a, b] = cfg.pasangan[+q('s-pair').value], r = search(q('s-algo').value, P(a), P(b), M.W, M.H, M.cost); drawMap(q('lab-map'), { visited: r.visited, paths: [{ path: r.path, color: '#ffc83d', w: 4 }] }); q('lab-note').textContent = `${ALGO_NAME[r.algo]} ${a}→${b}: ${r.steps} langkah · biaya ${r.cost} · ${r.expanded} simpul diperiksa (area biru) · ${r.ms.toFixed(3)} ms`; };
      q('s-view').onclick = view; q('s-pair').onchange = view; q('s-algo').onchange = view; view();
      q('s-run').onclick = () => {
        const d = expSearch();
        q('s-out').innerHTML = table(['Pasangan', 'Algoritma', 'Langkah', 'Biaya', 'Simpul', 'Waktu (ms)'], d.rows.map((r) => [r.pair, r.algo, r.steps, r.cost, r.expanded, r.ms.toFixed(3)])) +
          '<h4>Rata-rata per algoritma</h4>' + table(['Algoritma', 'Biaya', 'Simpul', 'Waktu (ms)'], d.avg.map((r) => [r.algo, f1(r.cost), f1(r.expanded), r.ms.toFixed(3)])) +
          '<h4>Kasus biaya lebih besar dari A*</h4>' + (d.worse.length ? table(['Pasangan', 'Algoritma', 'Biaya', 'Biaya A*', 'Langkah', 'Langkah A*'], d.worse.map((r) => [r.pair, r.algo, r.cost, r.astar, r.steps, r.astarSteps])) : '<p>Tidak ada.</p>') +
          `<p class="hint">Admissible: A* (h = Manhattan × ${Math.min(cfg.biaya.normal, cfg.biaya.kabut, cfg.biaya.lumpur)}) sama dengan Dijkstra (h=0) pada ${d.admissible.pairs - d.admissible.notOptimal}/${d.admissible.pairs} pasangan titik.</p>`;
      };
    },
    fuzzy() {
      const sys = { perencana: PLANNER_FUZZY, pemburu: HUNTER_FUZZY }, ttl = { perencana: 'Perencana: jarak kristal→pemburu × energi lari → prioritas', pemburu: 'Pemburu: jarak ke pemain × kristal tersisa → kecepatan' };
      const rng = { perencana: [[0, 30, 1, 12], [0, 100, 1, st.energi]], pemburu: [[0, 30, 1, 6], [0, 1, .01, .5]] };
      q('lab-pane').innerHTML = `<p class="hint">Mamdani: 2 masukan × 3 himpunan, 9 aturan (semua kombinasi), AND=min, agregasi max, defuzzifikasi centroid.</p>` +
        ['perencana', 'pemburu'].map((k) => `<div class="fz"><h4>${ttl[k]}</h4><canvas id="fz-${k}" width="560" height="120"></canvas>
          <div class="row">${sys[k].def.inputs.map((d, i) => `<label>${d.name} <b id="fv-${k}${i}"></b><input type="range" id="fr-${k}${i}" min="${rng[k][i][0]}" max="${rng[k][i][1]}" step="${rng[k][i][2]}" value="${rng[k][i][3]}"></label>`).join('')}</div>
          <div id="fo-${k}" class="note"></div></div>`).join('') +
        `<button class="btn pri" id="fz-run">Uji 9 kombinasi (termasuk nilai batas)</button><div id="fz-out"></div>`;
      const upd = (k) => {
        const a = +q(`fr-${k}0`).value, b = +q(`fr-${k}1`).value, r = sys[k].infer(a, b);
        q(`fv-${k}0`).textContent = a; q(`fv-${k}1`).textContent = b; mfChart(q('fz-' + k), sys[k], [a, b, r.crisp]);
        q('fo-' + k).innerHTML = `Keluaran = <b>${f1(r.crisp)}</b>${k === 'pemburu' ? ` → pengali kecepatan ×${hunterMult(r).toFixed(2)}` : ''}<br>Aturan aktif: ${r.fired.map((x) => `${x.a}&${x.b}→${x.out} (${x.w.toFixed(2)})`).join(' · ')}`;
      };
      ['perencana', 'pemburu'].forEach((k) => { [0, 1].forEach((i) => (q(`fr-${k}${i}`).oninput = () => upd(k))); upd(k); });
      q('fz-run').onclick = () => { const d = expFuzzy(); q('fz-out').innerHTML = ['perencana', 'pemburu'].map((k) => `<h4>${k}</h4>` + table(['Masukan 1', 'Masukan 2', 'Keluaran', k === 'pemburu' ? 'Pengali' : 'Prioritas', 'Aturan aktif'], d[k].map((r) => [r.in1, r.in2, f1(r.crisp), k === 'pemburu' ? r.nilai.toFixed(2) : f1(r.nilai), r.aturan]))).join(''); };
    },
    terpadu() {
      q('lab-pane').innerHTML = `<p class="hint">Bukti fuzzy mengubah perilaku: dua kondisi masukan berbeda (energi + posisi pemburu, lihat config) → urutan/rute berbeda. Algoritma jalur dipilih pengguna dan dipakai untuk matriks biaya.</p>
        <div class="row"><label>Algoritma jalur ${algoSel('t-al', 'astar')}</label><button class="btn pri" id="t-run">Bandingkan kondisi</button></div>
        <div class="two"><div><canvas id="t-a" width="320"></canvas><div class="note" id="t-an"></div></div><div><canvas id="t-b" width="320"></canvas><div class="note" id="t-bn"></div></div></div><div id="t-out"></div>`;
      q('t-run').onclick = () => {
        const rows = expKondisi();
        [['a', 0], ['b', 1]].forEach(([k, i]) => { const r = rows[i], hs = hObjs(cfg.kondisi[i].pemburu); const mm = matrix(q('t-al').value); drawMap(q('t-' + k), { paths: routePaths(mm, r.best), hunters: hs, labels: M.targets.map((t, j) => r.best.indexOf(j) + 1) }); q('t-' + k + 'n').textContent = `${r.nama}: urutan ${r.order}`; });
        q('t-out').innerHTML = table(['Kondisi', 'Energi', 'Pemburu', 'Urutan kunjungan', 'Biaya rute', 'Bobot kristal 1…n'], rows.map((r) => [r.nama, r.energi, r.pemburu, `<b>${r.order}</b>`, r.cost, r.w.map((v) => v.toFixed(2)).join(' ')])) +
          '<h4>Algoritma pencarian di dalam sistem terpadu (Kondisi A)</h4>' + table(['Algoritma jalur', 'Urutan kunjungan', 'Biaya rute', 'Total simpul', 'Waktu cari (ms)'], expAlgoTerpadu().map((r) => [r.algo, r.order, r.cost, r.expanded, f0(r.ms)]));
      };
    },
    cfg() {
      q('lab-pane').innerHTML = `<p class="hint">Peta &amp; parameter dibaca dari <code>js/config.js</code>. Ubah JSON di bawah (peta, biaya, kondisi, pasangan) lalu <b>Terapkan</b> — tanpa mengubah kode. Peta minimal 15×15 dengan kristal bernomor 1…n (n ≥ 8 untuk memenuhi ketentuan).</p>
        <textarea id="c-text" spellcheck="false">${JSON.stringify(cfg, null, 1).replace(/</g, '&lt;')}</textarea>
        <div class="row"><button class="btn pri" id="c-ok">Terapkan</button><button class="btn" id="c-rs">Reset ke bawaan</button></div><div id="c-msg" class="note"></div>`;
      q('c-ok').onclick = () => { try { const c = JSON.parse(q('c-text').value), m = parse(c); cfg = c; M = m; st.energi = c.energi; build(); show('cfg'); q('c-msg').textContent = `Diterapkan: peta ${m.W}×${m.H}, ${m.targets.length} kristal, ${m.hunters.length} pemburu.`; } catch (e) { q('c-msg').textContent = 'Galat: ' + e.message; } };
      q('c-rs').onclick = () => { cfg = JSON.parse(JSON.stringify(LUMINA_CONFIG)); M = parse(cfg); build(); show('cfg'); };
    }
  };

  function open() { build(); q('lab').classList.remove('hidden'); if (typeof setLabOpen === 'function') setLabOpen(true); show(st.tab); }
  function close() { q('lab').classList.add('hidden'); if (typeof setLabOpen === 'function') setLabOpen(false); }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !q('lab').classList.contains('hidden')) close(); });
  if (q('lab-btn')) q('lab-btn').onclick = () => (q('lab').classList.contains('hidden') ? open() : close());
  window.LAB = { runAll, expSearch, expFuzzy, expKondisi, expAlgoTerpadu, open, close };
})();
