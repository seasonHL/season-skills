"""Measure transient candidates on a clip. Explicit tempo anchors are optional."""
import argparse
import array
import json
import math
from pathlib import Path
import statistics
import subprocess
import sys

def nearest(x):
    return math.floor(x + .5)

def measure(src, fps, start, count, bpm=None, anchor=0, meter=4):
    rate=12000
    hop=120
    p=subprocess.run(['ffmpeg','-nostdin','-v','error','-ss',str(start/fps),'-i',str(src),
                      '-t',str(count/fps),'-map','0:a:0','-ac','1','-ar',str(rate),'-f','s16le','-'],
                     stdout=subprocess.PIPE,check=True)
    data=array.array('h')
    data.frombytes(p.stdout)
    if sys.byteorder!='little':
        data.byteswap()
    if len(data)+rate*.005 < rate*count/fps:
        raise ValueError('音源不足以覆盖所选片段，请核对起始帧和片长')
    weights=[]
    prev=low=0.
    last=[0.,0.,0.]
    for i in range(0,len(data),hop):
        energy=[0.,0.,0.]
        for sample in data[i:i+hop]:
            x=sample/32768
            low+=.105*(x-low)
            energy[0]+=low*low
            energy[1]+=(x-low)**2
            energy[2]+=(x-prev)**2
            prev=x
        env=[math.log1p(180*math.sqrt(q/hop)) for q in energy]
        weights.append(sum(max(0,x-y) for x,y in zip(env,last)))
        last=env
    pts=[]
    for i,w in enumerate(weights):
        a=weights[max(i-23,0):i+24]
        m=statistics.median(a)
        mad=statistics.median(abs(x-m) for x in a)
        if w>max(.16,m+3*mad) and w==max(weights[max(0,i-3):i+4]):
            pts.append((w,i))
    mask=set()
    peaks=[]
    for w,i in sorted(pts,reverse=True):
        f=nearest(i*hop*fps/rate)
        if i in mask or f>=count:
            continue
        mask.update(range(i-11,i+12))
        peaks.append(dict(frame=f,seconds=round(i*hop/rate,4),strength=round(w,3)))
    peaks.sort(key=lambda x:x['frame'])
    grid=[]
    if bpm:
        period=60*fps/bpm
        for k in range(math.ceil(-anchor/period),math.ceil((count-anchor)/period)):
            f=nearest(anchor+k*period)
            if 0<=f<count:
                grid.append(dict(frame=f,beat=k%meter+1,bar=k//meter))
    return dict(fps=fps,startFrame=start,frames=count,bpm=bpm,anchorFrame=anchor,
                candidates=peaks,grid=grid)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description='检测瞬态。--anchor 为片内已确认强拍帧，--start 为源文件的开始帧')
    parser.add_argument('audio',type=Path)
    parser.add_argument('--fps',type=int,default=30)
    parser.add_argument('--frames',type=int,required=True)
    parser.add_argument('--start',type=int,default=0)
    parser.add_argument('--bpm',type=float)
    parser.add_argument('--anchor',type=int,default=0)
    parser.add_argument('--meter',type=int,default=4)
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    if min(args.frames,args.fps,args.meter)<1 or args.start<0 or not 0<=args.anchor<args.frames or (args.bpm is not None and not 0<args.bpm<=60*args.fps):
        parser.error('检查帧率、片长、拍号、速度与起点')
    result=measure(args.audio,args.fps,args.start,args.frames,args.bpm,args.anchor,args.meter)
    with args.out.open('x',encoding='utf8') as out:
        json.dump(result,out,indent=2,ensure_ascii=False)
        out.write('\n')
    print(len(result['candidates']),'个候选起音，',len(result['grid']),'个网格点。请试听后再选用。')
