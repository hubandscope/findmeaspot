import json,os,math,re,time,sys
sys.path.insert(0,os.path.expanduser('~/work'))
from commons import get
import html,urllib.request
H=os.path.expanduser('~/');C=json.load(open(H+'work/ph/c.json'));S=json.load(open(H+'fma/data/sites.json'))
def mi(a,b,c,d): return 69*math.hypot(a-c,(b-d)*math.cos(math.radians(a)))
STOP=set('the and caravan caravans park site camping campsite camp holiday touring farm geograph org uk of at near in from to club certificated location a'.split())
tok=lambda s:set(re.findall(r'[a-z]{3,}',s.lower()))-STOP
KEY=re.compile(r'caravan|camp|holiday park|touring',re.I);BAD=re.compile(r'former|disused|derelict|closed|empty|demolish|map|sign\b|entrance to field|storage|abandoned|static|\b1[89]\d\d\b|road|path|towards|junction|gate\b|pop up|stile',re.I)
from collections import defaultdict
G=defaultdict(list)
for t,p in C.items():
    if KEY.search(t) and not BAD.search(t):G[round(p['la'],1),round(p['lo'],1)].append((t,p))
M={}
for s in S:
    best=None
    for i in(-1,0,1):
        for j in(-1,0,1):
            for t,p in G.get((round(round(s['lat'],1)+i*.1,1),round(round(s['lon'],1)+j*.1,1)),()):
                d=mi(s['lat'],s['lon'],p['la'],p['lo']);n=len(tok(s['name'])&tok(t))
                if n and d<.7:
                    sc=(n/len(tok(s['name'])|tok(t)),-d)
                    if best is None or sc>best[0]:best=(sc,t)
    if best:M[s['id']]=best
# one photo belongs to one site: the closest name, then the shortest distance
T={}
for k,(sc,t) in M.items():
    if t not in T or sc>T[t][0]:T[t]=(sc,k)
M={k:t for t,(sc,k) in T.items()}
print(len(C),'photos,',len(M),'sites matched,',len(set(M.values())),'files')
json.dump(M,open(H+'work/ph/pairs.json','w'))
for k,t in list(M.items())[:25]:print(next(s['name'] for s in S if s['id']==k),'<-',t)
