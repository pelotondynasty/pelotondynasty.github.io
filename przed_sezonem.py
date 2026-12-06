"""Zamknięcie pozyskiwania przed pierwszym wyścigiem sezonu. Bez --zapisz tylko pokazuje.

  python przed_sezonem.py [--zapisz]

1. Opłata za miejsce za kolarzy przedłużonych po poprzednim sezonie - jednorazowo za cały skład (pkt 6.4).
2. Debet tylko na czas zakupów (pkt 4.5): drużyna na minusie traci zakupy od ostatniego - kolarz wraca
   do wolnych, drużyna odzyskuje cenę (bez opłaty za miejsce) i płaci karę 10% ceny, min. zwolnienie_min,
   aż kasa wróci co najmniej do zera.
3. Składy ponad limit: system zwalnia nadmiarowych kolarzy od najniższej wartości, za zwykły koszt (pkt 3.4).
4. Składy poniżej minimum (50% limitu): przydział losowy spośród najtańszych wolnych zawodników,
   za cenę wywoławczą + opłatę za miejsce (pkt 3.5, 6.4). Losowanie powtarzalne (podgląd = zapis).
5. Przypomnienie o kolarzach, którzy zakończyli karierę - zwolnienie bez kosztów na wniosek (pkt 11.5).
Uruchom po zakończeniu wszystkich licytacji, a przed pierwszym wyścigiem ([gra] sezon = nowy sezon).
"""
import datetime as dt, random, sys
import gra
from oferty import lista_wolnych


