#!/usr/bin/env node
/* Testy CappyOffice (Node 22+, bez bibliotek): node tools/test.js [--zapisz katalog]
   --suma  dopisuje sumę bieżącej wersji do tools/sumy.json (przy wydaniu) */
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), FILE = path.join(ROOT, 'kapi-office.js'), SUMS = path.join(__dirname, 'sumy.json');
const KO = require(FILE), src = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n'), sum = crypto.createHash('sha256').update(src).digest('hex');
if (process.argv.includes('--suma')) {
  const s = fs.existsSync(SUMS) ? JSON.parse(fs.readFileSync(SUMS, 'utf8')) : {};
  if (s[KO.VERSION] && s[KO.VERSION] !== sum) { console.error(`Wersja ${KO.VERSION} ma już inną sumę. Podnieś numer wersji.`); process.exit(1); }
  s[KO.VERSION] = sum; fs.writeFileSync(SUMS, JSON.stringify(s, null, 2) + '\n'); console.log(`${KO.VERSION}: ${sum}`); process.exit(0);
}
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) fails++; console.log(`${c ? '  ✓' : '  ✗'} ${m}`); };
const bytes = async b => Buffer.from(await b.arrayBuffer()), str = u => Buffer.from(u).toString('utf8');
/* prosty sprawdzian XML: domknięte znaczniki, poprawne encje, jeden element główny */
const wellFormed = x => {
  const st = []; let roots = 0; const s = x.replace(/^<\?xml[^>]*\?>/, '');
  if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(s) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s)) return false;
  for (const m of s.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:]+="[^"<]*")*)\s*(\/?)>|<|([^<]+)/g)) {
    if (m[5] !== undefined) { if (!st.length && m[5].trim()) return false; continue; }
    if (!m[2]) return false;
    if (m[1]) { if (st.pop() !== m[2]) return false; } else { if (!st.length) roots++; if (!m[4]) st.push(m[2]); }
  }
  return roots === 1 && !st.length;
};
/* zależności pakietu Office: każdy cel relacji i każdy wpis Content_Types istnieje */
const checkPkg = (z, what) => {
  const names = Object.keys(z); ok(names.filter(f => /\.(xml|rels)$/.test(f)).every(f => wellFormed(str(z[f]))), `${what}: poprawny XML w ${names.length} częściach`);
  const miss = [];
  for (const f of names.filter(x => x.endsWith('.rels'))) { const base = path.posix.dirname(path.posix.dirname(f)); for (const m of str(z[f]).matchAll(/Target="([^"]+)"/g)) { const p = path.posix.normalize(path.posix.join(base, m[1])); if (!z[p]) miss.push(p); } }
  for (const m of str(z['[Content_Types].xml']).matchAll(/PartName="\/([^"]+)"/g)) if (!z[m[1]]) miss.push(m[1]);
  ok(!miss.length, `${what}: wszystkie części na miejscu ${miss}`);
};
const canvas = (w, h, rgba) => ({ width: w, height: h, _scale: 2, getContext: () => ({ getImageData: () => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => rgba[i % 4]) }) }) });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const NASTY = 'Żółć & <b> "x" \'y\' \u0001 🙂';

