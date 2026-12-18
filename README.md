# 🐍🧭 AI Arena — BFS · DFS · A* · Fuzzy Logic

Game edukasi untuk praktikum **Kecerdasan Buatan**. Dua mode, satu tujuan: *melihat* algoritma AI berpikir secara langsung.

> Dibuat oleh: **Pertiwi Susliani Arnoldus** ([@pertiwiar](https://github.com/pertiwiar)) — **[NIM]** — **[Kelas / Prodi]**

## 🎮 Main sekarang
**👉 https://pertiwiar.github.io/ai-arena-snake-maze/**

## Cara menjalankan
Tidak perlu install apa pun (HTML + CSS + JavaScript murni).

```bash
# cukup buka index.html di browser, atau:
python3 -m http.server 8000   # lalu buka http://localhost:8000
```

**Deploy ke GitHub Pages:** Settings → Pages → Branch `main` / folder `root` → Save.

## Mode permainan

### 🐍 Snake AI
Ular bisa dikendalikan manual atau oleh salah satu "otak" AI:

| Otak | Cara kerja di game | Karakter |
|------|--------------------|----------|
| **BFS** | Mencari jalur terpendek ke makanan dengan antrian (FIFO) | Optimal, tapi mengeksplor banyak node |
| **DFS** | Menyelam sedalam mungkin dengan stack (LIFO) | Jalur berliku & panjang, ular mudah terjebak |
| **A\*** | `f(n) = g(n) + h(n)`, heuristik jarak Manhattan | Jalur sama pendeknya dengan BFS, node jauh lebih sedikit |
| **Fuzzy Logic** | Menilai tiap arah (atas/kanan/bawah/kiri) dengan inferensi **Sugeno** | Tanpa pencarian jalur; berdasarkan aturan IF–THEN |

Jika tidak ada jalur ke makanan, ular masuk *mode bertahan* (mengikuti ekor / mencari ruang terluas).

**Fuzzy Logic** memakai 4 input & 11 aturan:
- `Ruang` (sempit / sedang / luas) — hasil flood fill ÷ panjang ular
- `Jarak makanan` (dekat / sedang / jauh)
- `Depan` (rapat / bebas) — jumlah sel kosong lurus ke depan
- `Arah` (mendekati / menjauhi makanan)

Contoh aturan: *IF ruang LUAS AND makanan DEKAT THEN skor = 100*, *IF ruang SEMPIT THEN skor = 0*.
Fungsi keanggotaan berbentuk trapesium/segitiga, defuzzifikasi dengan rata-rata terbobot. Aturan yang aktif ditampilkan live di panel samping.

Fitur lain: papan skor tiap algoritma (tersimpan di `localStorage`), tombol **⚡ Benchmark** (8 game per algoritma tanpa animasi), kecepatan yang bisa diatur, visualisasi sel yang dieksplorasi.

### 🧭 Maze Lab
- Labirin dibuat dengan **DFS (recursive backtracker)**.
- Jalankan **BFS / DFS / A\*** dan lihat urutan ekspansi node secara animasi.
- Gambar dinding sendiri, seret titik **S** (start) dan **G** (goal).
- Tabel perbandingan: jumlah node dieksplor, panjang jalur, waktu komputasi.

## Struktur proyek
```
ai-arena/
├── index.html
├── css/style.css
└── js/
    ├── algorithms.js   # BFS, DFS, A*, flood fill, fuzzy (tanpa DOM)
    ├── snake.js        # logika game Snake, otak AI, render
    ├── maze.js         # generator labirin + visualisasi
    └── main.js         # tab & game loop
```

## Konsep yang didemonstrasikan
- **Uninformed search**: BFS (kelengkapan & optimalitas), DFS (hemat memori, tidak optimal)
- **Informed search**: A\* dengan heuristik admissible
- **Fuzzy logic**: fuzzifikasi → evaluasi aturan → defuzzifikasi
- Perbandingan kompleksitas secara empiris (node dieksplor vs panjang jalur)
