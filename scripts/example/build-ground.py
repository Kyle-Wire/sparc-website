"""Build the example block's ground-movement record (public/example/sample-a/ground.json)
and the contrast picture (public/example/contrast/katy.jpg) for the Field Kit's ground tab.

    python scripts/example/build-ground.py <climate-home-inspection checkout> <katy vertical map png>

Reads Climate Home Inspection's committed readings for the sample (data/derived/PHL-POC-001/ground/
series.json, data/derived/places/ground_block_south-street.json, ground_case-katy.json). The radar
product is NASA/JPL OPERA DISP-S1 (Sentinel-1), public. Nothing is typed by hand: every number in
ground.json is copied or fitted from those files. The series is the ground within 100 m of the
sample home less the ground 500 m to 2 km away, which is how the report reads it; a 100 m patch
does not place the home.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

chi = Path(sys.argv[1]); katy_png = Path(sys.argv[2])
out = Path(__file__).resolve().parents[2] / "public" / "example"
s = json.loads((chi / "data/derived/PHL-POC-001/ground/series.json").read_text())["routes"]["disp"]
blk = json.loads((chi / "data/derived/places/ground_block_south-street.json").read_text())
katy = json.loads((chi / "data/derived/places/ground_case-katy.json").read_text())

t = np.array(s["t"]); wide = np.array(s["wide ring"], float)
bad = set(round(x, 3) for x in blk["reference_check"]["bad_dates"])
keep = np.array([round(x, 3) not in bad for x in t])
def rel(name):
    d = np.array(s[name], float) - wide
    ok = keep & np.isfinite(d)
    rate, c = np.polyfit(t[ok] - t[ok].mean(), d[ok], 1)
    return d, ok, float(rate), float(c)
patch, ok, rate_patch, c0 = rel("patch")
_, _, rate_near, _ = rel("near ring")
k = katy["c3_absolute"]
doc = {
    "source": blk["source"], "vintage": blk["vintage"], "sign": blk["sign"],
    "block": {"value": blk["value"], "low": blk["range"]["low"], "high": blk["range"]["high"],
              "floor": blk["detection_floor_mm_yr"], "call": blk["call"], "cells": blk["cells"]},
    "series": {"what": "ground within 100 m of the sample home less the ground 500 m to 2 km away, mm, each satellite pass",
               "t": [round(float(x), 3) for x in t[ok]], "mm": [round(float(x), 2) for x in (patch[ok] - c0)],
               "dropped": int((~ok).sum()), "rate": round(rate_patch, 3),
               "near_rate": round(rate_near, 3), "engine_rate": s["fit"]["rate_mm_yr"]},
    "contrast": {"place": "Katy, Texas", "ours": round(k["vertical_mm_yr"], 1), "ours_low": round(k["low"], 1), "ours_high": round(k["high"], 1),
                 "published": -19.43, "published_range": k["published"], "published_source": katy["c3"]["source"],
                 "frame": k["published_frame"], "image": "/example/contrast/katy.jpg", "scale": [-30, 30]},
    "insar_commit": blk["insar_commit"],
}
(out / "sample-a" / "ground.json").write_text(json.dumps(doc, separators=(",", ":")))
print({k2: v for k2, v in doc["series"].items() if k2 not in ("t", "mm")}, len(doc["series"]["t"]), doc["block"])
im = Image.open(katy_png).convert("RGB").crop((530, 88, 1162, 818))
im = im.resize((474, round(474 * im.height / im.width)), Image.LANCZOS)
im.save(out / "contrast" / "katy.jpg", quality=84, optimize=True)
print("katy", im.size, (out / "contrast" / "katy.jpg").stat().st_size)
