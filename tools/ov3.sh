# ov3.sh out query : patient version for a busy server
for i in $(seq 60); do
code=$(curl -s -m 200 -A "campsite-finder-data/1.0" -o "$1.tmp" -w '%{http_code}' --data-urlencode "data=$2" https://overpass.kumi.systems/api/interpreter); sz=$(stat -c %s "$1.tmp" 2>/dev/null || echo 0); echo "$(date +%T) $1 $code $sz"
if [ "$code" = 200 ] && [ "$sz" -gt 300 ] && ! grep -qE 'runtime error|<\?xml|<html' "$1.tmp"; then mv "$1.tmp" "$1"; exit 0; fi; sleep 7; done; exit 1
