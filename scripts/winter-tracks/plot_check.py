"""Chart of check-results.json for TRACK-CHECK.md. Run: python scripts/winter-tracks/plot_check.py OUT.png"""
import json, random, sys
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
r = json.loads((HERE / "check-results.json").read_text())
g = r["gates"]
OURS, CTRL, INK, MUTED, BAND = "#9c1358", "#8a8a86", "#141414", "#5b5b57", "#eef3e8"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11})
fig, (a, b) = plt.subplots(2, 1, figsize=(10, 7.8), gridspec_kw={"height_ratios": [1.25, 1], "hspace": 0.85})

random.seed(1)
rows = [("Our tracks", [v["medianD"] for v in r["primary"].values()], OURS, 1),
        ("Same tracks moved\n600 km east\n(a wrong guess)", [v["medianD"] for v in r["primaryControl"].values()], CTRL, 0)]
a.axvspan(-3, 8, color=BAND, zorder=0)
a.text(2.5, 1.62, "Pass zone: barometers within 3 hPa below to 8 hPa above our low", ha="center", color=MUTED, fontsize=9.5)
for label, xs, c, y in rows:
    a.scatter(xs, [y + random.uniform(-0.17, 0.17) for _ in xs], s=46, color=c, edgecolor="white", linewidth=1.2, zorder=3)
    inside = sum(-3 <= x <= 8 for x in xs)
    a.text(18.6, y, f"{inside} of {len(xs)} storms\nin the zone", va="center", ha="left", fontsize=10, color=INK)
a.set_yticks([1, 0], [rows[0][0], rows[1][0]])
a.set_xlim(-4, 18.5); a.set_ylim(-0.5, 1.8)
a.set_xlabel("Lowest nearby barometer minus our storm's center pressure (hPa), median per storm", color=MUTED)
a.set_title("1. Pressure: do barometers near our low read what we drew?", loc="left", fontsize=12.5, color=INK, fontweight="bold")
for s in ("top", "right", "left"): a.spines[s].set_visible(False)
a.tick_params(axis="y", length=0)
a.grid(axis="x", color="#e4e4e0", zorder=0)
a.text(-4, -1.18, "The moved tracks also land in the zone more than half the time (gate G2 FAILS: allowed 30%).\n"
       "The zone was set too wide, so this check alone cannot prove a track is right.\nOur tracks still sit far tighter (all within -1.7 to +4.8 hPa).",
       transform=a.transData, fontsize=9.3, color=MUTED, va="top")

v, cv, n = g["G3"]["value"], g["G3"]["control"], g["G3"]["points"]
b.barh([1, 0], [v * 100, cv * 100], color=[OURS, CTRL], height=0.5, zorder=3)
b.axvline(70, color=INK, linewidth=1.2, linestyle=(0, (4, 3)), zorder=4)
b.text(70.8, 1.42, "Pass line 70%", fontsize=9.5, color=INK)
b.text(v * 100 + 1.5, 1, f"{v*100:.0f}% of {n} map times", va="center", fontsize=10.5, color=INK)
b.text(cv * 100 + 1.5, 0, f"{cv*100:.0f}%", va="center", fontsize=10.5, color=INK)
b.set_yticks([1, 0], [rows[0][0], rows[1][0]])
b.set_xlim(0, 100); b.set_ylim(-0.5, 1.7)
b.set_xlabel("Share of map times when the lowest barometer within 500 km sat within 250 km of the low", color=MUTED)
b.set_title("2. Position: is the lowest barometer near where we put the low?", loc="left", fontsize=12.5, color=INK, fontweight="bold")
for s in ("top", "right", "left"): b.spines[s].set_visible(False)
b.tick_params(axis="y", length=0)
b.grid(axis="x", color="#e4e4e0", zorder=0)

fig.suptitle("Our winter storm tracks checked against NOAA station barometers", x=0.02, ha="left", fontsize=14.5, fontweight="bold", color=INK)
fig.text(0.02, 0.935, f"{g['G1']['storms']} of the 59 storms drawn on the site could be checked (1943 to 2022). Gates G1 pressure PASS (100%), G3 position PASS, G2 FAIL.",
         fontsize=10, color=MUTED)
fig.text(0.02, 0.012, "Gaps: 5 drawn storms (1940, 1962 twice, 1973, 2026) had too few US stations at the map times; Canada and open ocean are not covered.\n"
         "Source: NOAA ISD-Lite hourly sea-level pressure (public domain). Caveat: ERA5, which our tracks come from, takes in station pressure, \nso test 1 is not fully independent; test 2 is the stronger check.",
         fontsize=8.6, color=MUTED)
fig.subplots_adjust(left=0.2, right=0.83, top=0.86, bottom=0.145)
fig.savefig(sys.argv[1], dpi=160)
