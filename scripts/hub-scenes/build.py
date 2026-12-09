"""Bird's-eye 3D pictures for the home hub page (/storm-ahead), drawn as plain SVG in the report's
block-model look: a slab with thickness, white buildings, raised tree crowns, hazards draped on the ground.
Made-up places, no numbers and no words inside the pictures (captions live in the page, in EN and ES).
Light CSS motion inside each SVG, switched off under prefers-reduced-motion.

Run from the repo root:  python3 scripts/hub-scenes/build.py   (writes public/hub/*.svg)
"""
import math, random, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from iso import Scene, HATCH  # noqa: E402

OUT = HERE.parent.parent / "public" / "hub"
SLAB = dict(top="#ecebe8", side="#d6d6d5", side2="#c4c4c3")
MOTION = """<style>
.pulse{animation:pulse 1.8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.flow{stroke-dasharray:10 12;animation:flow 1.4s linear infinite}
.sweep{animation:sweep 6s linear infinite}
.fade{animation:fade 5s ease-in-out infinite alternate}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes flow{to{stroke-dashoffset:-44}}
@keyframes sweep{0%{transform:translate(-60%,0)}100%{transform:translate(60%,0)}}
@keyframes fade{0%{opacity:1}100%{opacity:.25}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
</style>"""


def blob(cx, cy, r, seed, n=28, wob=0.28):
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1 + wob * (0.5 * math.sin(2 * a + ph[0]) + 0.3 * math.sin(3 * a + ph[1]) + 0.2 * math.sin(5 * a + ph[2]))
        out.append((cx + r * k * math.cos(a), cy + r * k * math.sin(a)))
    return out


def finish(svg):
    return svg.replace("<defs>", "<defs>" + MOTION, 1)


def area():
    def g(x, y):
        return 3.2 * math.exp(-((x + 24) / 13) ** 2) + 1.6 * math.exp(-((y + 26) / 12) ** 2 - ((x - 18) / 20) ** 2) \
            + 0.5 * math.sin(x / 6.0) * math.cos(y / 7.0)
    S = Scene(760, 440, (-54, -54, 54, 54), rot=-24, tilt=0.55, zscale=3.2, pad=12, slab=12, ground=g)
    S.slab_box(**SLAB)
    for y in range(-54, 55, 6):
        S.line([(x, y) for x in range(-54, 55, 2)], "#bdbcb8", sw=0.9, op=0.8)
    for r in (10, 25, 50):
        S.ring(0, 0, r, "#737372", sw=1.2, dash="3 5", n=120)
    S.poly(blob(-19, 5, 5.5, 1), "#e0936a", stroke="#9a3f0c", sw=2)
    S.poly(blob(-30, -22, 2.2, 2), "#e0936a", stroke="#9a3f0c", sw=1.6)
    for x, y in ((-12.5, 4.2), (-13, 7.5), (-12.8, 1.2), (-26, 30), (-25, 31.5)):
        S.column(x, y, 0.7, 3.2, "#d4401c")
    for (x, y) in ((-46, 14), (-40, 21), (-50, 6), (-36, 9)):
        S.top.append(f'<polyline class="flow" points="{S.pts([(x, y), (x + 9, y - 3.4)], 0.6)}" fill="none" stroke="#3f6b4e" stroke-width="3" marker-end="url(#ar3)"/>')
    S.pin(0, 0, 1.6, "")
    svg = S.svg(defs=HATCH)
    svg = svg.replace('stroke="#d4401c" stroke-width="3.2" stroke-linecap="round"/>', 'stroke="#d4401c" stroke-width="3.2" stroke-linecap="round" class="pulse"/>')
    return finish(svg)


