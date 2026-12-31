{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ''}</svg>`;
const money = (n, s, dp) => new Intl.NumberFormat(CONFIG.countries[s?.country || 'GB'].locale, { style: 'currency', currency: s?.price?.cur || 'GBP', minimumFractionDigits: dp ?? (n % 1 ? 2 : 0), maximumFractionDigits: dp ?? (n % 1 ? 2 : 0) }).format(n);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } };

// ---------- dates (local calendar days, held as yyyy-mm-dd) ----------
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) };
const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d) };
const nightsOf = (a, b) => { const r = []; for (let d = a; d < b; d = add(d, 1)) r.push(d); return r };
const nice = s => day(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// ---------- pricing and availability ----------
const season = m => [6, 7].includes(m) ? 'high' : [3, 4, 5, 8, 9].includes(m) ? 'mid' : 'low';
const isOpen = (s, m) => s.open === 'all' || !Array.isArray(s.open) || (m + 1 >= s.open[0] && m + 1 <= s.open[1]);
const average = s => {
  if (!s.price) return null;
  if (s.price.flat != null) return s.price.flat;
  const ms = [...Array(12).keys()].filter(m => isOpen(s, m));
  return Math.round(ms.reduce((t, m) => t + s.price[season(m)], 0) / ms.length);
};
const nightRate = (s, d) => s.price.flat ?? s.price[season(day(d).getMonth())];
let trips = load('fma-trips', []);
// Example availability. A connected site would supply this from its own booking system.
const left = (s, d) => {
  if (d < iso(new Date()) || !isOpen(s, day(d).getMonth())) return 0;
  let h = 7; for (const c of s.id + d) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  const wd = day(d).getDay(), busy = (season(day(d).getMonth()) === 'high' ? .55 : .3) + (wd === 5 || wd === 6 ? .35 : 0);
  const free = Math.max(0, Math.round(s.pitches * (1 - busy) * ((h % 100) / 80) - 1));
  return Math.max(0, free - trips.filter(t => t.site === s.id && t.from <= d && d < t.to).length);
};
const quote = (s, b) => {
  const n = nightsOf(b.from, b.to), pitch = n.reduce((t, d) => t + nightRate(s, d), 0);
  const hook = b.hook && s.price.hookup ? s.price.hookup * n.length : 0;
  return { n: n.length, pitch, hook, fee: CONFIG.bookingFee, total: pitch + hook + CONFIG.bookingFee };
};

// ---------- state ----------
let sites = [], places = [], shown = 30, map, layer, centre = null, current = null;
const f = Object.assign({ q: '', type: '', len: 0, sort: 'auto', fac: [] }, load('fma-filters2', {}));
let bk = { site: null, from: null, to: null, month: null, hook: true, guests: 2 };
const miles = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 7918 * Math.asin(Math.sqrt(x)) };
let area = null; // map view the list is limited to; null means the search decides
const low = t => t.toLowerCase().replace(/[’']/g, '').trim(), label = p => p[4] ? `${p[0]}, ${p[4]}` : p[0];
let byName = new Map();
const indexPlaces = () => { byName = new Map(); for (const p of places) for (const k of [low(p[0]), low(label(p))]) if (!byName.has(k)) byName.set(k, p) }; // places run city, town, village, suburb
const suggest = q => { q = low(q); if (q.length < 2) return []; const r = []; for (const p of places) if (low(label(p)).startsWith(q)) { r.push(p); if (r.length === 8) break } return r };
// ---------- postcodes (looked up in our own files, so nobody else sees what is typed) ----------
let outcodes = {}, postNote = ''; const areas = {};
async function findPostcode(q) {
  postNote = ''; const t = q.toUpperCase().replace(/[^A-Z0-9]/g, ''), full = t.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/), split = /\S\s+\d/.test(q.trim()), sector = (split || !outcodes[t]) && t.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]?)$/), m = full || sector;
  if (outcodes[t] && !sector) return [t, ...outcodes[t], 'p'];
  if (!m) return null;
  const [, out, inn] = m, area = out.match(/^[A-Z]+/)[0], home = outcodes[out];
  if (!home) { if (full) postNote = `We can't find the postcode ${out} ${inn}. Check it and try again.`; return null }
  if (area !== 'BT') {
    const file = await (areas[area] ??= get(`data/postcodes/${area}.json`, {})); if (!file[out]) delete areas[area];
    const [la, lo, codes] = file[out] || [0, 0, ''], hits = [];
    for (let i = 0; i < codes.length; i += 7) if (codes.startsWith(inn, i)) hits.push([la + parseInt(codes.slice(i + 3, i + 5), 36) / 1000, lo + parseInt(codes.slice(i + 5, i + 7), 36) / 1000]);
    if (hits.length) return [`${out} ${inn}`, hits.reduce((n, h) => n + h[0], 0) / hits.length, hits.reduce((n, h) => n + h[1], 0) / hits.length, 'p'];
    postNote = `We can't find ${out} ${inn}, so this shows the ${out} area.`;
  } else postNote = `Northern Ireland postcodes are matched by district, so this shows ${out}.`;
  return [out, ...home, 'p'];
}
let place = null;
function findPlace(q) {
  q = low(q); if (!q) return null; if (byName.has(q)) return byName.get(q);
  if (sites.some(s => low(s.name).includes(q))) return null;
  return suggest(q)[0] || (q.includes(',') ? findPlace(q.split(',')[0]) : null);
}
function matches() {
  const q = low(f.q);
  centre = place ? [place[1], place[2]] : null;
  let r = sites.filter(s => (!f.type || s.types?.includes(f.type)) && (!+f.len || !s.maxLength || s.maxLength >= +f.len) && f.fac.every(k => k === 'book' ? s.bookable : k === 'photo' ? s.photo : s.fac[k] === true));
  if (q && !place) r = r.filter(s => low(`${s.name} ${s.place || ''} ${s.region || ''}`).includes(q));
  const c = centre || (map ? [map.getCenter().lat, map.getCenter().lng] : [CONFIG.start.lat, CONFIG.start.lon]);
  for (const s of r) s.d = miles(...c, s.lat, s.lon);
  onMap = r;
  if (area) r = r.filter(s => area.contains([s.lat, s.lon])); else if (place) r = r.filter(s => s.d <= 30);
  const rich = s => (s.photo ? 6 : 0) + Object.keys(s.fac).length + (s.price ? 3 : 0) + (s.types ? 2 : 0) + (s.example ? -40 : 0);
  const by = { auto: (a, b) => place ? a.d - b.d : rich(b) - rich(a) || a.d - b.d, near: (a, b) => a.d - b.d, price: (a, b) => (average(a) ?? 1e9) - (average(b) ?? 1e9) || a.d - b.d, name: (a, b) => a.name.localeCompare(b.name) }[f.sort];
  return r.sort(by);
}
const cost = s => { const a = average(s); return a == null ? '<span>Price not<br>published</span>' : a === 0 ? '<b>Free</b>' : `<b>${esc(money(a, s))}</b>${s.price.flat != null ? 'a night' : 'average<br>a night'}${CONFIG.booking && s.bookable && CONFIG.bookingFee ? `<br>+ ${esc(money(CONFIG.bookingFee, s))} a booking` : ''}` };
const where = s => [s.place, s.region].filter(Boolean).join(', ');
const remote = (p, w) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + p.page.split('/File:')[1] + '?width=' + w;
const photo = (s, small) => s.photo ? `<img src="${esc((small && s.photo.small) || s.photo.file)}" alt="${esc(s.photo.title)}" loading="lazy">` : '';
// Most sites have no photo of their own, so the website shows a freely licensed one taken close by, labelled as nearby.
// It is looked up in the visitor's browser when a site comes into view; only the site's position is sent.
const nearCache = load('fma-near', {}), waiting = []; let busy = 0;
const DULL = /\b(sign|signpost|grave|tomb|memorial|bus|train|railway|diesel|locomotive|motorway|A\d+|M\d+|roundabout|substation|pylon|post ?box|phone|telephone|trig|bench ?mark|manhole|toilets?|car park|garage|warehouse|industrial|sewage|works|closed|derelict|ruin|police|crash|flight|aircraft|boeing|airbus|man|woman|men|women|lad|boy|girl|people|child|children|interior|font|plaque|map|logo|muddy|rubbish|wedding|portrait|detail|estate|housing|school|entrance|gate|junction|road|street|lane|avenue|close|house|hoarding|notice)\b/i;
const FINE = /\b(camp\w*|caravan\w*|beach|bay|cove|cliffs?|coast\w*|harbour|sea|loch|lough|lake|llyn|reservoir|river|stream|falls|waterfall|valley|glen|dale|hills?|mountain\w*|fell|moor\w*|down|downs|view|panorama|wood\w*|forest|meadow|fields?|farmland|countryside|village|castle|abbey|bridge|canal|sunset|island|pub|inn)\b/i;
async function askNear(s) {
  const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ origin: '*', action: 'query', format: 'json', formatversion: 2, generator: 'geosearch', ggscoord: `${s.lat}|${s.lon}`, ggsradius: 2000, ggslimit: 50, ggsnamespace: 6, prop: 'imageinfo|coordinates', colimit: 50, iilimit: 1, iiprop: 'url|extmetadata|mime|size', iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' });
  const d = await (await fetch(u)).json(); if (d.error) throw new Error(d.error.code);
  const plain = t => new DOMParser().parseFromString(t || '', 'text/html').body.textContent.trim().slice(0, 80); let best = null;
  for (const p of d.query?.pages || []) {
    const i = p.imageinfo?.[0], c = p.coordinates?.[0], m = i?.extmetadata; if (!c || i.mime !== 'image/jpeg' || i.width < 400 || i.width < i.height) continue;
    const title = p.title.slice(5).replace(/ - geograph.*$|\.\w+$/i, ''), by = plain(m?.Artist?.value), lic = plain(m?.LicenseShortName?.value); if (!by || !/^(CC|Public domain)/.test(lic)) continue;
    const mi = miles(s.lat, s.lon, c.lat, c.lon), score = (FINE.test(title) ? 2 : 0) - (DULL.test(title) ? 4 : 0) - mi * 1.5;
    if (!best || score > best.score) best = { score, title, by, lic, licUrl: m.LicenseUrl?.value || 'https://creativecommons.org/publicdomain/mark/1.0/', page: i.descriptionurl, mi: +mi.toFixed(1) };
  }
  return best && best.score > -4 ? best : null;
}
function nextNear() {
  while (busy < 3 && waiting.length) {
    const j = waiting.shift(); if (!j.want()) { j.done(null, true); continue }
    busy++; askNear(j.s).then(p => { nearCache[j.s.id] = p || 0; const k = Object.keys(nearCache); if (k.length > 500) delete nearCache[k[0]]; save('fma-near', nearCache); j.done(p) }, () => { if (++j.tries < 4) setTimeout(() => { waiting.push(j); nextNear() }, 1200 * j.tries); else j.done(null, true) }).finally(() => { busy--; nextNear() });
  }
}
const nearPhoto = (s, want) => new Promise(done => { if (s.id in nearCache) return done(nearCache[s.id] || null); waiting.push({ s, want, done, tries: 0 }); nextNear() });
const showNear = (img, box, extra = '') => { img.onload = () => { if (box.isConnected) { box.innerHTML = extra; box.prepend(img) } } };
const eye = 'IntersectionObserver' in window && new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const b = e.target, s = sites.find(x => x.id === b.dataset.near); eye.unobserve(b); if (s) nearPhoto(s, () => b.isConnected).then(p => { if (!p) return; const i = new Image(); i.alt = `${p.title}, near ${s.name}`; showNear(i, b, '<span class="nb">Nearby</span>'); i.src = remote(p, 330) }) } }, { rootMargin: '150px' });
const drawn = s => ['farm', 'hills', 'forest'][s.id.charCodeAt(s.id.length - 1) % 3]; // drawing shown until a photo arrives
function card(s) {
  const has = Object.keys(FAC).filter(k => s.fac[k]);
  return `<a class="card${s.setting || s.photo || CONFIG.website ? '' : ' nopic'}" href="#site-${esc(s.id)}">${s.setting || s.photo ? `<div class="pic">${photo(s, true) || scene(s.setting)}</div>` : CONFIG.website ? `<div class="pic" data-near="${esc(s.id)}">${scene(drawn(s))}</div>` : ''}<div><h3>${esc(s.name)}</h3><p class="sub">${esc(where(s))}${centre ? `${where(s) ? ', ' : ''}${s.d.toFixed(s.d < 10 ? 1 : 0)} miles from ${esc(place[0])}` : ''}</p>
  <div class="signs">${has.slice(0, 7).map(k => `<span class="k-${k}" title="${FAC[k]}">${ico(k)}</span>`).join('') || '<small class="fine">No facilities recorded yet</small>'}${s.members ? '</div><div class="sub">Club members, ask about others' : ''}${s.types ? '' : '</div><div class="sub">Camper access not confirmed'}${s.example ? '</div><div style="margin-top:7px"><b class="tag">Example site</b>' : ''}</div></div><div class="cost">${cost(s)}</div></a>`;
}
let result = [], onMap = [];
function refresh(keep) {
  if (!keep) shown = 30;
  save('fma-filters2', f); result = matches();
  $('#count').textContent = result.length ? `${result.length.toLocaleString('en-GB')} ${result.length === 1 ? 'site' : 'sites'}${area ? ' in this map area' : place ? ` within 30 miles of ${place[0]}` : ''}` : 'No sites match here. Try removing a filter, zooming out or searching for another town.';
  if (postNote) $('#count').textContent = place ? `${postNote} ${$('#count').textContent}.` : postNote;
  $('#list').innerHTML = result.slice(0, shown).map(card).join('');
  if (eye) $$('#list [data-near]').forEach(b => eye.observe(b));
  $('#more').hidden = result.length <= shown;
  $$('#chips button').forEach(b => b.setAttribute('aria-pressed', f.fac.includes(b.dataset.k)));
  pins();
}
const follow = () => { if (map && $('#map').clientWidth) { area = map.getBounds(); refresh() } };

