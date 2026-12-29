# FindMeAspot

Find UK campsites that take campervans, motorhomes, caravans and RVs. A plain website with no build step: GitHub Pages serves this folder as it is.

- `config.js`: commission, countries, facility names
- `data/sites.json`: real sites, from OpenStreetMap
- `data/added.json`: sites added by hand, merged into `sites.json` by `tools/build.py`
- `data/partners.json`: invented example sites, used to try booking

Booking is a trial: it takes no payment and contacts nobody. The site asks search engines not to list it until the `robots` tag is removed from `index.html`.

## Credits

Site and place data © OpenStreetMap contributors, available under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/). Great Britain postcodes contain OS data © Crown copyright and database right 2026, Royal Mail data © Royal Mail copyright and database right 2026, and ONS data under the Open Government Licence v3.0. Northern Ireland postcode districts come from OpenStreetMap, because BT postcode data needs a separate commercial licence. Map tiles © OpenStreetMap contributors. Photos are from Wikimedia Commons and credited on each page. Map code: Leaflet (BSD-2-Clause). Icons: Lucide (ISC).
