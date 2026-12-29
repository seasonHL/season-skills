#!/usr/bin/env python3
import argparse
import json
import os
import hashlib
import subprocess
import tempfile
from pathlib import Path


def run(cmd, **kwargs):
    print('+', ' '.join(str(x) for x in cmd))
    subprocess.run(cmd, check=True, **kwargs)


def probe_duration(path, ffprobe='ffprobe'):
    result = subprocess.check_output([
        ffprobe, '-v', 'error', '-show_entries', 'format=duration',
        '-of', 'default=nw=1:nk=1', str(path)
    ], text=True).strip()
    return float(result)


def main():
    parser = argparse.ArgumentParser(description='Mix supplied audio clips, optionally synthesizing missing ones with a configured F5-MLX model.')
    parser.add_argument('plan', help='narration-plan.json')
    parser.add_argument('--reuse', action='store_true', help='Reuse existing generated segment files')
    args = parser.parse_args()

    plan_path = Path(args.plan).resolve()
    plan = json.loads(plan_path.read_text(encoding='utf-8'))
    model = plan.get('model') or os.getenv('F5_MODEL')
    ref_audio, ref_text = plan.get('referenceAudio'), plan.get('referenceText')
    preset = 'supplied'
    speed = float(plan.get('speed', 1.0))
    if speed < 0.5 or speed > 2.0:
        raise SystemExit('speed must be between 0.5 and 2.0')
    volume = float(plan.get('volume', 0.9))
    duration = plan.get('duration')
    if duration is None:
        raise SystemExit('narration plan requires "duration" in seconds')
    duration = float(duration)
    fade_out = float(plan.get('fadeOut', 1.0))
    ffmpeg = plan.get('ffmpeg', 'ffmpeg')
    ffprobe = plan.get('ffprobe', 'ffprobe')
    raw_output = plan.get('output')
    if not raw_output:
        raise SystemExit('narration plan requires "output"')
    output = Path(raw_output).expanduser().resolve()
    if output.exists() or output.with_suffix('.timeline.json').exists():
        raise SystemExit('Choose fresh narration and timeline paths')
    output.parent.mkdir(parents=True, exist_ok=True)

    work_dir = Path(plan.get('workDir') or tempfile.mkdtemp(prefix='browser-demo-voice-')).expanduser().resolve()
    work_dir.mkdir(parents=True, exist_ok=True)

    segments = plan.get('segments') or []
    if not segments:
        raise SystemExit('narration plan requires a non-empty "segments" array')

    voice_hash = None
    generated = []
    for index, segment in enumerate(segments, 1):
        text = segment.get('text', '').strip()
        if not text:
            raise SystemExit(f'segment {index} has empty text')
        start = float(segment.get('start', 0))
        if start < 0 or start >= duration or (generated and start <= generated[-1]['start']):
            raise SystemExit(f'Invalid start time for segment {index}')
        clip = segment.get('audio')
        if clip:
            identity = [text, hashlib.sha256(Path(clip).read_bytes()).hexdigest()]
        else:
            if not (ref_audio and ref_text and model and Path(model).exists()):
                raise SystemExit('Supply segment.audio or configure a local model, referenceAudio and referenceText')
            preset = 'custom'
            if not voice_hash:
                voice_hash = hashlib.sha256(Path(ref_audio).read_bytes()).hexdigest()
            identity = [preset, ref_text, text, str(model), voice_hash, plan.get('quantization')]
        key = hashlib.sha256(json.dumps(identity).encode()).hexdigest()[:16]
        stem = f'voice-{index:02d}-{key}'
        raw = work_dir / f'{stem}.wav'
        processed = work_dir / f'{stem}_48k.wav'

        if not (args.reuse and processed.exists()):
            if not clip:
                import sys
                env = dict(os.environ, HF_HUB_OFFLINE='1')
                quant = ['--q', str(plan['quantization'])] if plan.get('quantization') else []
                with tempfile.TemporaryDirectory() as scratch:
                    ref = Path(scratch)/'reference.wav'
                    run([ffmpeg, '-v', 'error', '-i', ref_audio, '-ar', '24000', '-ac', '1', str(ref)])
                    subprocess.run([sys.executable, '-m', 'f5_tts_mlx.generate', '--model', str(model), *quant,
                                    '--estimate-duration', 'true', '--text', text, '--ref-audio', str(ref),
                                    '--ref-text', ref_text, '--output', str(raw)], env=env, check=True)
            run([ffmpeg, '-v', 'error', '-y', '-i', clip or str(raw), '-af',
                 'highpass=f=80,loudnorm=I=-16:TP=-2:LRA=8', '-ac', '1', '-ar', '48000', str(processed)])
        if not processed.exists():
            raise SystemExit(f'Processed audio missing: {processed}')

        rate = speed
        if 'end' in segment:
            slot = float(segment['end']) - start
            if slot <= 0:
                raise SystemExit(f'Invalid end time for segment {index}')
            rate = probe_duration(processed, ffprobe) / slot
            if not 0.8 <= rate <= 1.25:
                raise SystemExit(f'Segment {index} needs {rate:.2f}x. Adjust text or timing and retry with --reuse.')
        sped = work_dir / f'{stem}-{rate:.5f}x.wav'
        if abs(rate - 1.0) < 0.001:
            source = processed
        else:
            run([ffmpeg, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(processed),
                 '-af', f'atempo={rate:.6f}', '-ar', '48000', str(sped)])
            source = sped

        segment_duration = probe_duration(source, ffprobe)
        generated.append({
            'index': index,
            'text': text,
            'start': start,
            'duration': segment_duration,
            'speed': rate,
            'end': start + segment_duration,
            'audio': str(source),
        })

    for current, following in zip(generated, generated[1:]):
        if current['end'] > following['start'] + 0.01:
            raise SystemExit(
                f"segment {current['index']} ends at {current['end']:.3f}s but segment "
                f"{following['index']} starts at {following['start']:.3f}s"
            )

    if generated[-1]['end'] > duration + 0.01:
        raise SystemExit('Last sentence exceeds video duration. Extend the plan or shorten narration.')
    fade_out = min(fade_out, max(0, duration - generated[-1]['end']))
    inputs = []
    filters = []
    labels = []
    for item in generated:
        inputs.extend(['-i', item['audio']])
        input_index = len(inputs) // 2 - 1
        delay_ms = round(item['start'] * 1000)
        label = f'a{input_index}'
        filters.append(f'[{input_index}:a]adelay={delay_ms}:all=1[{label}]')
        labels.append(f'[{label}]')
    fade_start = max(0, duration - fade_out)
    filters.append(
        ''.join(labels) +
        f'amix=inputs={len(labels)}:duration=longest:normalize=0,'
        f'volume={volume:.6f},alimiter=limit=0.95,'
        f'afade=t=out:st={fade_start:.6f}:d={max(fade_out,0.001):.6f},'
        f'aresample=48000,pan=stereo|c0=c0|c1=c0,apad=whole_dur={duration:.6f}[aout]'
    )

    run([
        ffmpeg, '-n', '-hide_banner', '-loglevel', 'error', *inputs,
        '-filter_complex', ';'.join(filters), '-map', '[aout]',
        '-t', f'{duration:.6f}', '-c:a', 'aac', '-b:a', '192k', str(output),
    ])

    timeline = {
        'output': output.name,
        'duration': probe_duration(output, ffprobe),
        'speed': speed,
        'voice': preset,
        'segments': [{k:v for k,v in row.items() if k != 'audio'} for row in generated],
    }
    timeline_path = output.with_suffix('.timeline.json')
    timeline_path.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({
        'output': output.name,
        'timeline': str(timeline_path),
        'duration': timeline['duration'],
        'segments': len(generated),
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
