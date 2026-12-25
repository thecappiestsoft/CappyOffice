"""Porównanie eksportów aplikacji przed zmianą modułu i po niej.

  python tools/porownaj.py zrzut <katalog aplikacji> <katalog na pliki>
  python tools/porownaj.py porownaj <pliki przed> <pliki po>
  python tools/porownaj.py otworz <katalog z plikami>

„zrzut” otwiera aplikację w Edge, Chrome albo Chromium z zatrzymanym zegarem i stałą losowością, uruchamia każdy
format eksportu i druk na kilku szablonach (kolor i czerń, polski i angielski) i zapisuje wyniki. Dwa zrzuty tej samej
wersji są identyczne co do bajta, więc każda różnica po podmianie modułu jest prawdziwa.
„otworz” sprawdza pliki niezależnymi bibliotekami, a gdy jest LibreOffice, także przez konwersję do PDF.
Wymaga: pip install playwright pypdf python-docx python-pptx openpyxl"""
import sys, os, re, base64, json, zipfile, shutil, subprocess, tempfile, threading, http.server, functools
from xml.dom import minidom

APPS = {  # przestrzeń nazw i szablony do sprawdzenia
    'CappyMindMap': ('MM', ['lesson', 'swot']), 'CappyMockup': ('KM', ['mobile', None]), 'CappyPlanner': ('KP', ['school', None]),
    'CappySimGraph': ('KG', ['cities', 'endab']), 'CappySimLogic': ('KL', ['full', None]),
    'CappyDiagram': ('KD', ['strony', 'klasy']),
}
VARIANTS = [('pl', {'mono': False, 'title': True, 'paper': 'a4', 'orient': 'auto', 'transparent': False}),
            ('en', {'mono': True, 'title': False, 'paper': 'fit', 'orient': 'portrait', 'transparent': True})]
INIT = r"""(() => {
  const T = 1782036000000, D = Date;  // stała chwila: 21.06.2026
  window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } };
  let s = 1; window.__seed = () => { s = 1; }; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  window.showSaveFilePicker = undefined; window.print = () => {};
  const w = Document.prototype.write; Document.prototype.write = function (h) { if (window !== top) top.__cap.push({ name: 'druk.html', blob: new Blob([h]) }); return w.call(this, h); };
  if (window !== top) return;
  window.__cap = []; const urls = new Map(), mk = URL.createObjectURL; URL.createObjectURL = b => { const u = mk.call(URL, b); urls.set(u, b); return u; };
  const cl = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__cap.push({ name: this.download, blob: urls.get(this.href) || this.href }); else cl.call(this); };
})();"""

def dump(app_dir, out):
    from playwright.sync_api import sync_playwright
    app = os.path.basename(os.path.abspath(app_dir)); ns, tpls = APPS[app]
    shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=app_dir)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    errs, n = [], 0
    with sync_playwright() as p:
        b = None
        for ch in ('msedge', 'chrome', None):
            try: b = p.chromium.launch(channel=ch) if ch else p.chromium.launch(); break
            except Exception: pass
        if not b: sys.exit('Brak Edge, Chrome i Chromium.')
        pg = b.new_page(viewport={'width': 1440, 'height': 900}); pg.add_init_script(INIT); pg.on('pageerror', lambda e: errs.append(str(e)))
        for lang, opts in VARIANTS:
            for tpl in tpls:
                pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html?nostart=1&lang={lang}'); pg.wait_for_function(f'() => {ns}.io && {ns}.io.formats && {ns}.app && {ns}.P'); pg.wait_for_timeout(300)
                if ns == 'KD':
                    pg.evaluate("""([l, id]) => { __seed(); KD.app.setLang(l); const T = m => KD.MOD[m].templates; if (id === 'klasy') return KD.app.newProject('uml', T('uml')[0]);
                      KD.app.newProject('er', T('er')[0]); for (const [m, i] of [['uml', 2], ['flow', 4], ['net', 0]]) KD.ui.addPage(m, T(m)[i]); KD.P.cur = 0; KD.ui.renderAll(); }""", [lang, tpl]); name = tpl
                else: name = pg.evaluate(f"(id) => {{ __seed(); {ns}.app.setLang('{lang}'); const t = id ? {ns}.template(id) : {ns}.TEMPLATES[{ns}.TEMPLATES.length - 1]; {ns}.app.newProject(t); return t.id; }}", tpl); pg.wait_for_timeout(200)
                if ns == 'KG': pg.evaluate("() => { if (!KG.isAuto()) KG.ui.runAlgo(); KG.player.pause(); KG.player.goto(KG.player.frames.length - 1); }")
                for fid in pg.evaluate(f'() => {ns}.io.formats().map(f => f.id)') + ['druk']:
                    o = dict(opts, scale=1, quality=.9, all=True, what='all', view='both', frame=True)
                    run = f'{ns}.io.print(o)' if fid == 'druk' else f"{ns}.io.formats().find(x => x.id === '{fid}').run(o)"
                    res = pg.evaluate("""async o => { __cap = []; __seed(); await (%s); for (let i = 0, n = -1; i < 60 && (n !== __cap.length || !n); i++) { n = __cap.length; await new Promise(r => setTimeout(r, 60)); }
                      return Promise.all(__cap.map(async c => { const u = new Uint8Array(await (await (typeof c.blob === 'string' ? fetch(c.blob) : new Response(c.blob))).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return [c.name, btoa(s)]; })); }""" % run, o)
                    if not res: errs.append(f'{lang} {name} {fid}: brak pliku')
                    for i, (fn, data) in enumerate(res):
                        with open(os.path.join(out, f'{lang}-{name}-{fid}-{i}{os.path.splitext(fn)[1]}'), 'wb') as fh: fh.write(base64.b64decode(data)); n += 1
        b.close()
    print(f'{app}: {n} plików'); [print('  ✗', e) for e in errs]; return not errs

