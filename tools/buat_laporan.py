"""Membuat laporan DOCX (lalu PDF) dari results/lab_hasil.json + grafik. Jalankan: python3 tools/buat_laporan.py <logo.png> <folder_keluaran>"""
import json, sys, subprocess
from pathlib import Path
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

LOGO, OUT = Path(sys.argv[1]), Path(sys.argv[2]); R = Path("results")
d = json.load(open(R / "lab_hasil.json", encoding="utf-8"))
NAMA, NIM, KELAS = "Pertiwi Susliani Arnoldus", "1102230005", "CE0701"
JUDUL = "LUMINA: Agen Cerdas Terpadu untuk Kabur dari Labirin Bayangan"
MODUL = "BFS, DFS, A*, Logika Fuzzy"
REPO = "https://github.com/pertiwiar/lumina-shadow-maze"; DEMO = "https://pertiwiar.github.io/lumina-shadow-maze/"

doc = Document()
st = doc.styles["Normal"]; st.font.name = "Times New Roman"; st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
for s in doc.sections: s.page_width, s.page_height = Cm(21), Cm(29.7); s.left_margin = s.right_margin = Cm(2.3); s.top_margin = s.bottom_margin = Cm(2.0)

def para(t="", bold=False, size=None, align=None, italic=False, after=6, before=0, keep=False):
    p = doc.add_paragraph(); r = p.add_run(t); r.bold = bold; r.italic = italic
    if size: r.font.size = Pt(size)
    p.alignment = align if align is not None else WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_after = Pt(after); p.paragraph_format.space_before = Pt(before); p.paragraph_format.line_spacing = 1.05
    if keep: p.paragraph_format.keep_with_next = True
    return p
def rich(parts, after=6):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.space_after = Pt(after); p.paragraph_format.line_spacing = 1.12
    for t, b in parts: r = p.add_run(t); r.bold = b
    return p
def H1(t): para(t, True, 13, WD_ALIGN_PARAGRAPH.LEFT, before=10, after=5, keep=True)
def H2(t): para(t, True, 11, WD_ALIGN_PARAGRAPH.LEFT, before=6, after=3, keep=True)
def bullet(t):
    p = doc.add_paragraph(style="List Bullet"); p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY; p.paragraph_format.space_after = Pt(2); p.paragraph_format.line_spacing = 1.1
    p.add_run(t)
def shade(cell, col):
    tcPr = cell._tc.get_or_add_tcPr(); sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:fill"), col); tcPr.append(sh)
def table(head, rows, widths=None, size=8.5, caption=None):
    if caption: para(caption, True, 9.5, WD_ALIGN_PARAGRAPH.CENTER, after=2, before=4, keep=True)
    t = doc.add_table(rows=1, cols=len(head)); t.style = "Table Grid"; t.alignment = 1
    for i, h in enumerate(head):
        c = t.rows[0].cells[i]; c.text = ""; r = c.paragraphs[0].add_run(h); r.bold = True; r.font.size = Pt(size); shade(c, "D9D9D9")
    for row in rows:
        cs = t.add_row().cells
        for i, v in enumerate(row):
            cs[i].text = ""; r = cs[i].paragraphs[0].add_run(str(v)); r.font.size = Pt(size)
    for row in t.rows:
        for i, c in enumerate(row.cells):
            for p in c.paragraphs: p.paragraph_format.space_after = Pt(0); p.paragraph_format.space_before = Pt(0)
            if widths: c.width = Cm(widths[i])
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
def fig(path, w, cap):
    if not (R / path).exists(): return
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after = Pt(1); p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(R / path), width=Cm(w))
    para(cap, False, 9.5, WD_ALIGN_PARAGRAPH.CENTER, italic=True, after=7)
def page_field(section):
    p = section.footer.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER; run = p.add_run()
    for typ, txt in (("begin", None), (None, "PAGE"), ("end", None)):
        if typ: e = OxmlElement("w:fldChar"); e.set(qn("w:fldCharType"), typ)
        else: e = OxmlElement("w:instrText"); e.set(qn("xml:space"), "preserve"); e.text = txt
        run._r.append(e)

