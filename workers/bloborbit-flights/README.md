# bloborbit-flights

A small Cloudflare Worker that gives BlobOrbit's Flights layer its data. Browsers cannot read adsb.lol directly, so this helper asks
adsb.lol, keeps one shared copy per area, and passes on a much smaller version.

- `GET /v1/<area>` for a fixed list of areas (see `AREAS`). Nothing else can be requested.
- Each area is asked for at most once every 5 minutes, and all areas together at most 400 times a day. adsb.lol allows 500 a day without a key.
- If adsb.lol fails, visitors get the last copy for up to 20 minutes, with its time, and after that a 503.
- Only airline style flights are passed on. Private, military and privacy-listed aircraft are left out.
- Only this site's own pages may read it. No visitor data is stored or logged.

## Data licence

Flight data is from [adsb.lol](https://www.adsb.lol/), under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The smaller copy this helper serves is available under the same licence.

## Try it on your own computer

    cd workers/bloborbit-flights
    npx wrangler dev --port 8787 --var ALLOW_LOCAL:yes

BlobOrbit on localhost looks for the helper on port 8787.

## Put it online

    cd workers/bloborbit-flights
    npx wrangler deploy

If adsb.lol's limit is ever a problem, request a free key from adsb.lol and store it as a secret (never in this repository):

    npx wrangler secret put ADSBLOL_KEY