// ---------- map ----------
const css = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c };
let land, towns;
function initMap(geo) {
  if (!window.L) { $('#map').textContent = 'The map could not load. The list still works.'; return }
  map = L.map('map', { minZoom: 5, maxZoom: 14, maxBounds: [[46, -16], [63, 8]] }).setView([CONFIG.start.lat, CONFIG.start.lon], CONFIG.start.zoom);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution(CONFIG.website ? '' : 'Coastline: Natural Earth');
  land = L.geoJSON(geo, { interactive: false }); const paint = () => land.setStyle({ color: css('--coast'), weight: 1, fillColor: css('--land'), fillOpacity: 1 });
  paint(); land.addTo(map); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', paint); const themeObs = new MutationObserver(paint); themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (CONFIG.website) { map.removeLayer(land); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map); map.setMaxZoom(17) }
  towns = L.layerGroup().addTo(map); layer = L.layerGroup().addTo(map);
  map.on('moveend', () => innerWidth >= 800 ? follow() : pins()); const ro = new ResizeObserver(() => { if ($('#map').clientWidth) { map.invalidateSize(); innerWidth >= 800 ? follow() : pins() } }); ro.observe($('#map'));
}
const BIG = ['London', 'Birmingham', 'Manchester', 'Glasgow', 'Edinburgh', 'Cardiff', 'Belfast', 'Newcastle', 'Inverness', 'Plymouth', 'Norwich', 'Aberdeen'];
function pins() {
  if (!map || !$('#map').clientWidth) return;
  const z = map.getZoom(), bounds = map.getBounds().pad(.1), cells = new Map();
  layer.clearLayers(); towns.clearLayers();
  if (place?.[3] === 'p') L.circleMarker([place[1], place[2]], { radius: 9, color: '#fff', weight: 3, fillColor: '#1266b0', fillOpacity: 1 }).bindTooltip(esc(place[0]), { permanent: true, direction: 'bottom', offset: [0, 8] }).addTo(layer);
  const want = z >= 12 ? 'ctvs' : z >= 11 ? 'ctv' : z >= 9 ? 'ct' : z >= 8 ? 'c' : ''; let shownTowns = 0;
  if (!CONFIG.website) for (const [n, a, b, k] of places) if ((want.includes(k) || (!want && k === 'c' && BIG.includes(n))) && bounds.contains([a, b]) && shownTowns++ < 60) L.marker([a, b], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'town', html: esc(n), iconSize: null }) }).addTo(towns);
  for (const s of onMap) { if (!bounds.contains([s.lat, s.lon])) continue; const p = map.project([s.lat, s.lon], z), k = z >= 14 ? s.id : `${Math.floor(p.x / 64)},${Math.floor(p.y / 64)}`; cells.has(k) ? cells.get(k).push(s) : cells.set(k, [s]) }
  for (const g of cells.values()) {
    if (g.length > 1) {
      const c = [g.reduce((t, s) => t + s.lat, 0) / g.length, g.reduce((t, s) => t + s.lon, 0) / g.length];
      L.marker(c, { title: `${g.length} sites, zoom in`, icon: L.divIcon({ className: 'pinm cl', html: `<b>${g.length}</b>`, iconSize: [0, 0] }) }).on('click', () => map.flyTo(c, Math.min(z + 2, 14), { duration: .4 })).addTo(layer);
    } else {
      const s = g[0], a = average(s);
      L.marker([s.lat, s.lon], { title: s.name, icon: L.divIcon({ className: 'pinm' + (a != null ? ' pr' : ''), html: `<b>${a == null ? ico('van') : esc(money(a, s, 0))}</b>`, iconSize: [0, 0] }) }).on('click', () => { location.hash = 'site-' + s.id }).addTo(layer);
    }
  }
}

