# FindMeAspot

Find UK campsites that take campervans, motorhomes, caravans and RVs. A plain website with no build step: GitHub Pages serves this folder as it is.

- `config.js`: commission, countries, facility names
- `data/sites.json`: real sites, from OpenStreetMap
- `data/added.json`: sites added by hand, merged into `sites.json` by `tools/build.py`
- `data/partners.json`: invented example sites, used to try booking

Booking is a trial: it takes no payment and contacts nobody. The site asks search engines not to list it until the `robots` tag is removed from `index.html`.

## Credits

Site and place data © OpenStreetMap contributors, available under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/). Map tiles © OpenStreetMap contributors. Photos are from Wikimedia Commons and credited on each page. Map code: Leaflet (BSD-2-Clause). Icons: Lucide (ISC).
