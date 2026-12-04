"""Transfery i zwolnienia (pkt 11). Bez --zapisz tylko sprawdza i pokazuje, co by się stało.

  python transfery.py gotowka "Sprzedający" "Kupujący" kolarz KWOTA [--zapisz]
  python transfery.py wymiana "Drużyna A" kolarzA "Drużyna B" kolarzB [--zapisz]
  python transfery.py zwolnij "Drużyna" kolarz [--doping | --koniec-kariery] [--zapisz]
  python transfery.py porownaj kolarzA kolarzB      porównanie dwóch kolarzy i ocena wymiany
  python transfery.py porownaj kolarz KWOTA         ocena transferu za gotówkę

Okno transferowe otwierasz w config.ini: [gra] okno = np. 2027-czerwiec (puste = zamknięte).
Zwolnienia działają zawsze. Kolarza podajesz numerem PD (np. PD00001), imieniem i nazwiskiem albo adresem (np. tadej-pogacar).
"""
import datetime as dt, sys
import gra
from rozlicz import dopasuj_kolarza

POLA = ['data', 'okno', 'sezon', 'typ', 'z', 'do', 'kolarz', 'kwota']


def kolarz_druzyny(druz, fraza, sk):
    slug, blad = dopasuj_kolarza(fraza, [k['slug'] for k in sk.get(druz, [])])
    if not slug:
        raise SystemExit(f'{druz}: {blad}')
    return slug, next(k for k in sk[druz] if k['slug'] == slug)


def sprawdz_kolarza(slug, do, sezon, bledy):
    hist = [r for r in gra.czytaj('stan/transfery.csv') if r['kolarz'] == slug and r['sezon'] == str(sezon)
            and r['typ'] in ('gotowka', 'wymiana', 'zwolnienie')]  # zwolnienie też jest zmianą drużyny (pkt 11.3)
    if len(hist) >= 2:
        bledy.append(f'{slug} zmienił już drużynę 2 razy w tym sezonie (pkt 11.3)')
    if any(r['z'] == do for r in hist if r['typ'] != 'zwolnienie') or slug in gra.zwolnieni_w_sezonie(do, sezon):
        bledy.append(f'{slug} nie może wrócić w tym sezonie do {do} (pkt 11.3)')


def sprawdz_pare(a, b, okno, bledy):
    if any({r['z'], r['do']} == {a, b} and r['okno'] == okno for r in gra.czytaj('stan/transfery.csv')):
        bledy.append(f'{a} i {b} przeprowadzili już transfer w tym oknie (pkt 11.4)')


def miejsce_i_kasa(druz, wydatek, przybywa, bledy, sk, kasa):
    if przybywa and len(sk.get(druz, [])) + przybywa > gra.liczba('limit_skladu', 30):
        bledy.append(f'{druz}: brak miejsca w składzie (pkt 3.4)')
    if kasa.get(druz, 0) + gra.liczba('debet', 500) < wydatek:
        bledy.append(f'{druz}: za mało pieniędzy ({kasa.get(druz, 0)} C + debet) na wydatek {wydatek:.0f} C')


def opis_kolarza(slug, sezon, w, sk, pkt):
    from przedluzenia import cena as cena_przedl
    dr = next(((d, k) for d, s in sk.items() for k in s if k['slug'] == slug), (None, None))
    wart = w.get(slug, {}).get('wartosc', 1)
    rocz = w.get(slug, {}).get('rocznik', '')
    return {
        'Kolarz': f'{w.get(slug, {}).get("kolarz", slug)} ({gra.pd(slug)})',
        'Wiek w sezonie': str(sezon - int(rocz)) if str(rocz).isdigit() else '?',
        'Drużyna': dr[0] or 'wolny',
        'Kontrakt': f'{dr[1]["kontrakt"]:.0f} C' if dr[1] else '–',
        'Wartość (pkt 5.1)': f'{wart:.0f}',
        f'Punkty {sezon} z premią': str(pkt.get(slug, 0)),
        'Cena przedłużenia po sezonie': f'{cena_przedl(dr[1]["kontrakt"], pkt.get(slug, 0))} C' if dr[1] else '–',
        'Zmiany drużyny w sezonie': str(sum(1 for r in gra.czytaj('stan/transfery.csv')
                                          if r['kolarz'] == slug and r['sezon'] == str(sezon))),
    }, wart, dr