def main(a):
    zapis = '--zapisz' in a
    sezon = int(gra.liczba('sezon', 2027))
    oplata = gra.liczba('oplata_miejsce', 50)
    limit = int(gra.liczba('limit_skladu', 30))
    sk, kasa = gra.sklady(), gra.kasa()
    linie = [f'**Przed sezonem {sezon}**']
    # 1. opłaty za przedłużonych
    rows = gra.czytaj('stan/przedluzenia.csv')
    do_oplaty = [r for r in rows if r['sezon'] == str(sezon - 1) and not r['oplata']
                 and any(k['slug'] == r['kolarz'] for k in sk.get(r['druzyna'], []))]
    suma = {}
    for r in do_oplaty:
        suma[r['druzyna']] = suma.get(r['druzyna'], 0) + oplata
    for d, s in suma.items():
        linie.append(f'- {d}: opłata za miejsce za {int(s // oplata)} przedłużonych: −{s:.0f} C')
    # 2.+3. debet tylko na czas zakupów (pkt 4.5) i limit składu (pkt 3.4), liczone razem:
    # kasa po opłatach, zwolnieniach ponad limit i przydziale do minimum musi być >= 0; jeśli nie,
    # cofamy kolejny zakup od ostatniego (mniejszy skład = mniej zwolnień) i liczymy od nowa.
    kmin = gra.liczba('zwolnienie_min', 50)
    mini = (limit + 1) // 2
    w = gra.wartosci()
    cofniete, zwolnienia = [], []
    hist = gra.czytaj('stan/historia.csv')

    def koszt_zwolnienia(k):
        return max(0.10 * k['kontrakt'], kmin)

    for d in gra.gracze():
        sklad = list(sk.get(d, []))
        w_skladzie = {k['slug'] for k in sklad}
        zakupy, widziane = [], set()
        for r in reversed(hist):
            if (r['do'] == d and r['sposob'] in ('oferta w ciemno', 'licytacja') and r['kolarz'] in w_skladzie
                    and r['kolarz'] not in widziane):
                widziane.add(r['kolarz'])
                zakupy.append(r)
        moje_cof = []
        while True:
            nadwyzka = sorted(sklad, key=lambda k: w.get(k['slug'], {}).get('wartosc', 0))[:max(0, len(sklad) - limit)]
            brak = max(0, mini - len(sklad))
            stan = (kasa.get(d, 0) - suma.get(d, 0) + sum(c[2] - c[3] for c in moje_cof)
                    - sum(koszt_zwolnienia(k) for k in nadwyzka) - brak * (1 + oplata))
            if stan >= 0 or not zakupy:
                break
            r = zakupy.pop(0)
            cena = float(r['kontrakt'] or 0)
            kara = max(0.10 * cena, kmin)
            if cena <= kara:
                continue  # cofnięcie taniego kolarza nic nie daje
            moje_cof.append((d, r['kolarz'], cena, kara))
            sklad = [k for k in sklad if k['slug'] != r['kolarz']]
        for c in moje_cof:
            linie.append(f'- {d}: kasa na minusie - cofnięty zakup {c[1]} ({gra.pd(c[1])}): '
                         f'zwrot {c[2]:.0f} C, kara {c[3]:.0f} C (pkt 4.5)')
        cofniete += moje_cof
        for k in nadwyzka:
            zwolnienia.append((d, k['slug'], koszt_zwolnienia(k)))
            linie.append(f'- {d}: skład {len(sklad)}/{limit} - zwolniony {k["slug"]} ({gra.pd(k["slug"])}), '
                         f'koszt {koszt_zwolnienia(k):.0f} C (pkt 3.4)')
        sk[d] = [k for k in sklad if k not in nadwyzka]
    # 4. minimum składu (pkt 3.5): losowo spośród najtańszych wolnych, za cenę wywoławczą
    wolni = lista_wolnych()
    for d, slug, *_ in cofniete:
        if slug in gra.wartosci():
            wolni[slug] = dict(gra.wartosci()[slug])
    przydzial = []
    for d in sorted(gra.gracze()):
        brak = mini - len(sk.get(d, []))
        if brak <= 0:
            continue
        zablok = gra.zwolnieni_w_sezonie(d, sezon) | {c[1] for c in cofniete if c[0] == d}
        pula = sorted((s for s in wolni if s not in zablok), key=lambda s: (gra.cena_wywolawcza(wolni[s]['wartosc']), s))
        if not pula:
            linie.append(f'- {d}: brak wolnych zawodników do przydziału (pkt 3.5)')
            continue
        prog = gra.cena_wywolawcza(wolni[pula[min(len(pula), max(brak * 3, 20)) - 1]]['wartosc'])
        najtansi = [s for s in pula if gra.cena_wywolawcza(wolni[s]['wartosc']) <= prog]
        los = random.Random(f'{sezon}|{d}').sample(najtansi, min(brak, len(najtansi)))
        for n, s in enumerate(los, 1):
            c = gra.cena_wywolawcza(wolni.pop(s)['wartosc'])
            przydzial.append((d, s, c))
            linie.append(f'- {d}: skład {len(sk.get(d, [])) + n}/{mini} - przydzielony {s} ({gra.pd(s) or "nowy"}), '
                         f'{c} C + opłata {oplata:.0f} C (pkt 3.5)')
    # 5. koniec kariery (pkt 2.7, 11.5)
    koniec = {s for s, ost in gra.koniec_kariery().items() if ost < sezon}
    for d, lst in sk.items():
        for k in lst:
            if k['slug'] in koniec:
                linie.append(f'- {d}: {k["slug"]} ({gra.pd(k["slug"])}) zakończył karierę - '
                             f'menadżer może go zwolnić bez kosztów (pkt 11.5)')
    # 6. ujemna kasa po wszystkim
    for d in gra.gracze():
        po = (kasa.get(d, 0) - suma.get(d, 0) - sum(z[2] for z in zwolnienia if z[0] == d)
              + sum(c[2] - c[3] for c in cofniete if c[0] == d)
              - sum(p[2] + oplata for p in przydzial if p[0] == d))
        if po < 0:
            linie.append(f'- {d}: kasa {po:.0f} C mimo cofnięć - mniej punktujących, dopóki nie wyjdzie na plus (pkt 6.5)')
    if len(linie) == 1:
        linie.append('- nic do zrobienia')
    print('\n'.join(linie))
    if not zapis:
        print('\nDodaj --zapisz, żeby wykonać.')
        return
    for d, s in suma.items():
        gra.operacja(d, f'opłata za miejsce: przedłużeni {sezon}', -s)
    for r in do_oplaty:
        r['oplata'] = round(oplata)
    if do_oplaty:
        gra.zapisz('stan/przedluzenia.csv', rows, list(rows[0].keys()))
    for d, slug, cena, kara in cofniete:
        gra.przenies(slug, d, None, sposob='cofnięty zakup (debet przed sezonem)')
        gra.operacja(d, f'cofnięty zakup {slug}: zwrot ceny', cena)
        gra.operacja(d, f'kara za debet przed sezonem: {slug}', -kara)
    for d, slug, c in przydzial:
        gra.dodaj_do_skladu(d, slug, c, sposob='przydział (minimum składu)')
        gra.operacja(d, f'przydział do minimum składu: {slug}', -(c + oplata))
    for d, slug, koszt in zwolnienia:
        gra.przenies(slug, d, None, sposob='zwolnienie (ponad limit składu)')
        gra.operacja(d, f'zwolnienie ponad limit: {slug}', -koszt)
    if zwolnienia:
        gra.dopisz('stan/transfery.csv', [{'data': dt.date.today().isoformat(), 'okno': 'przed sezonem', 'sezon': sezon,
                                          'typ': 'zwolnienie', 'z': d, 'do': '', 'kolarz': s, 'kwota': round(k)}
                                         for d, s, k in zwolnienia],
                   ['data', 'okno', 'sezon', 'typ', 'z', 'do', 'kolarz', 'kwota'])
    print('\nZapisano.')


if __name__ == '__main__':
    main(sys.argv[1:])