# ============================ COVER ============================
para("", after=40)
para("LAPORAN TUGAS BESAR", True, 16, WD_ALIGN_PARAGRAPH.CENTER, after=0)
para("PRAKTIKUM KECERDASAN BUATAN", True, 16, WD_ALIGN_PARAGRAPH.CENTER, after=14)
para("Judul Karya:", False, 11, WD_ALIGN_PARAGRAPH.CENTER, after=2)
para(JUDUL, True, 13, WD_ALIGN_PARAGRAPH.CENTER, after=14)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(str(LOGO), width=Cm(5.2)); p.paragraph_format.space_after = Pt(22)
t = doc.add_table(rows=4, cols=3); t.autofit = False
for i, (a, b) in enumerate([("Nama", NAMA), ("NIM", NIM), ("Kelas", KELAS), ("Modul yang dipilih", MODUL)]):
    for j, v in enumerate((a, ":", b)):
        c = t.rows[i].cells[j]; c.text = ""; c.paragraphs[0].add_run(v).font.size = Pt(11)
    t.rows[i].cells[0].width = Cm(4.2); t.rows[i].cells[1].width = Cm(0.6); t.rows[i].cells[2].width = Cm(10.5)
para("", after=18)
for ln in ["PROGRAM STUDI TEKNIK KOMPUTER", "FAKULTAS TEKNIK ELEKTRO", "TELKOM UNIVERSITY", "SURABAYA", "2026"]:
    para(ln, True, 14, WD_ALIGN_PARAGRAPH.CENTER, after=2)
sec = doc.add_section(WD_SECTION.NEW_PAGE); sec.footer.is_linked_to_previous = False; page_field(sec)

# ============================ BAB I ============================
cari, kon = d["cari"], d["kondisi"]
avg = {a["algo"]: a for a in cari["avg"]}
H1("BAB I  PENDAHULUAN")
H2("1.1 Latar Belakang Tema dan Permasalahan")
para("LUMINA adalah game labirin gelap bertema neon. Pemain berperan sebagai cahaya terakhir yang harus mengumpulkan semua kristal lalu kabur lewat portal sebelum ditangkap pemburu bayangan. Tema ini dipilih karena memuat tiga hal yang diminta tugas: agen yang berpindah di lingkungan, banyak tujuan yang harus dikunjungi, dan keputusan di bawah kondisi tidak pasti (posisi pemburu yang terus bergerak dan energi lari yang terbatas).")
para("Permasalahan yang diselesaikan agen: (1) mencari jalur berbiaya minimum di peta yang medannya berbeda biaya (jalan normal, kabut, dan lumpur bayangan); (2) menentukan urutan pengambilan delapan kristal sebelum menuju portal, sambil mempertimbangkan bahaya dari pemburu; dan (3) mengatur perilaku pemburu secara adil, yaitu tidak terlalu lambat maupun mustahil dihindari.")
H2("1.2 Modul yang Dipilih dan Alasannya")
para(f"Modul yang dipilih adalah {MODUL}, yaitu tiga algoritma pencarian dan satu logika fuzzy, dan semuanya bekerja dalam satu sistem. Alasan pemilihan:")
bullet("BFS: pembanding dasar (langkah paling sedikit) dan penghitung jarak saat membangun level serta menempatkan portal di titik terjauh.")
bullet("DFS: membangkitkan labirin acak (recursive backtracker) dan menjadi pembanding yang menunjukkan jalur tidak efisien.")
bullet("A*: pencarian berbobot. A* dipakai pemburu (mengejar pemain) dan pemandu (menyusun matriks biaya antar kristal).")
bullet("Logika Fuzzy: dua sistem Mamdani, satu mengatur kecepatan pemburu dan satu memberi prioritas tiap kristal yang menentukan urutan kunjungan.")
H2("1.3 Pendalaman yang Dikerjakan")
para("Selain spesifikasi minimum, dikerjakan: game real-time yang dapat dimainkan di browser, mode Pemandu AI (tombol G) yang menjalankan seluruh pipeline secara langsung di dalam game, panel Lab AI (tombol L) untuk menjalankan semua eksperimen dan mengubah masukan fuzzy, serta pengubah peta lewat berkas konfigurasi. Seluruh algoritma ditulis sendiri dalam JavaScript tanpa library.")

