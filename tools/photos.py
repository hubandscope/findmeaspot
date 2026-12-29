import urllib.parse,json,os,re,html,time,sys,urllib.request,urllib.error,hashlib
sys.path.insert(0,os.path.expanduser('~/work'))
from commons import get
H=os.path.expanduser('~/');M=json.load(open(H+'work/ph/pairs.json'));IF=H+'work/ph/info.json'
I=json.load(open(IF)) if os.path.exists(IF) else {}
T=[t for t in sorted(set(M.values())) if t not in I]
strip=lambda s:html.unescape(re.sub(r'<[^>]+>','',s or '')).strip()
for i in range(0,len(T),40):
    d=get(dict(action='query',format='json',formatversion=2,titles='|'.join(T[i:i+40]),prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=640,iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl'))
    for x in d['query']['pages']:
        if x.get('imageinfo'):
            n=x['imageinfo'][0];m=n.get('extmetadata',{});I[x['title']]=dict(thumb=n.get('thumburl') or n['url'],page=n['descriptionurl'],by=strip(m.get('Artist',{}).get('value')),lic=strip(m.get('LicenseShortName',{}).get('value')),licUrl=m.get('LicenseUrl',{}).get('value',''))
    json.dump(I,open(IF,'w'));time.sleep(5)
os.makedirs(H+'fma/photos',exist_ok=True);out={}
from PIL import Image
import io
for sid,t in M.items():
    n=I.get(t)
    if not n or not n['by'] or not re.match(r'CC|Public domain',n['lic']) :continue
    f='photos/'+hashlib.sha1(t.encode()).hexdigest()[:12]+'.jpg'
    nm=t[5:].replace(' ','_');h=hashlib.md5(nm.encode()).hexdigest()
    n['thumb']='https://upload.wikimedia.org/wikipedia/commons/%s/%s/%s'%(h[0],h[:2],urllib.parse.quote(nm))
    if not os.path.exists(H+'fma/'+f):
        for k in range(5):
            try:
                b=urllib.request.urlopen(urllib.request.Request(n['thumb'],headers={'User-Agent':'campsite-finder-data/1.0 (python-urllib)'}),timeout=30).read();break
            except urllib.error.HTTPError as e:
                print(e.code,e.headers.get("Retry-After"),flush=True);b=None;w=int(e.headers.get("Retry-After") or 30);w>120 and sys.exit("long pause asked");time.sleep(max(20,w))
        if not b or b[:2]!=b'\xff\xd8':continue
        im=Image.open(io.BytesIO(b)).convert('RGB');im.thumbnail((800,800));im.save(H+'fma/'+f,'JPEG',quality=78,optimize=True,progressive=True);time.sleep(1.5)
    title=re.sub(r'^File:| - geograph.*$|\.\w+$','',t)
    out[sid]=dict(file=f,title=title,by=n['by'],lic=n['lic'],licUrl=n['licUrl'] or 'https://creativecommons.org/publicdomain/mark/1.0/',page=n['page'])
    json.dump(out,open(H+'work/ph/match.json','w'))
print('PHOTOS',len(out))
