"""Inspect flat picture-based Morph slides. Outputs layout and fade timings to stdout."""
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import sys,json,hashlib,posixpath
def read(path):
 with ZipFile(path) as z:
  def xml(p):return ET.fromstring(z.read(p))
  def rel(p):
   folder,name=posixpath.split(p)
   return {x.get('Id'):posixpath.normpath(posixpath.join(folder,x.get('Target'))).lstrip('/') for x in xml(folder+'/_rels/'+name+'.rels') if x.get('TargetMode')!='External'}
  def attr(x,k):return x.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'+k)
  p='ppt/presentation.xml';root=xml(p);order=rel(p);size=root.find('{*}sldSz');scale=1280/int(size.get('cx'))
  pages=[];prev={}
  for slide in root.findall('./{*}sldIdLst/{*}sldId'):
   key=order[attr(slide,'id')];r=rel(key);s=xml(key)
   dur=next((int(v)/1000 for tr in s.findall('.//{*}transition') for k,v in tr.items() if k.endswith('}dur')),None)
   fades={}
   for b in s.findall('.//{*}cTn[@presetClass="entr"]'):
    a=b.find('.//{*}animEffect[@filter="fade"]')
    if a is None:continue
    delay=b.find('./{*}stCondLst/{*}cond')
    if delay is not None and delay.get('delay','').isdigit():
     fades[a.find('.//{*}spTgt').get('spid')]=[int(delay.get('delay'))/1000,int(a.find('.//{*}cTn').get('dur'))/1000]
   page=dict(morph=s.find('.//{*}morph') is not None,duration=dur,models=len(s.findall('.//{*}model3d')),pictures=[],text=[],warnings=[])
   names={}
   for x in s.findall('.//{*}pic')+s.findall('.//{*}sp'):
    nv=x.find('.//{*}cNvPr');t=x.find('./{*}spPr/{*}xfrm')
    if t is None:continue
    n=nv.get('name');o=t.find('{*}off');e=t.find('{*}ext')
    box=[round(int(v)*scale,3) for v in [o.get('x'),o.get('y'),e.get('cx'),e.get('cy')]]
    if x.tag.endswith('}pic'):
     f=r.get(attr(x.find('.//{*}blip'),'embed'))
     if not f:continue
     digest=hashlib.sha256(z.read(f)).hexdigest()
     if n in names:page['warnings'].append('duplicate '+n)
     names[n]=digest
     page['pictures'].append(dict(name=n,box=box,file=f))
    else:
     page['text'].append(dict(name=n,box=box,value=''.join(x.itertext()).strip(),fade=fades.get(nv.get('id'))))
   if page['morph']:
    for n in set(prev)|set(names):
     if n.startswith('!!') and prev.get(n)!=names.get(n):page['warnings'].append('check match '+n)
   prev=names;pages.append(page)
  return dict(height=round(int(size.get('cy'))*scale),pages=pages,media=[n for n in z.namelist() if n.lower().endswith(('.gif','.mp4','.mov','.webm'))])
if __name__=='__main__':print(json.dumps(read(sys.argv[1]),ensure_ascii=False))
