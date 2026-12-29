"""Time and spatial helpers for project-authored animation."""

from iso import clamp, ease
from math import dist


def phase(t, start, end, curve=ease):
    if end <= start:
        raise ValueError("end must follow start")
    return curve(clamp((t - start) / (end - start)))


def lerp(a, b, u):
    if isinstance(a, (list, tuple)):
        return tuple(i + (j - i) * u for i, j in zip(a, b, strict=True))
    return a + (b - a) * u


def keys(t, *points, curve=ease):
    """(seconds, scalar or XYZ) knots; clamp outside the timeline."""
    if t <= points[0][0]:
        return points[0][1]
    for (a, x), (b, y) in zip(points, points[1:]):
        if t <= b:
            return lerp(x, y, phase(t, a, b, curve))
    return points[-1][1]


def along(points, u):
    """Constant world-space speed, allowing repeated vertices."""
    lengths = [dist(a, b) for a, b in zip(points, points[1:])]
    left = clamp(u) * sum(lengths)
    for a, b, d in zip(points, points[1:], lengths):
        if d and left <= d:
            return lerp(a, b, left / d)
        left -= d
    return points[-1]
