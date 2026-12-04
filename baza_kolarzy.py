"""Baza kolarzy Peloton Dynasty z numerami PD (pkt 2.4) -> dane/baza_kolarzy.csv.

  python baza_kolarzy.py                  tworzy / uzupełnia bazę z wartosci.csv (nowi dostają kolejne numery)
  python baza_kolarzy.py szukaj FRAZA     pokazuje kolarzy pasujących do nazwiska albo numeru PD
  python baza_kolarzy.py polacz PD_STARY PD_NOWY [--zapisz]
                                          duplikat: rekord PD_NOWY zostaje scalony z PD_STARY (pkt 2.4)

Numery są stałe: raz nadany numer nigdy się nie zmienia ani nie przechodzi na innego kolarza.
Przy pierwszym utworzeniu numery idą od najcenniejszego kolarza. Kolarze spoza bazy, którzy pojawią się
w wynikach, dopisują się sami przy `rozlicz.py ... --zapisz` (z wartością 1).
"""
import sys
import gra


def z_wartosci():
    istn = gra.baza()
    nowi = []
    wiersze = gra.czytaj('wartosci.csv')
    kol = next((k for k in (wiersze[0] if wiersze else {}) if k.startswith('punkty_')), 'punkty_2026')
    for r in sorted(wiersze, key=lambda r: -float((r.get(kol) or '0').replace(',', '.'))):
        if r['pcs_slug'] not in istn:
            nowi.append({'pcs_slug': r['pcs_slug'], 'kolarz': r['kolarz'], 'rocznik': r['rocznik']})
    dodani = gra.dodaj_do_bazy(nowi)
    print(f'Dodano do bazy: {len(dodani)}. Kolarzy w bazie: {len(gra.baza())}.')
    for d in dodani[:5]:
        print(f'  {d["pd"]} {d["kolarz"]}')
    if len(dodani) > 5:
        print('  ...')


def szukaj(fraza):
    nr = gra.numer_pd(fraza)
    f = gra.bez_ogonkow(fraza)
    for s, r in sorted(gra.baza().items(), key=lambda x: x[1]['pd']):
        if (nr and r['pd'] == nr) or (not nr and all(t in gra.bez_ogonkow(r['kolarz'] + ' ' + s) for t in f.split())):
            print(f'{r["pd"]}  {r["kolarz"]}  ({s}, rocznik {r["rocznik"] or "?"})' +
                  (f'  -> scalony z {r["scalony"]}' if r.get('scalony') else ''))


def polacz(stary, nowy, zapis):
    b = dict(gra.baza())
    st = next((r for r in b.values() if r['pd'] == gra.numer_pd(stary)), None)
    nw = next((r for r in b.values() if r['pd'] == gra.numer_pd(nowy)), None)
    if not st or not nw or st is nw:
        raise SystemExit('Podaj dwa różne, istniejące numery PD.')
    if int(st['pd'][2:]) > int(nw['pd'][2:]):
        st, nw = nw, st  # zostaje starszy numer
    print(f'{nw["pd"]} {nw["kolarz"]} ({nw["pcs_slug"]}) zostanie scalony z {st["pd"]} {st["kolarz"]} ({st["pcs_slug"]}).')
    druz = gra.czytaj('dane/druzyny.csv')
    zmiany = [r for r in druz if r['pcs_slug'] == nw['pcs_slug']]
    for r in zmiany:
        print(f'  w składzie {r["druzyna"]}: {nw["pcs_slug"]} -> {st["pcs_slug"]}')
    if not zapis:
        print('Dodaj --zapisz, żeby wykonać. Ogłoś scalenie na #decyzje-bossa.')
        return
    for r in zmiany:
        r['pcs_slug'] = st['pcs_slug']
    if zmiany:
        gra.zapisz('dane/druzyny.csv', druz, ['druzyna', 'pcs_slug', 'kontrakt'])
    for p in ('fc', 'uci'):
        st[p] = st.get(p) or nw.get(p, '')
    nw['scalony'] = st['pcs_slug']
    gra.zapisz_baze(b)
    print('Scalono.')


def main(a):
    if not a:
        z_wartosci()
    elif a[0] == 'szukaj' and len(a) > 1:
        szukaj(' '.join(a[1:]))
    elif a[0] == 'polacz' and len(a) >= 3:
        polacz(a[1], a[2], '--zapisz' in a)
    else:
        print(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
