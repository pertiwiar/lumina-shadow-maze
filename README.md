# ✨ LUMINA — Kabur dari Labirin Bayangan

Game labirin gelap bertema neon. Kamu adalah cahaya terakhir: kumpulkan semua kristal, lalu kabur lewat portal sebelum **pemburu bayangan** menangkapmu.

> Dibuat oleh: **Pertiwi Susliani Arnoldus** ([@pertiwiar](https://github.com/pertiwiar)) — **1102230005** — **CE0701** — **Teknik Komputer**

## 🎮 Main sekarang
**👉 https://pertiwiar.github.io/ai-arena-snake-maze/**

Atau jalankan lokal: buka `index.html` di browser (tanpa install apa pun).

## Cara bermain
| Kontrol | Fungsi |
|---------|--------|
| `←↑↓→` / `WASD` / swipe | Bergerak |
| `Spasi` / `Shift` (tombol ⚡ di HP) | Lari (energi terbatas) |
| `P` / `Esc` | Pause |
| `M` | Suara on/off |

- 💎 Kumpulkan semua kristal untuk membuka portal ungu. Kristal beruntun cepat = **combo** (poin berlipat, sampai ×5).
- 🔮 Orb ungu membekukan semua pemburu selama 5 detik — tabrak pemburu yang beku untuk **+100**.
- ❤️ Ada 3 nyawa. Tiap level labirinnya baru, makin banyak pemburu & kristal.
- 🔦 Pandanganmu terbatas lampu senter; kristal dan mata pemburu terlihat samar dari jauh.
- 🏆 Rekor tersimpan di browser (`localStorage`).

## Kecerdasan Buatan di balik layar
Semua AI berjalan **tanpa tulisan di dalam game**, tapi inilah yang bekerja:

| Materi | Dipakai untuk | Lokasi kode |
|--------|---------------|-------------|
| **A\* (A-Star)** | Pemburu mencari jalur tercepat ke pemain (heuristik jarak Manhattan). Tipe *chaser* mengejar langsung, tipe *ambusher* mencegat beberapa petak di depan arah gerakmu | `search()` di `js/algorithms.js`, `hunterChoose()` di `js/game.js` |
| **Fuzzy Logic** (Sugeno) | Mengatur kecepatan pemburu dari 2 input: jarak ke pemain (dekat / sedang / jauh) dan sisa kristal (sedikit / banyak). Makin jauh → pemburu menyusul; makin sedikit kristal tersisa → pemburu makin ganas | `hunterSpeed()` di `js/game.js`, `trap()` di `js/algorithms.js` |
| **DFS** | Membuat labirin acak (recursive backtracker), lalu beberapa dinding dibuka agar ada jalur memutar | `genMaze()` di `js/game.js` |
| **BFS** | Menghitung jarak dari titik awal untuk menaruh portal di tempat terjauh, kristal, dan pemburu | `distMap()` di `js/game.js` |

Aturan fuzzy:
- `IF jarak DEKAT THEN kecepatan 0.82` · `IF jarak SEDANG THEN 0.70` · `IF jarak JAUH THEN 0.96`
- `IF kristal tersisa SEDIKIT THEN 1.00` · `IF kristal tersisa BANYAK THEN 0.72`
- Defuzzifikasi: rata-rata terbobot (metode Sugeno).

## Struktur proyek
```
├── index.html
├── css/style.css
└── js/
    ├── algorithms.js   # A*, BFS, DFS, flood fill, fungsi keanggotaan fuzzy (tanpa DOM)
    └── game.js         # game LUMINA: labirin, pemain, pemburu, render, suara
```
