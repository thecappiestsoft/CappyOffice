#!/usr/bin/env node
/* Podmienia kopię modułu w aplikacjach: js/kapi-office.js.
   Użycie: node tools/podmien.js [--sprawdz] [--wymus] <katalog aplikacji> [kolejne…]
     --sprawdz  niczego nie zapisuje; kod wyjścia 1, gdy któraś kopia nie jest aktualna
     --wymus    zastępuje także kopię zmienioną ręcznie albo nowszą */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const text = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); // Git w Windows może zapisać CRLF
const sum = s => crypto.createHash('sha256').update(s).digest('hex');
const version = s => (/const VERSION = '([^']+)'/.exec(s) || [])[1] || '?';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const SRC = text(path.join(__dirname, '..', 'kapi-office.js')), SUMS = JSON.parse(text(path.join(__dirname, 'sumy.json')));

const args = process.argv.slice(2), check = args.includes('--sprawdz'), force = args.includes('--wymus'), apps = args.filter(a => !a.startsWith('--'));
if (!apps.length) { console.log('Użycie: node tools/podmien.js [--sprawdz] [--wymus] <katalog aplikacji> …'); process.exit(2); }
if (SUMS[version(SRC)] !== sum(SRC)) { console.error(`Suma kapi-office.js ${version(SRC)} nie zgadza się z tools/sumy.json. Podnieś numer wersji i uruchom: node tools/test.js --suma`); process.exit(2); }
let bad = 0;
for (const app of apps) {
  const name = path.basename(path.resolve(app)), dst = path.join(app, 'js', 'kapi-office.js');
  const say = (ok, m) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name}: ${m}`); };
  if (!fs.existsSync(path.join(app, 'js')) || !fs.existsSync(path.join(app, 'index.html'))) { say(false, 'to nie jest katalog aplikacji (brak js/ lub index.html)'); continue; }
  const old = fs.existsSync(dst) ? text(dst) : null, ov = old && version(old);
  if (old === SRC) { say(true, `${ov}, aktualna`); continue; }
  if (check) { say(false, old ? `ma ${ov}, najnowsza to ${version(SRC)}` : 'brak js/kapi-office.js'); continue; }
  if (old && !force && SUMS[ov] !== sum(old)) { say(false, `kopia ${ov} została zmieniona w aplikacji. Przenieś poprawkę do CappyOffice albo użyj --wymus`); continue; }
  if (old && !force && newer(ov, version(SRC))) { say(false, `kopia ${ov} jest nowsza niż ${version(SRC)}`); continue; }
  fs.writeFileSync(dst, SRC); say(true, `${old ? ov : 'brak'} → ${version(SRC)}`);
  if (!/src="js\/kapi-office\.js/.test(text(path.join(app, 'index.html')))) console.log('  ! index.html nie wczytuje js/kapi-office.js – zobacz INTEGRACJA.md');
  if (fs.existsSync(path.join(app, 'tools', 'bundle.js'))) console.log('  Odśwież dist: node tools/bundle.js (w katalogu aplikacji)');
}
process.exit(bad ? 1 : 0);
