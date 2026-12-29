"""Supplement the 5 ms onset pass with stereo energy spectra and human cues."""
import csv, json, math, subprocess
from pathlib import Path
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
BANDS=[20,60,250,500,2000,4000,8000,16000]
N=8192
SR=48000
F=np.fft.rfftfreq(N,1/SR)
edges=700*np.expm1(np.linspace(np.log1p(30/700),np.log1p(16000/700),42))
lo,mid,hi=[v[:,None] for v in (edges[:-2],edges[1:-1],edges[2:])]
mel=np.maximum(0,np.minimum((F-lo)/(mid-lo),(hi-F)/(hi-mid)))
dct=np.cos(np.pi/40*np.outer(np.arange(1,14),np.arange(40)+.5))
notes=(F>=65)&(F<4200)
pc=np.rint(69+12*np.log2(F[notes]/440)).astype(int)%12

def features(x):
    pad=x if len(x)>=N else np.pad(x,((0,N-len(x)),(0,0)))
    frames=np.lib.stride_tricks.sliding_window_view(pad,N,axis=0)[::1200]
    power=(abs(np.fft.rfft(frames*np.hanning(N)))**2).mean(axis=1)
    m=power.mean(axis=0)
    mag=np.sqrt(m)
    bands=[m[(F>=l)&(F<h)].sum() for l,h in zip(BANDS,BANDS[1:])]
    chroma=np.bincount(pc,m[notes],minlength=12)
    chroma/=max(chroma.sum(),1e-15)
    mfcc=np.einsum('ij,j->i',dct,np.log(np.maximum(np.einsum('ik,jk->ij',power,mel),1e-10)).mean(axis=0))
    return np.r_[20*np.log10(max(np.sqrt(np.mean(x*x)),1e-6)),
                 20*np.log10(max(abs(x).max(),1e-6)),
                 np.sum(mag*F)/max(mag.sum(),1e-12),np.array(bands)/max(sum(bands),1e-15),
                 chroma,mfcc]

def report(a,cmd,duration,candidates):
    raw=subprocess.check_output(cmd+['-ac','2','-ar',str(SR),'-f','f32le','-'])
    x=np.frombuffer(raw,np.float32).reshape(-1,2)
    loud=subprocess.run(['ffmpeg','-v','info','-ac','2','-ar',str(SR),'-f','f32le','-i','-',
                         '-af','loudnorm=print_format=json','-f','null','-'],input=raw,
                        stderr=subprocess.PIPE,check=True).stderr.decode()
    l=json.JSONDecoder().raw_decode(loud[loud.rindex('{'):])[0]
    rows=np.array([features(x[i:i+SR]) for i in range(0,len(x),SR)])
    on=list(csv.DictReader((a.out/'onsets.csv').open()))
    counts=np.bincount([int(float(r['clip_s'])) for r in on],minlength=len(rows))
    with (a.out/'features.csv').open('x', encoding='utf-8', newline='') as f:
        w=csv.writer(f)
        w.writerow(['clip_s','source_s','onsets','rms_dbfs','peak_dbfs','centroid_hz']+
            [f'band_{i}_{j}' for i,j in zip(BANDS,BANDS[1:])]+
            ['pc_'+i for i in 'C C# D D# E F F# G G# A A# B'.split()]+[f'mfcc{i}' for i in range(1,14)])
        for i,row in enumerate(rows): w.writerow([i,a.start+i,counts[i],*row.round(6)])
    # Cosine similarity of four-second averages of normalized pitch and band energy.
    groups=np.array([rows[i:i+4,3:22].mean(axis=0) for i in range(0,len(rows),4)])
    groups/=np.maximum(np.linalg.norm(groups,axis=1,keepdims=True),1e-10)
    np.savetxt(a.out/'similarity.csv',np.einsum('ik,jk->ij',groups,groups),fmt='%.5f',delimiter=',')
    meta=dict(start=a.start,duration=duration,fps=a.fps,bpm=a.bpm,anchor=a.anchor,meter=a.meter,
              candidates=candidates,lufs=l['input_i'],lra=l['input_lra'],true_peak=l['input_tp'])
    (a.out/'analysis.json').write_text(json.dumps(meta,indent=2))
    lines=['# 试听与分镜依据','',f'原曲 {a.start:.3f}–{a.start+duration:.3f} 秒 · {a.fps:g} fps',
           f"\n整段 {l['input_i']} LUFS · LRA {l['input_lra']} LU · 真峰值 {l['input_tp']} dBTP",
           '\n速度候选（BPM / 相对自相关） '+'、'.join(f'{b} / {v}' for b,v in candidates or [])]
    if a.bpm: lines.append(f'\n人工指定 {a.bpm:g} BPM，每小节 {a.meter} 拍，锚点原曲 {a.anchor:g} 秒。')
    lines+=['','## 四秒观察窗','窗口按片内时间等分，不能直接当作乐句。低频占比取 20–250 Hz。','',
            '|片内秒|平均 RMS dBFS|平均频谱重心 Hz|平均低频占比|起音候选数|','|---|---|---|---|---|']
    for i in range(0,len(rows),4):
        m=rows[i:i+4].mean(axis=0)
        lines.append(f'|{i}–{min(duration,i+4):g}|{m[0]:.1f}|{m[2]:.0f}|{sum(m[3:5]):.1%}|{sum(counts[i:i+4])}|')
    if a.plan:
        storyboard(lines,a,rows,duration)
    (a.out/'report.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')

def storyboard(lines,a,rows,duration):
    plan=json.loads(a.plan.read_text(encoding='utf-8'))
    if abs(plan['source_start']-a.start)>.001 or abs(plan['duration']-duration)>.01:
        raise ValueError('Review cues for this source interval')
    lib={}
    for file in ('palette','camera','transitions','motion','tools'):
        for row in (ROOT/'references'/f'{file}.md').read_text(encoding='utf-8').splitlines():
            if row.startswith('|') and row[1:4].isascii() and row[2:4].isdigit():
                key,name,*rest=row.strip('|').split('|')
                lib[key]=name+' · '+' / '.join(rest)
    lines+=['','## '+plan['title'],plan['idea'],'','以下听感、落点与设计由创作者选定。实测值取落点所在的一秒。','']
    prev=-1
    for t,heard,feel,action,ids in plan['shots']:
        if not prev<t<duration or t<0: raise ValueError('Check shot order and bounds')
        prev=t
        frame=min(math.ceil(duration*a.fps)-1,round(t*a.fps))
        row=rows[int(t)]
        lines += [f'### {t:.3f} 秒 · 第 {frame} 帧 · 原曲 {a.start+t:.3f} 秒',
                  f'RMS {row[0]:.1f} dBFS，频谱重心 {row[2]:.0f} Hz。{heard} → {feel}。', '',action,'']
        for key in ids.split(): lines.append(f'- {key} {lib[key]}')
        lines.append('')
