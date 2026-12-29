#!/usr/bin/env python3
import argparse
from fractions import Fraction
import json
import subprocess
from pathlib import Path


def run(cmd):
    print('+', ' '.join(str(x) for x in cmd))
    subprocess.run(cmd, check=True)


def probe(path, ffprobe):
    data = json.loads(subprocess.check_output([
        ffprobe, '-v', 'error', '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height,r_frame_rate:format=duration',
        '-of', 'json', str(path),
    ], text=True))
    stream = data['streams'][0]
    return {
        'width': int(stream['width']),
        'height': int(stream['height']),
        'fps': stream.get('r_frame_rate', '30/1'),
        'duration': float(data['format']['duration']),
    }


def even(value):
    value = max(2, int(round(value)))
    return value if value % 2 == 0 else value - 1


def main():
    parser = argparse.ArgumentParser(description='Apply eased local zoom regions to a silent demo recording.')
    parser.add_argument('--video', required=True)
    parser.add_argument('--plan', required=True, help='JSON with segments.start/end/region {x,y,w,h} normalized 0..1')
    parser.add_argument('--output', required=True)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--ffprobe', default='ffprobe')
    parser.add_argument('--crf', type=int, default=18)
    args = parser.parse_args()

    source = Path(args.video).expanduser().resolve()
    output = Path(args.output).expanduser().resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    info = probe(source, args.ffprobe)
    data = json.loads(Path(args.plan).expanduser().read_text(encoding='utf-8'))
    segments = data.get('segments', data) if isinstance(data, dict) else data
    if not segments:
        raise SystemExit('Zoom plan has no segments')

    transition = float(data.get('transition', 0.65)) if isinstance(data, dict) else 0.65
    intervals = []
    for item in segments:
        start = max(0.0, float(item['start']))
        end = min(info['duration'], float(item['end']))
        if end <= start:
            raise SystemExit(f'Invalid zoom interval: {item}')
        region = item.get('region') or {}
        x = min(1.0, max(0.0, float(region.get('x', 0.25))))
        y = min(1.0, max(0.0, float(region.get('y', 0.2))))
        w = min(1.0 - x, max(0.02, float(region.get('w', 0.5))))
        h = min(1.0 - y, max(0.02, float(region.get('h', 0.5))))
        if not w or not h or min(w,h) < .1:
            raise SystemExit('Region must be inside the frame with both sides at least 0.1')
        ramp = min(float(item.get('transition', transition)), (end - start) / 2)
        if ramp < 0:
            raise SystemExit('transition must be non-negative')
        intervals.append({'ramp': ramp, 'start': start, 'end': end, 'x': x, 'y': y, 'w': w, 'h': h})
    intervals.sort(key=lambda item: item['start'])
    for current, following in zip(intervals, intervals[1:]):
        if current['end'] > following['start'] + 0.005:
            raise SystemExit('Zoom intervals must not overlap')

    filters = []
    concat_inputs = []
    cursor = 0.0
    segment_index = 0

    def add_normal(start, end):
        nonlocal segment_index
        if end - start <= 0.01:
            return
        label = f'v{segment_index}'
        filters.append(f'[0:v]trim=start={start:.6f}:end={end:.6f},setpts=PTS-STARTPTS[{label}]')
        concat_inputs.append(f'[{label}]')
        segment_index += 1

    for item in intervals:
        add_normal(cursor, item['start'])
        if item['ramp']:
            fps = float(Fraction(info['fps']))
            count = max(1, round((item['end'] - item['start']) * fps))
            ramp = max(1, item['ramp'] * fps)
            # A cosine ramp starts and ends at rest. Keep the region center fixed.
            zoom = 1 / min(item['w'], item['h'])
            u = f'min(1,min(on,{count-1}-on)/{ramp:.8f})'
            z = f'1+{zoom-1:.8f}*(1-cos(PI*max(0,{u})))/2'
            cx = item['x'] + item['w']/2
            cy = item['y'] + item['h']/2
            label = f'z{segment_index}'
            filters.append(
                f'[0:v]trim=start={item["start"]:.6f}:end={item["end"]:.6f},setpts=PTS-STARTPTS,'
                f"format=yuv444p,zoompan=z='{z}':x='iw*{cx}-iw/zoom/2':y='ih*{cy}-ih/zoom/2':"
                f'd=1:s={info["width"]}x{info["height"]}:fps={info["fps"]},format=yuv420p,setsar=1[{label}]'
            )
            concat_inputs.append(f'[{label}]')
            segment_index += 1
            cursor = item['end']
            continue
        crop_w = even(info['width'] * item['w'])
        crop_h = even(info['height'] * item['h'])
        crop_x = 2*round(info['width'] * item['x']/2)
        crop_y = 2*round(info['height'] * item['y']/2)
        crop_x = min(crop_x, info['width'] - crop_w)
        crop_y = min(crop_y, info['height'] - crop_h)
        label = f'z{segment_index}'
        filters.append(
            f'[0:v]trim=start={item["start"]:.6f}:end={item["end"]:.6f},setpts=PTS-STARTPTS,'
            f'crop={crop_w}:{crop_h}:{crop_x}:{crop_y},'
            f'scale={info["width"]}:{info["height"]}:force_original_aspect_ratio=increase:flags=lanczos,'
            f'crop={info["width"]}:{info["height"]},setsar=1[{label}]'
        )
        concat_inputs.append(f'[{label}]')
        segment_index += 1
        cursor = item['end']
    add_normal(cursor, info['duration'])

    filters.append(''.join(concat_inputs) + f'concat=n={len(concat_inputs)}:v=1:a=0[vout]')
    run([
        args.ffmpeg, '-n', '-hide_banner', '-loglevel', 'error',
        '-i', str(source), '-filter_complex', ';'.join(filters),
        '-map', '[vout]', '-an', '-c:v', 'libx264', '-preset', 'medium',
        '-crf', str(args.crf), '-pix_fmt', 'yuv420p', '-r', info['fps'],
        '-movflags', '+faststart', str(output),
    ])
    final = probe(output, args.ffprobe)
    print(json.dumps({'output': str(output), **final}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
