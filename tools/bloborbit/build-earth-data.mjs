// Builds public/products/bloborbit/data/earth-data.js from Natural Earth (public domain, naturalearthdata.com).
//
// Only needed if the map itself should change. Download these GeoJSON files into one folder from
// https://github.com/nvkelso/natural-earth-vector/tree/master/geojson and run:
//   node tools/bloborbit/build-earth-data.mjs <folder>
//
//   ne_50m_land, ne_110m_lakes, ne_50m_admin_0_countries, ne_50m_geography_marine_polys,
//   ne_50m_geography_regions_polys, ne_50m_populated_places_simple
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src) throw new Error("Pass the folder that holds the Natural Earth GeoJSON files");
const load = (name) => JSON.parse(fs.readFileSync(path.join(src, `${name}.geojson`), "utf8")).features;
const prop = (f, key) => f.properties[key] ?? f.properties[key.toUpperCase()] ?? f.properties[key.toLowerCase()];
const rad = Math.PI / 180;

/** Calls paint(x, y) for each grid cell whose centre is inside the feature. Row 0 is the north pole. */
function fill(feature, w, h, paint) {
  const g = feature.geometry;
  if (!g) return;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  for (const rings of polys) {
    let lo = 90, hi = -90;
    for (const [, lat] of rings[0]) { lo = Math.min(lo, lat); hi = Math.max(hi, lat); }
    const y0 = Math.max(0, Math.floor(((90 - hi) / 180) * h)), y1 = Math.min(h - 1, Math.ceil(((90 - lo) / 180) * h));
    for (let y = y0; y <= y1; y++) {
      const lat = 90 - ((y + 0.5) / h) * 180, xs = [];
      for (const ring of rings) for (let i = 0; i < ring.length - 1; i++) {
        const [ax, ay] = ring[i], [bx, by] = ring[i + 1];
        if (ay > lat !== by > lat) xs.push(ax + ((lat - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.ceil(((xs[k] + 180) / 360) * w - 0.5), to = Math.floor(((xs[k + 1] + 180) / 360) * w - 0.5);
        for (let x = from; x <= to; x++) paint(((x % w) + w) % w, y);
      }
    }
  }
}

// Land and water, quarter-degree cells
const LW = 1440, LH = 720, land = new Uint8Array(LW * LH);
for (const f of load("ne_50m_land")) fill(f, LW, LH, (x, y) => { land[y * LW + x] = 1; });
const lakes = load("ne_110m_lakes");
for (const f of lakes) fill(f, LW, LH, (x, y) => { land[y * LW + x] = 0; });

// Signed distance to the coast in 1/16 degree, on a 1 degree grid of points (land is positive)
const SW = 360, SH = 181, REACH = 7.9, coast = new Int8Array(SW * SH);
for (let j = 0; j < SH; j++) {
  const lat = 90 - j, cosLat = Math.max(0.02, Math.cos(lat * rad));
  for (let i = 0; i < SW; i++) {
    const cx = i * 4, cy = Math.min(LH - 1, j * 4), here = land[cy * LW + (cx % LW)];
    let best = REACH * REACH;
    const span = Math.min(LW / 2, Math.ceil((REACH * 4) / cosLat));
    for (let dy = -32; dy <= 31; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= LH || (dy * dy) / 16 > best) continue;
      for (let dx = -span; dx < span; dx++) {
        if (land[y * LW + ((cx + dx + LW) % LW)] === here) continue;
        const ex = ((dx + 0.5) / 4) * cosLat, ey = (dy + 0.5) / 4, d = ex * ex + ey * ey;
        if (d < best) best = d;
      }
    }
    coast[j * SW + i] = Math.round(Math.sqrt(best) * 16) * (here ? 1 : -1);
  }
}

// Ground type on 1 degree cells: 0 temperate, 1 rainforest, 2 desert, 3 dry grass, 4 northern forest, 5 ice; +8 for mountains
const GW = 360, GH = 180, ground = new Uint8Array(GW * GH);
for (let y = 0; y < GH; y++) {
  const lat = 89.5 - y;
  for (let x = 0; x < GW; x++) {
    const lon = x - 179.5;
    // Wobble the climate bands so they do not end in ruler-straight lines
    const a = Math.abs(lat + 1.8 * Math.sin(lon * 0.19) + 1.3 * Math.sin(lon * 0.47 + 2) + 0.9 * Math.sin(lon * 1.1 + lat * 0.3));
    const greenland = lat > 60 && lon > -58 && lon < -18 && !(lon < -52 && lat < 66);
    ground[y * GW + x] = lat < -60 || lat > 78 || greenland ? 5 : a > 52 ? 4 : a < 9 ? 1 : a < 17 ? 3 : 0;
  }
}
const regions = load("ne_50m_geography_regions_polys");
const kind = (f) => String(prop(f, "featurecla")).toLowerCase();
for (const f of regions) if (kind(f) === "desert") fill(f, GW, GH, (x, y) => { ground[y * GW + x] = 2; });
for (const f of regions) if (kind(f).startsWith("range")) fill(f, GW, GH, (x, y) => { ground[y * GW + x] |= 8; });

// Names of the place below, on half-degree cells
const PW = 720, PH = 360, place = new Uint16Array(PW * PH), names = [""];
const nameId = (name) => { const at = names.indexOf(name); return at > 0 ? at : names.push(name) - 1; };
const WITH_THE = /^(United |Netherlands|Philippines|Bahamas|Maldives|Seychelles|Comoros|Solomon Is|Marshall Is|Central African|Dominican Republic|Falkland|Faroe|Cayman|Cook Is|Democratic Republic|Republic of|Gambia|Czech Republic)/;
const RENAME = { "Siachen Glacier": "Karakoram mountains", "INDIAN OCEAN": "Indian Ocean", "Tikahtnu Inlet": "Cook Inlet", "SOUTHERN OCEAN": "Southern Ocean" };
const RENAME_LONG = {
  "United States of America": "United States", "Republic of Korea": "South Korea", "Dem. Rep. Korea": "North Korea",
  "Lao PDR": "Laos", "Russian Federation": "Russia", "Brunei Darussalam": "Brunei", "Kingdom of eSwatini": "Eswatini",
  "Republic of Cabo Verde": "Cabo Verde", "Falkland Islands / Malvinas": "Falkland Islands", "The Gambia": "Gambia",
  "Faeroe Islands": "Faroe Islands", "Heard I. and McDonald Islands": "Heard and McDonald Islands",
};
const tidy = (s) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/ Of /g, " of ") : s);
const seaName = (n) => (/^(?!Bay)\S+ (Bay|Inlet)$|^Hudson/.test(n) ? n : `the ${n}`);
const marine = load("ne_50m_geography_marine_polys").sort((a, b) => (prop(a, "scalerank") ?? 0) - (prop(b, "scalerank") ?? 0));
for (const f of marine) {
  const raw = prop(f, "name_en") || prop(f, "name");
  if (!raw) continue;
  const id = nameId(seaName(tidy(RENAME[raw] ?? raw)));
  fill(f, PW, PH, (x, y) => { place[y * PW + x] = id; });
}
const country = new Uint8Array(PW * PH);
for (const f of load("ne_50m_admin_0_countries")) {
  const raw = prop(f, "name_long"), n = RENAME[raw] ?? RENAME_LONG[raw] ?? raw, id = nameId(WITH_THE.test(n) ? `the ${n}` : n);
  fill(f, PW, PH, (x, y) => { place[y * PW + x] = id; country[y * PW + x] = 1; });
}
for (const f of lakes) {
  const n = (prop(f, "name_en") || prop(f, "name"))?.replace("Nyanza", "Victoria");
  if (n) { const id = nameId(/sea$/i.test(n) ? `the ${n}` : /lake/i.test(n) ? n : n === "Great Salt" || n.startsWith("Great ") ? `${n} Lake` : `Lake ${n}`); fill(f, PW, PH, (x, y) => { place[y * PW + x] = id; }); }
}
// Close the thin gaps between coastlines and sea outlines
for (let pass = 0; pass < 40 && place.includes(0); pass++) {
  const prev = place.slice();
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    if (prev[y * PW + x]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const yy = y + dy, id = yy >= 0 && yy < PH && prev[yy * PW + ((x + dx + PW) % PW)];
      if (id) { place[y * PW + x] = id; break; }
    }
  }
}

