/*
 * Makes the small height files BlobDrive loads for its real places (Grand Canyon, Mount Fuji).
 *
 *   node tools/blobdrive-terrain/make.mjs [--only canyon|fuji] [--preview <folder>]
 *
 * Source: AWS Terrain Tiles (terrarium PNGs, no key). Height in metres = R * 256 + G + B / 256 - 32768.
 * The PNGs are decoded here byte by byte (no image library), so no color management can shift a height.
 * Tiles are cached in the system temp folder. The game never talks to AWS: it only reads the .bin files.
 *
 * Output, public/products/blobdrive/terrain/<id>.bin, all little-endian int16:
 *   [0] 0x4442 magic  [1] version  [2] n (grid is n x n)  [3] step between grid points, 1/100 unit
 *   [4] x of the first grid point  [5] z of the first grid point (units)  [6] number of tour points
 *   then tour points (x, z pairs, units), then n * n heights in 1/100 unit, row by row, north to south.
 * Game axes: +x is east, +z is south, and (0, 0) is where the car starts. Water level is 0.
 *
 * If you change an output file, raise its `v` in the LANDS table in index.html, so no two players mix versions.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../public/products/blobdrive/terrain');
const CACHE = path.join(os.tmpdir(), 'blobdrive-terrain-tiles');
const pv = process.argv.indexOf('--preview');
const PREVIEW = pv > 0 ? process.argv[pv + 1] : '';
const TILE = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- tiles ---------- */
function decodePng(buf) {
  let p = 8, w = 0, h = 0, ch = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = { 2: 3, 6: 4 }[d[9]];
      if (d[8] !== 8 || !ch || d[12]) throw new Error('unexpected PNG layout');
    } else if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = w * ch, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)];
    for (let i = 0; i < row; i++) {
      const a = i >= ch ? px[y * row + i - ch] : 0, b = y ? px[(y - 1) * row + i] : 0, c = y && i >= ch ? px[(y - 1) * row + i - ch] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * row + i] = raw[y * (row + 1) + 1 + i] + add;
    }
  }
  const m = new Float64Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = px[i * ch] * 256 + px[i * ch + 1] + px[i * ch + 2] / 256 - 32768;
  return m;
}
const tiles = new Map();
async function tile(z, x, y) {
  const k = `${z}-${x}-${y}`;
  if (tiles.has(k)) return tiles.get(k);
  const f = path.join(CACHE, k + '.png');
  if (!fs.existsSync(f)) {
    const r = await fetch(TILE(z, x, y));
    if (!r.ok) throw new Error(`${r.status} for ${TILE(z, x, y)}`);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  const m = decodePng(fs.readFileSync(f));
  tiles.set(k, m);
  return m;
}
const ZOOM = 12;
function toPixel(lat, lon) {
  const s = 256 * 2 ** ZOOM, r = lat * Math.PI / 180;
  return [(lon + 180) / 360 * s - 0.5, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * s - 0.5];
}
async function metres(lat, lon) {
  const [px, py] = toPixel(lat, lon), x = Math.floor(px), y = Math.floor(py), fx = px - x, fy = py - y;
  const at = async (a, b) => (await tile(ZOOM, a >> 8, b >> 8))[(b & 255) * 256 + (a & 255)];
  return mix(mix(await at(x, y), await at(x + 1, y), fx), mix(await at(x, y + 1), await at(x + 1, y + 1), fx), fy);
}

/* ---------- grid ---------- */
/* A place is a square of n x n points, `step` units apart, centred on lat/lon. One unit is `mpu` metres. */
class Grid {
  constructor(o) { Object.assign(this, o); this.h = new Float64Array(o.n * o.n); this.mid = (o.n - 1) / 2; }
  ij(lat, lon) {
    const e = (lon - this.lon) * 111320 * Math.cos(this.lat * Math.PI / 180), s = (this.lat - lat) * 110950;
    return [e / this.mpu / this.step + this.mid, s / this.mpu / this.step + this.mid];
  }
  latlon(i, j) {
    return [this.lat - (j - this.mid) * this.step * this.mpu / 110950, this.lon + (i - this.mid) * this.step * this.mpu / (111320 * Math.cos(this.lat * Math.PI / 180))];
  }
  async load() {
    const q = [-1 / 3, 0, 1 / 3], n = this.n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = 0;
      for (const b of q) for (const a of q) { const [la, lo] = this.latlon(i + a, j + b); s += await metres(la, lo); }
      this.h[j * n + i] = s / 9;
    }
  }
  at(i, j) { return this.h[clamp(j, 0, this.n - 1) * this.n + clamp(i, 0, this.n - 1)]; }
  /* Same uniform cubic B-spline as demH() in the game */
  smooth(x, z) {
    const i = Math.floor(x), j = Math.floor(z), w = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const a = w(x - i), b = w(z - j); let s = 0;
    for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) s += a[u] * b[v] * this.at(i + u - 1, j + v - 1);
    return s;
  }
  slope(x, z) {
    const e = 1.5 / this.step;
    return Math.hypot(this.smooth(x + e, z) - this.smooth(x - e, z), this.smooth(x, z + e) - this.smooth(x, z - e)) / 3;
  }
  /* Slump anything steeper than max(i, j), moving ground downhill until it holds */
  slump(max, rounds) {
    const n = this.n, h = this.h, nb = [[1, 0, 1], [0, 1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2]];
    for (let r = 0; r < rounds; r++) {
      let moved = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [di, dj, d] of nb) {
        const a = i + di, b = j + dj;
        if (a >= n || b >= n || b < 0) continue;
        const p = j * n + i, q = b * n + a, df = h[p] - h[q], lim = max(i, j) * this.step * d;
        if (Math.abs(df) > lim) { const m = (Math.abs(df) - lim) * 0.25 * Math.sign(df); h[p] -= m; h[q] += m; moved += Math.abs(m); }
      }
      if (moved < 0.5) break;
    }
  }
  /* Cheapest way between two grid points. cost(p, q, dist) prices one step. */
  path(from, to, cost) {
    const n = this.n, best = new Float64Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), heap = [];
    const push = (c, k) => { let i = heap.push([c, k]) - 1; while (i) { const u = (i - 1) >> 1; if (heap[u][0] <= heap[i][0]) break; [heap[u], heap[i]] = [heap[i], heap[u]]; i = u; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    for (const s of from) { best[s] = 0; push(0, s); }
    const goal = new Set(to); let end = -1;
    while (heap.length) {
      const [c, k] = pop();
      if (c > best[k]) continue;
      if (goal.has(k)) { end = k; break; }
      const i = k % n, j = (k - i) / n;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        if ((!di && !dj) || (di % 2 === 0 && dj % 2 === 0)) continue;
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const q = b * n + a, nc = c + cost(k, q, Math.hypot(di, dj) * this.step);
        if (nc < best[q]) { best[q] = nc; prev[q] = k; push(nc, q); }
      }
    }
    const out = []; for (let k = end; k >= 0; k = prev[k]) out.push([k % n, Math.floor(k / n)]);
    return out.reverse();
  }
  /* Nearest point on a polyline: distance in units and position along it */
  near(line, i, j) {
    let bd = Infinity, bt = 0;
    for (let k = 0; k + 1 < line.length; k++) {
      const [x0, y0] = line[k], [x1, y1] = line[k + 1], dx = x1 - x0, dy = y1 - y0;
      const t = clamp(((i - x0) * dx + (j - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(i - x0 - dx * t, j - y0 - dy * t);
      if (d < bd) { bd = d; bt = k + t; }
    }
    return [bd * this.step, bt];
  }
}
/* Even spacing (in units) plus a little rounding of the corners */
function relax(g, line, gap, rounds) {
  let l = line.map((p) => p.slice());
  for (let r = 0; r < rounds; r++) l = l.map((p, i) => (i === 0 || i === l.length - 1 ? p : [0, 1].map((k) => (l[i - 1][k] + 2 * p[k] + l[i + 1][k]) / 4)));
  const out = [l[0]]; let left = gap / g.step;
  for (let i = 0; i + 1 < l.length; i++) {
    let a = l[i]; const b = l[i + 1];
    for (;;) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < left) { left -= d; break; } a = [mix(a[0], b[0], left / d), mix(a[1], b[1], left / d)]; out.push(a); left = gap / g.step; }
  }
  return out;
}
/* Cut and fill a drivable track: grade never above `grade`, flat for `half` units each side, blended out by `reach` */
function track(g, line, grade, half, reach) {
  const y = line.map(([i, j]) => g.smooth(i, j)), gap = (k) => Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]) * g.step;
  for (let r = 0; r < 4000; r++) {
    let worst = 0;
    for (let k = 1; k < y.length; k++) { const lim = grade * gap(k), d = y[k] - y[k - 1]; if (Math.abs(d) > lim) { const m = (Math.abs(d) - lim) / 2 * Math.sign(d); y[k] -= m; y[k - 1] += m; worst = Math.max(worst, Math.abs(m)); } }
    if (worst < 0.01) break;
  }
  for (let r = 0; r < 6; r++) for (let k = 1; k + 1 < y.length; k++) y[k] = (y[k - 1] + 2 * y[k] + y[k + 1]) / 4;
  for (let j = 0; j < g.n; j++) for (let i = 0; i < g.n; i++) {
    const [d, t] = g.near(line, i, j);
    if (d > reach) continue;
    const k = Math.min(y.length - 2, Math.floor(t)), v = mix(y[k], y[k + 1], t - k), p = j * g.n + i;
    g.h[p] = mix(v, g.h[p], sstep(half, reach, d));
  }
}
const cells = (g, pts) => pts.map(([i, j]) => Math.round(j) * g.n + Math.round(i));

