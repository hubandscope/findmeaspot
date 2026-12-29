const p=require('playwright-core'),fs=require('fs'),H=process.env.HOME,N=H+'/work/npm/node_modules/leaflet/dist/';
const run=async n=>{const b=await p[n].launch(n=='chromium'?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{});
 for(const [vn,vp] of [['wide',{width:1280,height:850}],['phone',{width:375,height:780}]]){
 const c=await b.newContext({viewport:vp}),g=await c.newPage(),err=[];g.on('pageerror',e=>err.push(e.message));
 await g.route('**/*',r=>{const u=r.request().url();if(u.includes('leaflet.min.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(N+'leaflet.js')});if(u.includes('leaflet.min.css'))return r.fulfill({contentType:'text/css',body:fs.readFileSync(N+'leaflet.css')});return u.startsWith('http://localhost')?r.continue():r.abort()});
 await g.goto('http://localhost:8123/index.html');await g.waitForSelector('.card');
 await g.fill('#q','Matlock');await g.press('#q','Enter');await g.waitForTimeout(600);const cnt=await g.textContent('#count');
 await g.screenshot({path:`${H}/work/${n}-${vn}.png`});
 if(vn=='phone'){await g.click('#toggle');await g.waitForTimeout(300)}
 const pins=await g.locator('.pinm').count();
 await g.evaluate(()=>location.hash='site-ex-2');await g.waitForSelector('#book .grid');for(let i=0;i<4;i++)await g.click('#nm');
 const ds=await g.$$eval('.grid button:not(:disabled)',x=>x.map(e=>e.id));await g.click('#'+ds[0]);await g.click('#'+ds[1]);await g.click('#confirm');await g.waitForSelector('.trip');
 await g.reload();await g.waitForSelector('.trip');
 const o=await g.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 console.log(n,b.version(),vn,'|',cnt,'| pins',pins,'| booking kept after reload | overflow',o,'| errors',err);await c.close()}await b.close()};
Promise.all(['chromium','firefox','webkit'].map(n=>run(n).catch(e=>console.log(n,'FAIL',e.message.slice(0,500)))));
