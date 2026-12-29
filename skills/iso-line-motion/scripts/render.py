# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["skia-python==144.1", "numpy"]
# ///
from scenes import SCENES as EXAMPLES
from iso import Draft, sk, pi
import runpy, math

SCENES = dict(EXAMPLES)
NATIVE = {"layers": 6, "gates": 6, "dial": 5, "loop": 5.6}
import argparse, subprocess, json, tempfile, wave, numpy as np
from pathlib import Path


def frame(row, t, width, sub):
    g = Draft(width)
    SCENES[row["scene"]](g, t, row)
    if sub:
        for at, s in reversed(row.get("captions", [])):
            if t >= at:
                if s:
                    g.text(
                        480, 505, s, min(23, 784 / max(1, len(s))), "FFFFFF", True, True
                    )
                break
    return g.s.makeImageSnapshot()


def sound(rows, path):
    sr = 48000
    data = np.zeros(round(sum(r["seconds"] for r in rows) * sr))

    def hit(t, hz, dur=0.36, gain=0.12, slide=0):
        if t < 0:
            return
        k = round(t * sr)
        v = data[k : k + int(sr * dur)]
        a = np.arange(len(v)) / sr
        phase = 2 * pi * (hz * a + slide * a * a / 2)
        v += (
            gain
            * np.minimum(1, a * 210)
            * np.exp(-5 * a / dur)
            * (np.sin(phase) + 0.23 * np.sin(2.005 * phase))
        )

    start = 0
    for j, row in enumerate(rows):
        typ = row["scene"]
        n = row["seconds"]
        q = n / NATIVE.get(typ, n)
        for i, hz in enumerate([196, 246.94, 293.66, 369.99]):
            hit(start + 0.07 * i, hz * [1, 0.89, 0.75, 1][j % 4], n * 0.95, 0.032)
        times = {
            "layers": [
                0.12,
                0.25,
                0.38,
                0.51,
                0.64,
                0.77,
                1.75,
                2.65,
                3.44,
                4.23,
                5.02,
            ],
            "gates": [0.54, 1.83, 3.12, 4.41],
            "dial": [0.59, 1.55, 2.78, 3.75],
            "loop": [0.58] + [1.02 + 0.46 * i for i in range(8)],
        }.get(typ, [])
        if "cues" in row:
            times = row["cues"]
            q = 1
        for i, t in enumerate(times):
            k = start + t * q
            hit(k, 620, 0.062, 0.082, -4400)
            hit(
                k + 0.018,
                [392, 493.88, 587.33, 739.99, 784, 987.77][i % 6],
                0.34,
                0.085,
            )
            if typ == "gates":
                hit(k + 0.18, 240, 0.28, 0.043, 800)
        start += n
    hit(start - 0.86, 392, 0.78)
    hit(start - 0.72, 784, 0.67, 0.07)
    data[-min(4800, len(data)) :] *= np.linspace(1, 0, min(4800, len(data)))
    with wave.open(str(path), "wb") as f:
        f.setparams((1, 2, sr, 0, "NONE", "NONE"))
        f.writeframes((data.clip(-1, 1) * 32767).astype("<i2").tobytes())


def main():
    p = argparse.ArgumentParser()
    p.add_argument("output", type=Path)
    p.add_argument(
        "--story",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "assets/story.json",
    )
    p.add_argument("--width", type=int, default=1920)
    p.add_argument("--still", type=float)
    p.add_argument("--clean", action="store_true")
    p.add_argument("--silent", action="store_true")
    p.add_argument(
        "--art", type=Path, help="Trusted project drawing code defining SCENES"
    )
    a = p.parse_args()
    if a.art:
        custom = runpy.run_path(str(a.art)).get("SCENES")
        if not isinstance(custom, dict) or not custom:
            p.error("--art must expose a nonempty SCENES dictionary")
        for name, draw_func in custom.items():
            if not isinstance(name, str) or not callable(draw_func) or name in SCENES:
                p.error(f"Invalid or duplicate scene: {name}")
            SCENES[name] = draw_func
    if a.output.exists():
        p.error("Use a new output path")
    rows = json.loads(a.story.read_text(encoding="utf-8"))
    w = a.width
    fps = 30
    if not rows or w % 32 or w < 320:
        p.error("Use a nonempty story and width divisible by 32")
    for r in rows:
        if r["scene"] not in SCENES or r["seconds"] < 0.1:
            p.error(str(r))
        r["seconds"] = round(r["seconds"] * fps) / fps
        r["captions"] = sorted(r.get("captions", []))
        for at in [c[0] for c in r["captions"]] + r.get("cues", []):
            if not isinstance(at, (int, float)) or not 0 <= at < r["seconds"]:
                p.error(f"Time {at} outside scene {r['scene']}")

    def draw(r, t):
        scale = NATIVE.get(r["scene"], r["seconds"]) / r["seconds"]
        row = dict(r, captions=[(at * scale, s) for at, s in r["captions"]])
        return frame(row, t * scale, w, not a.clean)

    a.output.parent.mkdir(parents=True, exist_ok=True)
    if a.still is not None:
        pos = math.floor(a.still * fps + 1e-8)
        for row in rows:
            if 0 <= pos < round(row["seconds"] * fps):
                draw(row, pos / fps).save(str(a.output), sk.kPNG)
                return
            pos -= round(row["seconds"] * fps)
        p.error("time outside timeline")
    with tempfile.TemporaryDirectory() as d:
        cmd = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-n",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgba",
            "-s",
            f"{w}x{w * 9 // 16}",
            "-r",
            "30",
            "-i",
            "-",
        ]
        if not a.silent:
            wav = Path(d) / "sound.wav"
            sound(rows, wav)
            cmd += ["-i", str(wav), "-c:a", "aac", "-b:a", "160k"]
        proc = subprocess.Popen(
            cmd
            + [
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-crf",
                "14",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                str(a.output),
            ],
            stdin=-1,
        )
        try:
            for row in rows:
                for i in range(round(row["seconds"] * fps)):
                    proc.stdin.write(
                        draw(row, i / fps)
                        .toarray(colorType=sk.kRGBA_8888_ColorType)
                        .tobytes()
                    )
        finally:
            proc.stdin.close()
            rc = proc.wait()
        if rc:
            raise RuntimeError(rc)


if __name__ == "__main__":
    main()
