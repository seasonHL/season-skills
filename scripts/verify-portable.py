"""Integration checks on eight packaged video skills, one extracted ZIP per directory."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

DIST = Path(__file__).resolve().parents[1] / "dist"
PYTHON = sys.executable
HOST_DATA = re.compile(
    r"(?i)(?:/(?:Users|home|Applications|Volumes|opt|private/var)/|[A-Z]:[\\/]Users[\\/]|"
    r"~[/\\]|\$HOME\b|\.codex/|\.workbuddy/|\.agents/|FRAME_DESK_|127\.0\.0\.1|localhost:|"
    r"[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|-----BEGIN [^-\n]*PRIVATE KEY-----|gh[pousr]_[a-z0-9]{30,})"
)


def require(value, message):
    if not value:
        raise ValueError(message)


def unpack(bundle, root):
    archive = DIST / bundle["zip"]["file"]
    name = bundle["name"]
    require(sha256(archive.read_bytes()).hexdigest() == bundle["zip"]["sha256"], "Checksum mismatch")
    with ZipFile(archive) as package:
        for entry in package.namelist():
            require(entry.startswith(name + "/") and ".." not in Path(entry).parts, entry)
            text = package.read(entry).decode("utf-8")
            require(not HOST_DATA.search(text), f"Review machine or account data in {entry}")
            if entry.endswith(".py"):
                compile(text, entry, "exec")
            if entry.endswith(".json"):
                json.loads(text)
        package.extractall(root)
    skill = root / name
    require((skill / "SKILL.md").is_file(), name)
    for path in skill.rglob("*.js"):
        subprocess.run(["node", "--check", path], check=True, cwd=skill)
    return skill


def exercise(name, skill, work, args):
    def run(*cmd):
        return subprocess.check_output(cmd, cwd=work, text=True, encoding="utf-8", timeout=180)

    def script(file, *options):
        return run(PYTHON, skill / "scripts" / file, *options)

    def video(file, frames, width, height, audio=True):
        meta = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-of", "json", file))
        v = next(s for s in meta["streams"] if s["codec_type"] == "video")
        a = [s for s in meta["streams"] if s["codec_type"] == "audio"]
        require((v["width"], v["height"], int(v["nb_frames"])) == (width, height, frames), file)
        require(v["avg_frame_rate"] == "30/1" and bool(a) == audio, file)
        if audio:
            require(abs(float(a[0]["duration"]) - frames/30) < .04, "Audio duration mismatch")
        run("ffmpeg", "-v", "error", "-xerror", "-i", file, "-f", "null", "-")
        return meta

    assets = skill / "assets"
    channel = ["--channel", args.channel] if args.channel else []
    if name in ("auto-talk-edit", "vertical-video-recut"):
        run("ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30:duration=5",
            "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo:d=5", "-c:v", "libx264", "-c:a", "aac", "take.mp4")
        if name == "auto-talk-edit":
            shutil.copy(assets/"cuts.json", work)
            script("talk.py", "render", "cuts.json", "out.mp4")
            script("talk.py", "check", "out.mp4")
            video("out.mp4", 81, 1280, 720)
        else:
            shutil.copy(assets/"timeline.json", work)
            script("recut.py", "timeline.json", "out.mp4", *channel)
            video("out.mp4", 102, 720, 1280)
        require((work/"out.srt").read_text(encoding="utf-8").count("-->") == 2, "Missing captions")
    elif name == "beat-motion-director":
        script("test_features.py")
        run("ffmpeg", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=12000:cl=mono:d=102", "silent.wav")
        script("beats.py", "silent.wav", "--start", "71.25", "--duration", "30", "--bpm", "133",
               "--anchor", "72.378", "--plan", assets/"sensory.json", "--out", "result")
        require((work/"result/report.md").read_text(encoding="utf-8").count("### ") == 8, "Missing cues")
    elif name == "ui-motion-craft":
        events = json.loads(script("motion.py", "cue", "--fps", "30", "--at", "45", "--", "-4", "0", "18"))
        require([r["frame"] for r in events] == [43, 45, 54], "Cue timing")
        iris = json.loads(script("motion.py", "iris", "600", "800", "300", "400"))
        require(iris["radius"] == 500, "Circle radius")
        crop = json.loads(script("motion.py", "cover", "1600", "1200", "360", "640"))
        require(crop["focal_in_mask"] == [180, 320], "Crop")
    elif name == "iso-line-motion":
        wind = ["--width", "320", "--art", assets/"wind/art.py", "--story", assets/"wind/story.json"]
        script("render.py", "wind.mp4", *wind)
        video("wind.mp4", 390, 320, 180)
        script("render.py", "clean.mp4", "--width", "320", "--clean", "--silent")
        video("clean.mp4", 678, 320, 180, False)
    elif name == "browser-demo-video":
        run("npm.cmd" if os.name == "nt" else "npm", "ci", "--prefix", skill/"scripts", "--ignore-scripts",
            "--prefer-offline", "--no-audit", "--no-fund")
        run("node", skill/"scripts/preflight.js")
        run("node", skill/"scripts/record_demo.js", assets/"recording-plan.example.json")
        script("apply_zoom.py", "--video", "demo-silent.mp4", "--plan", assets/"zoom-plan.example.json",
               "--output", "zoom.mp4")
        script("mix_effects.py", "--timeline", "demo-silent.timeline.json", "--output", "mix.wav")
        render = ["--video", "zoom.mp4", "--audio", "mix.wav", "--cues", assets/"subtitles.example.json"]
        script("render_demo.py", *render, "--output", "demo.mp4", "--soft")
        timeline = json.loads((work/"demo-silent.timeline.json").read_text(encoding="utf-8"))
        frames = round(timeline["end"]*30)
        meta = video("demo.mp4", frames, 1280, 720)
        require(any(s["codec_name"] == "mov_text" for s in meta["streams"]), "Soft subtitles")
        if args.burn:
            script("render_demo.py", *render, "--output", "hard.mp4")
            video("hard.mp4", frames, 1280, 720)
    elif name == "video-director":
        run("node", "--test", skill/"scripts/test.js")
        board = json.loads(run("node", skill/"shots.js", assets/"board.json"))
        require(board["mode"] == "design" and len(board["shots"]) == 2 and not board["steps"], "Board")
    elif name == "product-explode":
        run("node", "--test", skill/"scripts/test.js")
        shot = json.loads(run("node", skill/"scripts/sample.js", assets/"watch.json", "0", "2"))
        require(shot["samples"][1]["parts"][0]["delta"] == [0, 2.5, 0], "Axis")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", help="Use an installed browser channel, e.g. chrome")
    parser.add_argument("--burn", action="store_true", help="Also check hard subtitles with libass")
    parser.add_argument("--keep", type=Path, help="Keep test outputs in a new directory")
    args = parser.parse_args()
    if args.channel:
        os.environ["BROWSER_CHANNEL"] = args.channel
    for k in ("PYTHONPATH", "NODE_PATH", "WHISPER_MODEL", "F5_MODEL"):
        os.environ.pop(k, None)
    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
    os.environ["PYTHONNOUSERSITE"] = "1"
    data = json.loads((DIST/"build-report.json").read_text(encoding="utf-8"))
    report = {b["name"]:b for b in data["skills"]}
    names = ("auto-talk-edit", "vertical-video-recut", "beat-motion-director", "browser-demo-video",
             "ui-motion-craft", "iso-line-motion", "product-explode", "video-director")
    if args.keep:
        args.keep = args.keep.resolve()
        args.keep.mkdir(parents=True)
    for name in names:
        with tempfile.TemporaryDirectory(prefix="skill test ") as folder:
            root = Path(folder)
            work = root/"示例 work"
            work.mkdir()
            exercise(name, unpack(report[name], root), work, args)
            if args.keep:
                shutil.copytree(work, args.keep/name)
        print("PASS", name, flush=True)


if __name__ == "__main__":
    main()
