"""Transcribe takes, conform an approved edit decision list, or verify a delivery."""
import argparse
import json
import math
import os
from pathlib import Path
import re
import subprocess as sp


def probe(path):
    return json.loads(sp.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path
    ]))


def ingest(args):
    model = args.model or os.getenv("WHISPER_MODEL")
    if not model or not Path(model).is_file():
        raise ValueError("Supply --model or set WHISPER_MODEL to a whisper.cpp model file")
    if not all(f.is_file() for f in args.files):
        raise ValueError("Missing input")
    args.folder.mkdir(parents=True)
    for index, source in enumerate(args.files, 1):
        stem = args.folder / f"{index:03d}"
        stem.with_suffix(".source").write_text(source.name, encoding="utf-8")
        wav = stem.with_suffix(".wav")
        sp.run(["ffmpeg", "-v", "error", "-n", "-i", source, "-map", "0:a:0",
                "-ar", "16000", "-ac", "1", wav], check=True)
        sp.run(["whisper-cli", "-m", model, "-f", wav, "-l", args.language,
                "-np", "-ojf", "-of", stem], check=True, stdout=sp.DEVNULL)
        rows = json.loads(stem.with_suffix(".json").read_text(encoding="utf-8"))["transcription"]
        lines = [f"{r['timestamps']['from']} --> {r['timestamps']['to']}  {r['text'].strip()}" for r in rows]
        stem.with_suffix(".txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(stem.name, len(rows), "segments")


def stamp(ms):
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def streams(path):
    data = probe(path)
    result = []
    for kind in ("video", "audio"):
        stream = next((s for s in data["streams"] if s["codec_type"] == kind), None)
        if not stream:
            raise ValueError(f"{path.name} has no {kind} track")
        result.append(stream)
    return result


def render(args):
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    out = args.output
    srt = out.with_suffix(".srt")
    if out.suffix.lower() != ".mp4" or out.exists() or srt.exists():
        raise ValueError("Choose a fresh .mp4 and matching .srt path")
    fps, w, h = (plan[k] for k in ("fps", "width", "height"))
    if not all(type(n) is int and n > 0 for n in (fps, w, h)) or w%2 or h%2 or fps > 120:
        raise ValueError("Use positive even dimensions and integer fps in 1..120")
    if not plan["cuts"]:
        raise ValueError("Empty edit list")
    inputs, filters, labels, cues = [], [], [], []
    frame = 0
    lengths = {}
    for i, cut in enumerate(plan["cuts"]):
        src = (args.plan.parent / cut["src"]).resolve(strict=True)
        if src not in lengths:
            v, a = streams(src)
            lengths[src] = min(float(t.get("duration", "inf")) for t in (v, a))
        start, end = float(cut["start"]), float(cut["end"])
        if not 0 <= start < end <= lengths[src]+0.001 or not math.isfinite(end):
            raise ValueError(f"Invalid source interval in cut {i+1}")
        frames = round((end-start)*fps)
        if frames < 1:
            raise ValueError(f"Cut {i+1} shorter than one frame")
        stop = frame + frames
        count = round(stop*48000/fps) - round(frame*48000/fps)
        inputs += ["-ss", f"{start:.9f}", "-t", f"{end-start:.9f}", "-i", src]
        filters += [
            f"[{i}:v:0]setpts=PTS-STARTPTS,fps={fps},scale={w}:{h}:force_original_aspect_ratio=decrease,"
            f"pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop=2,"
            f"trim=end_frame={frames},setpts=N/({fps}*TB)[v{i}]",
            f"[{i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad=whole_len={count},"
            f"atrim=end_sample={count},asetpts=N/SR/TB[a{i}]"
        ]
        labels.append(f"[v{i}][a{i}]")
        text = cut.get("text", "").strip()
        if text:
            interval = f"{stamp(round(frame*1000/fps))} --> {stamp(round(stop*1000/fps))}"
            cues.append(f"{len(cues)+1}\n{interval}\n{text}\n\n")
        frame = stop
    filters.append("".join(labels)+f"concat=n={len(labels)}:v=1:a=1[video][audio]")
    out.parent.mkdir(parents=True, exist_ok=True)
    sp.run(["ffmpeg", "-v", "error", "-n", *inputs, "-filter_complex", ";".join(filters),
            "-map", "[video]", "-map", "[audio]", "-map_metadata", "-1", "-c:v", "libx264",
            "-crf", "18", "-r", str(fps), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], check=True)
    if cues:
        with srt.open("x", encoding="utf-8") as f:
            f.write("".join(cues))
    check(out, frame)


def check(path, expected=None):
    v, a = streams(path)
    duration = float(v["duration"])
    if abs(duration-float(a["duration"])) > 0.1:
        raise ValueError("Track duration mismatch")
    if expected and int(v["nb_frames"]) != expected:
        raise ValueError(f"Expected {expected} frames, got {v['nb_frames']}")
    sp.run(["ffmpeg", "-v", "error", "-xerror", "-i", path, "-map", "0:v:0", "-map", "0:a:0",
            "-f", "null", "-"], check=True)
    srt = path.with_suffix(".srt")
    last, count = 0, 0
    if srt.exists():
        def sec(t):
            h, m, s, ms = map(int, re.split("[:,]", t))
            return h*3600+m*60+s+ms/1000
        for block in re.split(r"\n\s*\n", srt.read_text(encoding="utf-8-sig").strip()):
            lines = block.splitlines()
            if len(lines) < 3:
                raise ValueError("Malformed SRT")
            start, end = map(sec, lines[1].split(" --> "))
            if not last <= start < end <= duration+0.05:
                raise ValueError(f"Invalid cue {count+1}")
            last, count = end, count+1
    print(path.name, v["width"], v["height"], v["avg_frame_rate"], a["codec_name"], duration, count, "cues")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(required=True, dest="cmd")
    read = sub.add_parser("ingest")
    read.add_argument("folder", type=Path)
    read.add_argument("files", type=Path, nargs="+")
    read.add_argument("--model", type=Path)
    read.add_argument("--language", default="zh")
    edit = sub.add_parser("render")
    edit.add_argument("plan", type=Path)
    edit.add_argument("output", type=Path)
    sub.add_parser("check").add_argument("files", type=Path, nargs="+")
    args = p.parse_args()
    try:
        if args.cmd == "check":
            for path in args.files:
                check(path)
        elif args.cmd == "ingest":
            ingest(args)
        else:
            render(args)
    except (ValueError, KeyError, OSError, sp.CalledProcessError) as error:
        p.error(str(error))


if __name__ == "__main__":
    main()