// ---------- things to do and places to visit ----------
const tiles = {}; let tileList = null; const REACH = 15;
async function visits(lat, lon) {
  tileList ??= await get('data/visit/index.json', null); if (!tileList) return null;
  const y = REACH / 69, x = REACH / (69 * Math.cos(lat * Math.PI / 180)), want = [];
  for (let a = Math.floor(lat - y); a <= Math.floor(lat + y); a++) for (let b = Math.floor(lon - x); b <= Math.floor(lon + x); b++) if (tileList.includes(`${a}_${b}`)) want.push(`${a}_${b}`);
  const got = await Promise.all(want.map(async k => tiles[k] ??= await get(`data/visit/${k}.json`, null)));
  if (got.some(t => !t)) { for (const k of want) if (!tiles[k]) delete tiles[k]; return null }
  // nearer places come first, and well documented ones count as a little closer
  return got.flat().map(p => ({ name: p[0], lat: p[1], lon: p[2], kind: p[3], web: safeUrl(p[4]), known: p[5], mi: miles(lat, lon, p[1], p[2]) })).filter(p => p.mi <= REACH).map(p => ({ ...p, rank: p.mi - (p.known ? 5 : 0) - (p.web ? 2 : 0) })).sort((a, b) => a.rank - b.rank);
}
const visitHtml = (all, n) => VISIT.map(([title, kinds], g) => {
  const L = all.filter(p => kinds[p.kind]), top = [], count = {};
  for (const p of L) if (top.length < n && (count[p.kind] = (count[p.kind] || 0) + 1) <= Math.ceil(n / 2)) top.push(p);
  for (const p of L) if (top.length < n && !top.includes(p)) top.push(p);
  const rest = L.filter(p => !top.includes(p)).slice(0, 25), li = p => `<li class="v-${p.kind}">${ico('v-' + p.kind)}<span>${p.web ? `<a href="${esc(p.web)}">${esc(p.name)}</a>` : esc(p.name)}<small>${kinds[p.kind]}, ${p.mi < .1 ? 'under 0.1' : p.mi.toFixed(1)} miles. <a href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}" aria-label="Map of ${esc(p.name)}">Map</a></small></span></li>`;
  const near = (a, b) => a.mi - b.mi;
  return `<div><h3>${title}</h3>${L.length ? `<ul class="near visit">${top.sort(near).map(li).join('')}</ul>${rest.length ? `<details><summary>Show ${rest.length} more</summary><ul class="near visit">${rest.sort(near).map(li).join('')}</ul></details>` : ''}` : `<p class="fine">Nothing recorded within ${REACH} miles.</p>`}</div>`;
}).join('');
const VISITNOTE = 'Distances are in a straight line. Check opening times and prices before you go.';
let todoTurn = 0;
async function todoPage(q) {
  const box = $('#v-todo');
  if (!$('#todoform')) box.innerHTML = `<div class="poster">${scene('lake')}</div><div class="stackv"><h1>Things to do and places to visit</h1><p>Castles, beaches, museums, walks with a view and rainy-day ideas, all within ${REACH} miles of where you're staying.</p><form id="todoform" role="search"><label class="sr" for="tq">Town or postcode</label><input id="tq" list="towns" autocomplete="off" placeholder="Town or postcode"><button class="go" aria-label="Search">${ico('search')}</button></form><p id="todomsg" role="status"></p></div><div class="visits" id="todolist"></div>`;
  const mine = ++todoTurn; q = (q || $('#tq').value || f.q || '').trim(); $('#tq').value = q; const say = t => { $('#todomsg').innerHTML = t };
  if (!q) { $('#todolist').innerHTML = ''; return say('Type a town or postcode to see what is nearby.') }
  const old = postNote, p = await findPostcode(q) || (postNote ? null : findPlace(q)), note = postNote; postNote = old; if (mine !== todoTurn) return;
  if (!p) { $('#todolist').innerHTML = ''; return say(esc(note || `We can't find ${q}. Try a nearby town or a postcode.`)) }
  say('Looking nearby'); const all = await visits(p[1], p[2]); if (mine !== todoTurn) return;
  if (!all) { $('#todolist').innerHTML = ''; return say('The places could not load. Check your connection and try again.') }
  say(`${note ? esc(note) + ' ' : ''}<b>${all.length.toLocaleString('en-GB')} ${all.length === 1 ? 'place' : 'places'} within ${REACH} miles of ${esc(p[3] === 'p' ? p[0] : label(p))}.</b> <a href="#explore" id="todosites">See campsites near here</a>. ${VISITNOTE}`);
  $('#todolist').innerHTML = visitHtml(all, 8);
}
$('#v-todo').addEventListener('submit', e => { e.preventDefault(); todoPage($('#tq').value) });
$('#v-todo').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'tq') { e.preventDefault(); todoPage(e.target.value) } });
$('#v-todo').addEventListener('input', e => { if (e.target.id === 'tq') $('#towns').innerHTML = suggest(e.target.value).map(p => `<option value="${esc(label(p))}">`).join('') });
$('#v-todo').addEventListener('click', e => { if (e.target.id === 'todosites') { $('#q').value = $('#tq').value; search() } });

