const p=require('playwright-core'),fs=require('fs'),H=process.env.HOME,N=H+'/work/npm/node_modules/leaflet/dist/';
const run=async n=>{let api=0;const b=await p[n].launch(n=='chromium'?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{});
 for(const [vn,vp] of [['wide',{width:1280,height:850}],['phone',{width:375,height:780}]]){
 const c=await b.newContext({viewport:vp}),g=await c.newPage(),err=[];g.on('pageerror',e=>err.push(e.message));
 await g.route('**/*',r=>{const u=r.request().url();if(u.includes('leaflet.min.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(N+'leaflet.js')});if(u.includes('leaflet.min.css'))return r.fulfill({contentType:'text/css',body:fs.readFileSync(N+'leaflet.css')});const [cla,clo]=(new URL(u).searchParams.get('ggscoord')||'0|0').split('|').map(Number);if(u.includes('w/api.php'))return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(++api%5==0?{error:{code:'busy'}}:{query:{pages:[{title:'File:Broken sign - geograph.org.uk - 1.jpg',coordinates:[{lat:cla+.004,lon:clo}],imageinfo:[{mime:'image/jpeg',width:640,height:480,descriptionurl:'https://commons.wikimedia.org/wiki/File:Bad.jpg',extmetadata:{Artist:{value:'X'},LicenseShortName:{value:'CC BY-SA 2.0'}}}]},{title:'File:Valley <b>view - geograph.org.uk - 2.jpg',coordinates:[{lat:cla+.004,lon:clo}],imageinfo:[{mime:'image/jpeg',width:640,height:480,descriptionurl:'https://commons.wikimedia.org/wiki/File:Good.jpg',extmetadata:{Artist:{value:'<a href=x>Ann</a>'},LicenseShortName:{value:'CC BY-SA 2.0'}}}]}]}})});if(u.includes('openstreetmap.org')||u.includes('wikimedia'))return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPpfDwAD1AHEPzqVVwAAAABJRU5ErkJggg==','base64')});return (u.startsWith('http://localhost')||u.startsWith('blob:'))?r.continue():r.abort()});
 g.setDefaultTimeout(12000);await g.goto('http://localhost:8124/index.html');await g.waitForSelector('.card');
 await g.fill('#q','Matlock');await g.press('#q','Enter');await g.waitForTimeout(600);const cnt=await g.textContent('#count');
 await g.screenshot({path:`${H}/work/${n}-${vn}.png`});
 if(vn=='phone'){await g.click('#toggle');await g.waitForTimeout(300)}
 const pins=await g.locator('.pinm').count();

 await g.waitForTimeout(1500);const nb=await g.locator('.nb').count();
 const T=async(l,c)=>{if(!c){bad.push(l)}},bad=[];
 T('nearby photos on cards '+nb,vn=='phone'||nb>=3);T('no trips link',!await g.isVisible('#tripslink'));T('no examples',!(await g.evaluate(()=>document.body.innerText)).match(/Example|booking fee|Trial/));
 await g.evaluate(()=>location.hash='trips');await g.waitForTimeout(200);T('trips redirects',await g.isVisible('#v-explore'));
 await g.evaluate(()=>location.hash='site-a1');await g.waitForSelector('#book');await g.waitForSelector('#nearfig .tag');T('near credit',(await g.textContent('#nearfig')).match(/not the site itself: Valley <b>view.*Photo by Ann/));T('contact box',(await g.textContent('#book')).includes('Contact the site'));
 await g.screenshot({path:`${H}/work/${n}-${vn}-site.png`});
 await g.evaluate(()=>location.hash='owners');await g.waitForSelector('#v-owners h1');const soon=(await g.textContent('#v-owners')).includes('opens soon');T('soon',soon);
 await g.evaluate(()=>{CONFIG.ownerForm={url:'http://localhost:8124/__post',note:'Test note'};location.hash='owners-a1'});await g.waitForSelector('#send');
 T('prefill',await g.inputValue('#w-site')=='Lees Meadow Farm'&&await g.isChecked('[value="Dogs welcome"]'));
 await g.click('#send');T('needs postcode',(await g.textContent('#formmsg')).includes('postcode'));
 await g.fill('#w-postcode','de44lt');await g.fill('#w-name','Test Owner');await g.fill('#w-email','nope');await g.click('#send');T('bad email',(await g.textContent('#formmsg')).includes('email address'));
 await g.fill('#w-email','a@example.com');await g.click('#send');T('needs tick',(await g.textContent('#formmsg')).includes('Tick'));
 await g.check('#w-ok');
 const png=fs.readFileSync(H+'/work/c.png');await g.setInputFiles('#w-photos',[1,2,3,4,5,6].map(i=>({name:i+'.png',mimeType:'image/png',buffer:i==2?Buffer.from('junk'):png})));
 await g.waitForSelector('#thumbs img');const pm=await g.textContent('#photomsg');T('photo msg '+pm,pm.includes('1 file could not'));T('5 thumbs',await g.locator('#thumbs img').count()==5);
 await g.click('[data-drop="0"]');T('4 thumbs',await g.locator('#thumbs img').count()==4);
 await g.evaluate(()=>scrollTo(0,0));await g.screenshot({path:`${H}/work/${n}-${vn}-form.png`,fullPage:true});
 let hit=0,body='';await g.route('**/__post',r=>{hit++;body=(r.request().postDataBuffer()||Buffer.from('')).toString('latin1');return hit==1?r.fulfill({status:500,body:'{}'}):r.fulfill({contentType:'application/json',body:'{"success":"true"}'})});
 await g.click('#send');await g.waitForFunction(()=>document.querySelector('#formmsg')?.textContent.includes('not sent'));T('kept text',await g.inputValue('#w-name')=='Test Owner');
 await g.click('#send');await g.waitForFunction(()=>document.querySelector('#v-owners').textContent.includes('Thank you'));
 T('4 photos sent '+body.length,body.length==0||(body.match(/filename="photo-/g)||[]).length==4&&body.includes('DE44LT'));
 console.log(n,vn,'body',body.length,'failed checks',bad);
 const o=await g.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 console.log(n,b.version(),vn,'|',cnt,'| pins',pins,'|  overflow',o,'| errors',err);await c.close()}await b.close()};
Promise.all(['chromium','firefox','webkit'].map(n=>run(n).catch(e=>console.log(n,'FAIL',e.message.slice(0,500)))));
