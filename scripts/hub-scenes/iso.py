"""Tiny bird's-eye (oblique 3D) SVG kit for the hub mockups, in the report's block-model look:
white extruded buildings, a slab with thickness, drapes on the ground, raised tree crowns."""
import math


class Scene:
    def __init__(self, W, H, bounds, rot=-28, tilt=0.58, zscale=1.0, pad=30, slab=10, ground=None):
        self.W, self.H = W, H
        self.x0, self.y0, self.x1, self.y1 = bounds
        self.th = math.radians(rot)
        self.tilt, self.zs, self.slab = tilt, zscale, slab
        self.ground = ground or (lambda x, y: 0.0)
        # fit scale
        cs = [self._raw(x, y, 0) for x in (self.x0, self.x1) for y in (self.y0, self.y1)]
        us = [c[0] for c in cs]; vs = [c[1] for c in cs]
        self.s = min((W - 2 * pad) / (max(us) - min(us)), (H - 2 * pad - slab) / (max(vs) - min(vs)))
        self.ou = W / 2 - self.s * (max(us) + min(us)) / 2
        self.ov = (H - slab) / 2 - self.s * (max(vs) + min(vs)) / 2
        self.parts = []  # (depth, svg)
        self.base = []
        self.top = []

    def _raw(self, x, y, z):
        c, s = math.cos(self.th), math.sin(self.th)
        X = x * c - y * s
        Y = x * s + y * c
        return X, Y * self.tilt - z * self.zs

    def depth(self, x, y):
        c, s = math.cos(self.th), math.sin(self.th)
        return x * s + y * c

    def p(self, x, y, z=None):
        if z is None:
            z = self.ground(x, y)
        u, v = self._raw(x, y, z)
        return self.ou + u * self.s, self.ov + v * self.s

    def pts(self, xy, dz=0.0):
        out = []
        for x, y in xy:
            u, v = self.p(x, y, self.ground(x, y) + dz)
            out.append(f"{u:.1f},{v:.1f}")
        return " ".join(out)

    # ---- ground
    def slab_box(self, top="#f1ecdf", side="#d9d0bd", side2="#c9bfa9", n=40):
        x0, y0, x1, y1 = self.x0, self.y0, self.x1, self.y1
        edge = [(x0 + (x1 - x0) * i / n, y0) for i in range(n + 1)] + [(x1, y0 + (y1 - y0) * i / n) for i in range(1, n + 1)] + \
               [(x1 - (x1 - x0) * i / n, y1) for i in range(1, n + 1)] + [(x0, y1 - (y1 - y0) * i / n) for i in range(1, n)]
        # sides: for each edge segment draw quad down by slab px if facing viewer
        sides = []
        for i in range(len(edge)):
            a, b = edge[i], edge[(i + 1) % len(edge)]
            ua, va = self.p(*a); ub, vb = self.p(*b)
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            nd = self.depth(mx, my) - self.depth(cx, cy)
            if nd > 0:
                col = side if abs(a[1] - b[1]) < 1e-9 else side2
                sides.append(f'<polygon points="{ua:.1f},{va:.1f} {ub:.1f},{vb:.1f} {ub:.1f},{vb+self.slab:.1f} {ua:.1f},{va+self.slab:.1f}" fill="{col}" stroke="{col}" stroke-width=".6"/>')
        self.base.append("".join(sides))
        self.base.append(f'<polygon points="{self.pts(edge)}" fill="{top}"/>')

    def poly(self, xy, fill, stroke="none", sw=1, op=1, dash="", extra=""):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.base.append(f'<polygon points="{self.pts(xy)}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="{sw}"{d} {extra}/>')

    def line(self, xy, stroke, sw=1.2, dash="", op=1, dz=0.0, top=False):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        svg = f'<polyline points="{self.pts(xy, dz)}" fill="none" stroke="{stroke}" stroke-width="{sw}" opacity="{op}"{d} stroke-linecap="round"/>'
        (self.top if top else self.base).append(svg)

    def ring(self, cx, cy, r, stroke, sw=1.2, dash="4 4", n=90, fill="none", op=1):
        xy = [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.base.append(f'<polygon points="{self.pts(xy)}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    def rrect(self, x0, y0, x1, y1, off, stroke, sw=1.3, dash="", fill="none", op=1, n=10):
        """rounded offset rectangle around a footprint (zone rings around a house)"""
        xy = []
        corners = [(x1, y1, 0), (x0, y1, 90), (x0, y0, 180), (x1, y0, 270)]
        for cx, cy, a0 in corners:
            for i in range(n + 1):
                a = math.radians(a0 + 90 * i / n)
                xy.append((cx + off * math.cos(a), cy + off * math.sin(a)))
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.base.append(f'<polygon points="{self.pts(xy)}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    # ---- objects
    def box(self, x0, y0, x1, y1, h, top="#ffffff", s1="#e4e0d8", s2="#cfcac0", stroke="#b9b3a7", label=None):
        g = self.ground((x0 + x1) / 2, (y0 + y1) / 2)
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        faces = []
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for i in range(4):
            a, b = c[i], c[(i + 1) % 4]
            mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            if self.depth(mx, my) > self.depth(cx, cy):
                pa0 = self.p(a[0], a[1], g); pb0 = self.p(b[0], b[1], g)
                pa1 = self.p(a[0], a[1], g + h); pb1 = self.p(b[0], b[1], g + h)
                col = s1 if abs(a[1] - b[1]) < 1e-9 else s2
                faces.append(f'<polygon points="{pa0[0]:.1f},{pa0[1]:.1f} {pb0[0]:.1f},{pb0[1]:.1f} {pb1[0]:.1f},{pb1[1]:.1f} {pa1[0]:.1f},{pa1[1]:.1f}" fill="{col}" stroke="{stroke}" stroke-width=".6"/>')
        tp = " ".join(f"{u:.1f},{v:.1f}" for u, v in (self.p(x, y, g + h) for x, y in c))
        svg = "".join(faces) + f'<polygon points="{tp}" fill="{top}" stroke="{stroke}" stroke-width=".6"/>'
        if label:
            u, v = self.p(cx, cy, g + h)
            svg += f'<text x="{u:.1f}" y="{v+4:.1f}" text-anchor="middle" font-size="11" font-weight="700" font-family="Inter" fill="#16140f">{label}</text>'
        self.parts.append((self.depth(cx, cy) + 0.0001 * h, svg))

    def tree(self, x, y, r, h, fill="#5e8a4c", dark="#3f6b3a", op=0.95):
        g = self.ground(x, y)
        u0, v0 = self.p(x, y, g)
        rx = r * self.s
        ry_g = r * self.s * self.tilt
        cz = max(h - r * 0.9, r * 0.6)
        uc, vc = self.p(x, y, g + cz)
        ry = rx * 0.82
        svg = (f'<ellipse cx="{u0 + rx*0.35:.1f}" cy="{v0:.1f}" rx="{rx*1.05:.1f}" ry="{ry_g:.1f}" fill="#000" opacity=".12"/>'
               f'<line x1="{u0:.1f}" y1="{v0:.1f}" x2="{uc:.1f}" y2="{vc:.1f}" stroke="#6b5434" stroke-width="{max(1.2, rx*0.14):.1f}"/>'
               f'<ellipse cx="{uc:.1f}" cy="{vc:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{dark}" opacity="{op}"/>'
               f'<ellipse cx="{uc-rx*0.18:.1f}" cy="{vc-ry*0.18:.1f}" rx="{rx*0.78:.1f}" ry="{ry*0.74:.1f}" fill="{fill}" opacity="{op}"/>')
        self.parts.append((self.depth(x, y), svg))

    def column(self, x, y, h, w, fill):
        g = self.ground(x, y)
        u0, v0 = self.p(x, y, g); u1, v1 = self.p(x, y, g + h)
        self.parts.append((self.depth(x, y), f'<line x1="{u0:.1f}" y1="{v0:.1f}" x2="{u1:.1f}" y2="{v1:.1f}" stroke="{fill}" stroke-width="{w}" stroke-linecap="round"/><circle cx="{u1:.1f}" cy="{v1:.1f}" r="{w*0.9:.1f}" fill="{fill}"/>'))

    def pin(self, x, y, h, label, fill="#16140f"):
        g = self.ground(x, y)
        u0, v0 = self.p(x, y, g); u1, v1 = self.p(x, y, g + h)
        svg = (f'<ellipse cx="{u0:.1f}" cy="{v0:.1f}" rx="6" ry="3" fill="#000" opacity=".25"/>'
               f'<line x1="{u0:.1f}" y1="{v0:.1f}" x2="{u1:.1f}" y2="{v1:.1f}" stroke="{fill}" stroke-width="2"/>'
               f'<rect x="{u1-7:.1f}" y="{v1-14:.1f}" width="14" height="14" fill="{fill}"/>'
               f'<text x="{u1+12:.1f}" y="{v1-3:.1f}" font-size="13" font-weight="800" font-family="Inter" fill="{fill}">{label}</text>')
        self.top.append(svg)

    def text(self, x, y, t, size=11, weight=400, fill="#2e2b25", anchor="start", dz=0.0, dx=0, dy=0, halo=True, mono=False):
        u, v = self.p(x, y, self.ground(x, y) + dz)
        fam = "JetBrains Mono" if mono else "Inter"
        h = f' paint-order="stroke" stroke="#fffdf9" stroke-width="3" stroke-linejoin="round"' if halo else ""
        self.top.append(f'<text x="{u+dx:.1f}" y="{v+dy:.1f}" text-anchor="{anchor}" font-size="{size}" font-weight="{weight}" font-family="{fam}" fill="{fill}"{h}>{t}</text>')

    def leader(self, x, y, z, du, dv, t, num=None, col="#c8641a"):
        u, v = self.p(x, y, self.ground(x, y) + z)
        u2, v2 = u + du, v + dv
        svg = f'<line x1="{u:.1f}" y1="{v:.1f}" x2="{u2:.1f}" y2="{v2:.1f}" stroke="#2e2b25" stroke-width=".8"/>'
        if num is not None:
            svg += f'<circle cx="{u2:.1f}" cy="{v2:.1f}" r="9" fill="{col}"/><text x="{u2:.1f}" y="{v2+4:.1f}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="Inter">{num}</text>'
            svg += f'<text x="{u2+13:.1f}" y="{v2+4:.1f}" font-size="11" font-family="Inter" fill="#16140f" paint-order="stroke" stroke="#fffdf9" stroke-width="3">{t}</text>'
        else:
            svg += f'<text x="{u2+4:.1f}" y="{v2+4:.1f}" font-size="11" font-family="Inter" fill="#16140f" paint-order="stroke" stroke="#fffdf9" stroke-width="3">{t}</text>'
        self.top.append(svg)

    def arrow(self, a, b, col="#3f6b4e", sw=3, dz=0.0):
        self.top.append(f'<polyline points="{self.pts([a, b], dz)}" fill="none" stroke="{col}" stroke-width="{sw}" marker-end="url(#ar3)" opacity=".9"/>')

    def svg(self, defs="", bg=None, extra=""):
        body = "".join(self.base) + "".join(s for _, s in sorted(self.parts, key=lambda t: t[0])) + "".join(self.top)
        b = f'<rect width="{self.W}" height="{self.H}" fill="{bg}"/>' if bg else ""
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.W} {self.H}" width="100%"><defs>{defs}'
                f'<marker id="ar3" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#3f6b4e"/></marker></defs>{b}{body}{extra}</svg>')


HATCH = ('<pattern id="hatchF" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
         '<line x1="0" y1="0" x2="0" y2="6" stroke="#c8641a" stroke-width="2.2" opacity=".6"/></pattern>'
         '<pattern id="brush" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">'
         '<rect width="7" height="7" fill="#c9c08a"/><line x1="0" y1="0" x2="0" y2="7" stroke="#7d7a3a" stroke-width="2.2" opacity=".6"/></pattern>')
