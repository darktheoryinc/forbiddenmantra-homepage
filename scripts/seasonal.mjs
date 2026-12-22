// Seasonal overlay: copies theme art into the site and composes seasonal.js (season registry + engine).
// Source of truth: seasonal/seasons.json, seasonal/engine.js, seasonal/themes/<id>/. See docs/SEASONAL.md.
import fs from 'node:fs';
import path from 'node:path';

const read = (root, p) => fs.readFileSync(path.join(root, p), 'utf8');
export const seasonalBundle = (root) => `window.FM_SEASONS=${JSON.stringify(JSON.parse(read(root, 'seasonal/seasons.json')))};\n${read(root, 'seasonal/engine.js')}`;

export function buildSeasonal(root, out) {
  const dir = path.join(root, 'seasonal/themes'); if (!fs.existsSync(dir)) return 0;
  const dest = path.join(out, 'assets/seasonal'); fs.mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const id of fs.readdirSync(dir)) {
    const src = path.join(dir, id); if (!fs.statSync(src).isDirectory() || !fs.existsSync(path.join(src, id + '.css'))) continue;
    fs.mkdirSync(path.join(dest, id), { recursive: true });
    for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dest, id, f));
    n++;
  }
  fs.writeFileSync(path.join(dest, 'seasonal.js'), seasonalBundle(root));
  return n;
}
