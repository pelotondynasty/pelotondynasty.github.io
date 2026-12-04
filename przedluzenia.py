"""Przedłużenia kontraktów po sezonie (pkt 5.4-5.7). Bez --zapisz tylko pokazuje.

  python przedluzenia.py                               ceny przedłużeń wszystkich drużyn
  python przedluzenia.py "Drużyna"                     ceny jednej drużyny i jej limit wydatków
  python przedluzenia.py "Drużyna" kolarz kolarz ... --zapisz
                                                       przedłuża wskazanych kolarzy (nazwisko, PD albo adres)
  python przedluzenia.py --zakoncz [--zapisz]          koniec okna przedłużeń: nieprzedłużeni wracają do wolnych

Sezon = [gra] sezon w config.ini, czyli sezon, który się właśnie skończył. Zmień go na następny
dopiero po --zakoncz. Opłatę za miejsce za przedłużonych pobiera przed_sezonem.py (po licytacjach).
Cena = (kontrakt + punkty w sezonie) / 2; gdy punkty < połowy kontraktu - nie mniej niż kontrakt; minimum 10 C.
Punkty w sezonie = wszystkie punkty kolarza ze stan/punkty_kolarzy.csv razem z premią z priorytetu.
Nowy kontrakt = 90% ceny (pkt 5.6). Limit: 60% kasy po sezonie (pkt 5.7) i bez debetu.
"""
import sys
from collections import defaultdict
import gra
from rozlicz import dopasuj_kolarza

POLA = ['sezon', 'druzyna', 'kolarz', 'cena', 'kontrakt', 'oplata']


def punkty_sezonu(sezon):
    p = defaultdict(int)
    for r in gra.czytaj('stan/punkty_kolarzy.csv'):
        if r['sezon'] == str(sezon):
            p[r['kolarz']] += int(float(r['punkty'])) + int(float(r['premia'] or 0))
    return p


def cena(kontrakt, pkt):
    c = (kontrakt + pkt) / 2
    if pkt < kontrakt / 2:
        c = max(c, kontrakt)  # pkt 5.5
    return round(max(c, gra.liczba('przedluzenie_min', 50)))


def limity(druz, sezon, kasa, juz):
    wydane = sum(float(r['cena']) for r in juz if r['druzyna'] == druz)
    po_sezonie = kasa.get(druz, 0) + wydane
    proc = gra.liczba('limit_przedluzen_proc', 60) / 100
    return min(proc * po_sezonie - wydane, kasa.get(druz, 0)), po_sezonie


def main(a):
    zapis = '--zapisz' in a
    a = [x for x in a if x != '--zapisz']
    sezon = int(gra.liczba('sezon', 2027))
    sk, kasa, gr = gra.sklady(), gra.kasa(), gra.gracze()
    pkt = punkty_sezonu(sezon)
    juz = [r for r in gra.czytaj('stan/przedluzenia.csv') if r['sezon'] == str(sezon)]
    przedluzeni = {(r['druzyna'], r['kolarz']) for r in juz}
    w = gra.wartosci()
    koniec = {s for s, ost in gra.koniec_kariery().items() if ost <= sezon}  # pkt 2.7

    if a and a[0] == '--zakoncz':
        odchodza = [(d, k['slug']) for d, s in sk.items() for k in s if (d, k['slug']) not in przedluzeni]
        for d, slug in odchodza:
            print(f'{d}: {slug} - koniec kontraktu, wraca do wolnych')
        if not zapis:
            print(f'\n{len(odchodza)} kolarzy odejdzie. Dodaj --zapisz, żeby wykonać.')
            return
        for d, slug in odchodza:
            gra.przenies(slug, d, None, sposob='koniec kontraktu')
        print(f'\nZapisano. Teraz zmień [gra] sezon w config.ini na {sezon + 1}.')
        return

    druzyny = [a[0]] if a else list(gr)
    for d in druzyny:
        if d not in gr:
            raise SystemExit(f'Nie ma drużyny „{d}” w dane/gracze.csv')
    if len(a) > 1:  # przedłużenie wskazanych
        d = a[0]
        moi = [k['slug'] for k in sk.get(d, [])]
        wybrani, bledy = [], []
        for fr in a[1:]:
            slug, blad = dopasuj_kolarza(fr, moi)
            if not slug:
                bledy.append(blad)
            elif (d, slug) in przedluzeni:
                bledy.append(f'{slug} już przedłużony')
            elif slug in koniec:
                bledy.append(f'{slug} zakończył karierę - nie można przedłużyć (pkt 2.7)')
            elif slug not in wybrani:
                wybrani.append(slug)
        dostepne, _ = limity(d, sezon, kasa, juz)
        suma = 0
        nowe = []
        for slug in wybrani:
            k = next(x for x in sk[d] if x['slug'] == slug)
            c = cena(k['kontrakt'], pkt.get(slug, 0))
            suma += c
            nowe.append((slug, c, round(0.9 * c)))
            print(f'{slug} ({gra.pd(slug)}): kontrakt {k["kontrakt"]:.0f}, punkty {pkt.get(slug, 0)} -> '
                  f'cena {c} C, nowy kontrakt {round(0.9 * c)} C')
        print(f'Razem {suma} C, dostępne na przedłużenia {dostepne:.0f} C')
        if suma > dostepne:
            bledy.append(f'suma {suma} C przekracza limit przedłużeń ({dostepne:.0f} C, pkt 5.7) albo stan kasy')
        if bledy:
            print('\nNIE MOŻNA:\n- ' + '\n- '.join(bledy))
            return
        if not zapis:
            print('\nWszystko się zgadza. Dodaj --zapisz, żeby wykonać.')
            return
        for slug, c, kon in nowe:
            gra.operacja(d, f'przedłużenie {sezon}: {slug}', -c)
            gra.ustaw_kontrakt(slug, d, kon, 'przedłużenie')
        gra.dopisz('stan/przedluzenia.csv', [{'sezon': sezon, 'druzyna': d, 'kolarz': s, 'cena': c, 'kontrakt': kon,
                                              'oplata': ''} for s, c, kon in nowe], POLA)
        print('\nZapisano.')
        return
    for d in druzyny:
        dostepne, po = limity(d, sezon, kasa, juz)
        print(f'\n**{d}** - kasa {kasa.get(d, 0)} C, na przedłużenia zostało {dostepne:.0f} C (60% z {po:.0f} C)')
        for k in sorted(sk.get(d, []), key=lambda k: -pkt.get(k['slug'], 0)):
            s = k['slug']
            nazwa = w.get(s, {}).get('kolarz', s)
            stan = ' - PRZEDŁUŻONY' if (d, s) in przedluzeni else ' - KONIEC KARIERY, nie do przedłużenia' if s in koniec else ''
            print(f'- {nazwa} ({gra.pd(s)}): kontrakt {k["kontrakt"]:.0f}, punkty {pkt.get(s, 0)}, '
                  f'cena przedłużenia {cena(k["kontrakt"], pkt.get(s, 0))} C{stan}')


if __name__ == '__main__':
    main(sys.argv[1:])
