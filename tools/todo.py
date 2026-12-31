import csv,os,re,json,math,glob,collections,shutil
H=os.path.expanduser('~/');O=H+'fma/data/visit/'
def mi(a,b,c,d): return 69*math.hypot(a-c,(b-d)*math.cos(math.radians(a)))
def kind(tour,hist,leis,nat,water,am,name):
    if tour in('zoo','aquarium'):return 'zoo'
    if tour=='theme_park':return 'fun'
    if leis=='water_park':return 'splash'
    if hist=='castle' or (hist and hist not in('memorial','building') and re.search(r' Castle$',name)):return 'castle'
    if tour=='museum':return 'museum'
    if water=='waterfall':return 'falls'
    if nat=='beach':return 'beach'
    if tour=='viewpoint':return 'view'
    if leis=='garden':return 'garden'
    if leis=='nature_reserve' or leis=='park':return 'nature'
    if leis in('bowling_alley','ice_rink','horse_riding'):return {'bowling_alley':'bowl','ice_rink':'ice','horse_riding':'ride'}[leis]
    if am in('theatre','cinema','boat_rental'):return {'theatre':'stage','cinema':'film','boat_rental':'boat'}[am]
    return 'sight' if tour=='attraction' else 'old' if hist else None
GENERIC=re.compile(r'^(view ?point|garden|gardens|beach|waterfall|castle|museum|nature reserve|community garden|memorial garden|sensory garden|play ?ground|information|picnic.*|bench|steps|no name|unnamed)$|allotment|school|disused|closed|car park|remembrance garden|garden of remembrance|community garden|toilets',re.I)
R=[];drop=collections.Counter()
for f in sorted(glob.glob(H+'work/osm/todo*.csv')):
    for r in csv.reader(open(f,encoding='utf8'),delimiter='\t',quoting=csv.QUOTE_NONE):
        if len(r)<19 or not r[2]:continue
        typ,i,la,lo,n,tour,hist,leis,nat,water,am,w1,w2,wd,acc,fee,mm,dis,gt=r[:19]
        n=re.sub(r'\s+',' ',n.replace('""','"')).strip(' "');k=kind(tour,hist,leis,nat,water,am,n)
        if not k or acc in('private','no','permit') or dis=='yes' or GENERIC.search(n) or len(n)<3 or len(n)>80:drop['filtered']+=1;continue
        w=(w1 or w2).split(';')[0].strip()
        if w and not w.startswith('http'):w='https://'+w
        if len(w)>160 or ' ' in w or '"' in w:w=''
        if k=='garden' and not(w or wd):drop['small garden']+=1;continue
        if k=='sight' and not(w or wd):drop['minor sight']+=1;continue
        R.append([n,round(float(la),4),round(float(lo),4),k,w,1 if wd else 0])
seen=collections.defaultdict(list);K=[]
for x in sorted({tuple(x) for x in R},key=lambda x:-(2*bool(x[4])+x[5])):
    q=re.sub(r'[^a-z0-9]|^the ','',x[0].lower())
    if any(mi(x[1],x[2],a,b)<1.5 for a,b in seen[q]):drop['duplicate']+=1;continue
    seen[q].append((x[1],x[2]));K.append(x)
shutil.rmtree(O,ignore_errors=True);os.makedirs(O);T=collections.defaultdict(list)
for x in sorted(K):T[math.floor(x[1]),math.floor(x[2])].append(list(x))
for (a,b),L in T.items():open(f'{O}{a}_{b}.json','w',encoding='utf8').write('['+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in L)+']')
json.dump(sorted(f'{a}_{b}' for a,b in T),open(O+'index.json','w'))
print(len(K),'places',len(T),'files',sum(os.path.getsize(O+f) for f in os.listdir(O))//1000,'KB',dict(drop));print(collections.Counter(x[3] for x in K))
S=json.load(open(H+'fma/data/sites.json'));bad=0
for s in S[::20]:
    if sum(mi(s['lat'],s['lon'],x[1],x[2])<15 for x in K)<3:bad+=1
print('of',len(S[::20]),'sample sites, fewer than 3 places within 15 miles:',bad)
