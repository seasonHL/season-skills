from iso import *
from motion import phase, keys, along


def pine(g, x, y, h):
    g.ring(x, y, 0, h * 0.23, LITE, IN, 0.5)
    g.box(x, y, 0, 4, 4, 12, 1)
    for z, r in [(0.14, 0.26), (0.37, 0.22), (0.57, 0.16)]:
        peak = (x, y, (z + 0.45) * h)
        front = (x + r * h, y + r * h, z * h)
        for side, col in [
            ((x - r * h, y + r * h, z * h), TOP),
            ((x + r * h, y - r * h, z * h), IN),
        ]:
            g.poly([side, front, peak], col, EDGE, 0.65)


def home(g, light):
    x, y = 121, -62
    g.box(x, y, 0, 138, 100, 5, 5, IN)
    g.box(x, y, 5, 122, 83, 68, 1, PAPER)
    g.poly([(182, -103.5, 73), (182, -20.5, 73), (182, -62, 110)], TOP)
    g.poly([(54, -62, 110), (188, -62, 110), (188, -15, 71), (54, -15, 71)], IN)
    for i in range(1, 22):
        a = 54 + 6 * i
        g.line((a, -62, 110), (a, -15, 71), LITE, 0.58)
    g.line((188, -62, 110), (188, -109, 71), EDGE, 1.65)
    g.line((54, -15, 69), (188, -15, 69), EDGE, 1.45)
    g.box(83, -49, 101, 14, 13, 22, 1)
    g.box(83, -49, 123, 17, 16, 3, 1)
    g.rect(83, -49, 126, 12, 10, 1, IN)
    g.box(124, -19, 5, 22, 4, 48, 1)
    g.dot((131, -17, 29), 1.5, EDGE)
    for j in range(3):
        g.box(124, -10 + j * 7, 0, 31, 7, 9 - j * 3, 1)
    for j, (a, b, w, h) in enumerate(
        [(88, -20, 30, 30), (157, -20, 25, 30), (182, -64, 41, 32), (182, -62, 14, 12)]
    ):
        z = 24 if j < 3 else 79

        def p(u, v):
            return (a + u, b, z + v) if j < 2 else (a, b - u, z + v)

        u = clamp(light * 1.5 - j * 0.16)
        g.poly(
            [p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)],
            mix(IN, "FFAF61", u),
            mix(EDGE, HOT, u),
            1,
        )
        for m, n, o, q in [(0, 0, 0, h), (-w / 2, h * 0.6, w / 2, h * 0.6)]:
            g.line(p(m, n), p(o, q), PAPER, 1.4)
        g.line(p(-w / 2 - 2, 0), p(w / 2 + 2, 0), EDGE, 1.4)
    for i in range(4):
        g.rect(124, 15 + i * 15, 0, 23, 10, 2, TOP, LITE)


def turbine(g, t):
    x, y = -155, 32
    for i in range(4):
        g.ring(x, y, i, 26, EDGE if i in [0, 3] else None, TOP)
    g.ring(x, y, 3, 18, LITE)
    for i in range(8):
        g.dot((x + 21 * cos(i * pi / 4), y + 21 * sin(i * pi / 4), 4), 1, EDGE)
    g.poly([(x - 10, y, 4), (x + 10, y, 4), (x + 4, y, 145), (x - 4, y, 145)], PAPER)
    g.line((x + 6, y, 7), (x + 2, y, 140), LITE, 0.6)
    g.box(x, y - 3, 136, 17, 35, 17, 3)
    g.vents(x + 8.5, y - 17, 140, 6, 9, 2.1, 0)
    # integrate a linear spin-up and coast down so the hub never jumps
    elapsed = clamp(t / 1.8) ** 2 * 0.9 + min(5.2, max(0, t - 1.8))
    coast = min(2.4, max(0, t - 7))
    angle = 0.62 + 2.44 * (elapsed + coast - coast**2 / 4.8)
    for j in range(3):
        a = angle + 2 * pi * j / 3

        def p(r, w):
            return (x + r * cos(a) - w * sin(a), y + 16, 144 + r * sin(a) + w * cos(a))

        g.poly([p(3, -3), p(20, -7), p(83, -1), p(84, 2), p(24, 6), p(3, 3)], PAPER)
        g.poly([p(72, -2), p(83, -1), p(84, 2), p(72, 2.8)], HOT, HOT, 0.55)
        g.line(p(12, 0), p(65, 0), LITE, 0.6)
    g.dot((x, y + 16, 144), 9, EDGE)
    g.dot((x, y + 16, 144), 8, TOP)
    g.dot((x, y + 16, 144), 4, HOT)
    for i in range(5):
        u = ((t + 0.27 * i) % 1.85) / 1.85
        strength = phase(t, 0, 0.8) * (1 - phase(t, 6.7, 8.2)) * sin(pi * u)
        if strength < 0.02:
            continue
        a, b = g.P(x, y + 16, 144)
        a += u * 112 - 218
        b += 23 * i - 36
        g.path(
            [(a + j * 3, b + 4 * sin(0.23 * j + i)) for j in range(22)],
            None,
            mix(BG, EDGE, strength),
            0.95,
        )


