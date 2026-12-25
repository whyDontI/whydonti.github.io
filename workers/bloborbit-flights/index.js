// Passes a small, shared copy of adsb.lol's flight positions to BlobOrbit.
// Browsers cannot read adsb.lol directly, and one shared copy keeps us far below its daily limit.
// Read only: it serves the fixed areas below and nothing else, and stores nothing about visitors.

const ALLOWED_ORIGINS = ["https://www.nikhilbuilds.xyz", "https://nikhilbuilds.xyz"];
const SOURCE = "https://api.adsb.lol/v2/lat/";
const RADIUS_NM = 250;             // the largest circle adsb.lol gives, about 460 km
const FRESH_MS = 5 * 60_000;       // each area is asked for at most this often
const SLOW_MS = 20 * 60_000;       // and this often once most of the day's budget is gone
const KEEP_MS = 20 * 60_000;       // never hand out a copy older than this
const RETRY_MS = 2 * 60_000;       // wait after a failure
const DAY_LIMIT = 400;             // adsb.lol allows 500 a day without a key
const MAX_BYTES = 3_000_000;
const TIMEOUT_MS = 8_000;
const MAX_PLANES = 150;

// Keep in step with AREAS in public/products/bloborbit/js/flights.js
export const AREAS = {
  london: [51.5, -0.5], frankfurt: [50, 8.5], madrid: [40.4, -3.6], rome: [42, 12.5], stockholm: [59.5, 18], istanbul: [41, 29],
  reykjavik: [64, -22], cairo: [30, 31.4], dubai: [25, 55], delhi: [28.5, 77], mumbai: [19, 73], bengaluru: [13, 77.6],
  bangkok: [13.7, 100.7], singapore: [1.3, 104], hongkong: [22.3, 114], shanghai: [31, 121.5], tokyo: [35.6, 139.8], sydney: [-33.9, 151],
  melbourne: [-37.7, 145], auckland: [-37, 174.8], johannesburg: [-26, 28], nairobi: [-1.3, 36.9], saopaulo: [-23.5, -46.5],
  buenosaires: [-34.8, -58.5], bogota: [4.7, -74.1], mexicocity: [19.4, -99], miami: [25.8, -80.3], newyork: [40.7, -73.8],
  chicago: [42, -87.9], dallas: [32.9, -97], denver: [39.8, -104.7], losangeles: [34, -118.3], seattle: [47.4, -122.3],
  anchorage: [61.2, -150], honolulu: [21.3, -157.9],
};

// Country of registration, from the block of 24-bit addresses each country hands out
const BLOCKS = [
  [0x008000, 0x00ffff, "ZA"], [0x010000, 0x017fff, "EG"], [0x020000, 0x027fff, "MA"], [0x040000, 0x040fff, "ET"], [0x04c000, 0x04cfff, "KE"],
  [0x06a000, 0x06afff, "QA"], [0x0ac000, 0x0acfff, "CO"], [0x0c2000, 0x0c2fff, "PA"], [0x0d0000, 0x0d7fff, "MX"], [0x300000, 0x33ffff, "IT"],
  [0x340000, 0x37ffff, "ES"], [0x380000, 0x3bffff, "FR"], [0x3c0000, 0x3fffff, "DE"], [0x400000, 0x43ffff, "GB"], [0x440000, 0x447fff, "AT"],
  [0x448000, 0x44ffff, "BE"], [0x450000, 0x457fff, "BG"], [0x458000, 0x45ffff, "DK"], [0x460000, 0x467fff, "FI"], [0x468000, 0x46ffff, "GR"],
  [0x470000, 0x477fff, "HU"], [0x478000, 0x47ffff, "NO"], [0x480000, 0x487fff, "NL"], [0x488000, 0x48ffff, "PL"], [0x490000, 0x497fff, "PT"],
  [0x498000, 0x49ffff, "CZ"], [0x4a0000, 0x4a7fff, "RO"], [0x4a8000, 0x4affff, "SE"], [0x4b0000, 0x4b7fff, "CH"], [0x4b8000, 0x4bffff, "TR"],
  [0x4c0000, 0x4c7fff, "RS"], [0x4ca000, 0x4cafff, "IE"], [0x4cc000, 0x4ccfff, "IS"], [0x4d0000, 0x4d03ff, "LU"], [0x4d2000, 0x4d27ff, "MT"],
  [0x502c00, 0x502fff, "LV"], [0x710000, 0x717fff, "SA"], [0x718000, 0x71ffff, "KR"], [0x738000, 0x73ffff, "IL"], [0x740000, 0x747fff, "JO"],
  [0x750000, 0x757fff, "MY"], [0x758000, 0x75ffff, "PH"], [0x760000, 0x767fff, "PK"], [0x768000, 0x76ffff, "SG"], [0x770000, 0x777fff, "LK"],
  [0x780000, 0x7bffff, "CN"], [0x7c0000, 0x7fffff, "AU"], [0x800000, 0x83ffff, "IN"], [0x840000, 0x87ffff, "JP"], [0x880000, 0x887fff, "TH"],
  [0x888000, 0x88ffff, "VN"], [0x896000, 0x896fff, "AE"], [0x899000, 0x8993ff, "TW"], [0x8a0000, 0x8a7fff, "ID"], [0xa00000, 0xafffff, "US"],
  [0xc00000, 0xc3ffff, "CA"], [0xc80000, 0xc87fff, "NZ"], [0xe00000, 0xe3ffff, "AR"], [0xe40000, 0xe7ffff, "BR"], [0xe80000, 0xe80fff, "CL"],
];
export function country(hex, reg) {
  const n = parseInt(hex, 16);
  if (!(n >= 0) || !/^[0-9a-f]{6}$/i.test(hex)) return "";
  if (n >= 0x780000 && n <= 0x7bffff && /^B-?[HKL]/.test(reg || "")) return "HK";
  const b = BLOCKS.find((x) => n >= x[0] && n <= x[1]);
  return b ? b[2] : "";
}