// ---------- site page ----------
// Caravan and Motorhome Club sites: we link to the club's prices, because its terms do not allow reusing them
function clubPrice(s) {
  const u = safeUrl(s.website) || '', guide = 'https://www.caravanclub.co.uk/uk-holidays/useful-information/price-guide/';
  if (!/caravanclub\.co\.uk/i.test(u)) return '';
  const cl = /certif/i.test(u);
  return `<section><h2>Cost per night</h2><p>${cl ? 'This is a small Certificated Location, which sets its own price. Ask the site, or see its page on the Caravan and Motorhome Club website.' : 'The Caravan and Motorhome Club sets the price by date and pitch. Non-members pay £15 a night more, where the site takes them.'}</p><p>${cl ? `<a href="${esc(u)}">See this site on the club website</a>` : `<a href="https://bookings.caravanclub.co.uk/sites">Check dates and prices with the club</a> or read its <a href="${guide}">price guide</a>`}</p></section>`;
}
function sitePage(s) {
  current = s; if (bk.site !== s.id) bk = { site: s.id, from: null, to: null, month: null, hook: s.fac.electric === true, guests: 2 };
  const ks = Object.keys(FAC), yes = ks.filter(k => s.fac[k] === true), no = ks.filter(k => s.fac[k] === false), unk = ks.filter(k => s.fac[k] == null);
  const li = (k, c) => `<li class="k-${k} ${c}"><span>${ico(k)}</span>${c ? 'No ' + FAC[k].replace(/^(?!Wi-Fi)./, x => x.toLowerCase()) : FAC[k]}</li>`;
  const tooLong = +f.len && s.maxLength && s.maxLength < +f.len, avg = average(s);
  const seasonal = s.price && s.price.flat == null, max = seasonal && s.price.high, web = safeUrl(s.website);
  $('#v-site').innerHTML = `<a class="back" href="#explore">${ico('back')}All sites</a>
  ${s.setting ? `<div class="hero">${scene(s.setting)}${s.example ? '<b class="tag">Example site, not a real place to stay</b>' : ''}</div>` : ''}
  ${s.photo ? `<figure><div class="hero">${photo(s)}</div><figcaption class="fine">${esc(s.photo.title)}. Photo by ${esc(s.photo.by)}, <a href="${esc(safeUrl(s.photo.licUrl) || '#')}">${esc(s.photo.lic)}</a>, via <a href="${esc(safeUrl(s.photo.page) || '#')}">Wikimedia Commons</a>. It may be some years old.</figcaption></figure>` : ''}
  ${!s.photo && !s.setting && CONFIG.website ? `<figure id="nearfig"><div class="hero">${scene(drawn(s))}</div><figcaption class="fine">Drawing, not a picture of the site.</figcaption></figure>` : ''}
  <div class="head"><div><h1>${esc(s.name)}</h1><p>${esc(where(s))}</p></div><div>${avg == null ? '<b>Price not published</b>' : avg === 0 ? '<span class="big">Free</span>' : `<span class="big">${esc(money(avg, s))}</span> ${seasonal ? 'average a night' : 'a night'}${CONFIG.booking && s.bookable && CONFIG.bookingFee ? `<br><b>plus ${esc(money(CONFIG.bookingFee, s))} booking fee per stay</b>` : ''}`}</div></div>
  <div class="cols"><div>
  <section>${s.about ? `<p>${esc(s.about)}</p>` : ''}<p>${s.types ? (s.types.length > 1 ? 'Takes motorhomes, campervans and caravans' : s.types[0] === 'motorhome' ? 'Takes motorhomes and campervans only' : 'Takes caravans only') : 'Nobody has recorded whether this campsite takes campers or caravans, so check first'}${s.maxLength ? `, up to ${s.maxLength} m long` : ''}.${s.open === 'all' ? ' Open all year.' : s.openNote ? ` Open ${esc(s.openNote)}.` : Array.isArray(s.open) ? ` Open ${['January','February','March','April','May','June','July','August','September','October','November','December'][s.open[0]-1]} to ${['January','February','March','April','May','June','July','August','September','October','November','December'][s.open[1]-1]}.` : s.open ? ` Opening times: ${esc(s.open)}.` : ''}</p>${s.members ? `<p class="warn">These pitches are for ${esc(s.members)} members. Ask the site whether it also takes non-members.</p>` : ''}${tooLong ? `<p class="warn">Your vehicle filter allows up to ${f.len} m, which is longer than this site takes.</p>` : ''}</section>
  ${s.photoLink && !s.photo ? `<p><a href="${esc(safeUrl(s.photoLink.page) || '#')}">See a photo of this site on Wikimedia Commons</a> <span class="fine">by ${esc(s.photoLink.by)}</span></p>` : ''}
  <section><h2>Facilities</h2>${yes.length + no.length ? `<ul class="facs">${yes.map(k => li(k, '')).join('')}${no.map(k => li(k, 'no')).join('')}</ul>` : ''}${unk.length ? `<p class="fine">Not recorded, so ask the site: ${unk.map(k => FAC[k].replace(/^(?!Wi-Fi)./, x => x.toLowerCase())).join(', ')}.</p>` : ''}</section>
  ${seasonal ? `<section><h2>Cost per night</h2><div class="rates">${[['low', 'Nov to Mar'], ['mid', 'Apr to Jun, Sep, Oct'], ['high', 'Jul and Aug']].map(([k, l]) => `<div><span>${l}</span><i style="width:${s.price[k] / max * 100}%"></i><b>${esc(money(s.price[k], s))}</b></div>`).join('')}</div><p class="fine">For a pitch and two people. ${s.price.hookup ? `Electric hook-up adds ${esc(money(s.price.hookup, s))} a night.` : s.price.hookup === 0 ? 'Electric hook-up is included.' : 'There is no electric hook-up.'}</p></section>` : ''}
  ${s.example || clubPrice(s) || average(s) === 0 ? '' : `<section><h2>Cost per night</h2><p>${s.priceNote ? `Listed charge: ${esc(s.priceNote)}. ` : 'No price is recorded for this site. '}As a guide, a UK pitch with electric averages about £30 to £45 a night in 2026, according to <a href="https://www.swiftgroup.co.uk/resources/motorhome-site-pitch-costs/">Swift Group</a>.</p></section>`}
  ${clubPrice(s)}
  <section><h2>Eating and shopping nearby</h2>${s.near?.length ? `<ul class="near">${s.near.map(n => `<li class="n-${esc(n.kind)}">${ico(NEAR[n.kind]?.[1])}<span>${esc(n.name)}</span><span>${n.mi < .1 ? 'Under 0.1' : (+n.mi).toFixed(1)} miles</span></li>`).join('')}</ul>` : `<p class="fine">${s.near ? 'Nothing recorded within 3 miles.' : 'Not loaded for this area yet.'}</p>`}</section>
  <section><h2>Things to do and places to visit</h2><div class="visits" id="visits"><p class="fine">Looking nearby</p></div><p class="fine">${VISITNOTE}</p></section>
  <section><h2>Getting there</h2><p>${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}. <a href="https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}">Get directions</a></p></section>
  </div><aside class="book" id="book"></aside></div>`;
  visits(s.lat, s.lon).then(all => { if (current === s && $('#visits')) $('#visits').innerHTML = all ? visitHtml(all, 5) : '<p class="fine">The places could not load. Reload the page to try again.</p>' });
  if ($('#nearfig')) nearPhoto(s, () => current === s).then(p => {
    const g = $('#nearfig'); if (!p || current !== s || !g) return; const i = new Image(), b = g.querySelector('.hero'); i.alt = `${p.title}, near ${s.name}`;
    i.onload = () => { if (!g.isConnected) return; b.innerHTML = '<b class="tag">Photo taken nearby</b>'; b.prepend(i); g.querySelector('figcaption').innerHTML = `The area around the site, not the site itself: ${esc(p.title)}, ${p.mi < .1 ? 'under 0.1' : esc(p.mi)} miles away. Photo by ${esc(p.by)}, <a href="${esc(safeUrl(p.licUrl) || '#')}">${esc(p.lic)}</a>, via <a href="${esc(safeUrl(p.page) || '#')}">Wikimedia Commons</a>. It may be some years old.` };
    i.src = remote(p, 960);
  });
  if (CONFIG.booking && s.bookable) booking(); else $('#book').classList.add('contact'), $('#book').innerHTML = `<h2>Contact the site</h2><p>Check prices and free pitches, and book, with the site itself.</p>${web ? `<a class="main" href="${esc(web)}">Visit the site's website ${ico('link')}</a>` : ''}${safeUrl(s.facebook) ? `<p><a href="${esc(s.facebook)}">${esc(s.name)} on Facebook</a></p>` : ''}${s.phone ? `<p>Phone: <a href="tel:${esc(s.phone.replace(/[^+\d]/g, ''))}">${esc(s.phone)}</a></p>` : ''}${!web && !s.phone ? '<p class="fine">No website or phone number is recorded.</p>' : ''}${s.source ? `<p class="fine">Details from <a href="${esc(safeUrl(s.source) || '#')}">${esc(s.sourceName || 'OpenStreetMap')}</a>. Check them with the site before you travel.</p>` : ''}${CONFIG.ownerForm.url ? `<p class="fine">Do you run this site? <a href="#owners-${esc(s.id)}">Send us your details and photos</a>.</p>` : ''}`;
}
function booking(msg) {
  const s = current, today = iso(new Date()), box = $('#book');
  bk.month ??= today.slice(0, 7); let [y, m] = bk.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate(), pad = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: n }, (_, i) => {
    const d = `${bk.month}-${String(i + 1).padStart(2, '0')}`, free = left(s, d);
    const canEnd = bk.from && !bk.to && d > bk.from && nightsOf(bk.from, d).length <= CONFIG.maxNights && nightsOf(bk.from, d).every(x => left(s, x) > 0);
    const c = d === bk.from || d === bk.to ? 'end' : bk.to && d > bk.from && d < bk.to ? 'in' : '';
    return `<button type="button" id="d-${d}" data-d="${d}" class="${c}" ${free || canEnd ? '' : 'disabled'} aria-label="${nice(d)}, ${free ? `${money(nightRate(s, d), s)}, ${free} pitches left` : canEnd ? 'check-out only' : 'not available'}">${i + 1}${free ? `<small>${esc(money(nightRate(s, d), s, 0))}</small>` : ''}</button>`;
  }).join('');
  const q = bk.to && quote(s, bk), few = q && Math.min(...nightsOf(bk.from, bk.to).map(d => left(s, d)));
  const now = new Date(), limit = `${now.getFullYear() + 1}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  box.innerHTML = `<h2>Book a pitch</h2><div class="cal"><header><button type="button" id="pm" aria-label="Previous month" ${bk.month <= today.slice(0, 7) ? 'disabled' : ''}>${ico('left')}</button><b aria-live="polite">${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><button type="button" id="nm" aria-label="Next month" ${bk.month >= limit ? 'disabled' : ''}>${ico('right')}</button></header>
  <div class="grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}${'<span></span>'.repeat(pad)}${cells}</div></div>
  <p role="status">${msg ? esc(msg) : !bk.from ? isOpen(s, m - 1) ? `Pick your arrival date. ${money(CONFIG.bookingFee, s)} booking fee is added once per stay.` : 'The site is closed this month.' : !bk.to ? `Arriving ${nice(bk.from)}. Now pick your departure date.` : `${nice(bk.from)} to ${nice(bk.to)}${few <= 3 ? `. Only ${few} ${few === 1 ? 'pitch' : 'pitches'} left` : ''}`}</p>
  <div class="two"><label class="fld">People<select id="guests">${[1, 2].map(i => `<option ${i === bk.guests ? 'selected' : ''}>${i}</option>`).join('')}</select></label>${s.price.hookup ? `<label class="chk"><input type="checkbox" id="hook" ${bk.hook ? 'checked' : ''}>Electric, ${esc(money(s.price.hookup, s))} a night</label>` : ''}</div>
  ${q ? `<div class="sum"><div><span>Pitch, ${q.n} ${q.n === 1 ? 'night' : 'nights'}</span><span>${esc(money(q.pitch, s, 2))}</span></div>${q.hook ? `<div><span>Electric hook-up</span><span>${esc(money(q.hook, s, 2))}</span></div>` : ''}<div><span>Booking fee</span><span>${esc(money(q.fee, s, 2))}</span></div><div class="t"><span>Total</span><span>${esc(money(q.total, s, 2))}</span></div></div>` : ''}
  <button class="main" id="confirm" ${q ? '' : 'disabled'}>Make a trial booking</button><p class="fine">This is a trial. No payment is taken and nobody is contacted.</p>`;
}
$('#v-site').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !CONFIG.booking || !current?.bookable) return;
  let focus = b.id, msg;
  if (b.id === 'pm' || b.id === 'nm') { const [y, m] = bk.month.split('-').map(Number); bk.month = iso(new Date(y, m - 1 + (b.id === 'nm' ? 1 : -1), 1)).slice(0, 7) }
  else if (b.dataset.d) {
    const d = b.dataset.d;
    if (bk.from && !bk.to && d > bk.from) {
      const ns = nightsOf(bk.from, d);
      if (ns.length > CONFIG.maxNights) msg = `Stays can be up to ${CONFIG.maxNights} nights.`;
      else if (ns.some(x => !left(current, x))) { msg = `Those dates include a full night. Your arrival is now ${nice(d)}.`; bk.from = d }
      else bk.to = d;
    } else if (left(current, d)) { bk.from = d; bk.to = null }
  } else if (b.id === 'confirm') {
    if (!bk.to || nightsOf(bk.from, bk.to).some(d => !left(current, d))) { booking('Those dates are no longer available.'); return }
    const q = quote(current, bk), t = { id: 'T' + Date.now().toString(36).toUpperCase(), site: current.id, from: bk.from, to: bk.to, guests: bk.guests, hook: !!q.hook || current.price.hookup === 0, total: q.total, made: new Date().toISOString() };
    trips = [...trips, t]; if (!save('fma-trips', trips)) toastNote = 'Your browser is not saving data, so this trip will disappear when you leave.';
    bk = { ...bk, from: null, to: null }; location.hash = 'trips'; return;
  } else return;
  booking(msg); document.getElementById(focus)?.focus();
});
$('#v-site').addEventListener('change', e => { if (e.target.id === 'guests') bk.guests = +e.target.value; if (e.target.id === 'hook') { bk.hook = e.target.checked; booking(); $('#hook').focus() } });

// ---------- trips ----------
let toastNote = '';
function tripsPage() {
  const list = [...trips].sort((a, b) => a.from.localeCompare(b.from));
  $('#v-trips').innerHTML = `<div class="stackv"><h1>My trips</h1><p>Trial bookings are kept in this browser only.</p>${toastNote ? `<p class="warn">${toastNote}</p>` : ''}</div>` + (list.length ? list.map(t => {
    const s = sites.find(x => x.id === t.site); if (!s) return '';
    const n = nightsOf(t.from, t.to).length;
    return `<article class="trip"><div class="pic">${s.setting ? scene(s.setting) : ''}</div><div><h2>${esc(s.name)}</h2><p>${nice(t.from)} to ${nice(t.to)}, ${n} ${n === 1 ? 'night' : 'nights'}</p><p>${t.guests} ${t.guests === 1 ? 'person' : 'people'}, ${t.hook ? 'with electric' : 'no electric'}. ${esc(money(t.total, s, 2))} total.</p><p class="fine">Trial reference ${esc(t.id)}</p></div><div><button class="plain" data-cancel="${esc(t.id)}">Cancel</button></div></article>`;
  }).join('') : `<p>You have no trips yet. <a href="#explore">Find a site</a> and pick your dates to try one.</p>`);
}
let undo = null;
$('#v-trips').addEventListener('click', e => {
  const id = e.target.dataset?.cancel;
  if (id) { undo = trips.find(t => t.id === id); trips = trips.filter(t => t.id !== id); save('fma-trips', trips); tripsPage(); $('#v-trips .stackv').insertAdjacentHTML('beforeend', '<p role="status">Trip cancelled. <button class="plain" id="undo">Undo</button></p>'); $('#undo').focus() }
  if (e.target.id === 'undo' && undo) { trips = [...trips, undo]; undo = null; save('fma-trips', trips); tripsPage() }
});

// ---------- owners ----------
// The booking pitch to owners. Unused while CONFIG.booking is false.
function bookingPitch() {
  if (CONFIG.website) {
    $('#v-owners').innerHTML = `<div class="stackv"><h1>Fill your pitches through FindMeAspot</h1><p>We are building online booking for campsites. It is not open yet, and listings are free.</p></div><div class="steps"><div><h2>Calendar link</h2><p>Share the iCal address of your booking calendar and we will read your booked dates.</p></div><div><h2>Booking system</h2><p>Connect the system you already use, so prices, free pitches and bookings pass both ways.</p></div><div><h2>Our own calendar</h2><p>Still using a paper diary? Manage your pitches here, with nothing else to connect.</p></div></div>`;
    return;
  }
  $('#v-owners').innerHTML = `<div class="stackv"><h1>Fill your pitches through FindMeAspot</h1><p>Listing is free. The camper pays a ${money(CONFIG.bookingFee)} booking fee on each stay, and the site can also pay a commission.</p></div>
  <div class="calc"><div><label for="c1">Bookings a month: <b id="o1"></b><input type="range" id="c1" min="10" max="2000" step="10" value="${load('fma-c1', 200)}"></label><label for="c2">Average booking value: <b id="o2"></b><input type="range" id="c2" min="20" max="300" step="5" value="${load('fma-c2', 90)}"></label><label for="c3">Commission: <b id="o3"></b><input type="range" id="c3" min="0" max="20" value="${load('fma-c3', CONFIG.commission * 100)}"></label></div><div><strong id="rev"></strong>a month for FindMeAspot from booking fees and commission, before card fees and VAT</div></div>
  <div class="steps"><div><h2>Calendar link</h2><p>The site pastes in its iCal address and we read its booked dates every few minutes. Works for small sites, but a double booking is possible between checks.</p></div><div><h2>Booking system</h2><p>We connect to the system the site already uses, so prices, free pitches and bookings pass both ways as they change.</p></div><div><h2>Our own calendar</h2><p>Sites that still use a paper diary manage their pitches here, with nothing else to connect.</p></div></div><p class="fine" style="margin-top:28px">Planning page: the calculator shows what you type, and none of these connections is live yet.</p>`;
  const up = () => { const [a, b, c] = ['c1', 'c2', 'c3'].map(i => { const v = +$('#' + i).value; save('fma-' + i, v); return v }); $('#o1').textContent = a.toLocaleString('en-GB'); $('#o2').textContent = money(b); $('#o3').textContent = c + '%'; $('#rev').textContent = money(Math.round(a * (CONFIG.bookingFee + b * c / 100))) };
  $$('.calc input').forEach(i => i.addEventListener('input', up)); up();
}

// The form owners fill in. Photos are made smaller here, which also strips the location hidden in phone photos.
let photos = [], formFor = null;
const field = (id, l, x = '', hint = '') => `<label class="fld" for="w-${id}">${l}${hint ? `<small id="h-${id}">${hint}</small>` : ''}<input id="w-${id}" name="${id}" ${hint ? `aria-describedby="h-${id}"` : ''} ${x}></label>`;
const MAXP = 5;
function ownerForm(id) {
  const s = sites.find(x => x.id === id && !x.example), key = id || 'new';
  if (formFor === key && $('#ownerform')) return;
  formFor = key; photos = [];
  const v = x => x ? `value="${esc(x)}"` : '', p = CONFIG.ownerForm.url;
  $('#v-owners').innerHTML = `<div class="poster">${scene('coast')}</div><div class="stackv"><h1>${s ? `Update ${esc(s.name)}` : 'Put your site on FindMeAspot'}</h1><p>Listings are free. ${p ? 'Send your details and photos, and we will check them and add them to the map.' : ''}${s ? ' Your changes replace what we show now.' : p ? ' Already listed? Find your site and use the link on its page.' : ''}</p></div>
  ${p ? `<form id="ownerform" novalidate>
  <fieldset><legend>Your site</legend>${field('site', 'Site name', `required maxlength="100" ${v(s?.name)}`)}${field('postcode', 'Postcode', `required maxlength="10" autocomplete="postal-code"`)}${field('website', 'Website (optional)', `inputmode="url" maxlength="200" ${v(safeUrl(s?.website))}`)}${field('sitephone', 'Phone number to show campers (optional)', `type="tel" maxlength="30" ${v(s?.phone)}`)}</fieldset>
  <fieldset><legend>Who can stay</legend><div class="ticks"><label class="chk"><input type="checkbox" name="takes" value="Motorhomes and campervans" ${s?.types?.includes('motorhome') ? 'checked' : ''}>Motorhomes and campervans</label><label class="chk"><input type="checkbox" name="takes" value="Caravans" ${s?.types?.includes('caravan') ? 'checked' : ''}>Caravans</label></div>${field('pitches', 'Number of pitches (optional)', 'inputmode="numeric" maxlength="5"')}${field('maxlen', 'Longest vehicle, in metres (optional)', `inputmode="decimal" maxlength="5" ${v(s?.maxLength)}`)}${field('open', 'Opening dates (optional)', `maxlength="100" ${v(s?.openNote)}`, 'For example, 1 March to 31 October')}${field('price', 'Price per night (optional)', 'maxlength="150"', 'For example, £25 for a pitch and two people, plus £4 for electric')}</fieldset>
  <fieldset><legend>Facilities</legend><p class="fine">Tick everything your site has.</p><div class="ticks">${Object.entries(FAC).map(([k, l]) => `<label class="chk"><input type="checkbox" name="fac" value="${l}" ${s?.fac[k] ? 'checked' : ''}>${l}</label>`).join('')}</div><label class="fld" for="w-about">About your site (optional)<textarea id="w-about" name="about" rows="4" maxlength="1500">${esc(s?.about)}</textarea></label></fieldset>
  <fieldset><legend>Photos</legend><p class="fine">Up to ${MAXP} photos that you took or have permission to use.</p><div><input class="sr" type="file" id="w-photos" accept="image/*" multiple><label class="plain" for="w-photos">Choose photos</label></div><p id="photomsg" role="status"></p><div class="thumbs" id="thumbs"></div></fieldset>
  <fieldset><legend>About you</legend>${field('name', 'Your name', 'required maxlength="100" autocomplete="name"')}${field('email', 'Your email', 'type="email" required maxlength="150" autocomplete="email"', 'Only used to check these details with you. Never shown on the site.')}<label class="chk"><input type="checkbox" id="w-ok" required>I run this site or can speak for it, and FindMeAspot may show these details and photos</label><input class="sr" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true"></fieldset>
  <p id="formmsg" class="warn" role="alert" hidden></p><button class="main" id="send">Send my details</button><p class="fine">${CONFIG.ownerForm.note}</p></form>` : `<p id="ownerform" class="warn">The form for sending your details and photos opens soon.</p>`}`;
}
const shrink = async file => {
  const u = URL.createObjectURL(file);
  try {
    const i = new Image(); i.src = u; await i.decode();
    const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', .82));
  } finally { URL.revokeObjectURL(u) }
};
const thumbs = () => { $$('#thumbs img').forEach(i => URL.revokeObjectURL(i.src)); $('#thumbs').innerHTML = photos.map((p, i) => `<div><img src="${URL.createObjectURL(p)}" alt="Photo ${i + 1}"><button type="button" class="plain" data-drop="${i}" aria-label="Remove photo ${i + 1}">Remove</button></div>`).join('') };
$('#v-owners').addEventListener('change', async e => {
  if (e.target.id !== 'w-photos') return;
  const files = [...e.target.files], mine = formFor, msg = []; e.target.value = ''; $('#photomsg').textContent = 'Getting your photos ready'; let bad = 0, over = 0;
  for (const x of files) {
    if (photos.length >= MAXP) { over++; continue }
    const b = await shrink(x).catch(() => null); if (formFor !== mine) return;
    if (!b) bad++; else if (photos.length < MAXP) photos.push(b); else over++;
  }
  if (bad) msg.push(`${bad} ${bad === 1 ? 'file' : 'files'} could not be opened as a photo. Try a JPEG or PNG.`); if (over) msg.push(`Only the first ${MAXP} photos were kept.`);
  $('#photomsg').textContent = msg.join(' ') || `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} ready to send.`; thumbs();
});
$('#v-owners').addEventListener('click', e => { const i = e.target.dataset?.drop; if (i == null) return; photos.splice(i, 1); thumbs(); $('#photomsg').textContent = `Photo removed. ${photos.length} left.`; ($('#thumbs button') || $('#w-photos')).focus() });
$('#v-owners').addEventListener('submit', async e => {
  if (e.target.id !== 'ownerform') return; e.preventDefault();
  const t = e.target, say = (m, el) => { const b = $('#formmsg'); b.hidden = !m; b.textContent = m; $$('#ownerform [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid')); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus() } };
  const val = n => t.elements[n].value.trim(), web = val('website');
  for (const [n, m] of [['site', 'Enter the name of your site.'], ['postcode', 'Enter the postcode of your site.'], ['name', 'Enter your name.'], ['email', 'Enter your email address.']]) if (!val(n)) return say(m, t.elements[n]);
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(val('postcode').toUpperCase().replace(/\s/g, ''))) return say('Enter a full UK postcode, such as DE4 4LT.', t.elements.postcode);
  if (!t.elements.email.checkValidity()) return say('Check your email address. It should look like name@example.com.', t.elements.email);
  if (!$('#w-ok').checked) return say('Tick the box to say we may show your details and photos.', $('#w-ok'));
  say(''); const d = new FormData(), all = n => [...t.querySelectorAll(`[name=${n}]:checked`)].map(x => x.value).join(', ');
  d.append('_subject', 'FindMeAspot site details: ' + val('site')); d.append('_template', 'table'); d.append('_honey', t.elements._honey.value);
  for (const [k, x] of [['Site', val('site')], ['Listing', formFor === 'new' ? 'New site' : formFor], ['Postcode', val('postcode').toUpperCase()], ['Website', web], ['Site phone', val('sitephone')], ['Takes', all('takes')], ['Pitches', val('pitches')], ['Longest vehicle (m)', val('maxlen')], ['Open', val('open')], ['Price', val('price')], ['Facilities', all('fac')], ['About', val('about')], ['Name', val('name')], ['email', val('email')], ['Permission to show', 'Yes']]) if (x) d.append(k, x);
  photos.forEach((p, i) => d.append(i ? 'photo' + (i + 1) : 'attachment', p, `photo-${i + 1}.jpg`));
  const b = $('#send'), mine = formFor; b.disabled = true; b.textContent = 'Sending';
  let ok = false; try { const r = await fetch(CONFIG.ownerForm.url, { method: 'POST', body: d, headers: { Accept: 'application/json' } }), j = await r.json().catch(() => ({})); ok = r.ok && String(j.success ?? true) !== 'false' } catch {}
  if (formFor !== mine || !b.isConnected) return;
  if (!ok) { b.disabled = false; b.textContent = 'Send my details'; return say('Your details were not sent. Check your connection and try again. Everything you typed is still here.') }
  photos = []; formFor = null; $('#v-owners').innerHTML = '<div class="stackv" role="status"><h1>Thank you, we have your details</h1><p>We will check them and email you if anything is unclear.</p><p><a href="#explore">Back to the map</a></p></div>'; scrollTo(0, 0);
});

// ---------- routing ----------
let scrollY0 = 0, last = '';
function route() {
  const h = location.hash.slice(1), s = h.startsWith('site-') && sites.find(x => x.id === h.slice(5));
  const own = h === 'owners' || h.startsWith('owners-');
  const v = s ? 'site' : own ? 'owners' : h === 'todo' ? h : h === 'trips' && CONFIG.booking ? h : 'explore', box = innerWidth < 800 ? $('#v-explore') : $('.results');
  if (last === 'explore' && v !== 'explore') scrollY0 = box.scrollTop;
  for (const k of ['explore', 'site', 'todo', 'trips', 'owners']) $('#v-' + k).hidden = k !== v;
  $$('.top nav a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (s) sitePage(s); else if (v === 'todo') todoPage(); else if (v === 'trips') tripsPage(); else if (v === 'owners') ownerForm(h.slice(7)); else { map?.invalidateSize(); pins(); box.scrollTop = scrollY0 }
  if (v !== 'explore') scrollTo(0, 0); last = v;
}

// ---------- start ----------
$('#gobtn').innerHTML = ico('search'); $('#poster').insertAdjacentHTML('afterbegin', scene('coast'));
$('#chips').innerHTML = [...(CONFIG.booking ? [['book', 'Trial booking']] : []), ...Object.entries(FAC), ...(CONFIG.website ? [['photo', 'Photo of the site']] : [])].map(([k, l]) => `<button type="button" class="k-${k}" data-k="${k}" aria-pressed="false">${ico(k === 'book' ? 'cal' : k === 'photo' ? 'photo' : k)}${l}</button>`).join('');
if (!CONFIG.booking) f.fac = f.fac.filter(k => k !== 'book'); $('#tripslink').hidden = !CONFIG.booking;
$('#q').value = f.q; $('#vtype').value = f.type; $('#vlen').value = f.len; $('#sort').value = f.sort;
let turn = 0;
const search = async () => {
  const mine = ++turn, q = $('#q').value, p = await findPostcode(q); if (mine !== turn) return;
  f.q = q; place = p || (postNote ? null : findPlace(q)); area = null; refresh(); if (!map) return;
  if (place) map.setView([place[1], place[2]], place[3] === 'p' ? 11 : 10); else if (f.q && onMap.length) map.fitBounds(onMap.map(s => [s.lat, s.lon]), { maxZoom: 11, padding: [50, 50] }); else if (!f.q) map.setView([CONFIG.start.lat, CONFIG.start.lon], CONFIG.start.zoom);
};
$('#searchform').addEventListener('submit', e => { e.preventDefault(); search() });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search() } }); // Safari can swallow the submit while suggestions show
$('#q').addEventListener('change', search);
$('#q').addEventListener('input', e => { const v = e.target.value; $('#towns').innerHTML = suggest(v).map(p => `<option value="${esc(label(p))}">`).join(''); if (!v || byName.has(low(v)) && v.includes(',')) search() });
$('#chips').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; f.fac = f.fac.includes(k) ? f.fac.filter(x => x !== k) : [...f.fac, k]; refresh() });
for (const [id, k] of [['vtype', 'type'], ['vlen', 'len'], ['sort', 'sort']]) $('#' + id).addEventListener('change', e => { f[k] = e.target.value; refresh() });
$('#more').addEventListener('click', () => { shown += 30; refresh(true) });
$('#toggle').addEventListener('click', () => { const view = map?.getBounds(), on = $('#v-explore').classList.toggle('showmap'); $('#toggle').textContent = on ? 'Show list' : 'Show map'; if (on) { map?.invalidateSize(); if (map && !area && place) map.setView([place[1], place[2]], 10); pins() } else if (map) { area = null; if (map.getZoom() > CONFIG.start.zoom) area = view; refresh() } });
const get = (u, d) => fetch(u).then(r => r.ok ? r.json() : d).catch(() => d);
async function start(state) {
  if (state?.bk) bk = state.bk;
  window.claude?.hot?.snapshot?.(() => ({ bk }));
  const [codes, geo, pl, ...sets] = await Promise.all([get('data/outcodes.json', {}), get('data/land.json', { type: 'FeatureCollection', features: [] }), get('data/places.json', []), ...[...(CONFIG.booking ? CONFIG.bookingFiles : []), ...CONFIG.files].map(u => get(u, []))]);
  places = pl; outcodes = codes; sites = sets.flat();
  if (CONFIG.website) for (const s of sites) if (s.photoLink) s.photo = { ...s.photoLink, file: remote(s.photoLink, 960), small: remote(s.photoLink, 330) }; indexPlaces();
  const real = sites.filter(s => !s.example).length;
  $('#srcnote').innerHTML = real ? `${real.toLocaleString('en-GB')} real sites come from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL). Photos marked Nearby show the area around a site, not the site, and come from <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>; open the site for the photographer and licence. Postcodes contain OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, and ONS data under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>.${CONFIG.booking ? ' Sites tagged Example are made up to show booking.' : ''}` : 'These sites are made up to show how the app works.';
  initMap(geo); if (map && real) map.attributionControl.addAttribution('Sites © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
  if (f.q) await search(); else { refresh(); if (innerWidth >= 800) follow() } route(); addEventListener('hashchange', route);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