def porownaj(a):
    from przedluzenia import punkty_sezonu
    sezon = int(gra.liczba('sezon', 2027))
    w, sk = gra.wartosci(), gra.sklady()
    pkt = punkty_sezonu(sezon)
    wszyscy = list(w)
    sa, blad = dopasuj_kolarza(a[1], wszyscy)
    if not sa:
        raise SystemExit(blad)
    oa, wa, dra = opis_kolarza(sa, sezon, w, sk, pkt)
    if a[2].replace(',', '.').replace('.', '', 1).isdigit():  # transfer za gotówkę
        kwota = float(a[2].replace(',', '.'))
        for k, v in oa.items():
            print(f'{k:32} {v}')
        print()
        if not dra[1]:
            print('Kolarz jest wolny - pozyskuje się go ofertą, nie transferem.')
            return
        minimum = 0.75 * dra[1]['kontrakt']
        print(f'Minimum transferu (75% kontraktu, pkt 11.2): {minimum:.0f} C -> ' + ('OK' if kwota >= minimum else 'ZA MAŁO'))
        print(f'Kwota {kwota:.0f} C to {kwota / max(wa, 1) * 100:.0f}% wartości' +
              (f' i {kwota / pkt[sa] * 100:.0f}% punktów z tego sezonu.' if pkt.get(sa) else '; w tym sezonie kolarz nie ma jeszcze punktów.'))
        print('Nowy kontrakt = kwota transferu; od niego liczy się przedłużenie i zwolnienie.')
        return
    sb, blad = dopasuj_kolarza(a[2], wszyscy)
    if not sb:
        raise SystemExit(blad)
    ob, wb, drb = opis_kolarza(sb, sezon, w, sk, pkt)
    for k in oa:
        print(f'{k:32} {oa[k]:28} {ob[k]}')
    print()
    roznica = abs(wa - wb) / max(wa, wb, 1) * 100
    print(f'Różnica wartości: {roznica:.1f}% wartości wyższej -> ' +
          ('wymiana DOZWOLONA (do 10%, pkt 11.2)' if roznica <= 10 else 'wymiana NIEDOZWOLONA (ponad 10%, pkt 11.2)'))
    pa, pb = pkt.get(sa, 0), pkt.get(sb, 0)
    if pa or pb:
        print(f'W tym sezonie lepszy punktowo: {oa["Kolarz"] if pa >= pb else ob["Kolarz"]} (+{abs(pa - pb)} pkt).')
    if dra[1] and drb[1]:
        print(f'Kontrakty zostają: {dra[1]["kontrakt"]:.0f} C i {drb[1]["kontrakt"]:.0f} C - '
              'tańszy kontrakt to tańsze przedłużenie i zwolnienie.')