const num = (n) => typeof n === "number" && Number.isFinite(n);
const mixed = (hex) => { let h = 7; for (const c of hex) h = (h * 131 + c.charCodeAt(0)) % 100003; return h; };

// The compact format: { v, area, at, planes: [[lat, lon, direction in degrees, speed in km/h, height in m, callsign, country, position age in s], ...] }
// Airline style callsigns only (three letters, then a number). Private, military and privacy-listed aircraft are left out.
// The order is well mixed, so the first part of the list is an even sample.
export function shrink(area, raw) {
  const planes = [];
  for (const a of Array.isArray(raw && raw.ac) ? raw.ac : []) {
    const call = String(a.flight || "").trim();
    if (!/^[A-Z]{3}\d[A-Z0-9]{0,4}$/.test(call) || (a.dbFlags || 0) & 13) continue;
    if (!num(a.lat) || !num(a.lon) || !num(a.track) || !num(a.gs) || !num(a.alt_baro) || !num(a.seen_pos)) continue;
    if (a.gs < 60 || a.alt_baro < 500 || a.seen_pos > 60) continue;
    const hex = String(a.hex || "");
    planes.push([mixed(hex), [+a.lat.toFixed(2), +a.lon.toFixed(2), Math.round(a.track) % 360, Math.round(a.gs * 1.852), Math.round(a.alt_baro * 0.03048) * 10, call, country(hex, a.r), Math.round(a.seen_pos)]]);
  }
  planes.sort((x, y) => x[0] - y[0]);
  return { v: 1, area, at: num(raw && raw.now) ? raw.now : Date.now(), planes: planes.slice(0, MAX_PLANES).map((p) => p[1]) };
}

async function readSome(res) {
  const reader = res.body.getReader(), parts = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error("too big"); }
    parts.push(value);
  }
  return new Response(new Blob(parts)).json();
}

// One object for the whole world, so every visitor shares the same copies and the same daily count
export class FlightStore {
  constructor(ctx, env) { this.store = ctx.storage; this.env = env; this.busy = new Map(); }

  async fetch(request) {
    const area = new URL(request.url).pathname.slice(1);
    const kept = await this.store.get("area:" + area), budget = await this.budget();
    const age = kept ? Date.now() - kept.got : Infinity;
    if (age > (budget.used > DAY_LIMIT * 0.7 ? SLOW_MS : FRESH_MS)) {
      if (!this.busy.has(area)) this.busy.set(area, this.refresh(area).finally(() => this.busy.delete(area)));
      const fresh = await this.busy.get(area);
      if (fresh) return new Response(fresh);
    }
    if (age < KEEP_MS) return new Response(kept.body);
    const now = await this.budget(), rest = Date.now() < (now.waitUntil || 0) ? ", asked to wait until " + new Date(now.waitUntil).toISOString() : "";
    return new Response(`unavailable (source: ${(await this.store.get("problem")) || "none"}${rest}; asked ${now.used} times today)`, { status: 503 });
  }

  async budget() {
    const day = Math.floor(Date.now() / 86_400_000), b = (await this.store.get("budget")) || {};
    return b.day === day ? b : { day, used: 0, waitUntil: b.waitUntil || 0 };
  }

  async refresh(area) {
    const wait = (await this.store.get("wait:" + area)) || 0;
    const ok = await this.store.transaction(async () => {
      const b = await this.budget();
      if (b.used >= DAY_LIMIT || Date.now() < (b.waitUntil || 0) || Date.now() < wait) return false;
      b.used++; await this.store.put("budget", b);         // counted before asking, so a crash can never undercount
      return true;
    });
    if (!ok) return null;
    try {
      const [lat, lon] = AREAS[area], headers = { "User-Agent": "BlobOrbit flights helper" };
      if (this.env.ADSBLOL_KEY) headers["x-api-key"] = this.env.ADSBLOL_KEY;
      const res = await fetch(`${this.env.SOURCE || SOURCE}${lat}/lon/${lon}/dist/${RADIUS_NM}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status === 429) {
        const b = await this.budget();
        b.waitUntil = Date.now() + Math.min(86_400, Math.max(600, Number(res.headers.get("Retry-After")) || 3600)) * 1000;
        await this.store.put("budget", b);
      }
      if (!res.ok) throw new Error("status " + res.status);
      const body = JSON.stringify(shrink(area, await readSome(res)));
      await this.store.put("area:" + area, { got: Date.now(), body });
      return body;
    } catch (err) {
      await this.store.put("problem", String((err && err.message) || err).slice(0, 80));
      await this.store.put("wait:" + area, Date.now() + RETRY_MS);
      return null;
    }
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const local = env.ALLOW_LOCAL === "yes" && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
    if (!ALLOWED_ORIGINS.includes(origin) && !local) return new Response("forbidden", { status: 403 });
    const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, OPTIONS", Vary: "Origin", "X-Content-Type-Options": "nosniff" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers });

    const m = /^\/v1\/([a-z]+)$/.exec(new URL(request.url).pathname);
    if (!m || !Object.hasOwn(AREAS, m[1])) return new Response("not found", { status: 404, headers });
    try {
      const res = await env.STORE.get(env.STORE.idFromName("all")).fetch("https://store/" + m[1]);
      if (!res.ok) return new Response(res.body, { status: 503, headers: { ...headers, "Cache-Control": "no-store" } });
      return new Response(res.body, { headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "public, max-age=120" } });
    } catch {
      return new Response("unavailable", { status: 503, headers: { ...headers, "Cache-Control": "no-store" } });
    }
  },
};
