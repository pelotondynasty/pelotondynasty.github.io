"""Uzupełnia dane/koniec_kariery.csv (pkt 2.7) z zapisanej strony "Retiring riders" (PCS, Teams -> Retiring).

Użycie:
  python koniec_kariery.py            podgląd
  python koniec_kariery.py --zapisz   dopisuje nowych do dane/koniec_kariery.csv

Stronę zapisz w przeglądarce (Ctrl+S, .mht albo .html) do folderu koniec_kariery_strony\\.
Dopisywani są tylko kolarze z bazy gry (wartosci.csv / baza PD); kobiet i juniorów w bazie nie ma.
Plik dane/koniec_kariery.csv możesz też uzupełniać ręcznie: pcs_slug;kolarz;ostatni_sezon;zrodlo
Ostatni sezon = rok z daty zakończenia kariery. Kolarz wraca? Usuń jego wiersz.
"""
import glob, os, re, sys
import gra, pcs

TU = os.path.dirname(os.path.abspath(__file__))
FOLDER = os.path.join(TU, 'koniec_kariery_strony')
POLA = ['pcs_slug', 'kolarz', 'ostatni_sezon', 'zrodlo']


def main(a):
    pliki = sorted(glob.glob(os.path.join(FOLDER, '*.mht*')) + glob.glob(os.path.join(FOLDER, '*.htm*')))
    if not pliki:
        print(f'Brak stron w {FOLDER}.')
        return
    w = gra.wartosci()
    jest = gra.koniec_kariery()
    nowi, spoza = [], 0
    for p in pliki:
        h = pcs.wczytaj(p)
        for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', h, re.S):
            link = re.search(r'rider/([a-z0-9-]+)', tr)
            data = re.search(r'(20\d\d)-\d\d-\d\d', pcs.tekst(tr))
            if not link or not data:
                continue
            slug = gra.kanon(link.group(1))
            if slug in jest or any(n['pcs_slug'] == slug for n in nowi):
                continue
            if slug not in w:
                spoza += 1
                continue
            nowi.append({'pcs_slug': slug, 'kolarz': w[slug]['kolarz'], 'ostatni_sezon': data.group(1),
                         'zrodlo': 'PCS retiring'})
    for n in nowi:
        print(f'+ {n["kolarz"]} ({gra.pd(n["pcs_slug"]) or n["pcs_slug"]}) - ostatni sezon {n["ostatni_sezon"]}')
    print(f'\nNowych: {len(nowi)}, już w pliku: {len(jest)}, spoza bazy gry (pominięci): {spoza}')
    if '--zapisz' in a and nowi:
        gra.dopisz('dane/koniec_kariery.csv', nowi, POLA)
        print('Zapisano.')
    elif nowi:
        print('Dodaj --zapisz, żeby dopisać.')


if __name__ == '__main__':
    main(sys.argv[1:])
