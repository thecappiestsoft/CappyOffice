# Lista zmian

Numer wersji: pierwsza liczba rośnie, gdy aplikacja musi się dostosować, druga przy nowych możliwościach, trzecia przy poprawkach.

## 1.1.0 – 2026-12-23

- DOCX: podpis pod obrazem (`k: 'caption'`), potrzebny w CappyDiagram.
- `tools/porownaj.py` obsługuje CappyDiagram i sprawdza, czy z DOCX i PPTX nie zniknął tekst.

## 1.0.1 – 2026-12-23

- PPTX: kolor slajdu jest sprawdzany, zanim trafi do pliku (poprawka bezpieczeństwa przeniesiona z CappyMockup, teraz dla wszystkich aplikacji).
- PPTX: skrócony kolor `#000` zapisuje się jako `000000`. Wcześniej czarno-biały eksport z CappyPlannera wpisywał do pliku nieprawidłowe `000`.
- Apostrof jest zabezpieczany także w HTML do druku, tak samo jak w aplikacjach.

## 1.0.0 – 2026-12-22

Pierwsza wersja (nie była osobno wydana), wydzielona z `js/office.js` i `js/util.js` aplikacji CappyMindMap, CappyMockup, CappyPlanner, CappySimGraph i CappySimLogic.

- DOCX, PDF, PPTX, BMP, druk i ZIP: kod wspólny wszystkich pięciu kopii, nazwa aplikacji i język są parametrami.
- DOCX: tabele (`k: 'table'`), które wcześniej miały tylko CappyPlanner, CappySimGraph i CappySimLogic.
- XLSX: `office.xlsx()` składa skoroszyt z gotowych arkuszy; wcześniej CappyPlanner i CappySimLogic robiły to osobno.
- Eksportowane pliki są takie same co do bajta jak przed wydzieleniem.
