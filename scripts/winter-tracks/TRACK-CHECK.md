# Checking our winter storm tracks against station barometers

Written 1 December 2026, before any score was computed. Nothing below changes after the run; any change is a dated amendment at the end.

## Question

Is the low we drew for each NOAA-rated snowstorm (scripts/winter-tracks/build_winter_tracks.py) really where the storm's center was, and is its central pressure right?

## Independent record

Hourly sea-level pressure measured at US weather stations: NOAA Integrated Surface Database, ISD-Lite files on the NOAA Open Data Dissemination bucket (`noaa-isd-pds`, AWS). US stations only. These are barometer readings, not a model.

Limit, stated up front: ERA5 assimilates surface pressure observations, so ERA5's pressure near a station is not fully independent of that station. The position test (G3) is the stronger check, because it asks whether the lowest barometers sat near the low we picked, and a wrong pick would fail that test regardless.

## Storms scored

1. **Primary:** every storm drawn on the site, meaning the up-to-12 strongest per region since 1940 that pass the fit rule.
2. **Secondary:** every tracked storm from 1973 on, when station coverage is dense. This is reported but does not gate.

A track point is **covered** at its 6-hourly time when at least 3 US stations within 500 km report sea-level pressure at that exact hour, and at least 1 of them is within 150 km.

## Measures (per covered point)

- `d` = lowest station pressure within 150 km minus our central pressure (hPa). If the center is right, `d` is small and positive: stations are near but not at the center.
- `off` = distance (km) from our center to the station reading the lowest pressure within 500 km.
- **Control.** The same points moved 600 km due east, with the same station rules. This shows whether the test can tell a wrong position from a right one.

## Pass rules (fixed now)

- **G1 (pressure):** at least 80 % of primary storms with 2 or more covered points have a median `d` between -3 and +8 hPa.
- **G2 (test has power):** under the control, at most 30 % of the same storms pass G1's rule.
- **G3 (position):** across all covered primary points, at least 70 % have `off` ≤ 250 km.
- **Action.** If G1 or G3 fails, storms that fail their own rule are not drawn on the site until the tracker is fixed. The page keeps their rating and says why they have no track.
