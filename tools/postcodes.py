# Builds data/postcodes/<area>.json and data/outcodes.json.
# Great Britain: ONS Postcode Directory Feb 2026 (Open Government Licence), as packed in npm uk-address-lookup.
# Northern Ireland: districts only, averaged from OpenStreetMap addresses, because BT postcode data needs a separate commercial licence.
import gzip,json,os,re,collections,statistics as st
H=os.path.expanduser('~/');O=H+'fma/data/'
D='0123456789abcdefghijklmnopqrstuvwxyz';b36=lambda n:D[n//36]+D[n%36]
P=json.loads(gzip.open(H+'work/npm/node_modules/uk-address-lookup/data/uk-address.json.gz').read())['postcodes']
g=collections.defaultdict(list)
for p in P:
    o,i=p[0].split()
    if not o.startswith('BT') and 49<p[1]<61.5 and -9<p[2]<2.5:g[o].append((i,p[1],p[2]))
A=collections.defaultdict(dict);C={};bad=0
for o,L in g.items():
    my,mx=st.median(x[1] for x in L),st.median(x[2] for x in L);C[o]=[round(my,3),round(mx,3)]
    la,lo=round(my-.648,3),round(mx-.648,3);s=''
    for i,y,x in sorted(L):
        a,b=round((y-la)*1000),round((x-lo)*1000)
        if 0<=a<1296 and 0<=b<1296:s+=i+b36(a)+b36(b)
        else:bad+=1
    A[re.match('[A-Z]+',o)[0]][o]=[la,lo,s]
bt=collections.defaultdict(list)
if os.path.exists(H+'work/osm/bt.csv'):
    for l in open(H+'work/osm/bt.csv'):
        r=l.rstrip('\n').split('\t');m=re.match(r'(BT\d{1,2}) ?\d[A-Z]{2}$',r[2].strip().upper()) if len(r)>2 else None
        if m and r[0]:bt[m[1]].append((float(r[0]),float(r[1])))
for o,L in bt.items():
    if len(L)>2:C[o]=[round(st.median(x[0] for x in L),3),round(st.median(x[1] for x in L),3)]
os.makedirs(O+'postcodes',exist_ok=True)
for a,v in A.items():open(O+f'postcodes/{a}.json','w').write('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(x,separators=(',',':')) for k,x in sorted(v.items()))+'\n}\n')
json.dump(dict(sorted(C.items())),open(O+'outcodes.json','w'),separators=(',',':'))
print(len(P),'postcodes',len(A),'areas',len(C),'districts',sum(k.startswith('BT') for k in C),'NI; too far from district:',bad)
