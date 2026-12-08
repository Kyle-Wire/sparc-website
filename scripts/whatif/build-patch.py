"""Build the What If page's real patch of ground (src/lib/playground/patch-a.json and
public/what-if/patch-a-base.png) from Sample A's 3D block scene.

    python scripts/whatif/build-patch.py <path/to/scene.js>

Input: the same scene.js as scripts/example/build-sample-a.py (Climate Home Inspection's
tools/package/block3d.py; the 24 Nov 2026 copy is in the project files at block-3d/viewer/scene.js).
The patch is a 90 m by 80 m cut of that block, 1 m cells, north up, well away from the sample home
(no house is marked): the back yards and courts inside one city block and the streets around it.

  z       ground height, mm above the patch's lowest open cell (USGS 3DEP 1 m bare-earth lidar)
  tall    building height, dm above the ground (0: open ground), Overture/OpenStreetMap footprints
  street  cells outside the block's building line (streets and sidewalks)
  fs      FloodSim's own peak depth, cm, for its 10-, 100- and 500-year 1-hour storms (the full run
          of the whole neighbourhood, sewers included), to check the page's quick model against
  pet     HeatSim's feels-like temperature (PET), deg C, at 11:00, 15:00 and 19:00 on the hottest
          day of July 2025 (255: under a roof or no value)
  wind    WindSim's wind at head height in the storm of 30 Oct 2012, as the report's class
          (0-4: under 30%, 30-50, 50-70, 70-90, over 90% of the open wind; 255: none)
  blds    the footprints as outlines, for drawing
"""
import io
import base64, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

X0, Y0, W, H = 300, 385, 90, 80
# the block's building line, in patch metres (x east, y south), read off the footprints
BLOCK = [(12, 3), (88, 14), (90, 14), (90, 75), (87, 74.5), (3, 57)]

src = Path(sys.argv[1]); root = Path(__file__).resolve().parents[2]
s = src.read_text(); S = json.loads(s[s.index("{"): s.rstrip().rstrip(";").rindex("}") + 1])
NX, NY, HX, HY = S["nx"], S["ny"], S["hx"], S["hy"]
dem = np.frombuffer(base64.b64decode(S["dem"]), np.float32).reshape(NY, NX)[Y0:Y0 + H, X0:X0 + W]

lab = Image.new("I", (NX, NY), 0); d = ImageDraw.Draw(lab)
for i, b in enumerate(S["buildings"]):
    d.polygon([(x + HX, HY - y) for x, y in b["r"]], fill=i + 1)
    for hole in b["h"]: d.polygon([(x + HX, HY - y) for x, y in hole], fill=0)
lab = np.array(lab).astype(np.int32)[Y0:Y0 + H, X0:X0 + W]
ht = np.array([0.0] + [b["ht"] for b in S["buildings"]])
tall = ht[lab]
open_ = lab == 0

inside = Image.new("L", (W, H), 0); ImageDraw.Draw(inside).polygon(BLOCK, fill=1)
inside = np.array(inside).astype(bool)
street = open_ & ~inside

def clip(ring):
    """Sutherland-Hodgman against the patch's box, in patch metres."""
    pts = [(x + HX - X0, HY - y - Y0) for x, y in ring]
    for axis, lim, keep_lo in ((0, 0, True), (0, W, False), (1, 0, True), (1, H, False)):
        out = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            ia = a[axis] >= lim if keep_lo else a[axis] <= lim
            ib = b[axis] >= lim if keep_lo else b[axis] <= lim
            if ia != ib:
                t = (lim - a[axis]) / (b[axis] - a[axis])
                cut = (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
            if ia and ib: out.append(b)
            elif ia and not ib: out.append(cut)
            elif not ia and ib: out += [cut, b]
        pts = out
        if not pts: break
    return [[round(x, 2), round(y, 2)] for x, y in pts]

blds = []
for i in sorted(set(lab[lab > 0].tolist())):
    b = S["buildings"][i - 1]; r = clip(b["r"])
    if len(r) >= 3:
        z0 = float(dem[lab == i].min())
        blds.append({"r": r, "ht": b["ht"], "z0": z0})
zmin = float(dem[open_].min())
for b in blds: b["z0"] = round(b["z0"] - zmin, 2)

fs = []
for k in range(3):
    a = np.frombuffer(base64.b64decode(S["flood"][k]["depth_cm"]), np.uint8).reshape(NY, NX)[Y0:Y0 + H, X0:X0 + W]
    fs.append(np.where(open_, a, 0).ravel().tolist())

pet = [np.frombuffer(base64.b64decode(h["pet"]), np.uint8).reshape(NY, NX)[Y0:Y0 + H, X0:X0 + W].ravel().tolist() for h in S["heat"]]
wim = np.asarray(Image.open(io.BytesIO(base64.b64decode(S["wind"]["img"]))).convert("RGBA"))[Y0:Y0 + H, X0:X0 + W].astype(int)
wcols = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in S["wind"]["colours"]])
dist = ((wim[..., None, :3] - wcols[None, None]) ** 2).sum(-1)
wcls = np.where((wim[..., 3] > 200) & (dist.min(-1) < 30), dist.argmin(-1), 255)

doc = {
    "w": W, "h": H, "cell": 1, "lat": 39.94,
    "z": np.round((dem - zmin) * 1000).astype(int).ravel().tolist(),
    "tall": np.round(tall * 10).astype(int).ravel().tolist(),
    "street": np.flatnonzero(street.ravel()).tolist(),
    "fs": fs, "fsStorms": [S["flood"][k]["storm"] for k in range(3)],
    "pet": pet, "petHours": [h["hour"] for h in S["heat"]],
    "wind": wcls.ravel().tolist(), "windFrom": S["wind"]["dir"], "windStorm": S["wind"]["date"], "windEdges": S["wind"]["edges"],
    "blds": blds,
    "sources": {"ground": S["sources"]["ground"], "buildings": S["sources"]["buildings"], "flood": S["sources"]["flood"], "heat": S["sources"]["heat"], "trees": S["sources"]["trees"]},
}
(root / "src/lib/playground/patch-a.json").write_text(json.dumps(doc, separators=(",", ":")))
base = Image.open(root / "public/example/sample-a/base-light.png").convert("RGB").crop((X0, Y0, X0 + W, Y0 + H))
base.resize((W * 8, H * 8), Image.BICUBIC).save(root / "public/what-if/patch-a-base.png", optimize=True)
print("open", int(open_.sum()), "yard", int((open_ & inside).sum()), "street", int(street.sum()), "buildings", len(blds),
      "wind classes", np.unique(wcls[open_], return_counts=True), "pet 15h open", np.unique(np.array(pet[1]).reshape(H, W)[open_])[:12],
      "relief m", round(float(np.ptp(dem[open_])), 2), "json kB", (root / "src/lib/playground/patch-a.json").stat().st_size // 1024)
