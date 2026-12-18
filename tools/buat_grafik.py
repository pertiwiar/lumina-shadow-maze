"""Membuat grafik laporan dari results/lab_hasil.json (hasil LAB.runAll() di browser)."""
import json, sys
from pathlib import Path
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
from PIL import Image

R = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("results")
d = json.load(open(R / "lab_hasil.json", encoding="utf-8"))
C = ["#1f77b4", "#ff7f0e", "#2ca02c", "#d62728"]

def trap(x, a, b, c, dd):
    up = 1.0 if b == a else (x - a) / (b - a)
    dn = 1.0 if dd == c else (dd - x) / (dd - c)
    return max(0.0, min(up, 1.0, dn))

# 1) fungsi keanggotaan kedua sistem fuzzy
fig, axs = plt.subplots(2, 3, figsize=(11, 5.6))
for r, (k, ttl) in enumerate([("perencana", "Fuzzy Perencana"), ("pemburu", "Fuzzy Pemburu")]):
    df = d["mf"][k]
    defs = df["inputs"] + [{"name": "keluaran (0-100)", "range": [0, 100], "sets": df["out"]}]
    for c, dv in enumerate(defs):
        ax = axs[r][c]; lo, hi = dv["range"]; xs = [lo + (hi - lo) * i / 300 for i in range(301)]
        for j, (nm, p) in enumerate(dv["sets"].items()):
            ax.plot(xs, [trap(x, *p) for x in xs], lw=2, color=C[j], label=nm)
        ax.set_title(f"{ttl}: {dv['name']}", fontsize=9); ax.set_ylim(-.03, 1.08); ax.grid(alpha=.3); ax.legend(fontsize=7)
        if c == 0: ax.set_ylabel("derajat keanggotaan")
fig.tight_layout(); fig.savefig(R / "fig_fuzzy.png", dpi=170); plt.close(fig)

# 3) perbandingan pencarian
av = d["cari"]["avg"]; nm = [a["algo"] for a in av]
fig, axs = plt.subplots(1, 3, figsize=(10, 3))
for ax, (key, t) in zip(axs, [("cost", "Biaya rata-rata"), ("expanded", "Simpul diperiksa"), ("ms", "Waktu (ms)")]):
    b = ax.bar(nm, [a[key] for a in av], color=C); ax.set_title(t, fontsize=10); ax.grid(axis="y", alpha=.3)
    for r_, a in zip(b, av): ax.text(r_.get_x() + r_.get_width() / 2, r_.get_height(), f"{a[key]:.1f}" if key != "ms" else f"{a[key]:.2f}", ha="center", va="bottom", fontsize=8)
fig.tight_layout(); fig.savefig(R / "fig_cari.png", dpi=170); plt.close(fig)

# 4) diagram alur sistem
fig, ax = plt.subplots(figsize=(10, 3.6)); ax.axis("off"); ax.set_xlim(0, 100); ax.set_ylim(0, 40)
def box(x, y, w, h, t, col):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4", fc=col, ec="#333", lw=1)); ax.text(x + w / 2, y + h / 2, t, ha="center", va="center", fontsize=8)
def arr(x1, y1, x2, y2): ax.annotate("", (x2, y2), (x1, y1), arrowprops=dict(arrowstyle="->", lw=1.3))
box(1, 27, 20, 10, "Peta & parameter\n(config.js)", "#e8e8e8")
box(27, 27, 22, 10, "Fuzzy Perencana\njarak ke pemburu x energi\n-> prioritas kristal", "#ffe9a8")
box(27, 4, 22, 10, "Pencarian jalur\nBFS / DFS / A*\n-> matriks biaya", "#bfe3ff")
box(56, 15, 20, 10, "Pemilih urutan kristal\nskor = biaya / (prioritas)^3\n-> urutan kunjungan", "#c9f0c9")
box(82, 15, 17, 10, "Pemandu: jalur A*\ndisambung -> agen\nbergerak", "#f6c9c9")
box(56, 1, 20, 8, "Fuzzy Pemburu\njarak x kristal sisa\n-> kecepatan", "#ffe9a8")
box(82, 1, 17, 8, "Pemburu: A*\nmengejar pemain", "#f6c9c9")
arr(21, 32, 27, 32); arr(11, 27, 27, 11); arr(49, 32, 58, 25); arr(49, 9, 58, 15); arr(76, 20, 82, 20); arr(76, 5, 82, 5)
ax.text(1, 14, "Fuzzy mengubah\nurutan kunjungan &\nkecepatan pemburu", fontsize=8, style="italic")
fig.tight_layout(); fig.savefig(R / "fig_alur.png", dpi=170); plt.close(fig)

# 5) potongan tangkapan layar
def crop(src, box, dst):
    p = R / src
    if p.exists(): Image.open(p).crop(box).save(R / dst)
crop("_shot_game.png", (200, 10, 1185, 800), "fig_game.png")
crop("_shot_terpadu.png", (740, 172, 1330, 385), "fig_kondisi.png")
crop("_shot_cari.png", (72, 60, 730, 512), "fig_peta.png")
print("grafik selesai")