(async () => {
  const Z = KO.zip, pl = KO.create({ app: 'KapiTest', lang: 'pl' }); let lang = 'pl'; const dyn = KO.create({ app: 'KapiInna', lang: () => lang }); const saved = {};
  console.log('Wersja'); 
  ok(/^\d+\.\d+\.\d+$/.test(KO.VERSION) && src.startsWith(`/* CappyOffice ${KO.VERSION} `), `numer w nagłówku i w kodzie: ${KO.VERSION}`);
  ok(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').includes(`## ${KO.VERSION} `), 'wersja opisana w CHANGELOG.md');
  ok((fs.existsSync(SUMS) ? JSON.parse(fs.readFileSync(SUMS, 'utf8')) : {})[KO.VERSION] === sum, 'suma w tools/sumy.json');

  console.log('ZIP');
  ok(Z.crc32(Z.u8('123456789')) === 0xcbf43926, 'CRC32 zgodny z wartością wzorcową');
  const zb = await bytes(Z.makeZip([{ name: 'ąę/plik.txt', data: 'zażółć' }, { name: 'b.bin', data: new Uint8Array([0, 255, 7]) }, { name: 'pusty', data: '' }]));
  const back = await Z.readZip(zb); ok(str(back['ąę/plik.txt']) === 'zażółć' && [...back['b.bin']].join() === '0,255,7' && back.pusty.length === 0, 'zapis i odczyt, polskie nazwy, dane binarne, pusty plik');
  const raw = zlib.deflateRawSync('abc'.repeat(500)); // archiwum z DEFLATE budujemy z wpisu STORE
  const d = await bytes(Z.makeZip([{ name: 'd', data: raw }])); d.writeUInt16LE(8, 8); d.writeUInt16LE(8, d.indexOf(Buffer.from([0x50, 0x4b, 1, 2])) + 10);
  ok(str((await Z.readZip(d)).d) === 'abc'.repeat(500), 'odczyt DEFLATE');
  ok(await Z.readZip(Buffer.from('to nie zip')).then(() => false, () => true), 'zły plik zgłasza błąd');
  ok(zlib.inflateSync(await Z.zlibDeflate('kapi')).toString() === 'kapi' && zlib.inflateRawSync(await Z.deflateRaw('kapi')).toString() === 'kapi' && str(await Z.inflateRaw(raw)).length === 1500, 'kompresja zgodna z zlib');
  const big = new Uint8Array(70000).map((_, i) => i); ok(Buffer.from(Z.unb64(Z.b64(big))).equals(Buffer.from(big)), 'base64 dla dużych danych');

  console.log('DOCX');
  const blocks = [{ k: 'h1', text: NASTY }, { k: 'h2', text: 'B' }, { k: 'h3', text: 'C' }, { k: 'p', text: 'akapit' }, { k: 'li', text: 'punkt', lvl: 2 }, { k: 'note', text: 'uwaga' }, { k: 'caption', text: 'Rysunek 1' }, { k: 'img', png: PNG, w: 5000, h: 100 }, { k: 'pb' }, { k: 'img', png: PNG, w: 10, h: 10 },
    { k: 'table', head: true, widths: [.25, .75], fills: [null, 'FEE2E2'], rows: [['a', 'b'], [NASTY, null], ['tylko jedna']] }];
  saved['test.docx'] = pl.docx(NASTY, blocks); let z = await Z.readZip(await bytes(saved['test.docx'])); checkPkg(z, 'DOCX'); let doc = str(z['word/document.xml']);
  ok(doc.includes('Żółć &amp; &lt;b&gt;') && doc.includes('🙂'), 'znaki specjalne i emoji');
  ok((doc.match(/<w:tr>/g) || []).length === 3 && (doc.match(/<w:tc>/g) || []).length === 6 && doc.includes('w:w="2410"') && doc.includes('FFEDD5') && doc.includes('FEE2E2'), 'tabela: wyrównane kolumny, szerokości, nagłówek, kolor wiersza');
  ok(Math.max(...[...doc.matchAll(/<wp:extent cx="(\d+)"/g)].map(m => +m[1])) <= 6.3 * 914400, 'szeroki obraz mieści się na stronie'); ok(/<w:jc w:val="center"\/><\/w:pPr><w:r><w:rPr>[^]{0,120}Rysunek 1/.test(doc), 'podpis pod obrazem');
  ok(Buffer.from(z['word/media/map2.png']).equals(PNG), 'obrazy w pliku bez zmian'); ok(str(z['docProps/core.xml']).includes('<dc:creator>KapiTest<'), 'nazwa aplikacji w pliku');
  const st = async () => str((await Z.readZip(await bytes(dyn.docx('x', []))))['word/styles.xml']); const a = await st(); lang = 'en'; ok(a.includes('pl-PL') && (await st()).includes('en-US'), 'język zmienia się w trakcie pracy');

  console.log('PPTX');
  saved['test.pptx'] = pl.pptx('Slajdy', [{ title: NASTY, color: '#ea580c', image: { png: PNG, w: 400, h: 200 }, bullets: [{ text: 'a', lvl: 0 }, { text: NASTY, lvl: 1 }] }, { title: 'sam obraz', image: { png: PNG, w: 9, h: 9 } }, { title: 'same punkty', bullets: [{ text: 'x', lvl: 0 }] }]);
  z = await Z.readZip(await bytes(saved['test.pptx'])); checkPkg(z, 'PPTX'); ok(z['ppt/slides/slide3.xml'] && !z['ppt/media/img3.png'] && str(z['ppt/slides/slide1.xml']).includes('EA580C'), 'trzy slajdy, kolor, slajd bez obrazu');

  z = await Z.readZip(await bytes(pl.pptx('x', ['#000', 'red', '#12345', '"/><a:evil x="', { toString: () => '#aabbcc' }, null].map(color => ({ title: 'x', color }))))); checkPkg(z, 'PPTX ze złymi kolorami');
  ok([1, 2, 3, 4, 6].map(i => /srgbClr val="([^"]*)"/.exec(str(z[`ppt/slides/slide${i}.xml`]))[1]).join() === '000000,312E81,312E81,312E81,312E81', 'kolor slajdu: skrót #000 rozwinięty, niepoprawny zastąpiony');

  console.log('XLSX');
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ćwiczenie</t></is></c><c r="B1"><v>7</v></c></row></sheetData></worksheet>';
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font/></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="1"><xf/></cellXfs></styleSheet>';
  saved['test.xlsx'] = pl.xlsx({ title: NASTY, styles, sheets: [{ name: "Ola's", xml: sheet, filter: 'A1:B1' }, { name: 'Drugi', xml: sheet }] });
  z = await Z.readZip(await bytes(saved['test.xlsx'])); checkPkg(z, 'XLSX'); ok(str(z['xl/workbook.xml']).includes("'Ola&#39;&#39;s'!$A$1:$B$1"), 'filtr i apostrof w nazwie arkusza');
  z = await Z.readZip(await bytes(pl.xlsx({ styles, sheets: [{ name: 'A', xml: sheet }] }))); checkPkg(z, 'XLSX bez tytułu'); ok(!z['docProps/core.xml'] && !str(z['xl/workbook.xml']).includes('definedNames'), 'bez tytułu nie ma właściwości dokumentu');
  ok([0, 25, 26, 701, 702].map(KO.colName).join() === 'A,Z,AA,ZZ,AAA', 'litery kolumn');

  console.log('PDF i BMP');
  saved['test.pdf'] = await pl.pdf([canvas(8, 4, [200, 100, 0, 255]), canvas(4, 8, [0, 0, 0, 0])], { title: 'Tytuł ą' }); const pdf = await bytes(saved['test.pdf']), ps = pdf.toString('latin1');
  const off = +/startxref\n(\d+)/.exec(ps)[1], ent = [...ps.slice(off).matchAll(/^(\d{10}) 00000 n /gm)].map(m => +m[1]);
  ok(ps.startsWith('%PDF-1.4') && ps.slice(off, off + 4) === 'xref' && ent.length > 5 && ent.every((o, i) => ps.slice(o).startsWith(`${i + 1} 0 obj`)), `tablica xref wskazuje ${ent.length} obiektów`);
  ok(/\/Count 2 /.test(ps) && ps.includes('[0 0 841.89 595.28]') && ps.includes('[0 0 595.28 841.89]'), 'dwie strony, orientacja z proporcji'); ok(ps.includes('/Title <FEFF0054') && ps.includes('KapiTest - CappySoft.pl'), 'tytuł i producent');
  const im = ps.split('/Subtype /Image').slice(1).map(s => { const at = s.indexOf('stream\n') + 7; return zlib.inflateSync(Buffer.from(s.slice(at, at + +/Length (\d+)/.exec(s)[1]), 'latin1')); }); ok([...im[0].subarray(0, 3)].join() === '200,100,0' && im[1].every(v => v === 255), 'piksele bez strat, przezroczystość na biało');
  ok((await bytes(await pl.pdf([canvas(20, 10, [0, 0, 0, 255])], { paper: 'fit' }))).toString('latin1').includes('[0 0 63.50 59.75]'), 'strona dopasowana do obrazu');
  const bmp = await bytes(pl.bmp(canvas(3, 2, [10, 20, 30, 255]))); ok(bmp.toString('latin1', 0, 2) === 'BM' && bmp.readUInt32LE(2) === bmp.length && [...bmp.subarray(54, 57)].join() === '30,20,10', 'BMP: rozmiar i kolejność kolorów');

  console.log('Skrypt podmiany');
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'kapioffice-')), app = path.join(T, 'KapiProba'), dst = path.join(app, 'js', 'kapi-office.js'); fs.mkdirSync(path.join(app, 'js'), { recursive: true }); fs.writeFileSync(path.join(app, 'index.html'), '<script src="js/kapi-office.js"></script>');
  const run = (...x) => spawnSync(process.execPath, [path.join(__dirname, 'podmien.js'), ...x, app], { encoding: 'utf8' }).status;
  ok(run('--sprawdz') === 1 && !fs.existsSync(dst), 'sprawdzenie niczego nie zapisuje'); ok(run() === 0 && fs.readFileSync(dst, 'utf8') === src, 'wgranie kopii');
  fs.writeFileSync(dst, src.replace(/\n/g, '\r\n')); ok(run('--sprawdz') === 0, 'końce linii CRLF nie przeszkadzają');
  fs.writeFileSync(dst, src + '// poprawka\n'); ok(run() === 1 && fs.readFileSync(dst, 'utf8').endsWith('// poprawka\n'), 'ręczna zmiana nie zostaje nadpisana'); ok(run('--wymus') === 0 && fs.readFileSync(dst, 'utf8') === src, '--wymus nadpisuje');
  fs.rmSync(T, { recursive: true });

  const i = process.argv.indexOf('--zapisz'); if (i > 0) { const dir = process.argv[i + 1]; fs.mkdirSync(dir, { recursive: true }); for (const [f, b] of Object.entries(saved)) fs.writeFileSync(path.join(dir, f), await bytes(b)); console.log(`Pliki zapisane: ${dir}`); }
  console.log(`\n${fails ? `BŁĘDY: ${fails} z ${n}` : `OK: ${n} testów`}`); process.exit(fails ? 1 : 0);
})();
