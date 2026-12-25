# Podłączenie CappyOffice

## Nowa aplikacja

1. Wgraj kopię: `node tools/podmien.js ../CappyNowa`. Powstanie `js/kapi-office.js`.
2. W `index.html` wczytaj ją przed pozostałymi skryptami:
   ```html
   <script src="js/kapi-office.js"></script>
   <script src="js/util.js"></script>
   ```
3. Utwórz `js/office.js`:
   ```js
   'use strict';
   KN.office = CappyOffice.create({ app: 'CappyNowa', lang: () => KN.lang });
   ```
   `app` trafia do właściwości plików i do stopki druku. `lang` to `'pl'`, `'en'` albo funkcja, gdy język można przełączyć w trakcie pracy.
4. ZIP i base64 weź z modułu: `const { makeZip, readZip } = CappyOffice.zip;`
5. Jeśli aplikacja składa się w jeden plik, uruchom `node tools/bundle.js`.

## Dane wejściowe

**DOCX**, `office.docx(tytuł, bloki)` zwraca `Blob`:

| Blok | Znaczenie |
|---|---|
| `{ k: 'h1', text }`, także `h2`, `h3` | nagłówek |
| `{ k: 'p', text }`, `{ k: 'note', text, lvl }` | akapit, uwaga kursywą |
| `{ k: 'li', text, lvl }` | punkt listy, `lvl` od 0 |
| `{ k: 'img', png, w, h }` | obraz: bajty PNG i rozmiar w pikselach; za duży jest zmniejszany do strony |
| `{ k: 'table', rows, head, widths, fills }` | tabela: `head` wyróżnia pierwszy wiersz, `widths` to ułamki szerokości, `fills[i]` to kolor wiersza bez `#` |
| `{ k: 'caption', text }` | wyśrodkowany podpis pod obrazem |
| `{ k: 'pb' }` | nowa strona |

**PDF**, `await office.pdf(canvasy, { title, paper, orient })`: canvasy z `office.svgToCanvas(svg, skala)`, `paper` to `a4`, `a3`, `letter` lub `fit`, `orient` to `auto`, `portrait` lub `landscape`.

**PPTX**, `office.pptx(tytuł, [{ title, color, image: { png, w, h }, bullets: [{ text, lvl }] }])`.

**XLSX**, `office.xlsx({ title, styles, sheets: [{ name, xml, filter }] })`: aplikacja podaje gotowe `styles.xml` i XML arkuszy, bo układ i kolory każda ma własne. Moduł dokłada resztę pakietu. `filter: 'A1:L8'` rejestruje filtr, `title` dodaje właściwości dokumentu. Litery kolumn daje `CappyOffice.colName(0)` → `A`.

SVG do `svgToCanvas` i `print` musi mieć atrybuty `width="…" height="…"` obok siebie, w tej kolejności.

## Aktualizacja w aplikacjach

```
node tools/podmien.js --sprawdz ../CappyPlanner ../CappyMindMap   (tylko sprawdza)
node tools/podmien.js ../CappyPlanner ../CappyMindMap             (podmienia)
```

Skrypt nie nadpisze kopii poprawionej ręcznie w aplikacji ani nowszej niż moduł. Taką poprawkę przenieś najpierw tutaj; `--wymus` ją usuwa. Po podmianie odśwież `dist/` i uruchom testy aplikacji.

## Nowa wersja modułu

1. Popraw `kapi-office.js`, podnieś numer w nagłówku i w `VERSION`, opisz zmianę w `CHANGELOG.md`.
2. `node tools/test.js --suma`, potem `node tools/test.js`.
3. Porównaj eksporty aplikacji przed podmianą i po niej:
   ```
   python tools/porownaj.py zrzut ../CappyPlanner przed/CappyPlanner
   node tools/podmien.js ../CappyPlanner
   python tools/porownaj.py zrzut ../CappyPlanner po/CappyPlanner
   python tools/porownaj.py porownaj przed/CappyPlanner po/CappyPlanner
   python tools/porownaj.py otworz po/CappyPlanner
   ```
