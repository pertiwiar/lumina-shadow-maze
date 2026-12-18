# ✨ LUMINA — Kabur dari Labirin Bayangan

Game labirin gelap bertema neon. Kamu adalah cahaya terakhir: kumpulkan semua kristal, lalu kabur lewat portal sebelum **pemburu bayangan** menangkapmu.

> Dibuat oleh: **Pertiwi Susliani Arnoldus**  — **1102230005** — **CE0701** — **Teknik Komputer**

## 🎮 Main sekarang
**https://pertiwiar.github.io/lumina-shadow-maze/**

Atau jalankan lokal: buka `index.html` di browser.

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

## Kecerdasan Buatan (Tugas Besar Praktikum KB)
Semua modul ditulis sendiri dalam JavaScript, tanpa library, dan bekerja dalam satu sistem.

| Modul | Dipakai untuk | Lokasi kode |
|-------|---------------|-------------|
| **BFS / DFS / A\*** | Pencarian jalur berbobot (grid 4 arah, biaya medan 1/2/3), melaporkan jalur, langkah, biaya, simpul diperiksa, waktu. A\* memakai h = Manhattan × biaya minimum (admissible). Pemburu mengejar dengan A\*; DFS juga membangun labirin; BFS menempatkan portal | `search()` di `js/algorithms.js` |
| **Fuzzy Mamdani** (2 masukan × 3 himpunan, 9 aturan) | (1) kecepatan pemburu = f(jarak ke pemain, kristal tersisa); (2) prioritas kristal = f(jarak ke pemburu, energi lari) | `makeFuzzy()`, `HUNTER_FUZZY`, `PLANNER_FUZZY` |

**Alur:** fuzzy memberi prioritas tiap kristal → A\* menghitung matriks biaya → urutan kunjungan dipilih dengan skor = biaya ÷ (0,05 + prioritas)³ → jalur A\* disambung. Di game ini dipakai oleh **Pemandu AI**.

### Fitur tambahan di game
- Medan berbiaya: **kabut** (ungu, biaya 2) dan **lumpur** (oranye, biaya 3) memperlambat pemain dan pemburu.
- Tombol **G** = Pemandu AI: agen mengumpulkan kristal sesuai urutan dari prioritas fuzzy (angka di kristal = urutan), menghindari pemburu.
- Tombol **L** = **Lab AI**: pilih algoritma, geser masukan fuzzy, jalankan seluruh eksperimen Bagian V (tabel + grafik), bandingkan dua kondisi fuzzy, balapan algoritma, dan edit peta lewat konfigurasi.

### Mengubah peta tanpa membongkar kode
Edit `js/config.js` (atau tab **Konfigurasi** di Lab AI): peta ASCII 25×17 (`#` dinding, `.` normal, `~` kabut, `%` lumpur, `S` awal, `X` portal, `1`–`8` kristal, `H` pemburu), tingkat biaya, pasangan titik uji, dan dua kondisi fuzzy.

## Eksperimen & laporan
- `results/lab_hasil.json` — data mentah semua eksperimen (dibuat dari `LAB.runAll()`); `results/fig_*.png` — grafik laporan.
- Menjalankan ulang tanpa Node: `google-chrome --headless=new --allow-file-access-from-files --dump-dom file://$PWD/tools/headless.html`, lalu `python3 tools/buat_grafik.py results` dan `python3 tools/buat_laporan.py <logo.png> <folder>` (butuh `python-docx`, `matplotlib`, LibreOffice).
- `tools/gen_map.js` membuat peta lab; `tools/gjs_load.js` + `tools/uji_*.js` menguji algoritma di `gjs` (tanpa Node).

## Struktur proyek
```
├── index.html
├── css/style.css
├── js/
│   ├── config.js       # peta & parameter Lab (bisa diubah tanpa menyentuh kode)
│   ├── algorithms.js   # BFS, DFS, A*, fuzzy Mamdani, perencana urutan kristal (tanpa DOM)
│   ├── game.js         # game LUMINA, medan berbiaya, pemburu, Pemandu AI
│   ├── lab.js          # panel Lab AI: eksperimen, animasi, grafik, editor konfigurasi
├── tools/ results/
```

## Tautan & sumber
- Sumber kode dan bantuan AI (Claude, Anthropic) dicantumkan di Lampiran laporan. Pustaka: Russell & Norvig (AIMA 4e), Hart–Nilsson–Raphael (1968), Mamdani & Assilian (1975), Goldberg (1989), Davis (1985).
