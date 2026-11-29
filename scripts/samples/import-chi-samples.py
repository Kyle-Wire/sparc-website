"""Copy Climate Home Inspection's sample reports onto the website.

    python scripts/samples/import-chi-samples.py <path/to/climate-home-inspection> <tag, e.g. 2026-11-25> [--lang=es]

Reads reports/samples/<ID>/ (report.pdf, report.html, pages/page-<n>.png), as
built by CHI's tools/report/build_sample.py, and writes:

  public/samples/sample-report-<a|b>.pdf
  public/samples/pages/<tag>/<a|b>-page-<n>.webp          full page, 1224 px wide
  public/samples/pages/<tag>/<a|b>-page-<n>-thumb.webp    408 px wide
  src/lib/copy/samples.json                   page titles, the four answers on
                                              the "How your land works" page,
                                              and the engine versions, all read
                                              from the report as printed

--lang=es reads the Spanish build (report.es.html, report.es.pdf, pages-es/, from
build_sample.py --lang=es) and writes sample-report-<a|b>.es.pdf, <a|b>-es-page-<n>.webp
and src/lib/copy/samples.es.json, for /es/muestra. The English files are untouched.

Nothing is typed by hand: the page reads its titles and answers from the JSON,
so a rebuilt sample needs only this script. Old page images beyond the new
page count are deleted. Samples never mark a house; this script copies the
sample build, never a --private one.
"""
import html
import json
import re
import sys
from pathlib import Path

from PIL import Image

SAMPLES = [("a", "PHL-POC-001", "Sample A"), ("b", "PHL-POC-002", "Sample B")]
# Page images go in a folder named for the build, so a changed page gets a new
# URL and no image cache (the browser's, or the host's optimiser) shows the old one.
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
LANG = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--lang=")), "en")
TAG = ARGS[1] if len(ARGS) > 1 else "current"
chi = Path(ARGS[0]).resolve()
SUFFIX = "" if LANG == "en" else f".{LANG}"             # report.es.html, sample-report-a.es.pdf
WORDS = {"en": {"mark": "Sample report", "sample": ("Sample", "What you get: a sample report"), "title": ("Title page", "How your land works"),
                "engines": "Engine versions behind this report"},
         "es": {"mark": "Informe de muestra", "sample": ("Muestra", "Lo que recibe: un informe de muestra"),
                "title": ("Portada", "Cómo funciona su terreno"), "engines": "Versiones de los motores detrás de este informe"}}[LANG]
site = Path(__file__).resolve().parents[2]
pub = site / "public" / "samples"
pages_dir = pub / "pages" / TAG
pages_dir.mkdir(parents=True, exist_ok=True)
text = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()

out = {"source": "climate-home-inspection reports/samples (tools/report/build_sample.py)", "samples": []}
for key0, pid, name in SAMPLES:
    key = key0 if LANG == "en" else f"{key0}-{LANG}"
    if LANG == "es":
        name = name.replace("Sample", "Muestra")
    src = chi / "reports" / "samples" / pid
    h = (src / f"report{SUFFIX}.html").read_text(encoding="utf-8")
    assert WORDS["mark"] in h, f"{pid}: not a sample build"
    pages = h.split('<section class="page')[1:]
    pngs = sorted((src / ("pages" if LANG == "en" else f"pages-{LANG}")).glob("page-*.png"), key=lambda p: int(p.stem.split("-")[1]))
    assert len(pngs) == len(pages), f"{pid}: {len(pngs)} pictures for {len(pages)} pages"

    titles = []
    for i, pg in enumerate(pages, 1):
        sec = re.search(r'class="kick sec">(.*?)</div>', pg, re.S)
        h2 = re.search(r"<h2[^>]*>(.*?)</h2>", pg, re.S)
        if i == 1:
            titles.append({"section": WORDS["sample"][0], "title": WORDS["sample"][1]})
        elif 'class="answers' in pg:
            titles.append({"section": WORDS["title"][0], "title": WORDS["title"][1]})
        else:
            titles.append({"section": text(sec.group(1)) if sec else "", "title": text(h2.group(1)) if h2 else text(sec.group(1)) if sec else ""})

    title_page = next(pg for pg in pages if 'class="answers' in pg)
    answers = [{"kick": text(k), "say": text(s)} for k, s in
               re.findall(r'<div class="ans"[^>]*><div class="kick">(.*?)</div><div class="say">(.*?)</div>', title_page, re.S)]

    eng = re.search(re.escape(WORDS["engines"]) + r".*?<tbody>(.*?)</tbody>", pages[0], re.S | re.I)
    engines = []
    for row in re.findall(r"<tr>(.*?)</tr>", eng.group(1) if eng else "", re.S):
        cells = [text(c) for c in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)]
        if len(cells) >= 3:
            engines.append({"engine": cells[0], "version": cells[1], "run": cells[2]})

    (pub / f"sample-report-{key0}{SUFFIX}.pdf").write_bytes((src / f"report{SUFFIX}.pdf").read_bytes())
    for old in list(pub.glob(f"{key}-page-*.webp")) + list((pub / "pages").glob(f"*/{key}-page-*.webp")):
        old.unlink()
    for i, p in enumerate(pngs, 1):
        im = Image.open(p).convert("RGB")
        im.resize((1224, round(im.height * 1224 / im.width)), Image.LANCZOS).save(pages_dir / f"{key}-page-{i}.webp", quality=82, method=6)
        im.resize((408, round(im.height * 408 / im.width)), Image.LANCZOS).save(pages_dir / f"{key}-page-{i}-thumb.webp", quality=80, method=6)
    out["samples"].append({"id": key, "property": pid, "name": name, "pages": titles, "answers": answers, "engines": engines,
                           "pdf": f"/samples/sample-report-{key0}{SUFFIX}.pdf", "dir": f"/samples/pages/{TAG}"})
    print(f"{name}: {len(pngs)} pages, {len(answers)} answers, {len(engines)} engines")

(site / "src" / "lib" / "copy" / f"samples{SUFFIX}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
