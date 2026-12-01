# Results: winter storm tracks against station barometers

Run 1 December 2026 under TRACK-CHECK.md (committed bb238fb before scoring). Script `check_tracks.py`, output `check-results.json`, chart `check-chart.png` (`plot_check.py`).

Data read: 6,226 contiguous-US stations, 67,810 station-years of NOAA ISD-Lite hourly sea-level pressure, 6,388 planned point checks (track and control).

| Gate | Rule | Result | Verdict |
|---|---|---|---|
| G1 pressure | ≥ 80 % of primary storms with median `d` in −3 to +8 hPa | 54 of 54 storms (100 %); medians −1.7 to +4.8 hPa | **PASS** |
| G2 test has power | ≤ 30 % of the same storms pass G1 under the 600 km east control | 23 of 39 (59 %); control medians +3.1 to +17.2 hPa | **FAIL** |
| G3 position | ≥ 70 % of covered primary points have `off` ≤ 250 km | 374 of 500 points (75 %); control 12 % | **PASS** |
| Secondary (not gating) | all tracked storms from 1973, G1 rule | 290 of 294 storms (99 %) | reported |

Coverage: 54 of the 59 storms drawn on the site had at least 2 covered points. Five had too few US stations at the map times: 1940, 1962 (two), 1973, 2026. Canada and open ocean are not covered by this check.

## What it means

- **Position (G3) passes, with power.** On 75 % of map times, the lowest barometer within 500 km sat within 250 km of the low we drew, against 12 % for the same points moved 600 km east. Median distance: 121 km for our tracks, 440 km for the control. This was named up front as the stronger check.
- **Pressure (G1) passes, but G2 fails, so G1 on its own proves little.** The −3 to +8 hPa window fixed in the protocol was wide enough that more than half the moved tracks fell inside it too. The two groups do not overlap much (our medians top out at +4.8 hPa, the control starts at +3.1 hPa and has median +6.4 hPa per point against +0.2 for ours), but under the fixed rule the pressure test is recorded as lacking power. The window is not changed after the fact.
- **Action rule.** It applies only if G1 or G3 fails. Neither failed, so no drawn storm is removed.

## Weakest storms on position (not a gate, for follow-up)

Share of covered points with `off` ≤ 250 km: 13-16 Feb 2021, 0 of 3; 19-22 Mar 2006, 3 of 9 (the track that runs toward Mexico, already flagged by eye); then several at about half. A future amendment could add a per-storm position rule; it would be written before any re-run.
