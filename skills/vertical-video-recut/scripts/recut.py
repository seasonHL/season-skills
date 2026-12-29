"""Frame-based portrait cut with a transparent HTML layer and sample-aligned audio."""
import argparse
from contextlib import ExitStack
import json
from pathlib import Path
import subprocess as sp
import tempfile
import wave

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

RATE = 48000


def smooth(img, amount):
    _, cr, cb = cv2.split(cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb))
    mask = ((cr > 133) & (cr < 173) & (cb > 77) & (cb < 127)).astype(np.float32)
    alpha = cv2.GaussianBlur(mask, (0, 0), 5)[:, :, None] * amount
    blur = cv2.bilateralFilter(img, 7, 38, 38)
    return (img * (1-alpha) + blur * alpha).round().astype(np.uint8)


def timestamp(frame, fps):
    m, ms = divmod(round(frame*1000/fps), 60000)
    return f"{m//60:02}:{m%60:02}:{ms//1000:02},{ms%1000:03}"


def validate(plan):
    w, fps = plan["width"], plan["fps"]
    if type(w) is not int or w < 180 or w % 18 or type(fps) is not int or not 1 <= fps <= 120:
        raise ValueError("width must be a multiple of 18 and fps an integer in 1..120")
    total = 0
    for cut in plan["cuts"]:
        if (type(cut["frames"]) is not int or cut["frames"] <= 0 or not 0 <= cut["start"] < float("inf")
                or not 0 <= cut.get("focus", .5) <= 1 or not 0 <= cut.get("smooth", 0) <= .5):
            raise ValueError("Invalid cut")
        total += cut["frames"]
    if not total or any(type(n) is not int or not 0 <= n < total for n in plan.get("clicks", [])):
        raise ValueError("Check cuts and click frames")
    prev = 0
    for c in plan.get("captions", []):
        if (type(c["frame"]) is not int or type(c["end"]) is not int or
                not prev <= c["frame"] < c["end"] <= total or not c["text"].strip()):
            raise ValueError("Invalid or overlapping captions")
        prev = c["end"]
    return w, w*16//9, fps, total


def audio(cuts, root, fps, total, clicks, target):
    samples = lambda f: round(f*RATE/fps)
    track = np.zeros(samples(total), dtype=np.float32)
    frame = 0
    for cut in cuts:
        end = frame + cut["frames"]
        left, right = samples(frame), samples(end)
        raw = sp.check_output(["ffmpeg", "-v", "error", "-ss", str(cut["start"]), "-i", root/cut["src"],
                               "-map", "0:a:0", "-t", str((right-left)/RATE), "-ar", str(RATE), "-ac", "1",
                               "-f", "f32le", "-"])
        chunk = np.frombuffer(raw, "<f4")[:right-left]
        if len(chunk) < right-left-RATE/fps:
            raise ValueError("Not enough audio for cut")
        track[left:left+len(chunk)] = chunk
        frame = end
    for f in clicks:
        dest = track[samples(f):samples(f)+RATE//20]
        t = np.arange(len(dest))/RATE
        dest += .085*np.sin(2*np.pi*(920*t-5700*t*t))*np.exp(-110*t)
    with wave.open(str(target), "wb") as wav:
        wav.setparams((1, 2, RATE, 0, "NONE", "NONE"))
        wav.writeframes((track/max(1., abs(track).max()/.98)*32767).astype("<i2").tobytes())


def frames(cuts, root, w, h, fps):
    for cut in cuts:
        focus = cut.get("focus", .5)
        vf = (f"fps={fps},scale={w}:{h}:force_original_aspect_ratio=increase,"
              f"crop={w}:{h}:x='clip(iw*{focus}-ow/2,0,iw-ow)':y=(ih-oh)/2,setsar=1")
        cmd = ["ffmpeg", "-v", "error", "-ss", str(cut["start"]), "-i", root/cut["src"],
               "-vf", vf, "-frames:v", str(cut["frames"]), "-pix_fmt", "bgr24", "-f", "rawvideo", "-"]
        with sp.Popen(cmd, stdout=sp.PIPE) as reader:
            for _ in range(cut["frames"]):
                raw = reader.stdout.read(w*h*3)
                if len(raw) != w*h*3:
                    raise ValueError("Not enough video frames for cut")
                img = np.frombuffer(raw, np.uint8).reshape(h, w, 3)
                yield smooth(img, cut["smooth"]) if cut.get("smooth") else img
            if reader.wait():
                raise RuntimeError("Video decode failed")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("plan", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--channel", help="Installed browser channel, e.g. chrome")
    p.add_argument("--overlay", type=Path, help="Trusted HTML with window.setFrame")
    args = p.parse_args()
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    root, out = args.plan.resolve().parent, args.output.resolve()
    srt = out.with_suffix(".srt")
    if out.suffix.lower() != ".mp4" or out.exists() or srt.exists():
        p.error("Choose a new MP4 and SRT path")
    w, h, fps, total = validate(plan)
    cues = plan.get("captions", [])
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        wav = Path(tmp)/"audio.wav"
        audio(plan["cuts"], root, fps, total, plan.get("clicks", []), wav)
        if cues:
            pw = stack.enter_context(sync_playwright())
            browser = pw.chromium.launch(channel=args.channel)
            stack.callback(browser.close)
            page = browser.new_page(viewport={"width": w, "height": h})
            page.goto((args.overlay or Path(__file__).resolve().parents[1]/"assets/overlay.html").resolve().as_uri())
        cmd = ["ffmpeg", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s",
               f"{w}x{h}", "-r", str(fps), "-i", "-", "-i", wav, "-c:v", "libx264", "-crf", "18",
               "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out]
        index, cached = 0, None
        with sp.Popen(cmd, stdin=sp.PIPE) as writer:
            for f, img in enumerate(frames(plan["cuts"], root, w, h, fps)):
                if index < len(cues) and f >= cues[index]["end"]:
                    index += 1
                if index < len(cues) and f >= cues[index]["frame"]:
                    cue = cues[index]
                    key = (index, f if args.overlay or f-cue["frame"] < fps*.18 else -1)
                    if key != cached:
                        page.evaluate("state => window.setFrame(state)", dict(frame=f, cue=cue, fps=fps))
                        png = page.screenshot(omit_background=True)
                        layer = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)
                        if layer.shape != (h, w, 4):
                            raise ValueError("Expected a transparent RGBA overlay")
                        alpha = layer[:, :, 3:4].astype(np.float32)/255
                        cached = key
                    img = (img*(1-alpha)+layer[:, :, :3]*alpha).round().astype(np.uint8)
                writer.stdin.write(img.tobytes())
        if writer.returncode:
            raise RuntimeError("Video encode failed")
    if cues:
        with srt.open("x", encoding="utf-8") as handle:
            for i, cue in enumerate(cues, 1):
                handle.write(f"{i}\n{timestamp(cue['frame'], fps)} --> {timestamp(cue['end'], fps)}\n{cue['text']}\n\n")
    print(f"{total} frames at {fps} fps, {len(cues)} cues")


if __name__ == "__main__":
    main()
