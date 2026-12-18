'use strict';
/* ==========================================================================
   config.js — peta & parameter Lab AI (ubah di sini, atau lewat tab "Konfigurasi" di Lab)
   Legenda peta:  # dinding   . jalan normal (biaya 1)   ~ kabut (biaya 2)   % lumpur bayangan (biaya 3)
                  S titik awal   X portal/tujuan akhir   1-8 kristal (titik tujuan)   H posisi pemburu
   ========================================================================== */
const LUMINA_CONFIG = {
  judul: 'LUMINA — Peta Lab',
  peta: [
    '#########################',
    '#S..~~~~#...#.2..~~~~~~~#',
    '#.###~#~#~###.##.##~###.#',
    '#~#~~~...~~~~.#...#~..#6#',
    '#.#~####~~#.###.#.#...###',
    '#.#~~~~...#...#.....#...#',
    '#...#~#~#.###..~#.###.#.#',
    '#...~~~~#..~~~~~#~#.8...#',
    '#.#~###~#.#####~~.#.#.#.#',
    '#7#~#~~%......H1#.#.#%.3#',
    '#.#~..##%##%%%..#.#%%.#.#',
    '#..~#.#%%%%.#.#....%%...#',
    '#.#.~.###..##.#######.#.#',
    '#...#...%.........#.%%..#',
    '#.#.###.###..H#.#.#%%####',
    '#.5.....#....4#....%...X#',
    '#########################'
  ],
  biaya: { normal: 1, kabut: 2, lumpur: 3 },
  // pasangan titik untuk eksperimen pencarian jalur (S = awal, X = portal, 1..8 = kristal)
  pasangan: [['S', '5'], ['S', '3'], ['7', '6'], ['2', '4'], ['8', 'X'], ['1', '7']],
  energi: 60,                 // masukan fuzzy "energi" bawaan (0-100)
  ambangTegas: 8,             // tanpa Fuzzy: kristal dianggap AMAN (prioritas 1) bila jarak pemburu >= ambang
  // Dua kondisi masukan fuzzy berbeda untuk membuktikan fuzzy mengubah rute/urutan
  kondisi: [
    { nama: 'Kondisi A', energi: 90, pemburu: [[11, 9], [13, 14]] },
    { nama: 'Kondisi B', energi: 15, pemburu: [[1, 5], [20, 5]] }
  ],
  // Parameter game (mode bermain)
  game: { kecepatanPemain: 4.6, kecepatanPemburu: 3.1 }
};
if (typeof module !== 'undefined') module.exports = LUMINA_CONFIG;
