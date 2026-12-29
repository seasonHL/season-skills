#!/usr/bin/env python3
import argparse
import json
import os
import subprocess
import shutil
import tempfile
from pathlib import Path


def run(cmd, **kwargs):
    print('+', ' '.join(str(x) for x in cmd))
    subprocess.run(cmd, check=True, **kwargs)


def output(cmd):
    return subprocess.check_output(cmd, text=True, stderr=subprocess.STDOUT)


def probe_video(path, ffprobe='ffprobe'):
    json_text = output([
        ffprobe, '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height,r_frame_rate:format=duration',
        '-of', 'json', str(path),
    ])
    data = json.loads(json_text)
    stream = data['streams'][0]
    return {
        'width': int(stream['width']),
        'height': int(stream['height']),
        'fps': stream.get('r_frame_rate', '30/1'),
        'duration': float(data['format']['duration']),
    }


def find_ffmpeg(explicit=None):
    candidates = []
    if explicit:
        candidates.append(explicit)
    if os.environ.get('FFMPEG_LIBASS'):
        candidates.append(os.environ['FFMPEG_LIBASS'])
    candidates.append('ffmpeg')
    for candidate in candidates:
        executable = shutil.which(candidate)
        if executable and ' ass ' in output([executable, '-hide_banner', '-filters']):
            return str(Path(executable).resolve())
    raise SystemExit('Choose FFmpeg with libass via --ffmpeg or use --soft for selectable subtitles')


def srt_time(value):
    total_ms = round(float(value) * 1000)
    hours, total_ms = divmod(total_ms, 3_600_000)
    minutes, total_ms = divmod(total_ms, 60_000)
    seconds, millis = divmod(total_ms, 1000)
    return f'{hours:02d}:{minutes:02d}:{seconds:02d},{millis:03d}'


def ass_time(value):
    total_cs = round(float(value) * 100)
    hours, total_cs = divmod(total_cs, 360_000)
    minutes, total_cs = divmod(total_cs, 6_000)
    seconds, centis = divmod(total_cs, 100)
    return f'{hours}:{minutes:02d}:{seconds:02d}.{centis:02d}'


def ass_escape(text):
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    return text.replace('{', '\\{').replace('}', '\\}').replace('\n', '\\N')