/* ---------- places ---------- */
/* Grand Canyon: South Rim village at the bottom, Phantom Ranch in the middle, North Rim at the top. 20x smaller. */
async function canyon() {
  const g = new Grid({ id: 'canyon', lat: 36.118, lon: -112.108, mpu: 20, step: 5, n: 257 }), n = g.n;
  await g.load();
  /* The Colorado is the cheapest way across the map at low height. Level out its fall so one water level fits. */
  const edge = (i) => { let b = 0; for (let j = 0; j < n; j++) if (g.at(i, j) < g.at(i, b)) b = j; return b * n + i; };
  const low = Math.min(...g.h);
  let river = g.path([edge(0)], [edge(n - 1)], (p, q, d) => d * (1 + ((g.h[q] - low) / 25) ** 2));
  let s = [0, 0, 0, 0, 0]; for (const [i, j] of river) { s[0]++; s[1] += i; s[2] += g.at(i, j); s[3] += i * i; s[4] += i * g.at(i, j); }
  const fall = (s[0] * s[4] - s[1] * s[2]) / (s[0] * s[3] - s[1] ** 2), level = (s[2] - fall * s[1]) / s[0];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.h[j * n + i] = (g.h[j * n + i] - level - fall * i) / g.mpu;
  river = relax(g, river, 8, 6);
  /* Open the gorge a little: shallow river, a flat bank on both sides wide enough to drive, then the walls */
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [d] = g.near(river, i, j), p = j * n + i;
    if (d < 90) {
      const bank = d < 32 ? mix(-2.4, 2.2, sstep(6, 15, d)) + Math.max(0, d - 15) * 0.05 : 3.05 + (d - 32) * 1.0;
      g.h[p] = d < 32 ? bank : Math.min(Math.max(g.h[p], 2.2), bank);
    }
  }
  g.slump(() => 1.15, 200);
  /* The way down, picked by slope alone. It starts at the Bright Angel trailhead. */
  const start = g.ij(36.0535, -112.1405), bank = [];
  for (let k = 0; k < river.length; k++) { const [i, j] = river[k]; const [a, b] = g.ij(36.0985, -112.100); if (Math.hypot(i - a, j - b) * g.step < 70) bank.push([i, j]); }
  const down = relax(g, g.path(cells(g, [start]), cells(g, bank), (p, q, d) => {
    const gr = Math.abs(g.h[p] - g.h[q]) / d;
    return d * (1 + (gr / 0.22) ** 3) ;
  }), 8, 10);
  while (g.near(river, ...down[down.length - 1])[0] < 23) down.pop();
  track(g, down, 0.3, 10, 34);
  /* Then along the river bank, on the side the trail arrives */
  const [ei, ej] = down[down.length - 1], at = Math.round(g.near(river, ei, ej)[1]), walk = [];
  const nrm = (k) => { const a = river[Math.max(0, k - 2)], b = river[Math.min(river.length - 1, k + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const nn = nrm(at), side = Math.sign((ei - river[at][0]) * nn[0] + (ej - river[at][1]) * nn[1]);
  for (let k = at + 3; k < river.length && k < at + 34; k++) { const [a, b] = nrm(k); walk.push([river[k][0] + a * side * 23 / g.step, river[k][1] + b * side * 23 / g.step]); }
  /* A flat spot at the far end, wide enough to turn the car around */
  const [ti, tj] = walk[walk.length - 1];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.hypot(i - ti, j - tj) * g.step, p = j * n + i;
    if (d < 60 && g.near(river, i, j)[0] > 15) g.h[p] = mix(2.8, g.h[p], sstep(28, 60, d));
  }
  return finish(g, start, down.concat(relax(g, walk, 8, 8)));
}

/* Mount Fuji from the lake side: Lake Kawaguchi at the top of the map, the summit below the middle. 25x smaller. */
async function fuji() {
  const g = new Grid({ id: 'fuji', lat: 35.405, lon: 138.735, mpu: 25, step: 6, n: 289 }), n = g.n;
  await g.load();
  const lakes = [[35.5105, 138.7330], [35.42, 138.877], [35.4985, 138.686], [35.4915, 138.609], [35.463, 138.585]];
  const lake = new Uint8Array(n * n), lakeH = [];
  for (const [la, lo] of lakes) {
    const [i, j] = g.ij(la, lo).map(Math.round), h0 = g.at(i, j), todo = [j * n + i]; let c = 0;
    while (todo.length) {
      const k = todo.pop();
      if (k < 0 || k >= n * n || lake[k] || Math.abs(g.h[k] - h0) > 6) continue;
      lake[k] = lakeH.length + 1; c++;
      todo.push(k - 1, k + 1, k - n, k + n);
    }
    lakeH.push(h0); console.log('  lake', la, lo, h0.toFixed(0) + ' m', c, 'cells');
  }
  /* The land falls away to the sea in the south; flatten everything below the lakes so it stays dry */
  const low = (u) => (u > 7 ? u : 7 - 4 * (1 - Math.exp((u - 7) / 4)));
  for (let k = 0; k < n * n; k++) g.h[k] = low((g.h[k] - 830) / g.mpu);
  const top = g.h.indexOf(Math.max(...g.h)), ti = top % n, tj = Math.floor(top / n);
  g.slump((i, j) => mix(0.47, 0.75, sstep(330, 420, Math.hypot(i - ti, j - tj) * g.step)), 400);
  /* The lakes really sit at different heights. Sink each one, with its shore, to the one water level. */
  const drop = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const R = 11; let bd = R + 1, w = 0;
    for (let b = Math.max(0, j - R); b <= Math.min(n - 1, j + R); b++) for (let a = Math.max(0, i - R); a <= Math.min(n - 1, i + R); a++) {
      if (!lake[b * n + a]) continue; const d = Math.hypot(a - i, b - j); if (d < bd) { bd = d; w = lake[b * n + a]; }
    }
    if (w) drop[j * n + i] = (low((lakeH[w - 1] - 830) / g.mpu) + (bd === 0 ? 2.2 : -1.2)) * (1 - sstep(bd === 0 ? 0 : 1, R, bd));
  }
  for (let k = 0; k < n * n; k++) g.h[k] = lake[k] ? -2 : Math.max(g.h[k] - drop[k], 0.9);
  const start = g.ij(35.4865, 138.7665), pit = g.ij(35.3628, 138.7308);
  /* The tour stops on the north rim, looking into the crater */
  const rim = [pit[0], pit[1] - 17 / g.step];
  const up = relax(g, g.path(cells(g, [start]), cells(g, [rim]), (p, q, d) => d * (1 + (Math.abs(g.h[p] - g.h[q]) / d / 0.3) ** 3 + (g.h[q] < 2.5 ? 30 : 0))), 8, 10);
  track(g, up, 0.36, 12, 40);
  /* The crater is only a few grid points wide, so the smoothing above fills it. Put its real 200 m back. */
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.h[j * n + i] -= 8 * (1 - sstep(3, 16, Math.hypot(i - pit[0], j - pit[1]) * g.step));
  return finish(g, start, up);
}

