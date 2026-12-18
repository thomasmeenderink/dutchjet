// Makes a small copy (800 px wide, WebP) of every photo in images/ for the flight cards.
// The copies go to images/klein/<file name>.webp, e.g. images/klein/g700-exterieur.jpg.webp.
// images/klein/bronnen.json remembers which version of each photo was used, so a copy is only
// made again when the photo itself changes; copies of photos that were removed are deleted.
// Run by .github/workflows/foto-klein.yml whenever a photo is added or changed.
import { readdir, readFile, writeFile, mkdir, unlink, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

const SITE = process.argv[2] || '.';
const SRC = path.join(SITE, 'images'), OUT = path.join(SRC, 'klein');
const WIDTH = 800, QUALITY = 72;
const MANIFEST = path.join(OUT, 'bronnen.json');

await mkdir(OUT, { recursive: true });
let manifest = {};
try { manifest = JSON.parse(await readFile(MANIFEST, 'utf8')); } catch {}

const photos = (await readdir(SRC, { withFileTypes: true }))
  .filter(f => f.isFile() && /\.(jpe?g|png|webp)$/i.test(f.name)).map(f => f.name).sort();
const next = {};
let made = 0, removed = 0;
for (const name of photos) {
  const buf = await readFile(path.join(SRC, name));
  const hash = createHash('sha1').update(buf).digest('hex');
  const out = path.join(OUT, name + '.webp');
  next[name] = hash;
  const exists = await stat(out).then(() => true, () => false);
  if (exists && manifest[name] === hash) continue;
  await sharp(buf).rotate().resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(out);
  made++;
  console.log('klein gemaakt:', name);
}
for (const f of await readdir(OUT)) {
  if (f === 'bronnen.json' || next[f.replace(/\.webp$/, '')]) continue;
  await unlink(path.join(OUT, f));
  removed++;
  console.log('verwijderd:', f);
}
await writeFile(MANIFEST, JSON.stringify(next, null, 1) + '\n');
console.log(`${made} gemaakt, ${removed} verwijderd, ${photos.length} foto's in totaal`);