def block(seed=5, mine=(10, 4)):
    """A made-up block of detached houses; returns the scene and the house list."""
    rnd = random.Random(seed)
    S = Scene(520, 330, (-120, -80, 120, 80), rot=-26, tilt=0.58, zscale=1.0, pad=10, slab=9)
    S.slab_box(**SLAB)
    S.poly([(-120, -8), (120, -8), (120, 8), (-120, 8)], "#d6d6d5")            # street
    houses = []
    for row, y0 in ((-1, -62), (1, 20)):
        x = -112
        while x < 100:
            w = rnd.uniform(16, 24); d = rnd.uniform(18, 24); h = rnd.uniform(14, 22)
            houses.append((x, y0, x + w, y0 + d, h))
            x += w + rnd.uniform(6, 12)
    trees = [(rnd.uniform(-115, 115), rnd.choice([rnd.uniform(-78, -66), rnd.uniform(46, 76)]), rnd.uniform(6, 9)) for _ in range(14)]
    return S, houses, trees


def wind():
    S, houses, trees = block(5)
    for i, (x0, y0, x1, y1, h) in enumerate(houses):
        if i == 9:
            S.box(x0, y0, x1, y1, h, top="#141414", s1="#2a2a2a", s2="#2a2a2a", stroke="#141414")
        else:
            S.box(x0, y0, x1, y1, h)
    for x, y, r in trees:
        S.tree(x, y, r, 22)
    for k, y in enumerate((-74, -40, -16, 0, 14, 36, 62, 78)):
        pts = [(x, y + 5 * math.sin(x / 26 + k)) for x in range(-120, 121, 6)]
        S.top.append(f'<polyline class="flow" points="{S.pts(pts, 26)}" fill="none" stroke="#3f6b4e" stroke-width="2" opacity=".75" stroke-linecap="round"/>')
    return finish(S.svg())


def ground():
    S, houses, trees = block(8)
    cell = 8
    for ix in range(-120, 120, cell):
        for iy in range(-80, 80, cell):
            v = 0.5 + 0.5 * math.sin(ix / 40.0) * math.cos(iy / 34.0)
            col = "#efe3cf" if v < 0.35 else ("#d9bf96" if v < 0.65 else "#b98d55")
            S.poly([(ix, iy), (ix + cell, iy), (ix + cell, iy + cell), (ix, iy + cell)], col, op=0.85)
    for i, (x0, y0, x1, y1, h) in enumerate(houses):
        S.box(x0, y0, x1, y1, h)
    for x, y, r in trees:
        S.tree(x, y, r, 22)
    # a radar pass sweeping across, high above
    a, b = S.p(-120, -80, 60), S.p(-120, 80, 60)
    S.top.append(f'<g class="sweep"><line x1="{a[0]:.1f}" y1="{a[1]-40:.1f}" x2="{b[0]+60:.1f}" y2="{b[1]+20:.1f}" stroke="#7a4f12" stroke-width="10" opacity=".22"/>'
                 f'<line x1="{a[0]:.1f}" y1="{a[1]-40:.1f}" x2="{b[0]+60:.1f}" y2="{b[1]+20:.1f}" stroke="#7a4f12" stroke-width="2" opacity=".7"/></g>')
    return finish(S.svg())


def rain():
    """Radar rain over the block (thumbnail for the dashboard's rain tile)."""
    S, houses, trees = block(6)
    cell = 8
    for ix in range(-120, 120, cell):
        for iy in range(-80, 80, cell):
            cx, cy = ix + cell / 2, iy + cell / 2
            v = math.exp(-((cx - 10 + 0.35 * cy) / 34) ** 2) + 0.5 * math.exp(-((cx + 70) / 26) ** 2 - (cy / 60) ** 2)
            if v < 0.18:
                continue
            col = "#9cc9dd" if v < 0.4 else ("#3d8fb3" if v < 0.65 else ("#e3b341" if v < 0.85 else "#d4532c"))
            S.poly([(ix, iy), (ix + cell, iy), (ix + cell, iy + cell), (ix, iy + cell)], col, op=0.8)
    for i, (x0, y0, x1, y1, h) in enumerate(houses):
        if i == 9:
            S.box(x0, y0, x1, y1, h, top="#141414", s1="#2a2a2a", s2="#2a2a2a", stroke="#141414")
        else:
            S.box(x0, y0, x1, y1, h)
    for x, y, r in trees:
        S.tree(x, y, r, 22)
    return finish(S.svg())


