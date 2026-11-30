"""The partner handout: one letter page a partner gives clients, with a QR to the partner's own link.

python3 src/partner.py <code> [<code> ...]   # e.g. jnsm7k2q; 'example' makes the sample
node src/render_partner.cjs                  # -> print/partner-handout-<code>.pdf, preview/partner-handout-<code>.png

SPARC Labs branding only (no partner logo or name): see docs/partners.md and the
lawyer questions in project files partners/kit/04-lawyer-questions.md. No price in
print until open sale (street kit rule). Says on the page that the partner is not paid.
"""
import base64, json, pathlib, sys
import segno

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "build-partner"
INK, PAPER, GREY, LINE = "#141414", "#f5f4f0", "#5c5c5b", "#d9d7d0"
FLOOD, HEAT, GROUND, WIND = "#0b6a88", "#cc331f", "#7a4f12", "#3f6b4e"
_MARK = (HERE / "sparc-labs-mark.svg").read_text()


def mark(size):
    uri = "data:image/svg+xml;base64," + base64.b64encode(_MARK.encode()).decode()
    return f'<img src="{uri}" style="width:{size};height:{size};display:block" alt="SPARC Labs">'


def qr(url):
    return segno.make(url, error="m").svg_inline(scale=1, border=0, dark=INK, omitsize=True).replace(
        "<svg ", '<svg style="width:100%;height:100%;display:block" shape-rendering="crispEdges" ', 1)


HAZ = [
    (FLOOD, "Flood", "Where storm water runs and stands on your street, at 1 m detail, in design storms and a past storm."),
    (HEAT, "Heat", "How hot the street air gets on a summer afternoon and night, and how it feels in sun and shade."),
    (GROUND, "Ground", "Whether the ground under the block moves differently from the ground around it, from satellite radar."),
    (WIND, "Wind", "Storm gusts at the house and the wind on each outside wall."),
]


def page(code):
    link = f"sparclabs.co/r/{code}" if code != "example" else "sparclabs.co/r/yourcode"
    url = f"https://sparclabs.co/r/{code}"
    rows = "".join(
        f'<div class="hz"><i style="background:{c}"></i><div><b>{t}</b><p>{d}</p></div></div>' for c, t, d in HAZ)
    return f"""<!doctype html><html><head><meta charset="utf-8"><title>partner-handout-{code}</title><style>
@page{{size:8.5in 11in;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font-family:Inter,sans-serif;color:{INK};-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fff}}
.page{{width:8.5in;height:11in;padding:.55in .65in;display:flex;flex-direction:column;gap:.2in}}
.top{{display:flex;align-items:center;gap:.14in;font-weight:600;font-size:15pt}}
.mono{{font-family:'JetBrains Mono',monospace}}
h1{{font-size:32pt;line-height:1.02;letter-spacing:-.02em}}
.lead{{font-size:14pt;line-height:1.45;color:#2a2a2a;max-width:6.4in}}
.bar{{display:flex;gap:.06in}} .bar i{{display:block;width:.5in;height:.09in}}
.hz{{display:grid;grid-template-columns:.14in 1fr;gap:.16in;align-items:start;padding:.08in 0;border-top:1px solid {LINE}}}
.hz i{{display:block;width:.14in;height:.14in;margin-top:.04in}}
.hz b{{font-size:13pt}} .hz p{{font-size:11pt;line-height:1.45;color:#2a2a2a;margin-top:.03in}}
.cta{{display:grid;grid-template-columns:1.5in 1fr;gap:.3in;align-items:center;background:{PAPER};padding:.22in}}
.cta h2{{font-size:18pt;margin-bottom:.06in}} .cta p{{font-size:11pt;line-height:1.5}}
.url{{font-size:13pt;margin-top:.1in}}
.foot{{margin-top:auto;font-size:8.5pt;line-height:1.5;color:{GREY};border-top:1px solid {LINE};padding-top:.12in}}
</style></head><body><div class="page">
<div class="top">{mark('.42in')}SPARC Labs</div>
<div class="bar"><i style="background:{FLOOD}"></i><i style="background:{HEAT}"></i><i style="background:{GROUND}"></i><i style="background:{WIND}"></i></div>
<h1>Your inspector checks the house.<br>Who checks the block?</h1>
<p class="lead">SPARC Labs reads the land around a home: what the street does in a storm, how hot it runs in summer, whether the ground moves. In plain words, with the range and the sources behind every number.</p>
<div>{rows}</div>
<div class="cta"><div style="width:1.5in;height:1.5in">{qr(url)}</div><div>
<h2>Start free: look up your block.</h2>
<p>Scan the code or type the address below. The block record is free for any address and needs no account. If you want the full house report, you order it yourself, and you pay only when it is ready.</p>
<p class="url mono">{link}</p></div></div>
<p class="foot">The report is optional. Whoever gave you this page is not paid by SPARC Labs: nobody is paid for recommending us, and no one can change what a report finds. It is a screening report on flood, heat, ground movement and wind around the house, made from public data and computer models. Nobody visits the house. It is an estimate with stated limits, not a home inspection, an appraisal, an elevation certificate, a flood zone determination or an insurance quote. SPARC Labs LLC · Philadelphia, PA · sparclabs.co</p>
</div></body></html>"""


if __name__ == "__main__":
    codes = sys.argv[1:] or ["example"]
    OUT.mkdir(exist_ok=True)
    for c in codes:
        (OUT / f"partner-handout-{c}.html").write_text(page(c))
    (OUT / "manifest.json").write_text(json.dumps(codes))
    print("built", ", ".join(codes))