def storage(g, t):
    x, y = 4, 55
    g.box(x, y, 0, 79, 60, 5, 4, IN)
    g.box(x, y, 5, 68, 48, 60, 5)
    g.vents(38, 37, 15, 14, 40, 2.6, 0)
    g.rect(x, y, 65, 55, 34, 3)
    g.poly(
        [
            (2, 44, 65),
            (-4, 57, 65),
            (4, 57, 65),
            (2, 66, 65),
            (13, 52, 65),
            (6, 52, 65),
            (10, 44, 65),
        ],
        HOT,
        HOT,
    )
    for i in range(5):
        u = phase(t, 3.27 + i * 0.72, 3.52 + i * 0.72) * (
            1 - phase(t, 9.5 + (4 - i) * 1.7, 9.88 + (4 - i) * 1.7)
        )
        a = -21 + 10.5 * i
        g.poly(
            [(a, 79, 26), (a + 7, 79, 26), (a + 7, 79, 49), (a, 79, 49)],
            mix(IN, "FF943C", u),
            mix(LITE, HOT, u),
        )
    g.face(x, 79, 15, "储 能", 7, EDGE)


def wire(g, path, u, flow, clock):
    g.trace(path, 1, LITE, 1.5)
    g.trace(path, u, mix(LITE, HOT, flow), 1.55)
    if flow > 0.05:
        for i in range(3):
            q = (clock + i / 3) % 1
            if q < u:
                pos = along(path, q)
                g.dot(pos, 3.1, BASE)
                g.dot(pos, 2.05, mix(LITE, HOT, flow))


def dusk(g, t, row):
    g.oy = 286
    g.base(0, 0, 533, 222)
    for x, y, h in [
        (-148, -70, 38),
        (-109, -73, 56),
        (-68, -70, 34),
        (225, -48, 53),
        (223, -7, 38),
        (-211, 70, 37),
        (206, 49, 40),
        (189, 72, 29),
    ]:
        pine(g, x, y, h)
    wire(
        g,
        [(-155, 32, 1), (-110, 32, 1), (-110, 55, 1), (-24, 55, 1)],
        phase(t, 2, 3.27),
        1 - phase(t, 8.8, 9.52),
        t * 0.7,
    )
    wire(
        g,
        [(-155, 32, 1), (-90, 32, 1), (-90, -29, 1), (64, -29, 1)],
        phase(t, 1.3, 2.84),
        1 - phase(t, 8.7, 9.56),
        t * 0.52,
    )
    wire(
        g,
        [(4, 45, 1), (4, 1, 1), (83, 1, 1), (83, -21, 1)],
        phase(t, 8.5, 9.5),
        phase(t, 8.5, 9.5),
        t * 0.75,
    )
    turbine(g, t)
    home(g, phase(t, 2.8, 3.28))
    storage(g, t)


SCENES = {"wind_at_dusk": dusk}
