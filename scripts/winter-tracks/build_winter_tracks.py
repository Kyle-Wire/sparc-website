"""Builds src/data/winter-storm-tracks.json: the path and central pressure of
each snowstorm NOAA rates in its Regional Snowfall Index (RSI), from 1940 on.

Run (Python 3.11+, numpy, scipy, numcodecs):
    python scripts/winter-tracks/build_winter_tracks.py [--only 19930312] [--workers 16]

Why this exists. NOAA rates big snowstorms east of the Rockies on a 1 to 5
scale (RSI, Squires et al. 2014, https://www.ncei.noaa.gov/access/monitoring/rsi/),
but publishes no storm track. Nobody publishes an open track set for winter
storms and nor'easters the way HURDAT2 does for hurricanes, so we draw one:
for each RSI storm we follow the low-pressure center on ERA5's sea-level
pressure maps through the storm's dates.

What is NOAA's and what is ours.
- NOAA's (public domain): the storm list, its dates, its regional category
  and RSI value. Taken as published, never changed. Snapshot in
  scripts/data/ncei-rsi-snapshot.txt with its SHA-256 in the manifest.
- Ours: which low was the storm, and its path. The pressure at each point is
  ERA5's own value at the low's center (hourly, 0.25 degree; Hersbach et al.
  2020), read from Google's public ARCO-ERA5 copy. ERA5 is Copernicus data:
  free for commercial use with the credit "Contains modified Copernicus Climate
  Change Service information [year]".

How the low is chosen. Every 6 hours from 36 hours before the RSI start date
to 18 UTC on its end date, find the pressure minima over North America
(20-60 N, 125-50 W). A minimum counts when it is the lowest point within 3
degrees and sits at least 4 hPa below the highest point within 5 degrees.
Minima are linked hour to hour by nearest neighbour within 600 km per
6 hours. Of the tracks that exist during the storm's dates, the one kept is
the one that spends the most time, weighted by depth, within 1,200 km of the
regions NOAA rated. Its fit is written beside it ("fit": the share of the
storm's 6-hourly steps on which the kept low was within that distance) so a
weak match is visible rather than hidden.

Bomb cyclone: a 24-hour fall in central pressure of at least
24 hPa x sin(latitude) / sin(60 degrees) (Sanders and Gyakum 1980, Monthly
Weather Review 108, 1589-1606).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from numcodecs import Blosc
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT = ROOT / "scripts" / "data" / "ncei-rsi-snapshot.txt"
OUT = ROOT / "src" / "data" / "winter-storm-tracks.json"
RATINGS = ROOT / "src" / "data" / "winter-storm-ratings.json"
MANIFEST = ROOT / "src" / "data" / "winter-storm-tracks.manifest.json"

ARCO = "https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3"
EPOCH = datetime(1900, 1, 1, tzinfo=timezone.utc)  # ARCO time index = hours since this
ERA5_FIRST = datetime(1940, 1, 1, tzinfo=timezone.utc)

# Domain, degrees. Rows of the 0.25-degree global grid run 90 N -> 90 S, columns 0 -> 359.75 E.
LAT_N, LAT_S = 60.0, 20.0
LON_W, LON_E = -125.0, -50.0
R0, R1 = int((90 - LAT_N) / 0.25), int((90 - LAT_S) / 0.25) + 1
C0, C1 = int((LON_W % 360) / 0.25), int((LON_E % 360) / 0.25) + 1
LATS = 90 - 0.25 * np.arange(R0, R1)
LONS = -360 + 0.25 * np.arange(C0, C1)

MIN_WIN = 13  # cells: lowest within +-3 degrees
DEPTH_WIN = 41  # cells: +-5 degrees
DEPTH_HPA = 4.0
EDGE = 12  # cells (3 degrees) kept clear of the domain edge
LINK_KM = 600.0
HIGH_M = 1800.0  # minima over ground higher than this are dropped
NEAR_KM = 1200.0

# Rough centers of NOAA's six climate regions that RSI rates (NCEI U.S. climate regions map).
REGIONS = {
    "northeast": ("Northeast", 42.5, -74.5),
    "southeast": ("Southeast", 33.5, -82.5),
    "ohio-valley": ("Ohio Valley", 38.5, -87.0),
    "upper-midwest": ("Upper Midwest", 44.5, -89.5),
    "south": ("South", 33.5, -95.5),
    "northern-rockies-and-plains": ("Northern Rockies and Plains", 45.0, -103.5),
}


def km(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(a))


def read_snapshot():
    rows, reg = [], None
    for line in SNAPSHOT.read_text().splitlines():
        if line.startswith("#"):
            reg = line[1:]
            continue
        b, e, c, r, p = line.split(",")
        rows.append({"region": reg, "beg": int(b), "end": int(e), "cat": int(c), "rsi": float(r), "pop4": int(p)})
    return rows


def write_ratings(rows):
    """Every regional rating as NOAA published it: [region, begin, end, category, RSI]."""
    RATINGS.write_text(
        json.dumps({"r": [[r["region"], r["beg"], r["end"], r["cat"], r["rsi"]] for r in rows]}, separators=(",", ":"))
    )


def ymd(x: int) -> datetime:
    return datetime(x // 10000, x // 100 % 100, x % 100, tzinfo=timezone.utc)


_blosc = Blosc()


def fetch_hour(t: datetime) -> np.ndarray:
    idx = int((t - EPOCH).total_seconds() // 3600)
    url = f"{ARCO}/mean_sea_level_pressure/{idx}.0.0"
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                raw = r.read()
            a = np.frombuffer(_blosc.decode(raw), dtype="<f4").reshape(721, 1440)
            return a[R0:R1, C0:C1] / 100.0  # Pa -> hPa
        except Exception as err:  # noqa: BLE001 - network hiccups are retried
            last = err
    raise RuntimeError(f"ERA5 hour {t.isoformat()} failed: {last}")


_terrain = None


def terrain_m() -> np.ndarray:
    """ERA5's surface height (m). Sea-level pressure under high mountains is an
    extrapolation, and its "lows" there are not storms."""
    global _terrain
    if _terrain is None:
        idx = int((datetime(2000, 1, 1, tzinfo=timezone.utc) - EPOCH).total_seconds() // 3600)
        with urllib.request.urlopen(f"{ARCO}/geopotential_at_surface/{idx}.0.0", timeout=60) as r:
            z = np.frombuffer(_blosc.decode(r.read()), dtype="<f4").reshape(721, 1440)
        _terrain = z[R0:R1, C0:C1] / 9.80665
    return _terrain


def minima(p: np.ndarray):
    smooth = ndimage.gaussian_filter(p, 2)
    low = smooth == ndimage.minimum_filter(smooth, size=MIN_WIN, mode="nearest")
    deep = ndimage.maximum_filter(smooth, size=DEPTH_WIN, mode="nearest") - smooth >= DEPTH_HPA
    found = []
    for i, j in zip(*np.nonzero(low & deep)):
        if i < EDGE or j < EDGE or i >= p.shape[0] - EDGE or j >= p.shape[1] - EDGE:
            continue
        if terrain_m()[i, j] > HIGH_M:
            continue
        # The raw minimum within 1 degree of the smoothed one is the center.
        i0, i1, j0, j1 = max(i - 4, 0), i + 5, max(j - 4, 0), j + 5
        sub = p[i0:i1, j0:j1]
        k = np.unravel_index(np.argmin(sub), sub.shape)
        found.append((float(LATS[i0 + k[0]]), float(LONS[j0 + k[1]]), float(sub[k])))
    return found


def link(times, frames):
    """Greedy nearest-neighbour linking of minima into tracks."""
    tracks, active = [], []
    for t, mins in zip(times, frames):
        pairs = []
        for ti, tr in enumerate(active):
            la, lo, _, _ = tr[-1]
            for mi, (mla, mlo, _) in enumerate(mins):
                d = km(la, lo, mla, mlo)
                if d <= LINK_KM:
                    pairs.append((d, ti, mi))
        pairs.sort()
        used_t, used_m, nxt = set(), set(), []
        for d, ti, mi in pairs:
            if ti in used_t or mi in used_m:
                continue
            used_t.add(ti)
            used_m.add(mi)
            active[ti].append((*mins[mi], t))
            nxt.append(active[ti])
        for mi, m in enumerate(mins):
            if mi not in used_m:
                tr = [(*m, t)]
                tracks.append(tr)
                nxt.append(tr)
        active = nxt
    return tracks


def joined(tracks):
    """A low that splits or jumps (two centers, one storm) shows up as one track
    ending where another carries on. Offer each such pair as one candidate: the
    first track, then the second from the next time step on."""
    out, frontier = list(tracks), list(tracks)
    for _ in range(2):
        extra = []
        for a in frontier:
            la, lo, _, t = a[-1]
            nxt = t + timedelta(hours=6)
            for b in tracks:
                rest = [q for q in b if q[3] >= nxt]
                if rest and rest[0][3] == nxt and rest is not a and km(la, lo, rest[0][0], rest[0][1]) <= LINK_KM:
                    extra.append(a + rest)
        out, frontier = out + extra, extra
    return out


def choose(tracks, regions, beg: datetime, end: datetime):
    centres = [REGIONS[r][1:] for r in regions]
    steps = int((end - beg).total_seconds() // 21600) + 1
    best, best_score = None, 0.0
    for tr in tracks:
        if len(tr) < 3:
            continue
        score, near = 0.0, 0
        for la, lo, p, t in tr:
            if beg <= t <= end and min(km(la, lo, c[0], c[1]) for c in centres) <= NEAR_KM:
                score += max(1030.0 - p, 1.0)
                near += 1
        if score > best_score:
            best, best_score = tr, score
            best_near = near
    if best is None:
        return None, 0.0
    return best, round(best_near / steps, 2)


def bomb(track):
    """Largest 24-hour fall in central pressure, scaled to 60 degrees (hPa), and whether it is a bomb."""
    best = 0.0
    by_t = {t: (la, p) for la, lo, p, t in track}
    for t, (la, p) in by_t.items():
        later = by_t.get(t + timedelta(hours=24))
        if later:
            mid = (la + later[0]) / 2
            fall = (p - later[1]) * math.sin(math.radians(60)) / math.sin(math.radians(max(mid, 1.0)))
            best = max(best, fall)
    return round(best, 1), best >= 24.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", type=int, help="build only the storm starting on this yyyymmdd")
    ap.add_argument("--workers", type=int, default=16)
    ap.add_argument("--dry", action="store_true", help="print, do not write")
    args = ap.parse_args()

    rows = read_snapshot()
    storms = defaultdict(list)
    for r in rows:
        storms[(r["beg"], r["end"])].append(r)
    keys = sorted(k for k in storms if ymd(k[0]) >= ERA5_FIRST)
    if args.only:
        keys = [k for k in keys if k[0] == args.only]

    hours = set()
    plan = {}
    for b, e in keys:
        start, stop = ymd(b) - timedelta(hours=36), ymd(e) + timedelta(hours=18)
        ts, t = [], start
        while t <= stop:
            ts.append(t)
            hours.add(t)
            t += timedelta(hours=6)
        plan[(b, e)] = ts
    hours = sorted(hours)
    print(f"{len(keys)} storms, {len(hours)} ERA5 hours to read", file=sys.stderr)

    found: dict[datetime, list] = {}
    stop_before = None

    def work(t):
        try:
            return t, minima(fetch_hour(t))
        except Exception as err:  # noqa: BLE001
            return t, err

    with ThreadPoolExecutor(args.workers) as pool:
        for n, (t, res) in enumerate(pool.map(work, hours), 1):
            if isinstance(res, Exception):
                # Past the end of ERA5's published record: the hour is empty.
                print(f"  {t:%Y-%m-%d %H}Z unreadable: {res}", file=sys.stderr)
                stop_before = t if stop_before is None or t < stop_before else stop_before
                continue
            found[t] = res
            if n % 500 == 0:
                print(f"  [{n}/{len(hours)}]", file=sys.stderr)

    out, missing = [], []
    for (b, e) in keys:
        ts = [t for t in plan[(b, e)] if t in found]
        if len(ts) < len(plan[(b, e)]):
            missing.append(f"{b}-{e}")
            continue
        regions = sorted({r["region"] for r in storms[(b, e)]})
        tr, fit = choose(joined(link(ts, [found[t] for t in ts])), regions, ymd(b), ymd(e) + timedelta(hours=18))
        if tr is None:
            missing.append(f"{b}-{e}")
            continue
        drop, is_bomb = bomb(tr)
        low = min(tr, key=lambda q: q[2])
        out.append(
            {
                "id": f"{b}-{e}",
                "beg": b,
                "end": e,
                "rated": [
                    {"r": r["region"], "cat": r["cat"], "rsi": r["rsi"]}
                    for r in sorted(storms[(b, e)], key=lambda r: -r["rsi"])
                ],
                "minHpa": round(low[2]),
                "drop24": drop,
                "bomb": is_bomb,
                "fit": fit,
                # [lat, lon, hPa, yyyymmddhh]
                "p": [[la, lo, round(p), int(t.strftime("%Y%m%d%H"))] for la, lo, p, t in tr],
            }
        )

    if args.dry or args.only:
        print(json.dumps(out, indent=1)[:6000])
        return

    OUT.write_text(json.dumps({"storms": out}, separators=(",", ":")))
    write_ratings(rows)
    snap = SNAPSHOT.read_bytes()
    MANIFEST.write_text(
        json.dumps(
            {
                "built": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "ratings": {
                    "publisher": "NOAA NCEI, Regional Snowfall Index",
                    "url": "https://www.ncei.noaa.gov/access/monitoring/rsi/societal-impacts",
                    "files": [f"https://www.ncei.noaa.gov/snow-and-ice/rsi/societal-impacts/{r}.json" for r in REGIONS],
                    "snapshot": "scripts/data/ncei-rsi-snapshot.txt",
                    "snapshotSha256": hashlib.sha256(snap).hexdigest(),
                    "storms": len({(r["beg"], r["end"]) for r in rows}),
                    "regionRatings": len(rows),
                    "record": f"{min(r['beg'] for r in rows) // 10000} to {max(r['end'] for r in rows) // 10000}",
                },
                "tracks": {
                    "drawnBy": "SPARC Labs, scripts/winter-tracks/build_winter_tracks.py",
                    "pressure": "ERA5 hourly mean sea level pressure, 0.25 degree (ARCO-ERA5 on Google Cloud)",
                    "url": ARCO,
                    "credit": f"Contains modified Copernicus Climate Change Service information {datetime.now().year}",
                    "from": "1940",
                    "tracked": len(out),
                    "notTracked": missing,
                },
            },
            indent=2,
        )
        + "\n"
    )
    print(f"build_winter_tracks ok · {len(out)} tracks, {len(missing)} not tracked", file=sys.stderr)


if __name__ == "__main__":
    main()
