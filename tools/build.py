import json,os,math,re,csv,collections
H=os.path.expanduser('~/');W=H+'work/osm/';OUT=H+'fma/data/'
def mi(a,b,c,d):
    r=math.pi/180;x=math.sin((c-a)*r/2)**2+math.cos(a*r)*math.cos(c*r)*math.sin((d-b)*r/2)**2
    return 7918*math.asin(math.sqrt(x))
def rows(f): return csv.reader(open(W+f,encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE)
county={}
for f in('county.csv','county2.csv'):
    if os.path.exists(W+f) and '<?xml' not in open(W+f,encoding='utf8').read(60):
        for r in rows(f):
            if r[0]=='node' and len(r)>3: county[r[1]]=r[3]
clean=lambda c:{'Sir Gaerfyrddin':'Carmarthenshire','Ynys Môn':'Anglesey','City of Bristol':'Bristol'}.get(c) or re.sub(r'^(County Borough of|City and County of|City of) |( County Borough| Council Area)$','',c or '')
def inside(a,b,g):
    r=False
    for (y1,x1),(y2,x2) in zip(g,g[1:]+g[:1]):
        if (y1>a)!=(y2>a) and b<(x2-x1)*(a-y1)/(y2-y1)+x1:r=not r
    return r
LAND=collections.defaultdict(list)
for f in json.load(open(OUT+'land.json'))['features']:
    for p in f['geometry']['coordinates']:
        g=[(y,x) for x,y in p[0]];LAND[f['properties']['name']=='United Kingdom'].append((min(y for y,x in g),max(y for y,x in g),min(x for y,x in g),max(x for y,x in g),g))
hit=lambda uk,a,b:any(m[0]<=a<=m[1] and m[2]<=b<=m[3] and inside(a,b,m[4]) for m in LAND[uk])
def in_uk(a,b): return hit(True,a,b) or (not hit(False,a,b) and any(hit(True,a+i*.02,b+j*.03) for i in(-1,0,1) for j in(-1,0,1)))
def ok(f): return os.path.exists(W+f) and os.path.getsize(W+f)>2000
if not ok('places.csv'): places=json.load(open(H+'work/geonames.json'))
else: places=[[r[3],round(float(r[1]),4),round(float(r[2]),4),'ctvs'['city town village suburb'.split().index(r[4])],clean(county.get(r[0]))] for r in rows('places.csv') if r[0] in county or in_uk(float(r[1]),float(r[2]))]
if not ok('county2.csv'): places+=[p for p in json.load(open(H+'work/geonames.json')) if p[4] in('Scotland','Northern Ireland')]
G=.1
class Grid:
    def __init__(s,it,la,lo):
        s.g=collections.defaultdict(list)
        for x in it:s.g[int(la(x)//G),int(lo(x)//G)].append(x)
    def near(s,a,b,n=1): return [x for i in range(-n,n+1) for j in range(-n,n+1) for x in s.g.get((int(a//G)+i,int(b//G)+j),())]
PG=Grid([p for p in places if p[3]!='s'],lambda p:p[1],lambda p:p[2])
poi={};missing=[]
BOX=[(49.8,-6.5,51,-2.5),(49.8,-2.5,51,2),(51,-6,51.6,-1),(51,-1,51.6,2),(51.6,-6,52.7,-2.2),(51.6,-2.2,52.7,2),(52.7,-5,53.6,-2),(52.7,-2,53.6,2),(53.6,-3.5,54.8,1),(54,-8.3,55.4,-5.3),(54.8,-5.3,56.2,-1),(56.2,-8,61,0)]
for i in range(1,13):
    if not ok(f'poi{i}.csv'): missing.append(BOX[i-1]);continue
    for r in rows(f'poi{i}.csv'):
        if len(r)>8: poi[r[0],r[1]]=(float(r[2]),float(r[3]),r[4],r[5],r[6],r[7],r[8])
QG=Grid(poi.values(),lambda p:p[0],lambda p:p[1])
geo={(e['type'],e['id']):[(p['lat'],p['lon']) for p in e['geometry']] for e in json.load(open(W+'geom.json'))['elements'] if e.get('geometry')}
def inside(a,b,g):
    r=False
    for (y1,x1),(y2,x2) in zip(g,g[1:]+g[:1]):
        if (y1>a)!=(y2>a) and b<(x2-x1)*(a-y1)/(y2-y1)+x1:r=not r
    return r
SHOP={'supermarket','convenience','farm','bakery','general'};FOOD={'restaurant','cafe','fast_food'}
def nearby(a,b,near):
    L=[]
    for p in near:
        if not p[2] or p[6] in('private','no'):continue
        k='food' if p[3] in FOOD else 'pub' if p[3]=='pub' else 'fuel' if p[3]=='fuel' else 'shop' if p[4] in SHOP else None
        if k:
            d=mi(a,b,p[0],p[1])
            if d<=3:L.append((d,k,p[2]))
    L.sort();n=collections.Counter();nb=[];seen=set()
    for d,k,x in L:
        if n[k]<{'fuel':1,'food':3,'shop':3}.get(k,2) and (k,x) not in seen:n[k]+=1;seen.add((k,x));nb.append(dict(name=x,kind=k,mi=round(d,1)))
    return nb
yn=lambda v,no=('no',):None if v is None else v not in no
S=[];drop=collections.Counter()
for e in json.load(open(W+'sites.json'))['elements']:
    t=e['tags'];name=(t.get('name:en') or t.get('name') or '').strip()
    a,b=(e.get('lat'),e.get('lon')) if 'lat' in e else (e['center']['lat'],e['center']['lon'])
    why=('unnamed' if not name else 'private' if t.get('access') in('private','no') else 'no vehicles' if t.get('caravans')=='no' and t.get('motorhome') not in('yes','designated') else 'static only' if t.get('static_caravans')=='only' or t.get('caravans')=='Static' or t.get('permanent_camping')=='only' or t.get('residential') or re.search(r'mobile home|residential',name,re.I) else 'groups or scouts' if t.get('group_only')=='yes' or t.get('scout') in('yes','only') else 'wild' if t.get('backcountry')=='yes' or t.get('informal')=='yes' or t.get('impromptu')=='yes' else 'closed' if t.get('disused')=='yes' or t.get('abandoned')=='yes' else None)
    if why:drop[why]+=1;continue
    van=t.get('caravans') in('yes','only') or re.match(r'[1-9]',t.get('capacity:caravans',''))
    mh=t.get('motorhome') in('yes','designated')
    stop=t.get('caravan_site')=='motorhome_stopover'
    types=['motorhome'] if stop or (mh and not van and t.get('caravans')=='no') else ['motorhome','caravan'] if van or t['tourism']=='caravan_site' else ['motorhome'] if mh else None
    if types and t.get('motorhome')=='no': types=['caravan']
    f=dict(electric=yn(t.get('power_supply')),water=yn(t.get('drinking_water') or t.get('water_point')),waste=yn(t.get('sanitary_dump_station')),toilets=yn(t.get('toilets')),showers=yn(t.get('shower') or t.get('showers')),laundry=yn(t.get('washing_machine') or t.get('laundry')),wifi=(t['internet_access'] in('wlan','yes')) if 'internet_access' in t else None,pool=yn(t.get('swimming_pool')),dogs=yn(t.get('dog') or t.get('pets')),access={'yes':True,'designated':True,'no':False}.get(t.get('wheelchair')),bbq=yn(t.get('bbq')))
    if t.get('surface') in('asphalt','gravel','compacted','concrete','fine_gravel'):f['hard']=True
    if t.get('opening_hours') in('24/7','Jan-Dec','Jan 01-Dec 31') or t.get('seasonal')=='no':f['winter']=True
    near=QG.near(a,b)
    g=geo.get((e['type'],e['id']))
    if g:
        for p in near:
            if abs(p[0]-a)<.02 and p[6] not in('private','no') and inside(p[0],p[1],g):
                k={'shower':'showers','toilets':'toilets'}.get(p[3]) or ('food' if p[3] in FOOD|{'pub','bar'} else {'laundry':'laundry'}.get(p[4]) or ('shop' if p[4] in SHOP else {'swimming_pool':'pool','playground':'play'}.get(p[5])))
                if k:f[k]=True
    nb=nearby(a,b,near)
    pl=min(PG.near(a,b,2),key=lambda p:mi(a,b,p[1],p[2]),default=None)
    s=dict(id=e['type'][0]+str(e['id']),name=name,country='GB',lat=round(a,5),lon=round(b,5),fac={k:v for k,v in f.items() if v is not None},near=nb,source=f"https://www.openstreetmap.org/{e['type']}/{e['id']}")
    if pl:s['place']='Near '+pl[0];s['region']=pl[4]
    if any(m[0]-.05<=a<=m[2]+.05 and m[1]-.07<=b<=m[3]+.07 for m in missing):del s['near']
    if types:s['types']=types
    if t.get('maxlength','').replace('.','').isdigit():s['maxLength']=float(t['maxlength'])
    if t.get('opening_hours') and f.get('winter') is None:s['open']=t['opening_hours'].strip('"')
    if f.get('winter'):s['open']='all'
    raw=t.get('charge') or (t['fee'] if t.get('fee') not in(None,'yes','no') else None)
    if raw:
        m=re.fullmatch(r'(?:£|GBP ?)?(\d+(?:\.\d+)?) ?(?:GBP)?(?:/day|/night| per night)?(?: \(2 adults, camper.*)?',raw.strip())
        if m and 8<=float(m[1])<=90:s['price']=dict(cur='GBP',flat=float(m[1]))
        s['priceNote']=raw
    elif t.get('fee')=='no':s['priceNote']='marked as free, but check with the site'
    w=t.get('website') or t.get('contact:website') or t.get('url')
    if w:
        w=w.split(';')[0].strip();s['website']=w if w.startswith('http') else 'https://'+w
    ph=t.get('phone') or t.get('contact:phone') or t.get('mobile')
    if ph:s['phone']=ph.split(';')[0].strip()
    if t.get('description'):s['about']=t['description'][:400]
    S.append(s)
for x in json.load(open(OUT+'added.json')): # sites added by hand, not in OpenStreetMap
    a,b=x['lat'],x['lon'];x['near']=nearby(a,b,QG.near(a,b));pl=min(PG.near(a,b,2),key=lambda p:mi(a,b,p[1],p[2]));x['place']='Near '+pl[0];x['region']=pl[4];S.append(x)
# same site mapped twice: keep the fuller record
norm=lambda n:re.sub(r'[^a-z]|caravan|camping|campsite|park|site|touring|and','',n.lower())
S.sort(key=lambda s:-len(json.dumps(s)));keep=[];ix=collections.defaultdict(list)
for s in S:
    k=norm(s['name']) or s['name'].lower()
    if any(mi(s['lat'],s['lon'],o['lat'],o['lon'])<.5 for o in ix[k]):drop['duplicate']+=1;continue
    ix[k].append(s);keep.append(s)
S=sorted(keep,key=lambda s:s['id'])
P=H+'work/ph/match.json'
if os.path.exists(P):
    m=json.load(open(P))
    for s in S:
        if s['id'] in m:s['photo']=m[s['id']]
P=H+'work/ph/links.json' # photo pages to link to where the picture itself is not downloaded
if os.path.exists(P):
    m=json.load(open(P))
    for s in S:
        if s['id'] in m and 'photo' not in s:s['photoLink']=m[s['id']]
dump=lambda n,L:open(OUT+n,'w',encoding='utf8').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in L)+'\n]\n')
dump('sites.json',S);places.sort(key=lambda p:'ctvs'.index(p[3]));dump('places.json',places)
c=collections.Counter(k for s in S for k,v in s['fac'].items() if v)
print(len(S),'sites',dict(drop));print(len(places),'places; no county',sum(not p[4] for p in places));print(c)
for k in('website','phone','price','photo','types'):print(k,sum(k in s for s in S))
print('no nearby',sum(not s.get('near') for s in S),'missing tiles',len(missing),[p for p in places if p[0].startswith('Matlock')])
