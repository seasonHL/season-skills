"""Retarget motion timing, circular wipes and aspect-fill crops. Only the standard library."""
import argparse
import json
import math


def number(v):
    x = float(v)
    if not math.isfinite(x):
        raise argparse.ArgumentTypeError("finite number expected")
    return x


def positive(v):
    x = number(v)
    if x <= 0:
        raise argparse.ArgumentTypeError("positive value expected")
    return x


def timing(fps, at, frames, source_fps=60):
    # Round timestamps, not durations. Never discard coincident events silently.
    if fps <= 0 or source_fps <= 0:
        raise ValueError("both frame rates must be positive")
    events, seen = [], set()
    for f in frames:
        n = at + math.floor(f * fps / source_fps + 0.5)
        events.append(dict(source_offset=f, frame=n, blender=n + 1,
                           seconds=round(n / fps, 6), collision=n in seen, before_start=n < 0))
        seen.add(n)
    return events


def iris(w, h, x, y, pad=0):
    if min(w, h) <= 0 or pad < 0:
        raise ValueError("positive dimensions and non-negative pad required")
    distance = max(math.hypot(i - x, j - y) for i in (0, w) for j in (0, h))
    radius = math.ceil(distance + pad)
    return dict(radius=radius, diameter=radius * 2, center=[x, y])


def cover(iw, ih, w, h, fx=.5, fy=.5, ax=.5, ay=.5, zoom=1):
    """(fx,fy) is the photo focal point, (ax,ay) the target in the mask. Both normalized."""
    if min(iw, ih, w, h) <= 0 or zoom < 1 or not all(0 <= n <= 1 for n in (fx, fy, ax, ay)):
        raise ValueError("positive sizes, zoom >= 1, relative points in [0,1] required")
    base = max(w / iw, h / ih)
    s = base * zoom
    # Each side of the focal point must extend to the matching edge of the mask.
    margins = [(fx * iw, ax * w), ((1 - fx) * iw, (1 - ax) * w),
               (fy * ih, ay * h), ((1 - fy) * ih, (1 - ay) * h)]
    possible = all(src > 0 or dst == 0 for src, dst in margins)
    required = max([base] + [dst / src for src, dst in margins if src]) / base if possible else None
    dw, dh = max(w, iw * s), max(h, ih * s)
    left = min(0, max(w - dw, ax * w - dw * fx))
    top = min(0, max(h - dh, ay * h - dh * fy))
    return dict(scale=s, width=dw, height=dh, left=left, top=top,
                focal_in_mask=[left + fx * dw, top + fy * dh],
                min_zoom_for_anchor=required)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True, dest="cmd")
    cue = commands.add_parser("cue", help="convert source-frame offsets around a target event")
    cue.add_argument("--fps", type=positive, required=True)
    cue.add_argument("--source-fps", type=positive, default=60)
    cue.add_argument("--at", type=int, default=0, help="zero-based target event frame")
    cue.add_argument("frames", nargs="+", type=int)
    wipe = commands.add_parser("iris", help="minimum covering radius from final center")
    for k in ("w", "h", "x", "y"):
        wipe.add_argument(k, type=positive if k in ("w", "h") else number)
    wipe.add_argument("--pad", type=number, default=0)
    crop = commands.add_parser("cover", help="photo crop local to the moving mask")
    for k in ("iw", "ih", "w", "h"):
        crop.add_argument(k, type=positive)
    crop.add_argument("--focus", nargs=2, type=number, default=(.5, .5))
    crop.add_argument("--anchor", nargs=2, type=number, default=(.5, .5))
    crop.add_argument("--zoom", type=positive, default=1)
    a = parser.parse_args()
    try:
        if a.cmd == "cue":
            out = timing(a.fps, a.at, a.frames, a.source_fps)
        elif a.cmd == "iris":
            out = iris(a.w, a.h, a.x, a.y, a.pad)
        else:
            out = cover(a.iw, a.ih, a.w, a.h, *a.focus, *a.anchor, a.zoom)
    except ValueError as exc:
        parser.error(str(exc))
    print(json.dumps(out, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
