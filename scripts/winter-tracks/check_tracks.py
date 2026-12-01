"""Scores our winter storm tracks against US station barometers (TRACK-CHECK.md).

Run: python scripts/winter-tracks/check_tracks.py [--workers 32]
Writes scripts/winter-tracks/check-results.json and prints the gates.
The protocol (TRACK-CHECK.md) was committed before this was first run.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import math
import statistics
import sys
import urllib.error
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TRACKS = ROOT / "src" / "data" / "winter-storm-tracks.json"
OUT = Path(__file__).resolve().parent / "check-results.json"
ISD = "https://noaa-isd-pds.s3.amazonaws.com"

NEAR_KM, WIDE_KM, MIN_STATIONS = 150.0, 500.0, 3
SHIFT_KM = 600.0
MIN_FIT, DRAW_FROM, DRAW_MAX = 0.25, 3, 12  # as src/lib/place/winter.ts


def km(a, b, c, d):
    p1, p2 = math.radians(a), math.radians(c)
    x = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(x))


def east(lat, lon, dist):
    return lat, lon + dist / (111.32 * math.cos(math.radians(lat)))


def get(url):
    for _ in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return None
        except Exception:  # noqa: BLE001
            pass
    return None


def drawn_ids(storms):
    """The storms the site draws: per region, Category 3+, fit >= 0.25, strongest 12 by RSI."""
    ids = set()
    by_region = defaultdict(list)
    for s in storms:
        if s["fit"] < MIN_FIT:
            continue
        for r in s["rated"]:
            if r["cat"] >= DRAW_FROM:
                by_region[r["r"]].append((r["rsi"], s["id"]))
    for rows in by_region.values():
        ids.update(i for _, i in sorted(rows, reverse=True)[:DRAW_MAX])
    return ids


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=32)
    args = ap.parse_args()

    storms = json.loads(TRACKS.read_text())["storms"]
    primary = drawn_ids(storms)
    scored = [s for s in storms if s["id"] in primary or s["beg"] >= 19730101]

    hist = list(csv.DictReader(io.StringIO(get(f"{ISD}/isd-history.csv").decode("latin-1"))))
    stations = []
    for h in hist:
        try:
            lat, lon = float(h["LAT"]), float(h["LON"])
        except ValueError:
            continue
        if h["CTRY"] != "US" or not (24 <= lat <= 50 and -125 <= lon <= -66):
            continue
        stations.append((f'{h["USAF"]}-{h["WBAN"]}', lat, lon, int(h["BEGIN"] or 0), int(h["END"] or 0)))
    print(f"{len(stations)} US stations", file=sys.stderr)

    # Which stations each point (and its control) needs.
    def candidates(lat, lon, day):
        return [s for s in stations if s[3] <= day <= s[4] and abs(s[1] - lat) < 5 and km(lat, lon, s[1], s[2]) <= WIDE_KM]

    plan = []  # (storm id, point index, kind, lat, lon, yyyymmddhh, our hPa, [stations])
    need: dict[tuple[str, int], set[int]] = defaultdict(set)
    for s in scored:
        for i, (la, lo, p, t) in enumerate(s["p"]):
            day = t // 100
            for kind, (pla, plo) in (("track", (la, lo)), ("control", east(la, lo, SHIFT_KM))):
                c = candidates(pla, plo, day)
                if len(c) < MIN_STATIONS:
                    continue
                plan.append((s["id"], i, kind, pla, plo, t, p, c))
                for st in c:
                    need[(st[0], t // 1000000)].add(t)
    print(f"{len(plan)} point checks, {len(need)} station-years to read", file=sys.stderr)

    slp: dict[tuple[str, int], dict[int, float]] = {}

    def load(key):
        sid, year = key
        raw = get(f"{ISD}/isd-lite/data/{year}/{sid}-{year}.gz")
        out = {}
        want = need[key]
        if raw:
            for line in gzip.decompress(raw).decode().splitlines():
                f = line.split()
                if len(f) >= 7 and f[6] != "-9999":
                    h = int(f[0]) * 1000000 + int(f[1]) * 10000 + int(f[2]) * 100 + int(f[3])
                    if h in want:
                        out[h] = int(f[6]) / 10.0
        return key, out

    with ThreadPoolExecutor(args.workers) as pool:
        for n, (key, out) in enumerate(pool.map(load, sorted(need), chunksize=64), 1):
            slp[key] = out
            if n % 2000 == 0:
                print(f"  [{n}/{len(need)}]", file=sys.stderr)

    points = []
    for sid_storm, i, kind, la, lo, t, p, cands in plan:
        obs = []
        for st in cands:
            v = slp.get((st[0], t // 1000000), {}).get(t)
            if v is not None and 850 < v < 1080:
                obs.append((km(la, lo, st[1], st[2]), v))
        near = [v for d, v in obs if d <= NEAR_KM]
        if len(obs) < MIN_STATIONS or not near:
            continue
        lowest = min(obs, key=lambda x: x[1])
        points.append({"storm": sid_storm, "i": i, "kind": kind, "t": t, "ours": p, "d": round(min(near) - p, 1), "off": round(lowest[0])})

    def storm_rule(kind, ids):
        res = {}
        for sid in ids:
            ds = [q["d"] for q in points if q["storm"] == sid and q["kind"] == kind]
            if len(ds) >= 2:
                med = statistics.median(ds)
                res[sid] = {"n": len(ds), "medianD": med, "pass": -3 <= med <= 8}
        return res

    prim_track = storm_rule("track", primary)
    prim_ctrl = {k: v for k, v in storm_rule("control", primary).items() if k in prim_track}
    sec_ids = {s["id"] for s in scored if s["beg"] >= 19730101}
    sec_track = storm_rule("track", sec_ids)
    offs = [q["off"] for q in points if q["kind"] == "track" and q["storm"] in primary]
    offs_ctrl = [q["off"] for q in points if q["kind"] == "control" and q["storm"] in primary]

    rate = lambda r: (sum(v["pass"] for v in r.values()) / len(r)) if r else float("nan")  # noqa: E731
    g = {
        "G1": {"value": rate(prim_track), "rule": ">= 0.80", "pass": rate(prim_track) >= 0.80, "storms": len(prim_track)},
        "G2": {"value": rate(prim_ctrl), "rule": "<= 0.30", "pass": rate(prim_ctrl) <= 0.30, "storms": len(prim_ctrl)},
        "G3": {
            "value": (sum(o <= 250 for o in offs) / len(offs)) if offs else float("nan"),
            "rule": ">= 0.70",
            "points": len(offs),
            "control": (sum(o <= 250 for o in offs_ctrl) / len(offs_ctrl)) if offs_ctrl else float("nan"),
        },
        "secondary": {"value": rate(sec_track), "storms": len(sec_track)},
    }
    g["G3"]["pass"] = g["G3"]["value"] >= 0.70
    OUT.write_text(json.dumps({"gates": g, "primary": prim_track, "primaryControl": prim_ctrl, "secondary": sec_track, "points": points}, indent=1))
    print(json.dumps(g, indent=1))


if __name__ == "__main__":
    main()
