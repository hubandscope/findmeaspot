// Settings you are most likely to change.
const CONFIG = {
  website: true,             // public website: street map and photos load from OpenStreetMap and Wikimedia
  booking: false,            // true brings back trial booking, fees, My trips and the example sites
  ownerForm: { url: '', note: '' }, // where the site owner form is sent; while empty the page says it opens soon
  bookingFee: 3,             // pounds added to each booking, always shown beside the price
  commission: 0.10,          // share of each booking kept by FindMeAspot, paid by the site
  maxNights: 28,
  countries: { GB: { name: 'United Kingdom', locale: 'en-GB', currency: 'GBP' } }, // add a country here, then its sites in data/
  start: { lat: 54.2, lon: -3.2, zoom: 6 },
  files: ['data/sites.json'],
  bookingFiles: ['data/partners.json'], // invented example sites, loaded only when booking is true
};
const FAC = {
  electric: 'Electric hook-up', water: 'Fresh water', waste: 'Waste disposal', toilets: 'Toilets', showers: 'Showers',
  pool: 'Swimming pool', hard: 'Hardstanding', wifi: 'Wi-Fi', laundry: 'Laundry', dogs: 'Dogs welcome', shop: 'Shop on site',
  food: 'Food on site', play: 'Play area', access: 'Accessible facilities', bbq: 'Barbecues allowed', winter: 'Open all year',
};
const NEAR = { food: ['Food', 'food'], pub: ['Pub', 'pub'], shop: ['Shopping', 'shop'], fuel: ['Fuel', 'fuel'], bus: ['Bus', 'bus'] };
const VISIT = [
  ['Days out', { sight: 'Attraction', castle: 'Castle or country house', old: 'Historic site', museum: 'Museum', zoo: 'Zoo or aquarium', fun: 'Theme park' }],
  ['Outdoors', { beach: 'Beach', view: 'Viewpoint', nature: 'Nature reserve or country park', garden: 'Garden', falls: 'Waterfall' }],
  ['Activities and shows', { splash: 'Water park', boat: 'Boat hire', ride: 'Horse riding', bowl: 'Bowling', ice: 'Ice rink', film: 'Cinema', stage: 'Theatre' }],
];