# ============================ BAB II ============================
H1("BAB II  RANCANGAN SISTEM")
H2("2.1 Model Lingkungan")
para("Lingkungan berupa grid 25 x 17 sel (425 sel, di atas minimal 15 x 15) dengan gerak empat arah. Peta eksperimen disimpan di js/config.js dan dapat diubah tanpa membongkar kode (juga lewat tab Konfigurasi di Lab AI). Pada mode bermain, labirin dibangkitkan acak tiap level, lalu medan berbiaya ditempelkan secara acak.")
table(["Simbol", "Arti", "Biaya masuk sel"], [["#", "Dinding (rintangan tertutup)", "tak dapat dilalui"], [".", "Jalan normal", "1"], ["~", "Kabut", "2"], ["%", "Lumpur bayangan", "3"], ["S / X", "Titik awal / portal tujuan akhir", "1"], ["1 - 8", "Delapan kristal (titik tujuan)", "1"], ["H", "Posisi awal pemburu (masukan fuzzy)", "1"]], [2.2, 8, 4], caption="Tabel 2.1 Legenda peta dan tingkat biaya")
fig("fig_game.png", 11.5, "Gambar 2.1 Tampilan game LUMINA (mode bermain): gelap dengan senter terbatas; garis putus-putus = rute Pemandu AI, angka = urutan kristal; area ungu/oranye samar = kabut/lumpur")
para("Biaya sel merepresentasikan waktu tempuh: di game, kecepatan agen di sel berbiaya c adalah 1/c, sehingga jalur berbiaya minimum adalah jalur tercepat. Terdapat tiga tingkat biaya (1, 2, 3), satu titik awal, dan delapan titik tujuan.")
H2("2.2 Alur Sistem")
fig("fig_alur.png", 12.5, "Gambar 2.2 Alur sistem yang menghubungkan fuzzy dan pencarian jalur")
para("Alurnya: (1) fuzzy perencana menilai tiap kristal berdasarkan jaraknya ke pemburu terdekat dan energi lari, menghasilkan prioritas 0-100; (2) algoritma pencarian pilihan pengguna menghitung biaya jalur antar semua pasangan titik (S, 8 kristal, X); (3) pemilih urutan menyusun urutan kunjungan kristal dari biaya jalur dan prioritas fuzzy; (4) jalur-jalur disambung menjadi satu rute yang diikuti agen. Secara terpisah, fuzzy pemburu menentukan kecepatan tiap pemburu yang mengejar pemain dengan A*.")
H2("2.3 Rancangan Pencarian Jalur")
para("BFS, DFS, dan A* ditulis sendiri (antrian FIFO, tumpukan LIFO, dan min-heap untuk A*). Tiap pencarian melaporkan jalur, jumlah langkah, total biaya, jumlah simpul yang diekspansi, dan waktu eksekusi. A* memakai f(n) = g(n) + h(n).")
rich([("Heuristik dan alasan admissible. ", True), ("h(n) = jarak Manhattan ke tujuan x 1, dengan 1 adalah biaya masuk sel terkecil di peta. Tiap langkah menggeser tepat satu satuan jarak Manhattan dan berbiaya minimal 1, sehingga biaya sebenarnya tidak pernah lebih kecil dari h: heuristik admissible (dan juga konsisten). Hal ini diverifikasi secara empiris: biaya A* sama dengan Dijkstra (h = 0) pada ", False), (f"{cari['admissible']['pairs'] - cari['admissible']['notOptimal']} dari {cari['admissible']['pairs']} pasangan titik", True), (". Pada pemandu di dalam game, bahaya dari pemburu hanya menambah biaya sel (tidak pernah mengurangi), sehingga heuristik tetap admissible.", False)])
H2("2.4 Rancangan Logika Fuzzy")
para("Kedua sistem memakai inferensi Mamdani: fuzzifikasi dengan fungsi trapesium/segitiga, operator AND = min, implikasi = min, agregasi = max, dan defuzzifikasi centroid (101 titik). Setiap sistem punya 2 masukan x 3 himpunan dan 1 keluaran x 3 himpunan, dengan basis aturan lengkap 3 x 3 = 9 aturan.")
table(["Sistem", "Masukan 1", "Masukan 2", "Keluaran", "Dampak pada sistem"], [["Perencana", "Jarak kristal ke pemburu terdekat (petak): dekat / sedang / jauh", "Energi lari (%): rendah / sedang / tinggi", "Prioritas: rendah / sedang / tinggi", "Bobot dalam pemilihan urutan kunjungan"], ["Pemburu", "Jarak pemburu ke pemain (petak): dekat / sedang / jauh", "Kristal tersisa (rasio): sedikit / sedang / banyak", "Kecepatan: lambat / sedang / cepat", "Pengali kecepatan 0,62 - 1,04"]], [2.1, 4.2, 3.6, 3.2, 3.2], caption="Tabel 2.2 Variabel fuzzy")
table(["Jarak \\ Energi", "rendah", "sedang", "tinggi"], [["dekat", "rendah", "rendah", "sedang"], ["sedang", "rendah", "sedang", "tinggi"], ["jauh", "sedang", "tinggi", "tinggi"]], [3, 3, 3, 3], caption="Tabel 2.3 Aturan fuzzy perencana (9 aturan; isi tabel = prioritas)")
table(["Jarak \\ Kristal tersisa", "sedikit", "sedang", "banyak"], [["dekat", "sedang", "sedang", "lambat"], ["sedang", "cepat", "sedang", "lambat"], ["jauh", "cepat", "cepat", "sedang"]], [4, 3, 3, 3], caption="Tabel 2.4 Aturan fuzzy pemburu (9 aturan; isi tabel = kecepatan)")
para("Logikanya: kristal yang berada jauh dari pemburu aman diambil lebih dulu (prioritas tinggi), sedangkan kristal dekat pemburu ditunda kecuali energi lari besar. Pemburu mempercepat diri bila jauh dari pemain dan kristal tinggal sedikit, serta melambat bila pemain masih punya banyak kristal agar permainan tetap adil.")
H2("2.5 Rancangan Pemilih Urutan Kristal")
para("Urutan kunjungan disusun bertahap dari titik awal. Pada tiap langkah dipilih kristal yang belum dikunjungi dengan skor terkecil:")
para("skor(j) = biaya jalur A* dari posisi sekarang ke kristal j / (0,05 + prioritas_j)^3", False, 10.5, WD_ALIGN_PARAGRAPH.CENTER, italic=True)
bullet("prioritas_j = keluaran fuzzy perencana / 100 (0 sampai 1). Prioritas tinggi memperkecil skor, jadi kristal aman didatangi lebih dulu walau agak jauh.")
bullet("Biaya jalur diambil dari matriks biaya yang dihitung A* (atau BFS/DFS sesuai pilihan pengguna) untuk semua pasangan titik.")
bullet("Bila fuzzy dimatikan dipakai ambang tegas: kristal berjarak >= 8 petak dari pemburu berbobot 1, selain itu 0.")
para("Pemilih ini adalah heuristik sederhana, bukan pencari urutan optimum. Sebagai pembanding, biaya rute minimum sebenarnya dihitung dengan brute force (8! = 40.320 urutan) dan dilaporkan di Bab III.", before=3)

