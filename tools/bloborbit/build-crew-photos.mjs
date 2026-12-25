/* Makes the small round-portrait files for BlobOrbit's "On board" tab.
     node tools/bloborbit/build-crew-photos.mjs
   For a new crew member: find a solo portrait in https://images.nasa.gov/ whose caption gives the exact
   full name used by The Space Devs and says "Credit: NASA/…" (not SpaceX, GCTC or another agency). Add it here,
   run this, then add the same name, id and credit to PORTRAITS in js/story-data.js.
   Pictures are only cropped and resized. Never pick one by how the face looks. */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = new URL('../../public/products/bloborbit/crew/', import.meta.url);
/* name, NASA id, then the square to keep in the "large" file: centre x, centre y, side */
const PEOPLE = [
  ['Anil Menon', 'jsc2025e067768', 680, 392, 400],
  ['Anna Kikina', 'jsc2025e067809_alt', 965, 430, 620],
  ['Jessica Watkins', 'jsc2026e035015_alt', 680, 256, 350],
  ['Joshua Kutryk', 'jsc2026e034992_alt', 724, 212, 372],
  ['Luke Delaney', 'jsc2026e034984_alt', 656, 268, 350],
  ['Pyotr Dubrov', 'jsc2025e067906_alt', 1146, 290, 440],
  ['Sergey Teteryatnikov', 'jsc2026e035005_alt', 776, 262, 350]
];

await mkdir(OUT, { recursive: true });
await Promise.all(PEOPLE.map(async ([name, id, x, y, side]) => {
  const found = await (await fetch('https://images-api.nasa.gov/search?nasa_id=' + id)).json();
  const about = found.collection.items[0].data[0], credit = /Credit: (NASA\/[^.]+)$/.exec(about.description.trim());
  if (about.nasa_id !== id || !about.title.includes(name) || !about.description.includes(name) || !credit) throw new Error('Caption does not match: ' + name);
  const file = await fetch(`https://images-assets.nasa.gov/image/${id}/${id}~large.jpg`);
  if (!file.ok) throw new Error(name + ': HTTP ' + file.status);
  const small = await sharp(Buffer.from(await file.arrayBuffer()))
    .extract({ left: Math.round(x - side / 2), top: Math.round(y - side / 2), width: side, height: side })
    .resize(144, 144).webp({ quality: 74 }).toBuffer();
  await writeFile(new URL(id + '.webp', OUT), small);
  console.log(name, '|', id, '|', credit[1], '|', small.length, 'bytes');
}));
