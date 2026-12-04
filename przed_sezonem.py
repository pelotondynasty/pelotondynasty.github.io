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
    # 2. debet tylko na czas zakupów (pkt 4.5): cofnięcie zakupów od ostatniego
    kmin = gra.liczba('zwolnienie_min', 50)
    cofniete = []
    hist = gra.czytaj('stan/historia.csv')
    for d in gra.gracze():
        stan = kasa.get(d, 0) - suma.get(d, 0)
        if stan >= 0:
            continue
        w_skladzie = {k['slug']: k for k in sk.get(d, [])}
        zakupy = [r for r in reversed(hist) if r['do'] == d and r['sposob'] in ('oferta w ciemno', 'licytacja')
                  and r['kolarz'] in w_skladzie]
        widziane = set()
        for r in zakupy:
            if stan >= 0:
                break
            if r['kolarz'] in widziane:
                continue
            widziane.add(r['kolarz'])
            cena = float(r['kontrakt'] or 0)
            kara = max(0.10 * cena, kmin)
            if cena <= kara:
                continue  # cofnięcie taniego kolarza nic nie daje
            stan += cena - kara
            cofniete.append((d, r['kolarz'], cena, kara))
            linie.append(f'- {d}: kasa na minusie - cofnięty zakup {r["kolarz"]} ({gra.pd(r["kolarz"])}): '
                         f'zwrot {cena:.0f} C, kara {kara:.0f} C (pkt 4.5)')
        sk[d] = [k for k in sk.get(d, []) if k['slug'] not in {c[1] for c in cofniete if c[0] == d}]
    # 3. limit składu
    zwolnienia = []
    for d, s in sk.items():
        if len(s) > limit:
            w = gra.wartosci()
            for k in sorted(s, key=lambda k: w.get(k['slug'], {}).get('wartosc', 0))[:len(s) - limit]:  # od najniższej wartości
                koszt = max(0.10 * k['kontrakt'], gra.liczba('zwolnienie_min', 50))
                zwolnienia.append((d, k['slug'], koszt))
                linie.append(f'- {d}: skład {len(s)}/{limit} - zwolniony {k["slug"]} ({gra.pd(k["slug"])}), koszt {koszt:.0f} C')
    # 4. minimum składu (pkt 3.5): losowo spośród najtańszych wolnych, za cenę wywoławczą
    mini = (limit + 1) // 2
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
        for s in los:
            c = gra.cena_wywolawcza(wolni.pop(s)['wartosc'])
            przydzial.append((d, s, c))
            linie.append(f'- {d}: skład {len(sk.get(d, []))}/{mini} - przydzielony {s} ({gra.pd(s) or "nowy"}), '
                         f'{c} C + opłata {oplata:.0f} C (pkt 3.5)')
    # 5. koniec kariery (pkt 2.7, 11.5)
    koniec = {s for s, ost in gra.koniec_kariery().items() if ost < sezon}
    for d, lst in sk.items():
        for k in lst:
            if k['slug'] in koniec:
                linie.append(f'- {d}: {k["slug"]} ({gra.pd(k["slug"])}) zakończył karierę - '
                             f'menadżer może go zwolnić bez kosztów (pkt 11.5)')
    # 4. ujemna kasa po wszystkim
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
