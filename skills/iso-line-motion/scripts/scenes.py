from iso import *


def plate(g, x, y, z, i, on, detail=True):
    c = mix(EDGE, HOT, on)
    l, d = (114, 82) if detail else (45, 34)
    g.box(x, y, z, l, d, 11 if detail else 5, 4, TOP, c)
    if not detail:
        g.rect(x, y, z + 5, 39, 28, 2, PALE, c, 0.6)
        return
    g.rect(x, y, z + 11, 104, 72, 3, IN, c, 0.7)
    g.vents(x + 57, y - 34, z + 2, 27, 6, 2.55, 0)
    g.face(x - 34, y + 41, z + 5, "0" + str(i + 1) + "   " + g.names[i], 6.2, c)
    g.dot((x + 47, y + 41, z + 5), 1.15, c)
    z += 11
    if i in (5, 0):
        for r in (22, 16, 10, 4.6):
            g.ring(x, y, z, r, c if r < 15 else LITE, HOT if r < 5 else None, 0.7)
    elif i in (2, 4):
        for j in range(29):
            g.line((x - 42 + 3 * j, y - 26, z), (x - 42 + 3 * j, y - 5, z), LITE, 0.51)
        for j in range(5):
            a = x - 36 + 18 * j
            g.ring(a, y + 15, z, 5.1, EDGE, TOP, 0.65)
            g.line((a, y + 15, z), (a - 2, y + 12, z), c, 1)
    else:
        for j in range(12):
            g.rect(
                x - 36 + 24 * (j % 4),
                y - 21 + 21 * (j // 4),
                z,
                20,
                16,
                1.3,
                TOP,
                c if j == 0 else EDGE,
                0.6,
            )


def layers(g, t, opt):
    g.names = opt.get("names", ["资料", "结构", "规则", "版式", "校对", "输出"])
    u = ease((t - 1.15) / 0.68)
    g.oy = 302 - 18 * u
    x = -118 * u
    right = 118 + 715 * (1 - u)
    ry = 490 * (1 - u)
    g.base(x, 0, 220, 168)
    g.rect(x, 0, 0, 135, 103, 5, None, LITE, 0.64)
    if u > 0:
        g.base(right, -ry, 212, 168)
        g.rect(right, -ry, 0, 135, 103, 5, None, LITE, 0.64)
    spread = 14.5 * u * (1 - ease((t - 4.87) / 0.63))
    if spread > 1:
        for a, b in [(-57, 41), (57, -41)]:
            for h in range(4, int(66 + 5 * spread), 5):
                g.line((x + a, b, h), (x + a, b, h + 2), LITE, 0.54)
    moving = []
    fixed = []
    for i in range(6):
        shift = ease((t - 2.03 - 0.79 * i) / 0.68) if i < 4 else 0
        z = 2 + i * (12 + spread)
        active = (
            clamp((t - 0.12 - i * 0.13) * 10) * (1 - u)
            if i >= 4
            else max(
                clamp((t - 0.12 - i * 0.13) * 10) * (1 - u),
                ease((t - 1.87 - i * 0.79) / 0.22),
            )
        )
        if shift > 0:
            a = ease(shift / 0.76)
            b = ease((shift - 0.69) / 0.31)
            moving.append(
                (
                    x + (right - x) * a,
                    0,
                    z - (z - 2 - i * 12) * b + 7 * sin(pi * shift),
                    i,
                    active,
                )
            )
        else:
            fixed.append((x, 0, z, i, active))
    for p in moving + fixed:
        plate(g, *p)


def gates(g, t, opt):
    g.oy = 273
    g.k = 0.955
    g.base(0, 0, 560, 255)
    g.box(0, 0, 0, 527, 36, 8, 3)
    g.rect(0, 0, 8, 510, 12, 2, IN)
    for i in range(-244, 245, 12):
        for j in [-1, 1]:
            g.line((i, j * 7, 8), (i, j * 15, 8), LITE, 0.53)
    g.trace([(-259, 28, 1), (259, 28, 1)], t / 5.7)
    arms = []
    for j, x in enumerate([-204, -68, 68, 204]):
        a = t - 0.42 - j * 1.29
        v = ease(a / 0.25)
        c = mix(EDGE, HOT, v)
        h = 6 - 5 * sin(pi * clamp(a / 0.3))
        g.box(x, -81, 0, 14, 14, 92, 2, mix(TOP, PALE, v), c)
        g.vents(x - 5, -74, 31, 5, 39, 2)
        g.box(x, 54, 0, 55, 45, 32, 5)
        g.vents(x - 22, 76.5, 5, 16, 8)
        g.face(x - 17, 76.5, 20, "0" + str(j + 1), 8, c)
        g.dot((x + 17, 76.5, 19), 1.6, c)
        g.line((x + 9, 48, 32), (x + 22, 35, 32), c)
        g.box(x, 54, 32, 23, 23, h, 4, mix(TOP, "FFB371", v), c, mix(SIDE, HOT, v))
        arms.append((x, 1.48 * ease((a - 0.09) / 0.37), c))
    for x, ang, c in arms:

        def arm(r):
            return (x, -72 + r * cos(ang), 74 + r * sin(ang))

        g.dot(arm(0), 4, c)
        g.line(arm(0), arm(80), BG, 8)
        for i in range(8):
            g.line(
                arm(i * 10.6), arm(i * 10.6 + 5.8), c if i in (0, 7) else "899294", 4
            )
    # pause before every barrier
    q = -245
    for j in range(4):
        q += (136 if j < 3 else 82) * ease((t - 0.83 - j * 1.29) / 0.78)
    for i in range(4):
        plate(g, q, 0, 8 + i * 6, i, 1 if i == 3 else 0, False)


def screen(g, x, y, name, u, kind):
    g.box(x, y, 0, 82, 36, 5, 4)
    g.box(x, y, 5, 13, 12, 46, 1)
    g.box(x, y, 50, 124, 13, 123, 3)
    for i in range(41):
        g.line(
            (x - 50 + i * 2.5, y - 4, 173), (x - 50 + i * 2.5, y + 4, 173), LITE, 0.5
        )
    g.face(x, y + 6.5, 59, name, 9, HOT if u else EDGE)
    g.dot((x - 54, y + 6.5, 59), 1.35, HOT)
    g.vents(x + 19, y + 6.5, 55, 14, 7)
    a, b = g.P(x, y + 6.5, 118)
    g.c.save()
    g.c.concat(sk.Matrix.MakeAll(0.866, 0, a, 0.5, 0.866, b, 0, 0, 1))

    def rect(x, y, w, h, r, fill, c=None):
        box = sk.Rect.MakeXYWH(x, y, w, h)
        if fill:
            g.c.drawRoundRect(box, r, r, paint(fill))
        if c:
            g.c.drawRoundRect(box, r, r, paint(c, 0.85))

    rect(-56, -48, 112, 96, 3, mix(IN, PALE, u), mix(EDGE, HOT, u))
    g.c.clipRect(sk.Rect.MakeXYWH(-55, -47, 110, 94))
    g.c.translate(0, 100 * (1 - u))
    if kind == "chart":
        for i, h in enumerate([23, 42, 33, 59, 68]):
            rect(-44 + i * 18, 35 - h, 12, h, 1, HOT)
    elif kind == "document":
        rect(-28, -35, 56, 70, 3, TOP, HOT)
        for i in range(6):
            rect(-19, -25 + i * 9, 22 if i == 0 else 38, 4 if i == 0 else 2, 1, HOT)
    elif kind == "car":
        for j in range(4):
            g.path(
                [(-52 + 12 * j, -38 + 7 * j), (4 + 9 * j, -38 + 7 * j)], None, HOT, 0.7
            )
        g.path(
            [
                (-40, 10),
                (-35, -2),
                (-18, -8),
                (-7, -17),
                (14, -17),
                (29, -7),
                (39, -4),
                (43, 10),
            ],
            HOT,
        )
        for i in (-24, 26):
            g.c.drawCircle(i, 10, 6.8, paint("FFB67E"))
            g.c.drawCircle(i, 10, 6.8, paint(HOT, 0.9))
        for i in range(3):
            g.path([(-51, 21 + 6 * i), (44 - i * 13, 21 + 6 * i)], None, HOT, 0.8)
    else:
        for a, b, r in [
            (-35, 28, 11),
            (22, 34, 18),
            (42, 35, 11),
            (-4, -36, 16),
            (37, -6, 13),
        ]:
            g.c.drawCircle(a, b, r, paint(HOT, 0.66))
        rect(-12, -10, 24, 33, 4, HOT)
        rect(-7, -19, 14, 9, 1, HOT)
        rect(-8, -2, 16, 11, 1, PALE)
    g.c.restore()


def dial(g, t, opt):
    g.oy = 281
    g.base(0, 0, 520, 292)
    for i, x in enumerate((18, 174)):
        a = t - 0.6 - i * 2.19
        pts = [(-139, 10, 1), (-56, 60 + i * 36, 1), (x, 8 + i * 14, 1), (x, -48, 1)]
        g.trace(pts, 1, LITE, 0.65)
        g.trace(pts, ease(a / 0.87))
        screen(
            g,
            x,
            -64,
            opt.get("labels", ["汽车", "香水"])[i],
            out((a - 0.86) / 0.55),
            opt.get("icons", ["car", "bottle"])[i],
        )
    x, y = -143, 30
    g.box(x, y, 0, 129, 103, 47, 5)
    g.vents(x + 23, y + 51.5, 10, 15, 26)
    g.vents(x + 64.5, y + 12, 10, 13, 26, 2.5, 0)
    g.face(
        x - 26,
        y + 51.5,
        24,
        opt.get("labels", ["汽车", "香水"])[int(t >= 2.67)],
        12,
        HOT,
    )
    for r in [13, 9, 5]:
        a, b = g.P(x + 64.5, y - 20, 24)
        g.c.save()
        g.c.concat(sk.Matrix.MakeAll(0.866, 0, a, -0.5, 1, b, 0, 0, 1))
        g.c.drawCircle(0, 0, r, paint(EDGE, 0.7) if r > 5 else paint(HOT))
        g.c.restore()
    for h in range(47, 55):
        g.ring(x, y, h, 48, EDGE if h in (47, 54) else None, TOP)
    g.ring(x, y, 54, 16, EDGE, IN)
    g.ring(x, y, 54, 6, EDGE, TOP)
    for j in range(12):
        a = j * pi / 6 + pi * ease(t / 0.62) + pi * ease((t - 2.25) / 0.59)
        pts = [
            (x + r * cos(a + q), y + r * sin(a + q), 54)
            for r, q in [(26, -0.16), (41, -0.16), (41, 0.16), (26, 0.16)]
        ]
        g.poly(
            pts,
            HOT if j in (1, 7) and j == (1 if t < 2.25 else 7) else BASE,
            HOT if j == (1 if t < 2.25 else 7) else EDGE,
        )


def loop(g, t, opt):
    g.oy = 267
    g.base(0, 0, 533, 255)

    # racetrack with two semicircular ends
    def track(a, r):
        a %= 1
        d = a * (2 * pi * 73 + 132)
        if d < 66:
            return (67 + d, -r)
        if d < 66 + pi * 73:
            q = (d - 66) / 73 - pi / 2
            return (133 + r * cos(q), r * sin(q))
        if d < 132 + pi * 73:
            return (133 - (d - 66 - pi * 73), r)
        q = (d - 132 - pi * 73) / 73 + pi / 2
        return (67 + r * cos(q), r * sin(q))

    for r in (96, 50):
        for z in range(1, 13):
            pts = [(*track(j / 120, r), z) for j in range(120)]
            g.poly(pts, SIDE if r == 96 else BASE, EDGE if z in (1, 12) else None, 0.7)
    for i in range(40):
        g.line((*track(i / 40, 52), 12), (*track(i / 40, 94), 12), LITE, 0.46)
    g.box(-131, 0, 0, 100, 88, 32, 6)
    g.vents(-170, 44, 6, 31, 10)
    g.rect(-131, 0, 32, 72, 64, 5, IN)
    h = 32 + 65 * (1 - out(t / 0.67))
    g.box(-131, 0, h, 58, 48, 27, 4, PALE, HOT)
    g.face(-131, 24, h + 14, opt.get("stamp", "SKILL"), 10, HOT)
    g.dot((-131, 44, 23), 1.8, HOT)
    g.trace([(-81, 0, 1), (-6, 0, 1)], ease((t - 0.65) / 0.38))
    g.box(99, 0, 0, 66, 30, 33, 3)
    g.face(99, 15, 17, "× %03d" % min(8, max(0, int((t - 1.02) / 0.46) + 1)), 13, HOT)
    for j in range(8):
        dt = t - 1.02 - 0.46 * j
        if dt < 0:
            continue
        a = (0.875 + min(dt, 3.68 - 0.46 * j) / 3.68) % 1
        x, y = track(a, 73)
        z = 12 + 25 * (1 - out(dt / 0.27))
        g.box(x, y, z, 29, 23, 4, 2, TOP, HOT)
        g.rect(x - 6, y - 6, z + 4, 10, 3, 1, HOT, None)
        for i in range(3):
            g.line(
                (x - 10, y - 1 + i * 3, z + 4),
                (x + 8 - i * 2, y - 1 + i * 3, z + 4),
                LITE,
                0.6,
            )


SCENES = {"layers": layers, "gates": gates, "dial": dial, "loop": loop}
