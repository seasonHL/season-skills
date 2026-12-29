"""Orthographic drafting primitives in 960 x 540 design units."""

import skia as sk, math, functools, os
from math import sin, cos, pi

BG = "F5F6F4"
BASE = "EFF1EF"
TOP = "F2F3F1"
SIDE = "EBECEA"
IN = "E1E4E2"
EDGE = "949A9B"
LITE = "BCC1C0"
HOT = "FF7814"
PALE = "F4E4D7"
PAPER = "FAFBF9"


def clamp(t):
    return max(0, min(1, t))


def ease(t):
    return clamp(t) ** 2 * (3 - 2 * clamp(t))


def out(t):
    return 1 - (1 - clamp(t)) ** 3


def mix(a, b, t):
    return "".join(
        "%02x" % round(int(a[i : i + 2], 16) * (1 - t) + int(b[i : i + 2], 16) * t)
        for i in (0, 2, 4)
    )


@functools.lru_cache(1024)
def paint(c, w=0):
    p = sk.Paint(Color=0xFF000000 + int(c, 16), AntiAlias=True)
    if w:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(w)
        p.setStrokeJoin(sk.Paint.kRound_Join)
        p.setStrokeCap(sk.Paint.kRound_Cap)
    return p


@functools.lru_cache(None)
def font(n, b):
    manager = sk.FontMgr.RefDefault()
    style = sk.FontStyle.Bold() if b else sk.FontStyle.Normal()
    names = [os.environ["ISO_FONT"]] if os.environ.get("ISO_FONT") else [
        "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", "PingFang SC", "WenQuanYi Zen Hei"
    ]
    face = next((face for name in names if (face := manager.matchFamilyStyle(name, style))), None)
    if face is None:
        face = manager.matchFamilyStyleCharacter("", style, ["zh"], ord("中"))
    if face is None:
        raise RuntimeError("Install a Chinese font and set ISO_FONT to its family name")
    f = sk.Font(face, n)
    f.setSubpixel(True)
    f.setHinting(sk.FontHinting.kNone)
    return f


class Draft:
    def __init__(self, width):
        self.s = sk.Surface(width, width * 9 // 16)
        self.c = self.s.getCanvas()
        self.c.scale(width / 960, width / 960)
        self.ox, self.oy, self.k = 480, 275, 1
        self.c.clear(int("ff" + BG, 16))

    def P(self, x, y, z):
        return self.ox + 0.8660254 * (x - y) * self.k, self.oy + (
            0.5 * (x + y) - 0.8660254 * z
        ) * self.k

    def path(self, points, fill=None, c=EDGE, w=0.78, close=False):
        p = sk.Path()
        p.moveTo(*points[0])
        for pt in points[1:]:
            p.lineTo(*pt)
        if close or fill:
            p.close()
        if fill:
            self.c.drawPath(p, paint(fill))
        if c:
            self.c.drawPath(p, paint(c, w))

    def poly(self, pts, *a, **k):
        self.path([self.P(*v) for v in pts], *a, **k)

    def line(self, a, b, c=EDGE, w=0.72):
        self.c.drawLine(*self.P(*a), *self.P(*b), paint(c, w))

    def dot(self, p, r, c):
        self.c.drawCircle(*self.P(*p), r, paint(c))

    def text(self, x, y, s, n, c, b=True, outline=False):
        f = font(n, b)
        x -= f.measureText(s) / 2
        if outline:
            self.c.drawString(s, x, y, f, paint("282A2A", 3.1))
        self.c.drawString(s, x, y, f, paint(c))

    def face(self, x, y, z, s, n, c=EDGE, axis=1):
        self.c.save()
        a, b = self.P(x, y, z)
        k = self.k
        self.c.concat(
            sk.Matrix.MakeAll(0.866 * k, 0, a, 0.5 * k * axis, 0.866 * k, b, 0, 0, 1)
        )
        self.text(0, n * 0.34, s, n, c)
        self.c.restore()

    def ring(self, x, y, z, r, c=EDGE, fill=None, w=0.75):
        a, b = self.P(x, y, z)
        r *= self.k
        rect = sk.Rect.MakeLTRB(
            a - r * 1.225, b - r * 0.707, a + r * 1.225, b + r * 0.707
        )
        if fill:
            self.c.drawOval(rect, paint(fill))
        if c:
            self.c.drawOval(rect, paint(c, w))

    def rect(self, x, y, z, l, d, r=3, fill=TOP, c=EDGE, w=0.78):
        pts = self.corners(x, y, l, d, r)
        self.poly([(a, b, z) for a, b in pts], fill, c, w, True)

    @staticmethod
    def corners(x, y, l, d, r):
        r = min(r, l / 2, d / 2)
        return [
            (
                x + i * (l / 2 - r) + r * cos((q + j / 6) * pi / 2),
                y + h * (d / 2 - r) + r * sin((q + j / 6) * pi / 2),
            )
            for q, (i, h) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for j in range(7)
        ]

    def box(self, x, y, z, l, d, h, r=4, top=TOP, c=EDGE, side=SIDE, w=0.78):
        pts = self.corners(x, y, l, d, r)
        a = pts[10::-1] + pts[:23:-1]
        self.poly(
            [(i, j, z) for i, j in a] + [(i, j, z + h) for i, j in reversed(a)],
            side,
            c,
            w,
        )
        self.rect(x, y, z + h, l, d, r, top, c, w)

    def vents(self, x, y, z, n, h, step=2.6, axis=1):
        for i in range(n):
            a = x + i * step * (axis == 1)
            b = y + i * step * (axis != 1)
            self.line((a, b, z), (a, b, z + h), LITE, 0.48)

    def base(self, x, y, l, d):
        self.box(x, y, -5, l, d, 5, 8, BASE)
        self.rect(x, y, 0, l - 9, d - 9, 6, None, LITE, 0.57)
        for i in [-1, 1]:
            for j in [-1, 1]:
                self.ring(
                    x + i * (l / 2 - 10), y + j * (d / 2 - 10), 0, 1.8, EDGE, LITE, 0.55
                )
        self.rect(x - l / 2 + 34, y + d / 2 - 10, 0, 30, 2, 1, IN, EDGE, 0.55)

    def trace(self, pts, u, c=HOT, w=0.99):
        lens = [math.dist(a, b) for a, b in zip(pts, pts[1:])]
        left = sum(lens) * clamp(u)
        for a, b, d in zip(pts, pts[1:], lens):
            if left <= 0:
                break
            end = [i + (j - i) * min(1, left / d) for i, j in zip(a, b)]
            self.line(a, end, c, w)
            left -= d
            if left <= 0 and u < 1:
                self.dot(end, 2.1, c)