/* ---------- write ---------- */
function finish(g, start, tour) {
  const [si, sj] = start, x0 = Math.round(-si * g.step), z0 = Math.round(-sj * g.step);
  const pts = tour.filter((_, k) => k % 2 === 0 || k === tour.length - 1).map(([i, j]) => [Math.round(i * g.step + x0), Math.round(j * g.step + z0)]);
  const out = new Int16Array(7 + pts.length * 2 + g.n * g.n);
  out.set([0x4442, 1, g.n, Math.round(g.step * 100), x0, z0, pts.length]);
  pts.forEach((p, k) => out.set(p, 7 + k * 2));
  for (let k = 0; k < g.h.length; k++) out[7 + pts.length * 2 + k] = Math.round(g.h[k] * 100);
  fs.mkdirSync(OUT, { recursive: true });
  const f = path.join(OUT, g.id + '.bin');
  fs.writeFileSync(f, Buffer.from(out.buffer));
  let steep = 0; for (const [i, j] of tour) steep = Math.max(steep, g.slope(i, j));
  console.log(g.id, (fs.statSync(f).size / 1024).toFixed(0) + ' KB', 'heights', Math.min(...g.h).toFixed(1), 'to', Math.max(...g.h).toFixed(1), 'start', g.smooth(si, sj).toFixed(1),
    'origin', x0, z0, 'tour', tour.length, 'points from', g.smooth(...tour[0]).toFixed(1), 'to', g.smooth(...tour[tour.length - 1]).toFixed(1), 'steepest', steep.toFixed(2));
  if (PREVIEW) preview(g, tour);
}
/* Shaded relief with the tour in red, to check a place at a glance */
function preview(g, tour) {
  const k = 3, w = g.n * k, raw = Buffer.alloc((w * 3 + 1) * w), hi = Math.max(...g.h);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = x / k, j = y / k, h = g.smooth(i, j), sh = clamp(0.7 + (g.smooth(i + 0.5, j + 0.5) - g.smooth(i - 0.5, j - 0.5)) / g.step * 0.6, 0.15, 1.2), o = y * (w * 3 + 1) + 1 + x * 3;
    const c = h < 0 ? [60, 120, 200] : [90 + 150 * h / hi, 130 + 80 * h / hi, 90 + 120 * h / hi];
    c.forEach((v, q) => { raw[o + q] = clamp(v * sh, 0, 255); });
  }
  for (const [i, j] of tour) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = Math.round(j * k + a) * (w * 3 + 1) + 1 + Math.round(i * k + b) * 3; raw[o] = 255; raw[o + 1] = raw[o + 2] = 0; }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, c]); };
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(w, 4); hd[8] = 8; hd[9] = 2;
  fs.mkdirSync(PREVIEW, { recursive: true });
  fs.writeFileSync(path.join(PREVIEW, g.id + '.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

const PLACES = { canyon, fuji };
for (const id of Object.keys(PLACES)) if (!process.argv.includes('--only') || process.argv.includes(id)) await PLACES[id]();
