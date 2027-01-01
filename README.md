# CappyOffice

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappyOffice na CappySoft.pl](https://cappysoft.pl/2027/01/01/cappyoffice/)

Darmowe narzędzia biurowe dla szkoły. Strona zbioru: `index.html` i folder `strona/`. W zbiorze są CappyDocs, CappyCells, CappySlides, CappyPDF, CappyDiagram, CappyPlanner, CappyMindMap, CappyMockup, CappyBoard i CappyPlagiat.

Reszta tego pliku jest dla programistów i opisuje wspólny moduł eksportu.

## Moduł eksportu

Wspólny eksport aplikacji Cappy do Worda, PDF, PowerPointa i Excela. Jeden plik `kapi-office.js`, zwykły JavaScript bez bibliotek. Działa w przeglądarce offline i z `file://`, a części bez rysowania także w Node.

| Co | Funkcja |
|---|---|
| Word (DOCX): nagłówki, akapity, listy, uwagi, obrazy, tabele | `office.docx(tytuł, bloki)` |
| PDF: każdy obraz na osobnej stronie, bez strat | `office.pdf(canvasy, { title, paper, orient })` |
| PowerPoint (PPTX): tytuł, obraz, punkty | `office.pptx(tytuł, slajdy)` |
| Excel (XLSX): składanie skoroszytu z arkuszy i stylów aplikacji | `office.xlsx({ title, sheets, styles })` |
| Obrazy: SVG → canvas, PNG, JPG, WebP, BMP | `office.svgToCanvas`, `office.pngBytes`, `office.blob`, `office.bmp` |
| Druk listy obrazów SVG | `office.print(tytuł, svg, { paper, orient, titles })` |
| ZIP, CRC32, deflate, base64 | `CappyOffice.zip` |

```js
const office = CappyOffice.create({ app: 'CappyPlanner', lang: () => KP.lang });
const plik = office.docx('Plan', [{ k: 'h1', text: 'Plan' }, { k: 'table', head: true, rows: [['Zadanie', 'Dni'], ['Projekt', 3]] }]); // Blob
```

## Kto używa

CappyMindMap, CappyMockup, CappyPlanner, CappySimGraph, CappySimLogic i CappyDiagram. Każda aplikacja ma własną kopię w `js/kapi-office.js`, więc działa samodzielnie. Podłączenie i aktualizację opisuje [INTEGRACJA.md](INTEGRACJA.md), a zmiany w wersjach [CHANGELOG.md](CHANGELOG.md).

## Pliki

- `kapi-office.js`: cały moduł
- `index.html`, `strona/`, `icon.svg`: strona zbioru narzędzi; polski tekst jest w HTML, angielski w `data-en`
- `tools/podmien.js`: podmienia kopie w aplikacjach albo sprawdza, czy są aktualne
- `tools/test.js`: testy bez bibliotek (Node 22+): `node tools/test.js`
- `tools/porownaj.py`: porównuje pliki eksportowane przez aplikację przed zmianą i po niej (Python, Playwright)
- `tools/sumy.json`: sumy SHA-256 wydanych wersji, po których `podmien.js` rozpoznaje kopię zmienioną ręcznie

## Licencja

MIT. © 2026 [CappySoft.pl](https://cappysoft.pl)