// The two big oceans are usually spoken of as north and south
for (const ocean of ["Atlantic", "Pacific"]) {
  const whole = nameId(`the ${ocean} Ocean`), south = nameId(`the South ${ocean} Ocean`);
  for (let i = (PW * PH) / 2; i < place.length; i++) if (place[i] === whole) place[i] = south;
  names[whole] = `the North ${ocean} Ocean`;
}

// Cities for the night lights: [lon, lat, size 1-9]
const cities = load("ne_50m_populated_places_simple")
  .map((f) => ({ p: f.geometry.coordinates, pop: prop(f, "pop_max") || 0 }))
  .filter((c) => c.pop > 250000).sort((a, b) => b.pop - a.pop)
  .map((c) => [+c.p[0].toFixed(1), +c.p[1].toFixed(1), Math.max(1, Math.min(9, Math.round(Math.log2(c.pop / 125000))))]);
// Warm haze around the cities on 1 degree cells
const glow = new Uint8Array(GW * GH);
for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
  const lat = 89.5 - y, lon = x - 179.5;
  let sum = 0;
  for (const [clon, clat, size] of cities) {
    const dy = clat - lat;
    if (Math.abs(dy) > 7) continue;
    const dx = (((clon - lon + 540) % 360) - 180) * Math.cos(lat * rad), d2 = dx * dx + dy * dy;
    if (d2 < 49) sum += size * Math.exp(-d2 / 2.2);
  }
  glow[y * GW + x] = Math.min(15, Math.round(sum * 1.5));
}

// Run-length text: "value.count" in base 36, comma separated
const rle = (arr) => {
  const out = [];
  for (let i = 0; i < arr.length;) {
    let n = 1;
    while (i + n < arr.length && arr[i + n] === arr[i]) n++;
    out.push(n > 1 ? `${arr[i].toString(36)}.${n.toString(36)}` : arr[i].toString(36));
    i += n;
  }
  return out.join(",");
};
const data = { coast: rle(coast), ground: rle(ground), glow: rle(glow), place: rle(place), names, cities };
const dest = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../public/products/bloborbit/data/earth-data.js");
fs.writeFileSync(dest, `/* Generated by tools/bloborbit/build-earth-data.mjs from Natural Earth (public domain). Do not edit by hand. */\nwindow.BO = window.BO || {};\nBO.earthData = ${JSON.stringify(data)};\n`);
console.log({ bytes: fs.statSync(dest).size, names: names.length, cities: cities.length, unnamed: place.filter((v) => !v).length, landCells: land.reduce((a, b) => a + b, 0) / land.length });
console.log(names.join(" | "));