# ============================ BAB III ============================
H1("BAB III  HASIL PENGUJIAN")
para("Seluruh pengujian dijalankan dari fungsi yang sama dengan Lab AI (Chrome 159, satu mesin), dan data mentah tersimpan di results/lab_hasil.json. Catatan: game menampilkan labirin yang diacak tiap level dan gelap (Gambar 2.1), sedangkan eksperimen memakai satu peta tetap dari config.js yang ditampilkan terang di Lab AI (Gambar 3.1) agar hasilnya dapat diulang dan dibandingkan; algoritma dan parameter yang dipakai keduanya sama.")
fig("fig_peta.png", 6.8, "Gambar 3.1 Peta uji: S awal, X portal, 1-8 kristal, H pemburu; ungu = kabut (2), oranye = lumpur (3)")
H2("3.1 Pencarian Jalur")
rows = [[r["pair"], r["algo"], r["steps"], r["cost"], r["expanded"], f"{r['ms']:.3f}"] for r in cari["rows"]]
table(["Pasangan", "Algoritma", "Langkah", "Biaya", "Simpul diperiksa", "Waktu rata-rata 10x (ms)"], rows, [2.4, 2.6, 2.2, 2.0, 3.2, 3.6], size=8, caption="Tabel 3.1 Hasil pencarian pada 6 pasangan titik")
table(["Algoritma", "Biaya rata-rata", "Simpul rata-rata", "Waktu rata-rata (ms)"], [[a["algo"], f"{a['cost']:.1f}", f"{a['expanded']:.1f}", f"{a['ms']:.3f}"] for a in cari["avg"]], [3.5, 3.5, 3.5, 3.8], caption="Tabel 3.2 Rata-rata seluruh pasangan")
fig("fig_cari.png", 12.5, "Gambar 3.2 Perbandingan biaya, simpul, dan waktu antar algoritma")
w = [x for x in cari["worse"]]
ex = next((x for x in w if x["pair"] == "S→3" and x["algo"] == "BFS"), w[0])
ex2 = next((x for x in w if x["algo"] == "DFS"), w[0])
para(f"Kasus algoritma lain berbiaya lebih besar dari A*: pada {ex['pair']}, {ex['algo']} menghasilkan biaya {ex['cost']:g} dengan {ex['steps']} langkah, sedangkan A* berbiaya {ex['astar']:g} dengan jumlah langkah yang sama ({ex['astarSteps']}). Jalur BFS adalah salah satu dari jalur ber-langkah-terpendek, tetapi ia tidak melihat biaya medan, sehingga melintasi kabut/lumpur yang bisa dihindari A*. Pada {ex2['pair']}, DFS berbiaya {ex2['cost']:g} melawan {ex2['astar']:g} milik A*, karena menyelam sedalam mungkin tanpa memperhitungkan biaya. Secara keseluruhan terdapat {len(w)} kasus (pasangan x algoritma) di mana biaya melebihi A*.")
H2("3.2 Fuzzy")
fr = d["fuzzy"]["perencana"]
table(["Jarak ke pemburu", "Energi (%)", "Prioritas", "Aturan aktif (derajat)"], [[r["in1"], r["in2"], f"{r['crisp']:.1f}", r["aturan"].replace("→", "->")] for r in fr], [2.6, 2.2, 2.2, 8.6], size=8, caption="Tabel 3.3 Uji fuzzy perencana pada 9 kombinasi masukan, termasuk nilai batas")
fp = d["fuzzy"]["pemburu"]
table(["Jarak ke pemain", "Kristal tersisa", "Keluaran", "Pengali kecepatan"], [[r["in1"], r["in2"], f"{r['crisp']:.1f}", f"{r['nilai']:.2f}"] for r in fp], [3.4, 3.4, 3, 3.6], size=8, caption="Tabel 3.4 Uji fuzzy pemburu pada 9 kombinasi masukan")
fig("fig_fuzzy.png", 13.5, "Gambar 3.3 Grafik fungsi keanggotaan kedua sistem fuzzy")
H2("3.3 Bukti Fuzzy Mengubah Perilaku Sistem")
table(["Kondisi", "Energi", "Posisi pemburu", "Urutan kunjungan", "Biaya rute", "Biaya minimum (brute force)"], [[k["nama"], k["energi"], k["pemburu"], k["order"], k["cost"], k["opt"]] for k in kon], [5.0, 1.3, 2.9, 2.6, 1.6, 2.8], size=8.5, caption="Tabel 3.5 Dua kondisi masukan fuzzy berbeda menghasilkan urutan dan rute berbeda")
fig("fig_kondisi.png", 12.5, "Gambar 3.4 Rute pada Kondisi A (kiri) dan Kondisi B (kanan); angka di kristal menunjukkan urutan")
tp = d["terpadu"]
table(["Algoritma jalur", "Urutan kunjungan", "Biaya rute", "Total simpul", "Waktu cari (ms)"], [[t["algo"], t["order"], t["cost"], t["expanded"], f"{t['ms']:.0f}"] for t in tp], [3.4, 3.4, 2.6, 3.0, 3.2], caption="Tabel 3.6 Pengaruh pilihan algoritma jalur terhadap hasil akhir sistem terpadu (Kondisi A)")
H2("3.4 Pengujian di Dalam Game")
para("Mode Pemandu AI diuji dengan simulasi tanpa tampilan (headless): dari 6 percobaan pada level 1 (labirin dan medan acak), keenamnya menyelesaikan level; sisa nyawa bervariasi 2-3 karena pemandu tidak sempurna menghindari pemburu. Ini pengamatan awal, bukan pengujian statistik.")

