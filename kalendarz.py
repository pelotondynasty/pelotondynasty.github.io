"""Aktualizuje dane/kalendarz.csv z zapisanych stron kalendarza PCS ("Cycling calendar 2027").

Użycie:
  python kalendarz.py              podgląd zmian (nic nie zapisuje)
  python kalendarz.py --zapisz     zapisuje dane/kalendarz.csv (kopia poprzedniego: dane/kalendarz_poprzedni.csv)

Strony: zapisz w przeglądarce (Ctrl+S, .mht albo .html) stronę kalendarza sezonu, każdy miesiąc osobno,
do folderu kalendarz_strony\\. Rób to raz w miesiącu - organizatorzy dopisują wyścigi w ciągu roku.

Zasady:
- dopisuje nowe wyścigi kategorii, które punktują w grze (pkt 8): UWT, Pro, .1, .2, Ncup, NC/CC/WC/OG elity i U23,
- poprawia daty i kategorię wyścigów, które już są w pliku (wypisuje każdą zmianę),
- NIE usuwa wyścigów, których nie ma na stronach - wypisuje je; usuń ręcznie, jeśli wyścig odwołano,
- wiersze bez identyfikatora wyścigu na stronie (zepsuty link) są pomijane z ostrzeżeniem.
"""
import csv, glob, os, re, shutil, sys
import gra, pcs, punktacja

TU = os.path.dirname(os.path.abspath(__file__))
FOLDER = os.path.join(TU, 'kalendarz_strony')
PLIK = os.path.join(TU, 'dane', 'kalendarz.csv')
POLA = ['wyscig', 'data_startu', 'data_konca', 'kategoria', 'pcs']
KLASY = set(punktacja.KATEGORIE) | {'NC', 'CC', 'WC', 'OG', 'Olympics'}
MISTRZOSTWA = ('NC', 'CC', 'WC', 'OG', 'Olympics')


def wiersze_strony(sciezka, sezon):
    h = pcs.wczytaj(sciezka)
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', h, re.S):
        td = re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)
        if len(td) < 3:
            continue
        daty = re.findall(r'(\d\d)\.(\d\d)', pcs.tekst(td[0]))
        link = re.search(r'race/([^"/?#]+)', td[1])
        if not daty or not link:
            continue
        yield {'daty': daty, 'nazwa': pcs.tekst(td[1]), 'kat': pcs.tekst(td[2]).strip(),
               'link': link.group(1), 'sezon': sezon}


def wyscig(w):
    s = str(w['sezon'])
    m = re.match(r'(.+?-' + s + r')(?:$|-)', w['link'])
    ident = m.group(1) if m and not m.group(1).startswith('-') else ''
    nazwa = w['nazwa']
    if w['kat'] not in KLASY:
        return None, None
    if w['kat'] in MISTRZOSTWA and not re.search(r'\b(ME|MU)\b', nazwa):
        return None, None  # kobiety, juniorzy
    if w['kat'] == 'NC' and not re.search(r'\bME\b', nazwa):
        return None, None  # krajowe U23 nie punktują (pkt 8.4)
    (d1, m1), (d2, m2) = w['daty'][0], w['daty'][-1]
    return {'wyscig': f'{nazwa} {s}', 'data_startu': f'{s}-{m1}-{d1}', 'data_konca': f'{s}-{m2}-{d2}',
            'kategoria': w['kat'], 'pcs': ident}, None


def main(a):
    sezon = int(gra.liczba('sezon', 2027))
    pliki = sorted(glob.glob(os.path.join(FOLDER, '*.mht*')) + glob.glob(os.path.join(FOLDER, '*.htm*')))
    if not pliki:
        print(f'Brak stron w {FOLDER} - zapisz tam strony kalendarza (każdy miesiąc).')
        return
    nowe, ostrz = {}, []
    for p in pliki:
        for w in wiersze_strony(p, sezon):
            r, o = wyscig(w)
            if r and r['pcs']:
                nowe[r['pcs']] = r
            elif r:
                ostrz.append(r)
    stare = {r['pcs'].strip(): r for r in gra.czytaj('dane/kalendarz.csv') if r.get('pcs', '').strip()}
    bez_id = [r for r in gra.czytaj('dane/kalendarz.csv') if not r.get('pcs', '').strip()]
    linie = [f'**Kalendarz {sezon}**: stron {len(pliki)}, wyścigów na stronach {len(nowe)}, w pliku {len(stare)}']
    wynik = dict(stare)
    po_nazwie = {(s['wyscig'].strip(), s['data_startu'].strip()): k for k, s in stare.items()}
    for k in list(nowe):  # ten sam wyścig pod innym linkiem (PCS czasem zmienia link) - zostaje identyfikator z pliku
        stary = po_nazwie.get((nowe[k]['wyscig'], nowe[k]['data_startu']))
        if k not in stare and stary and stary not in nowe:
            nowe[stary] = dict(nowe.pop(k), pcs=stary)
    for k, r in sorted(nowe.items(), key=lambda x: x[1]['data_startu']):
        if k not in stare:
            linie.append(f'+ nowy: {r["data_startu"]} {r["kategoria"]} {r["wyscig"]}')
            wynik[k] = r
            continue
        s = stare[k]
        zm = [f'{p}: {s[p]} -> {r[p]}' for p in ('data_startu', 'data_konca', 'kategoria') if s[p].strip() != r[p]]
        if zm:
            linie.append(f'~ zmiana: {s["wyscig"]} ({"; ".join(zm)})')
            wynik[k] = dict(s, **{p: r[p] for p in ('data_startu', 'data_konca', 'kategoria')})
    znik = [s for k, s in stare.items() if k not in nowe]
    for s in znik:
        linie.append(f'? brak na stronach: {s["data_startu"]} {s["wyscig"]} - jeśli odwołany, usuń wiersz ręcznie')
    znane = {(r['wyscig'].strip(), r['data_startu'].strip()) for r in bez_id}
    for r in ostrz:  # link bez identyfikatora (błąd strony) - wiersz z pustą kolumną pcs
        if (r['wyscig'], r['data_startu']) not in znane:
            znane.add((r['wyscig'], r['data_startu']))
            bez_id.append(r)
            linie.append(f'+ nowy (bez identyfikatora pcs - rozliczysz z --termin): {r["data_startu"]} {r["kategoria"]} {r["wyscig"]}')
    print('\n'.join(linie))
    if '--zapisz' not in a:
        print('\nDodaj --zapisz, żeby zapisać.')
        return
    if os.path.exists(PLIK):
        shutil.copy(PLIK, os.path.join(TU, 'dane', 'kalendarz_poprzedni.csv'))
    rows = sorted(list(wynik.values()) + bez_id, key=lambda r: (r['data_startu'], r['wyscig']))
    with open(PLIK, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, POLA, delimiter=';', extrasaction='ignore')
        w.writeheader()
        w.writerows(rows)
    print(f'Zapisano {len(rows)} wyścigów.')


if __name__ == '__main__':
    main(sys.argv[1:])
