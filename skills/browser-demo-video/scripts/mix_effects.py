"""Mix quiet interface sounds at recorded event times and an optional music bed."""
import argparse, array, json, math, random, subprocess, tempfile, wave
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--timeline', required=True)
parser.add_argument('--audio', help='Optional narration track')
parser.add_argument('--music')
parser.add_argument('--output', required=True, help='48 kHz WAV')
args = parser.parse_args()
data = json.loads(Path(args.timeline).read_text(encoding='utf-8'))
rate = 48000
duration = float(data['end'])
track = array.array('f', [0]) * round(rate * duration)
rng = random.Random(23)
last = -1
for event in data['effects']:
    at = event['time']
    click = event['type'] == 'click'
    if not click and at - last < 0.055:
        continue
    last = at
    offset = round(at * rate)
    freq = 880 if click else rng.uniform(420, 740)
    for k in range(min(round(rate * .06), len(track)-offset)):
        t = k / rate
        track[offset+k] += (.095 if click else .035) * math.exp(-t*120) * (
            math.sin(2*math.pi*freq*t) + rng.uniform(-.65,.65))
with tempfile.TemporaryDirectory() as tmp:
    fx = Path(tmp)/'effects.wav'
    with wave.open(str(fx), 'wb') as stream:
        stream.setparams((1,2,rate,0,'NONE',''))
        stream.writeframes(array.array('h',(round(v*32767) for v in track)).tobytes())
    cmd = ['ffmpeg','-v','error','-n']
    cmd += ['-i',args.audio] if args.audio else ['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']
    cmd += ['-i',str(fx)]
    chain, inputs = '', '[0:a][1:a]'
    if args.music:
        cmd += ['-stream_loop','-1','-i',args.music]
        chain = f'[2:a]volume=0.10,afade=t=out:st={max(0,duration-1)}:d=1[bed];'
        inputs += '[bed]'
    chain += inputs + f'amix=inputs={3 if args.music else 2}:normalize=0:duration=longest,alimiter=limit=0.88:latency=1,apad=whole_dur={duration}[mix]'
    subprocess.run(cmd+['-filter_complex',chain,'-map','[mix]','-t',str(duration),'-ar','48000','-c:a','pcm_s24le',args.output],check=True)