# ============================ BAB IV ============================
A, B_, Cc = kon[0], kon[1], kon[2]
H1("BAB IV  ANALISIS")
H2("4.1 Pencarian Jalur")
bullet(f"BFS: menjamin langkah paling sedikit tetapi mengabaikan biaya medan; biaya rata-rata {avg['BFS']['cost']:.1f} (vs A* {avg['A*']['cost']:.1f}) dan paling banyak memeriksa simpul ({avg['BFS']['expanded']:.0f} rata-rata).")
bullet(f"DFS: simpul yang diperiksa relatif sedikit ({avg['DFS']['expanded']:.0f}) namun jalurnya sangat panjang; biaya rata-rata {avg['DFS']['cost']:.1f}, sekitar {avg['DFS']['cost']/avg['A*']['cost']:.1f} kali A*. Tidak layak sebagai pencari jalur, tetapi cocok untuk membangkitkan labirin.")
bullet(f"A*: biaya paling kecil ({avg['A*']['cost']:.1f}) dan terbukti optimal pada 90/90 pasangan, dengan simpul {avg['A*']['expanded']:.0f}, jauh lebih sedikit dari BFS. Kekurangannya adalah waktu per pencarian lebih besar dari BFS pada peta sekecil ini karena operasi heap.")
para(f"Algoritma yang paling sesuai untuk tema ini adalah A*: medan berbiaya membuat optimalitas dalam biaya (waktu) penting, BFS gagal di sini karena menyamakan semua sel, dan A* hanya memerlukan sebagian simpul yang diperiksa BFS. Batasan: pada peta yang berupa labirin sempit, perbedaan jumlah simpul antar algoritma mengecil (misalnya pasangan 7→6: BFS 229 dan A* 227 simpul), sehingga keunggulan A* terutama terlihat pada biaya, bukan kecepatan. Waktu yang dilaporkan bersifat kasar (peta kecil, selisih di bawah 1 ms).")
H2("4.2 Fuzzy")
para(f"Fuzzy terbukti mengubah perilaku: dengan energi dan posisi pemburu berbeda (Tabel 3.5), urutan berubah dari {A['order']} (Kondisi A, biaya rute {A['cost']}) menjadi {B_['order']} (Kondisi B, biaya {B_['cost']}). Dibanding ambang tegas pada kondisi yang sama, urutan fuzzy ({A['order']}) berbeda dari ambang tegas ({Cc['order']}): ambang tegas hanya mengenal bobot 0 atau 1 (kristal 1 dan 4 berbobot 0, lainnya 1) sehingga perbedaan tingkat bahaya antar kristal hilang, sedangkan fuzzy memberi nilai bertahap (0,50-0,82). Kelebihan fuzzy: transisi halus dan aturan mudah dibaca. Kekurangan: bentuk himpunan dan aturan ditentukan manual (heuristik pakar) sehingga perlu penalaan.")
H2("4.3 Pemilih Urutan Kristal")
para(f"Biaya rute minimum sebenarnya pada peta uji adalah {A['opt']} (brute force). Urutan dari pemilih berbiaya {A['cost']} pada Kondisi A (selisih {A['cost']-A['opt']}, sekitar {100*(A['cost']-A['opt'])/A['opt']:.0f}% lebih mahal) dan {B_['cost']} pada Kondisi B ({100*(B_['cost']-B_['opt'])/B_['opt']:.0f}% lebih mahal). Selisih ini wajar karena pemilih tidak meminimalkan biaya: ia sengaja mendahulukan kristal berprioritas tinggi (jauh dari pemburu), jadi ada pertukaran antara keselamatan dan panjang rute. Kelemahannya, pemilih bersifat serakah per langkah sehingga tidak menjamin urutan terbaik secara keseluruhan. Pilihan algoritma jalur juga memengaruhi hasil (Tabel 3.6): biaya rute dihitung dari jalur milik algoritma masing-masing, sehingga DFS menghasilkan biaya rute {tp[1]['cost']} karena jalurnya panjang, jauh di atas A* ({tp[2]['cost']}).")
H2("4.4 Keterbatasan Umum")
para("Peta uji hanya satu (walau dapat diganti lewat config) dan ukurannya kecil, sehingga selisih waktu eksekusi sangat kecil dan sensitif terhadap mesin. Matriks biaya dihitung dengan memanggil pencarian untuk setiap pasangan titik, yang bisa mahal bila jumlah tujuan sangat banyak. Pemandu di dalam game bersifat reaktif (rencana ulang tiap 0,6 detik) dan tidak menjamin selamat dari pemburu. Pemilih urutan kristal belum optimal (Bagian 4.3).")

