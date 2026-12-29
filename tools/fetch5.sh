cd ~/work/osm; rm -f pl*.csv
S='[timeout:50][maxsize:134217728]'
n=0; for b in 49.8,-8.3,52,1.8 52,-8.3,53.7,1.8 53.7,-8.3,61,1.8; do n=$((n+1)); bash ../ov.sh pl$n.csv "[out:csv(::id,::lat,::lon,name,place;false)]$S[bbox:$b];node[place~\"^(city|town|village|suburb)\$\"][name];out;"; done
cat pl1.csv pl2.csv pl3.csv | sort -u > places.csv; echo PLACES
set -- 7 "52.7,-5,53.6,-2" 9 "53.6,-3.5,54.8,1" 10 "54,-8.3,55.4,-5.3" 11 "54.8,-5.3,56.2,-1" 12 "56.2,-8,61,0"
while [ $# -gt 0 ]; do [ $(stat -c %s poi$1.csv 2>/dev/null || echo 0) -gt 2000 ] || bash ../ov.sh poi$1.csv "[out:csv(::type,::id,::lat,::lon,name,amenity,shop,leisure,access,highway;false)]$S[bbox:$2];(nwr[amenity~\"^(restaurant|cafe|pub|fast_food|fuel|shower|toilets|bar)\$\"];nwr[shop~\"^(supermarket|convenience|farm|bakery|general|laundry)\$\"];nwr[leisure~\"^(swimming_pool|playground)\$\"];);out center;"; shift 2; done
bash ../ov.sh county2.csv "[out:csv(::type,::id,name,county;false)]$S;area[\"ISO3166-2\"~\"^GB-(SCT|WLS|NIR)\$\"]->.n;rel(area.n)[boundary=administrative][admin_level=6]->.r;.r map_to_area->.c;foreach.c->.x(node(area.x)[place~\"^(city|town|village|suburb)\$\"];convert node ::id=id(),name=\"\",county=x.set(t[\"name\"]);out;);"
echo ALLDONE