def lot(mode):
    S = Scene(420, 270, (-80, -60, 80, 60), rot=-28, tilt=0.6, zscale=1.0, pad=10, slab=8)
    S.slab_box(**SLAB)
    house = (-22, -16, 22, 16)
    trees = [(-48, -30, 14), (-60, 26, 16), (50, -34, 12), (64, 30, 13), (-6, -46, 11)]
    cell = 4
    sun = (1.0, -0.75)
    for ix in range(-80, 80, cell):
        for iy in range(-60, 60, cell):
            cx, cy = ix + cell / 2, iy + cell / 2
            if house[0] <= cx <= house[2] and house[1] <= cy <= house[3]:
                continue
            if mode == "heat":
                shade = False
                for k in range(1, 12):
                    px, py = cx - sun[0] * k * 2.2, cy - sun[1] * k * 2.2
                    if house[0] <= px <= house[2] and house[1] <= py <= house[3]:
                        shade = True; break
                    if any((px - tx) ** 2 + (py - ty) ** 2 < r * r for tx, ty, r in trees):
                        shade = True; break
                hard = (-30 <= cx <= 30 and 16 <= cy <= 34) or (cx > 22 and 6 <= cy <= 22)
                col = "#f3d28b" if shade else ("#b8341f" if hard else "#e0763a")
            else:
                under = any((cx - tx) ** 2 + (cy - ty) ** 2 < (r + 2) ** 2 for tx, ty, r in trees)
                lee = (house[0] - 2 <= cx <= house[2] + 2 and house[3] < cy < house[3] + 20)
                exposed = cy < -30 and not under
                col = "#8fb3d1" if under else ("#a9c4dc" if lee else ("#2f5e8f" if exposed else "#5a86b5"))
            S.poly([(ix, iy), (ix + cell, iy), (ix + cell, iy + cell), (ix, iy + cell)], col)
    S.box(*house, 24)
    for tx, ty, r in trees:
        S.tree(tx, ty, r, 26)
    return finish(S.svg())


def fire_lot():
    g = lambda x, y: max(0.0, -x - 10) * 0.18
    S = Scene(520, 360, (-190, -125, 135, 125), rot=-22, tilt=0.6, zscale=1.0, pad=12, slab=10, ground=g)
    S.slab_box(n=60, **SLAB)
    brush = [(-190, -125)] + [(-160 + 6 * math.sin(i / 3.0), -125 + i * 5) for i in range(0, 51)] + [(-190, 125)]
    S.poly(brush, "url(#brush)")
    S.poly([(22, 4), (135, 20), (135, 40), (22, 14)], "#d6d6d5")
    S.rrect(-22, -16, 22, 16, 100, "#737372", dash="2 4", fill="#ffffff", op=0.25, sw=1.2)
    S.rrect(-22, -16, 22, 16, 30, "#737372", dash="5 4", fill="#ffffff", op=0.35, sw=1.3)
    S.rrect(-22, -16, 22, 16, 5, "#9a3f0c", fill="#fbeee4", op=0.85, sw=1.8)
    S.poly([(-27, -16), (-22, -16), (-22, 16), (-27, 16)], "#8b5a2b", op=0.75)
    S.box(-22, -16, 22, 16, 22)
    for x, y in ((-25, -8), (-25, 0), (-25, 8), (-25, 13), (-36, -34), (-44, 8), (-6, 20), (8, 20), (26, -8), (-60, 32)):
        S.tree(x, y, 3.2, 3.5, fill="#8fa24f", dark="#6e7f3a")
    for x, y, r, h in ((-34, -18, 14, 34), (-80, 46, 18, 36), (66, -40, 16, 34), (-40, -78, 16, 32), (40, 108, 20, 38), (-125, -95, 18, 30), (120, 26, 14, 30)):
        S.tree(x, y, r, h)
    return finish(S.svg(defs=HATCH))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in (("area-fire", area), ("block-wind", wind), ("block-ground", ground), ("lot-heat", lambda: lot("heat")),
                     ("lot-cold", lambda: lot("cold")), ("lot-fire", fire_lot), ("block-rain", rain)):
        (OUT / f"{name}.svg").write_text(fn())
    print("ok", sorted(p.name for p in OUT.glob("*.svg")))