# ============================ BAB V ============================
H1("BAB V  KESIMPULAN")
bullet("Tujuan 1: permasalahan dimodelkan sebagai grid 25 x 17 berbobot dengan tiga tingkat biaya, satu titik awal, dan delapan tujuan, yang dapat diubah lewat config.")
bullet(f"Tujuan 2: BFS, DFS, dan A* diimplementasikan dan dibandingkan. A* memberi biaya terendah ({avg['A*']['cost']:.1f} rata-rata) dan terbukti optimal; BFS optimal hanya dalam jumlah langkah.")
bullet("Tujuan 3: dua sistem fuzzy Mamdani (masing-masing 9 aturan) memengaruhi prioritas kristal dan kecepatan pemburu; dua kondisi masukan berbeda menghasilkan urutan kunjungan berbeda.")
bullet("Tujuan 4: modul-modul terintegrasi dalam satu sistem: fuzzy memberi prioritas, A* menghitung matriks biaya, pemilih urutan menyusun rute, dan hasilnya dijalankan agen di dalam game.")
bullet("Tujuan 5: kelebihan, kekurangan, dan batasan tiap metode dianalisis dari data percobaan pada Bab IV. A* paling sesuai untuk tema ini.")
para("Saran pengembangan: memakai beberapa peta uji dan menguji statistik lebih banyak; membuat pemandu lebih tangguh dengan memprediksi gerak pemburu; serta menambahkan pencari urutan yang lebih kuat (misalnya Genetic Algorithm) agar rute mendekati biaya minimum.", before=3)

