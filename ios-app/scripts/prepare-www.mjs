// Copies the Penwise web app (the files at the root of the repo) into ios-app/www for Capacitor.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const www = path.resolve(root, 'ios-app', 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
const keep = /\.(html|js|json|png|svg|ico|txt)$/i;
const skip = new Set(['package.json', 'package-lock.json', 'sw.js']);   // no service worker inside the app
let n = 0;
for (const f of fs.readdirSync(root)) {
  const p = path.join(root, f);
  if (!fs.statSync(p).isFile() || !keep.test(f) || skip.has(f)) continue;
  fs.copyFileSync(p, path.join(www, f)); n++;
}
if (!fs.existsSync(path.join(www, 'index.html')) || !fs.existsSync(path.join(www, 'PDFTools.html'))) throw new Error('index.html / PDFTools.html missing');
console.log(`Copied ${n} files into ios-app/www`);