def main():
    parser = argparse.ArgumentParser(description='Burn styled subtitles into a demo video and export SRT.')
    parser.add_argument('--video', required=True, help='Silent or narrated input MP4')
    parser.add_argument('--audio', help='Narration M4A/WAV')
    parser.add_argument('--cues', required=True, help='JSON list or {cues:[...]}')
    parser.add_argument('--output', required=True, help='Final MP4')
    parser.add_argument('--srt', help='SRT output path')
    parser.add_argument('--duration', type=float, help='Output duration; defaults to video duration')
    parser.add_argument('--font', default='sans-serif')
    parser.add_argument('--size', type=float, default=34)
    parser.add_argument('--outline', type=float, default=3)
    parser.add_argument('--shadow', type=float, default=1)
    parser.add_argument('--margin-v', type=float, default=58)
    parser.add_argument('--box', action='store_true', help='Use an opaque box; off by default')
    parser.add_argument('--ffmpeg', help='FFmpeg binary with libass')
    parser.add_argument('--ffprobe', default='ffprobe')
    parser.add_argument('--ass-out', help='Optional ASS output path')
    parser.add_argument('--soft', action='store_true', help='Mux selectable subtitles without libass')
    args = parser.parse_args()

    video = Path(args.video).expanduser().resolve()
    audio = Path(args.audio).expanduser().resolve() if args.audio else None
    output_path = Path(args.output).expanduser().resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)
    srt_path = Path(args.srt).expanduser().resolve() if args.srt else output_path.with_suffix('.srt')
    srt_path.parent.mkdir(parents=True, exist_ok=True)

    outputs = [output_path, srt_path]
    if args.ass_out:
        outputs.append(Path(args.ass_out).expanduser().resolve())
    if len(set(outputs)) != len(outputs) or any(p.exists() for p in outputs):
        raise SystemExit('Use new, distinct output paths')
    info = probe_video(video, args.ffprobe)
    duration = float(args.duration or info['duration'])
    if not 0 < duration <= info['duration']+.001:
        raise SystemExit('Duration must fit the input')
    ffmpeg = (args.ffmpeg or 'ffmpeg') if args.soft else find_ffmpeg(args.ffmpeg)
    cues_data = json.loads(Path(args.cues).expanduser().read_text(encoding='utf-8'))
    cues = cues_data.get('cues', cues_data.get('segments', [])) if isinstance(cues_data, dict) else cues_data
    if not cues:
        raise SystemExit('No subtitle cues supplied')
    for cue in cues:
        cue['start'] = float(cue['start'])
        cue['end'] = float(cue['end'])
        cue['text'] = str(cue['text'])
        if cue['end'] <= cue['start']:
            raise SystemExit(f"Invalid cue interval: {cue}")
    if cues[0]['start'] < 0 or any(a['end'] > b['start'] for a,b in zip(cues, cues[1:])):
        raise SystemExit('Subtitle cues must be non-negative, ordered and non-overlapping')
    if cues[-1]['end'] > duration + 0.05:
        raise SystemExit(f"Last cue ends at {cues[-1]['end']:.2f}s, after duration {duration:.2f}s")

    with srt_path.open('w', encoding='utf-8') as f:
        for i, cue in enumerate(cues, 1):
            f.write(f"{i}\n{srt_time(cue['start'])} --> {srt_time(cue['end'])}\n{cue['text']}\n\n")

    if args.box:
        border_style = 4
        outline = 18
        outline_colour = '&H9A0B182E'
        back_colour = '&H00000000'
        bold = 0
    else:
        border_style = 1
        outline = args.outline
        outline_colour = '&H00131E31'
        back_colour = '&H90000000'
        bold = 1

    ass = f'''[Script Info]
ScriptType: v4.00+
PlayResX: {info['width']}
PlayResY: {info['height']}
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{args.font},{args.size:g},&H00FFFFFF,&H00FFFFFF,{outline_colour},{back_colour},{bold},0,0,0,100,100,0.2,0,{border_style},{outline:g},{args.shadow:g},2,120,120,{args.margin_v:g},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
    for cue in cues:
        ass += f"Dialogue: 0,{ass_time(cue['start'])},{ass_time(cue['end'])},Default,,0,0,0,,{ass_escape(cue['text'])}\n"

    if args.ass_out:
        ass_path = Path(args.ass_out).expanduser().resolve()
        ass_path.parent.mkdir(parents=True, exist_ok=True)
        ass_path.write_text(ass, encoding='utf-8')
    cmd = [ffmpeg, '-n', '-hide_banner', '-loglevel', 'error', '-i', str(video)]
    if audio:
        cmd += ['-i', str(audio)]
    if args.soft:
        cmd += ['-i', str(srt_path), '-map', '0:v:0', '-map', ('2:s:0' if audio else '1:s:0'), '-c:s', 'mov_text']
    else:
        cmd += ['-map', '0:v:0', '-vf', 'ass=caption.ass']
    if audio:
        cmd += ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-af', f'apad=whole_dur={duration:.6f}']
    else:
        cmd += ['-map', '0:a:0?', '-c:a', 'aac']
    cmd += ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
            '-t', f'{duration:.6f}', '-movflags', '+faststart', str(output_path)]
    if args.soft:
        run(cmd)
    else:
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp)/'caption.ass').write_text(ass, encoding='utf-8')
            run(cmd, cwd=tmp)

    final_info = json.loads(output([
        args.ffprobe, '-v', 'error', '-show_entries', 'format=duration,size',
        '-of', 'json', str(output_path),
    ]))
    print(json.dumps({
        'video': str(output_path),
        'srt': str(srt_path),
        'duration': float(final_info['format']['duration']),
        'size': int(final_info['format']['size']),
        'ffmpeg': ffmpeg,
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