def compare(a, b):
    A, B = set(os.listdir(a)), set(os.listdir(b)); same, diff = 0, []
    for f in sorted(A | B):
        if f not in A or f not in B: diff.append(f + (': brak przed' if f not in A else ': brak po')); continue
        x, y = (open(os.path.join(d, f), 'rb').read() for d in (a, b))
        if x == y: same += 1; continue
        what = f'{len(x)} → {len(y)} B'
        if x[:2] == y[:2] == b'PK':
            zx, zy = zipfile.ZipFile(os.path.join(a, f)), zipfile.ZipFile(os.path.join(b, f)); nx, ny = set(zx.namelist()), set(zy.namelist())
            what += '; ' + ', '.join(sorted(nx ^ ny) + [n for n in sorted(nx & ny) if zx.read(n) != zy.read(n)])
            tx = lambda z: re.findall(r'<(?:w|a):t(?: [^>]*)?>([^<]*)<', ''.join(z.read(n).decode('utf-8') for n in sorted(z.namelist()) if re.match(r'word/document|ppt/slides/slide', n)))
            if f.endswith(('.docx', '.pptx')): what += '; TEKST TAKI SAM' if tx(zx) == tx(zy) else f'; TEKST RÓŻNY: {sorted(set(tx(zx)) ^ set(tx(zy)))}'
        diff.append(f'{f}: {what}')
    print(f'{os.path.basename(os.path.abspath(a))}: identyczne {same}, różne {len(diff)}'); [print('  ≠', d) for d in diff]; return not diff

def check(d):
    import docx, pptx, openpyxl
    from pypdf import PdfReader
    bad, n, office = [], 0, []
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f); ext = os.path.splitext(f)[1]
        try:
            if ext in ('.docx', '.pptx', '.xlsx'):
                z = zipfile.ZipFile(p); assert z.testzip() is None
                for x in z.namelist():
                    if x.endswith(('.xml', '.rels')): minidom.parseString(z.read(x))
                {'.docx': docx.Document, '.pptx': pptx.Presentation, '.xlsx': openpyxl.load_workbook}[ext](p); office.append(p); n += 1
            elif ext == '.pdf':
                r = PdfReader(p, strict=True); assert len(r.pages) and all(im.image.size[0] for pg in r.pages for im in pg.images); n += 1
        except Exception as e: bad.append(f'{f}: {e!r}')
    so = shutil.which('soffice') or next((x for x in [r'C:\Program Files\LibreOffice\program\soffice.exe', '/Applications/LibreOffice.app/Contents/MacOS/soffice'] if os.path.exists(x)), None)
    if so and office:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
            from pathlib import Path
            subprocess.run([so, f'-env:UserInstallation={Path(t, "profil").as_uri()}', '--headless', '--convert-to', 'pdf', '--outdir', os.path.join(t, 'pdf')] + office, capture_output=True, timeout=300)
            # DOCX i PPTX z tą samą nazwą dają różne nazwy PDF, bo identyfikator formatu jest częścią nazwy
            got = set(os.listdir(os.path.join(t, 'pdf'))) if os.path.isdir(os.path.join(t, 'pdf')) else set()
            for p in office:
                q = os.path.splitext(os.path.basename(p))[0] + '.pdf'
                if q not in got: bad.append(os.path.basename(p) + ': LibreOffice nie otworzył')
                else: assert len(PdfReader(os.path.join(t, 'pdf', q)).pages)
    print(f'{os.path.basename(os.path.abspath(d))}: otwarte {n}, LibreOffice {len(office) if so else "brak"}, błędy {len(bad)}'); [print('  ✗', x) for x in bad]; return not bad

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    fn = {'zrzut': dump, 'porownaj': compare, 'otworz': check}.get(sys.argv[1] if len(sys.argv) > 1 else '')
    if not fn: sys.exit(__doc__)
    sys.exit(0 if fn(*sys.argv[2:]) else 1)
