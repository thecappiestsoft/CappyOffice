/* Strona CappyOffice: język i podpowiedź narzędzia do pliku. © 2026 CappySoft.pl, licencja MIT */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), APP = 'https://app.cappysoft.pl/';
  const TYT = { pl: document.title, en: 'CappyOffice – free office tools for school' };
  const pamiec = v => { try { if (v) localStorage.setItem('cappyoffice.jezyk', v); else return localStorage.getItem('cappyoffice.jezyk'); } catch { return null; } };
  let jezyk = 'pl', ostatni = null; const t = (pl, en) => jezyk === 'en' ? en : pl;

  /* Polski tekst jest w HTML, angielski w data-en. */
  const L = [...document.querySelectorAll('[data-en]')].map(e => [e, e.textContent, e.dataset.en]);
  const LINKI = [...document.querySelectorAll('main a[href^="' + APP + '"]')].map(a => [a, a.getAttribute('href')]);
  const adres = (u, j = jezyk) => j === 'en' ? u + (u.includes('?') ? '&' : '?') + 'lang=en' : u;
  function ustaw(j) {
    jezyk = j; document.documentElement.lang = j; document.title = TYT[j];
    for (const [e, pl, en] of L) e.textContent = t(pl, en); for (const [a, u] of LINKI) a.href = adres(u);
    const b = $('#jezyk'); b.textContent = t('English', 'Polski'); b.lang = t('en', 'pl'); if (ostatni) pokaz(ostatni);
  }

  /* Rozszerzenie → narzędzia, które naprawdę wczytują taki plik. */
  const D = 'CappyDiagram', P = 'CappyPlanner', M = 'CappyMindMap', K = 'CappyMockup', B = 'CappyBoard', W = 'CappyDocs', C = 'CappyCells', S = 'CappySlides', F = 'CappyPDF', G = 'CappyPlagiat', OBRAZ = [K, B, D, F], TYP = {
    docx: [W], cdocs: [W], html: [W], htm: [W], xlsx: [C], xlsm: [C], ods: [C], cappycells: [C], pptx: [S], cslides: [S], pdf: [F], avif: [F],
    cappydiagram: [D], kapidiagram: [D], drawio: [D], vsdx: [D], sql: [D], dbml: [D], xmi: [D], uml: [D], graphml: [D], dot: [D], gv: [D], pu: [D], iuml: [D],
    mmd: [D, M], mermaid: [D], puml: [D, M], plantuml: [D, M], xml: [D, P], cappyplanner: [P], kapiplanner: [P], gan: [P], csv: [C, P, B], tsv: [B], txt: [W, M, P, D, B], md: [W, M, D], markdown: [M],
    cappymindmap: [M], kapimindmap: [M], xmind: [M], mm: [M], opml: [M], cappymockup: [K], kapimockup: [K], cappyboard: [B], kapiboard: [B], cappyworkspace: [G], png: OBRAZ, jpg: OBRAZ, jpeg: OBRAZ, gif: OBRAZ, webp: OBRAZ, svg: OBRAZ, bmp: [K, F]
  };
  /* Tych formatów nie wczytujemy, ale LibreOffice zapisze je w takim, który wczytamy. */
  const ZAMIEN = { odt: [W, 'DOCX'], doc: [W, 'DOCX'], rtf: [W, 'DOCX'], xls: [C, 'XLSX'], odp: [S, 'PPTX'], ppt: [S, 'PPTX'] };
  const dodaj = (o, tag, tekst) => { const e = document.createElement(tag); e.textContent = tekst; o.append(e); return e; };
  function pokaz(nazwa) {
    ostatni = nazwa; const w = $('#wynik'), i = nazwa.lastIndexOf('.'), r = i < 0 ? '' : nazwa.slice(i + 1).toLowerCase(); w.textContent = '';
    if (Object.hasOwn(TYP, r)) {
      dodaj(w, 'p', t(`„${nazwa}” wczytasz w tym narzędziu. Otwórz je i upuść tam plik:`, `You can load “${nazwa}” in this tool. Open it and drop the file there:`));
      for (const n of TYP[r]) dodaj(w, 'a', n).href = adres(APP + n + '/');
    } else if (Object.hasOwn(ZAMIEN, r)) {
      const [n, f] = ZAMIEN[r]; dodaj(w, 'p', t(`Plików .${r} nie wczytujemy. Zapisz ten plik w LibreOffice jako ${f}, a potem otwórz go tutaj:`, `We do not load .${r} files. Save it as ${f} in LibreOffice, then open it here:`)); dodaj(w, 'a', n).href = adres(APP + n + '/');
    }
    else dodaj(w, 'p', t(`Nie mamy narzędzia do pliku „${nazwa}”.`, `We have no tool for “${nazwa}”.`));
  }
  const pole = $('#plik'), upusc = $('#upusc'); pole.addEventListener('change', () => { if (pole.files[0]) pokaz(pole.files[0].name); pole.value = ''; });
  /* Plik upuszczony obok pola nie może otworzyć się zamiast strony. */
  addEventListener('dragover', e => { e.preventDefault(); upusc.classList.add('nad'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) upusc.classList.remove('nad'); });
  addEventListener('drop', e => { e.preventDefault(); upusc.classList.remove('nad'); const f = e.dataTransfer.files[0]; if (f) { pokaz(f.name); $('#wynik').scrollIntoView({ block: 'nearest' }); } });

  /* Te trzy aplikacje otwierają wzór z linku w miejscu ostatniej pracy, więc strona najpierw pyta. Nowsze pytają same. */
  const PRACA = { CappyPlanner: 'kapiplanner', CappyMindMap: 'kapimindmap', CappyMockup: 'kapimockup' }, okno = $('#pytanie');
  addEventListener('click', e => {
    const a = e.target.closest('.gotowce a'), n = a && Object.keys(PRACA).find(k => a.href.startsWith(APP + k + '/')); if (!n) return;
    let praca = null; try { praca = JSON.parse(localStorage.getItem(PRACA[n] + '.autosave')); } catch { /* brak dostępu albo uszkodzony zapis */ } if (!praca) return;
    e.preventDefault(); const w = a.textContent; $('#pyt-t').textContent = t('Masz już zaczętą pracę', 'You have unfinished work');
    okno.querySelector('p').textContent = t(`W ${n} jest otwarty plik „${praca.title || 'bez nazwy'}”. Wzór „${w}” go zastąpi. Jeśli chcesz go zachować, najpierw otwórz go i zapisz na dysku.`, `${n} has “${praca.title || 'untitled'}” open. The “${w}” template will replace it. To keep it, open it first and save it to your disk.`);
    $('#pyt-moja').textContent = t('Otwórz moją pracę', 'Open my work'); $('#pyt-moja').href = adres(APP + n + '/'); $('#pyt-wzor').textContent = t('Zastąp wzorem', 'Replace with the template'); $('#pyt-wzor').href = a.href; okno.showModal();
  });
  $('#pyt-nie').addEventListener('click', () => okno.close());

  $('#jezyk').addEventListener('click', () => { const j = t('en', 'pl'); pamiec(j); ustaw(j); });
  const q = new URLSearchParams(location.search).get('lang'), j = q || pamiec() || (/^pl/i.test(navigator.language) ? 'pl' : 'en'); ustaw(j === 'en' ? 'en' : 'pl');
})();