def main(a):
    if a and a[0] == 'porownaj' and len(a) >= 3:
        porownaj(a)
        return
    if len(a) < 3:
        print(__doc__)
        return
    zapis = '--zapisz' in a
    a = [x for x in a if x != '--zapisz']
    okno = gra.cfg().get('gra', 'okno', fallback='').strip()
    sezon = int(gra.liczba('sezon', 2027))
    oplata = gra.liczba('oplata_miejsce', 50)
    sk, kasa, gr = gra.sklady(), gra.kasa(), gra.gracze()
    bledy, ops, log = [], [], []
    typ = a[0]
    if typ == 'gotowka':
        z, do, fraza, kwota = a[1], a[2], a[3], float(a[4])
        for d in (z, do):
            if d not in gr:
                raise SystemExit(f'Nie ma drużyny „{d}” w dane/gracze.csv')
        if not okno:
            bledy.append('okno transferowe jest zamknięte (config.ini [gra] okno)')
        slug, k = kolarz_druzyny(z, fraza, sk)
        minimum = 0.75 * k['kontrakt']
        if kwota < minimum:
            bledy.append(f'kwota {kwota:.0f} C niższa niż minimum {minimum:.0f} C (75% kontraktu, pkt 11.2)')
        sprawdz_kolarza(slug, do, sezon, bledy)
        sprawdz_pare(z, do, okno, bledy)
        miejsce_i_kasa(do, kwota + oplata, 1, bledy, sk, kasa)
        ops = [f'{slug}: {z} → {do}, nowy kontrakt {kwota:.0f} C',
               f'{z}: +{kwota:.0f} C', f'{do}: −{kwota:.0f} C − opłata za miejsce {oplata:.0f} C']
        def wykonaj():
            gra.przenies(slug, z, do, kwota, 'transfer za gotówkę')
            gra.operacja(z, f'transfer: sprzedaż {slug}', kwota)
            gra.operacja(do, f'transfer: zakup {slug}', -(kwota + oplata))
            log.append({'typ': 'gotowka', 'z': z, 'do': do, 'kolarz': slug, 'kwota': round(kwota)})
    elif typ == 'wymiana':
        da, fa, db, fb = a[1], a[2], a[3], a[4]
        for d in (da, db):
            if d not in gr:
                raise SystemExit(f'Nie ma drużyny „{d}” w dane/gracze.csv')
        if not okno:
            bledy.append('okno transferowe jest zamknięte (config.ini [gra] okno)')
        sa, ka = kolarz_druzyny(da, fa, sk)
        sb, kb = kolarz_druzyny(db, fb, sk)
        w = gra.wartosci()
        wa, wb = w.get(sa, {}).get('wartosc', 0), w.get(sb, {}).get('wartosc', 0)
        if max(wa, wb) > 0 and abs(wa - wb) > 0.10 * max(wa, wb):
            bledy.append(f'wartości różnią się o więcej niż 10%: {sa} {wa:.0f}, {sb} {wb:.0f} (pkt 11.2)')
        sprawdz_kolarza(sa, db, sezon, bledy)
        sprawdz_kolarza(sb, da, sezon, bledy)
        sprawdz_pare(da, db, okno, bledy)
        miejsce_i_kasa(da, oplata, 0, bledy, sk, kasa)
        miejsce_i_kasa(db, oplata, 0, bledy, sk, kasa)
        ops = [f'{sa}: {da} → {db} (kontrakt bez zmian {ka["kontrakt"]:.0f} C)',
               f'{sb}: {db} → {da} (kontrakt bez zmian {kb["kontrakt"]:.0f} C)',
               f'obie drużyny: −{oplata:.0f} C opłaty za miejsce']
        def wykonaj():
            gra.przenies(sa, da, db, sposob='wymiana')
            gra.przenies(sb, db, da, sposob='wymiana')
            gra.operacja(da, f'wymiana: {sa} za {sb}', -oplata)
            gra.operacja(db, f'wymiana: {sb} za {sa}', -oplata)
            log.append({'typ': 'wymiana', 'z': da, 'do': db, 'kolarz': sa, 'kwota': 0})
            log.append({'typ': 'wymiana', 'z': db, 'do': da, 'kolarz': sb, 'kwota': 0})
    elif typ == 'zwolnij':
        d, fraza = a[1], a[2]
        if d not in gr:
            raise SystemExit(f'Nie ma drużyny „{d}” w dane/gracze.csv')
        slug, k = kolarz_druzyny(d, fraza, sk)
        darmo = '--doping' in a or '--koniec-kariery' in a
        koszt = 0 if darmo else max(0.10 * k['kontrakt'], gra.liczba('zwolnienie_min', 50))
        miejsce_i_kasa(d, koszt, 0, bledy, sk, kasa)
        ops = [f'{slug} zwolniony z {d}, koszt {koszt:.0f} C' + (' (bez kosztów, pkt 2.5)' if darmo else '')]
        def wykonaj():
            gra.przenies(slug, d, None, sposob='zwolnienie' + (' (doping/koniec kariery)' if darmo else ''))
            if koszt:
                gra.operacja(d, f'zwolnienie: {slug}', -koszt)
            log.append({'typ': 'zwolnienie', 'z': d, 'do': '', 'kolarz': slug, 'kwota': round(koszt)})
    else:
        print(__doc__)
        return
    print('\n'.join(ops))
    if bledy:
        print('\nNIE MOŻNA:\n- ' + '\n- '.join(bledy))
        return
    if zapis:
        wykonaj()
        gra.dopisz('stan/transfery.csv', [{**l, 'data': dt.date.today().isoformat(), 'okno': okno, 'sezon': sezon}
                                         for l in log], POLA)
        print('\nZapisano.')
    else:
        print('\nWszystko się zgadza. Dodaj --zapisz, żeby wykonać.')


if __name__ == '__main__':
    main(sys.argv[1:])
