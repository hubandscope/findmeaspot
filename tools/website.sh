# builds the GitHub Pages copy from the app source
S=${1:-$HOME/fma}; O=${2:-$HOME/site}; mkdir -p $O/data $O/vendor $O/tools
cp $S/*.js $S/styles.css $S/index.html $O/; cp $S/data/*.json $O/data/; cp $HOME/work/npm/node_modules/leaflet/dist/leaflet.js $HOME/work/npm/node_modules/leaflet/dist/leaflet.css $O/vendor/
sed -i 's#https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.#vendor/leaflet.#; s#<meta name="viewport"#<meta name="robots" content="noindex"><!-- remove this tag at launch -->\n<meta name="description" content="Find UK campsites that take campervans, motorhomes, caravans and RVs, with facilities, prices and places nearby.">\n<meta name="viewport"#; /claude:search/d' $O/index.html
sed -i "s#^const CONFIG = {#const CONFIG = {\n  website: true,             // public website: street map and photos load from OpenStreetMap and Wikimedia#" $O/config.js
touch $O/.nojekyll; cp $HOME/work/{build,match,commons,photos}.py $HOME/work/{website,ov,fetch5}.sh $HOME/work/browsers.js $O/tools/
