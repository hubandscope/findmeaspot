# ov.sh out query : writes only complete, non-empty answers
for i in $(seq 40); do
code=$(curl -s -m 100 -A "campsite-finder-data/1.0" -o "$1.tmp" -w '%{http_code}' --data-urlencode "data=$2" https://overpass.kumi.systems/api/interpreter)
sz=$(stat -c %s "$1.tmp"); echo "$1 $code $sz"
if [ "$code" = 200 ] && [ "$sz" -gt 2000 ] && ! grep -q 'runtime error' "$1.tmp"; then mv "$1.tmp" "$1"; exit 0; fi; sleep 15; done; exit 1
