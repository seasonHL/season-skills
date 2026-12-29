"""Find pulse candidates, then export an editor-confirmed constant-tempo grid."""
import argparse, csv, math, subprocess
from pathlib import Path
import numpy as np

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('audio',type=Path)
p.add_argument('--start',type=float,default=0)
p.add_argument('--duration',type=float)
p.add_argument('--fps',type=float,default=30)
p.add_argument('--bpm',type=float)
p.add_argument('--anchor',type=float,help='Known downbeat in SOURCE seconds')
p.add_argument('--meter',type=int,default=4,help='Pulses per bar')
p.add_argument('--out',type=Path,required=True)
p.add_argument('--full',action='store_true',help='Also measure spectrum, loudness and similarity')
p.add_argument('--plan',type=Path,help='Listen notes and shot choices in JSON, implies --full')
a=p.parse_args()
if any(not math.isfinite(n) for n in (a.start,a.fps,a.bpm,a.anchor,a.duration) if n is not None):
    p.error('Nonfinite argument')
if a.out.exists() and any(a.out.iterdir()): p.error('Choose a fresh output directory')
if not a.audio.is_file() or a.start<0 or a.fps<=0 or a.meter<1 or (a.duration is not None and a.duration<=0):
    p.error('Check input, start, duration, fps and meter')
if (a.bpm is None)!=(a.anchor is None) or (a.bpm is not None and a.bpm<=0):
    p.error('Supply positive --bpm together with --anchor')
cmd=['ffmpeg','-v','error','-i',str(a.audio.resolve()),'-ss',str(a.start)]
if a.duration: cmd+=['-t',str(a.duration)]
x=np.frombuffer(subprocess.check_output(cmd+['-ac','1','-ar','12000','-f','f32le','-']),np.float32)
duration=len(x)/12000
if duration<1: p.error('Need at least one second of audio')
print(f'Decoded {duration:.4f}s starting at {a.start}s')
if a.duration and duration<a.duration-.01: p.error('Requested clip exceeds source')
frames=np.lib.stride_tricks.sliding_window_view(x,512)[::60]
flux=[]
for i in range(0,len(frames)-1,2000):
    spec=np.log1p(abs(np.fft.rfft(frames[i:i+2001]*np.hanning(512))))
    flux.extend(np.maximum(0,np.diff(spec,axis=0)).sum(axis=1))
v=np.asarray(flux)
threshold=v.mean()+v.std()*.65
z=v-v.mean()
candidates=[]
if duration>=5 and z.std()>1e-6:
    r=np.fft.irfft(abs(np.fft.rfft(z,2*len(z)))**2)
    lags=sorted((i for i in range(60,241) if r[i-1]<r[i]>=r[i+1] and r[i]>0),key=lambda i:-r[i])
    candidates=[(round(12000/i,1),round(float(r[i]/r[0]),3)) for i in lags[:6]]
    print('Pulse candidates (BPM, relative autocorrelation)',candidates)
else: print('Insufficient rhythmic evidence')
a.out.mkdir(parents=True,exist_ok=True)
with (a.out/'onsets.csv').open('x', encoding='utf-8', newline='') as file:
    w=csv.writer(file)
    w.writerow(['source_s','clip_s','frame','flux'])
    for i in range(1,len(v)-1):
        if v[i-1]<v[i]>=v[i+1] and v[i]>threshold:
            t=(i*60+286)/12000
            w.writerow([round(t+a.start,5),round(t,5),min(math.ceil(duration*a.fps)-1,round(t*a.fps)),round(v[i],3)])
if a.bpm:
    with (a.out/'beats.csv').open('x', encoding='utf-8', newline='') as file:
        w=csv.writer(file)
        w.writerow(['source_s','clip_s','frame','bar_relative_to_anchor','beat'])
        step=60/a.bpm
        i=math.ceil((a.start-a.anchor)/step-1e-9)
        while True:
            t=a.anchor+i*step-a.start
            if t>=duration-1e-9: break
            w.writerow([round(t+a.start,6),round(t,6),min(math.ceil(duration*a.fps)-1,round(t*a.fps)),i//a.meter,i%a.meter+1])
            i+=1

if a.full or a.plan:
    from analysis_report import report
    report(a,cmd,duration,candidates)
