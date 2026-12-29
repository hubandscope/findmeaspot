import json,urllib.request,urllib.parse,urllib.error,time,os
out=os.path.expanduser('~/work/ph/c.json');R=json.load(open(out)) if os.path.exists(out) else {}
Q=['"caravan park"','"caravan site"','campsite','"holiday park"','"camp site"','"camping site"','"touring park"','"caravan club"','"camping and caravanning"','"caravan and camping"','campervan motorhome']
def get(p):
    for i in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode({**p,'maxlag':5}),headers={'User-Agent':'campsite-finder-data/1.0 (python-urllib)'}),timeout=60))
        except urllib.error.HTTPError as e: w=int(e.headers.get('Retry-After') or 60);print('http',e.code,'wait',w,flush=True);time.sleep(max(w,30))
        except Exception as e: print(e,flush=True);time.sleep(30)
    raise SystemExit('gave up')
if __name__=='__main__':
    time.sleep(60)
    for q in Q:
        p=dict(action='query',format='json',formatversion=2,generator='search',gsrsearch=f'intitle:{q} filetype:bitmap',gsrnamespace=6,gsrlimit=50,prop='coordinates',colimit=50)
        c={};n=0
        for _ in range(60):
            d=get({**p,**c})
            for x in d.get('query',{}).get('pages',[]):
                if x.get('coordinates'): R[x['title']]=dict(la=x['coordinates'][0]['lat'],lo=x['coordinates'][0]['lon']);n+=1
            c=d.get('continue');json.dump(R,open(out,'w'))
            if not c: break
            time.sleep(5)
        print(q,n,len(R),flush=True);time.sleep(5)
    print('PHDONE')