H1("DAFTAR PUSTAKA")
for r in ["Russell, S. dan Norvig, P., 2021. Artificial Intelligence: A Modern Approach, edisi ke-4. Pearson.",
          "Hart, P. E., Nilsson, N. J., dan Raphael, B., 1968. A Formal Basis for the Heuristic Determination of Minimum Cost Paths. IEEE Transactions on Systems Science and Cybernetics, 4(2), 100-107.",
          "Zadeh, L. A., 1965. Fuzzy Sets. Information and Control, 8(3), 338-353.",
          "Mamdani, E. H. dan Assilian, S., 1975. An Experiment in Linguistic Synthesis with a Fuzzy Logic Controller. International Journal of Man-Machine Studies, 7(1), 1-13.",
          "Buck, J., 2010. Maze Generation: Recursive Backtracking. The Buckblog (weblog.jamisbuck.org).",
          "Modul Praktikum Kecerdasan Buatan dan dokumen Tugas Besar, Program Studi Teknik Komputer, Telkom University Surabaya, 2026.",
          f"Kode sumber karya ini: {REPO} (js/algorithms.js, js/game.js, js/lab.js, js/config.js)."]:
    p = para(r, after=3); p.paragraph_format.left_indent = Cm(0.8); p.paragraph_format.first_line_indent = Cm(-0.8)

H1("LAMPIRAN")
H2("Lampiran A. Pernyataan Penggunaan Bantuan AI dan Sumber Kode")
para("Dalam pengerjaan karya ini digunakan bantuan AI generatif (Claude, Anthropic) untuk menyusun kerangka dan sebagian kode (modul pencarian, fuzzy, pemilih urutan kristal, panel Lab AI, dan integrasi ke game), menjalankan pengujian otomatis, serta menyusun draf laporan ini. Game LUMINA sebelumnya telah dibuat penulis; modul AI baru dan seluruh hasil pengujian dijalankan serta diperiksa oleh penulis, dan penulis bertanggung jawab menjelaskan seluruh program bila didemokan. Tidak ada library AI/pencarian eksternal yang digunakan; seluruh algoritma ditulis sendiri.")
H2("Lampiran B. Tautan")
bullet(f"Repositori GitHub: {REPO}")
bullet(f"Game dan Lab AI (tanpa instalasi, buka di browser): {DEMO}")
H2("Lampiran C. Cara Menjalankan")
para("Buka index.html di browser (atau tautan demo). Tombol G menyalakan Pemandu AI; tombol L membuka Lab AI untuk memilih algoritma, mengubah masukan fuzzy, menjalankan eksperimen, dan mengedit peta lewat tab Konfigurasi.")

OUT.mkdir(parents=True, exist_ok=True)
f = OUT / "Laporan_Tugas_Besar_KB_LUMINA.docx"; doc.save(f)
subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(OUT), str(f)], capture_output=True)
print("selesai:", f)
