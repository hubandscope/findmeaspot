# builds the GitHub Pages copy from the app source
S=${1:-$HOME/fma}; O=${2:-$HOME/site}; mkdir -p $O/data $O/vendor $O/tools
cp $S/*.js $S/styles.css $S/index.html $O/; cp -r $S/data/. $O/data/; cp $HOME/work/npm/node_modules/leaflet/dist/leaflet.js $HOME/work/npm/node_modules/leaflet/dist/leaflet.css $O/vendor/
sed -i 's#https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.#vendor/leaflet.#; s#<meta name="viewport"#<meta name="robots" content="noindex"><!-- remove this tag at launch -->\n<meta name="description" content="Find UK campsites that take campervans, motorhomes, caravans and RVs, with facilities, prices and places nearby.">\n<meta name="viewport"#; /claude:search/d' $O/index.html
sed -i "s#^const CONFIG = {#const CONFIG = {\n  website: true,             // public website: street map and photos load from OpenStreetMap and Wikimedia#" $O/config.js
touch $O/.nojekyll; cp $HOME/work/{build,match,commons,photos}.py $HOME/work/{website,ov,fetch5}.sh $HOME/work/browsers.js $O/tools/

# fonts are served from our own site, so visitors' browsers do not contact Google
F=$HOME/work/npm/node_modules/@fontsource; mkdir -p $O/vendor/fonts
for w in 400 600 700 800; do cp $F/overpass/files/overpass-latin-$w-normal.woff2 $O/vendor/fonts/; done
cp $F/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2 $O/vendor/fonts/; cp $F/overpass/LICENSE $O/vendor/fonts/LICENSE-Overpass.txt; cp $F/barlow-condensed/LICENSE $O/vendor/fonts/LICENSE-BarlowCondensed.txt
{ for w in 400 600 700 800; do echo "@font-face{font-family:Overpass;font-weight:$w;font-display:swap;src:url(fonts/overpass-latin-$w-normal.woff2) format('woff2')}"; done; echo "@font-face{font-family:'Barlow Condensed';font-weight:800;font-display:swap;src:url(fonts/barlow-condensed-latin-800-normal.woff2) format('woff2')}"; } > $O/vendor/fonts.css
sed -i 's#<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>#<link rel="stylesheet" href="vendor/fonts.css">#' $O/index.html
cp $HOME/work/connect.html $O/
