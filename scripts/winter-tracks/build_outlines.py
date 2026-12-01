"""Builds public/geo/na-outlines.json: state and province lines for the US,
Canada and Mexico, drawn under storm tracks so a continent-wide path has
somewhere to sit.

Source: Natural Earth 1:50m admin-1 states and provinces with lakes
(public domain, https://www.naturalearthdata.com/about/terms-of-use/), the
GeoJSON copy in github.com/nvkelso/natural-earth-vector. Simplified to 0.04
degrees and rounded to 0.01 degrees (about 1 km), which is finer than a line
on the map at the zooms tracks are shown.

Run: python scripts/winter-tracks/build_outlines.py   (needs shapely)
"""

import json
import urllib.request
from pathlib import Path

from shapely.geometry import shape
from shapely.ops import unary_union

SRC = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_1_states_provinces_lakes.geojson"
OUT = Path(__file__).resolve().parents[2] / "public" / "geo" / "na-outlines.json"

with urllib.request.urlopen(SRC, timeout=120) as r:
    data = json.load(r)
keep = [f for f in data["features"] if f["properties"].get("adm0_a3") in ("USA", "CAN", "MEX")]
merged = unary_union([shape(f["geometry"]).simplify(0.04, preserve_topology=True).boundary for f in keep])
parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
coords = [[[round(x, 2), round(y, 2)] for x, y in g.coords] for g in parts if g.length > 0.05]
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(
    json.dumps(
        {
            "type": "Feature",
            "properties": {"source": "Natural Earth 1:50m admin-1 states and provinces (public domain), simplified"},
            "geometry": {"type": "MultiLineString", "coordinates": coords},
        },
        separators=(",", ":"),
    )
)
print(f"build_outlines ok · {len(coords)} lines")
