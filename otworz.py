"""Zakłada na forum #zgloszenia wątki dla nadchodzących wyścigów (przez webhook, bez bota działającego cały czas).

Użycie:
  python otworz.py "Tour de Pologne 2026" 2026-08-03      jeden wątek
  python otworz.py --dni 10                              wszystkie wyścigi z dane/kalendarz.csv startujące w ciągu 10 dni
dane/kalendarz.csv:  wyscig;data_startu;data_konca;kategoria;pcs
Mistrzostwa (NC, CC, WC) nie dostają wątku, wyścigi .2 dostają wątek tylko na priorytet.
Wątek nie zostanie założony drugi raz (lista w stan/otwarte.csv).
"""
import csv, datetime as dt, json, os, sys, urllib.request
from rozlicz import TU, czytaj_csv, dopisz_csv, wczytaj_config

WZOR = """**Peloton Dynasty | zgłoszenia: {nazwa}**
Termin: **{data} godz. 12:00** (czas polski)

Format (jedna wiadomość = całe zgłoszenie, poprawka = nowa wiadomość, NIE edycja):
`Nazwisko, Nazwisko, Nazwisko | rez: Nazwisko, Nazwisko | priorytet`
- limit kolarzy = limit realnej ekipy w tym wyścigu, rezerwowi maks. 3
- „| priorytet” tylko jeśli chcesz użyć priorytetu
- inne wiadomości (pytania, komentarze) są pomijane, ale lepiej pisać je gdzie indziej"""

WZOR_NIZSZE = """**{nazwa}** ({kat}, bez zgłoszeń)
Punktuje automatycznie 3 najlepszych kolarzy każdej drużyny.
Tu możesz tylko użyć priorytetu: napisz `priorytet` do **{data} godz. 12:00** (czas polski)."""
BEZ_WATKU = ('NC', 'CC', 'WC', 'Olympics')


def otworz(cfg, nazwa, data, kat=''):
    if kat in BEZ_WATKU:
        return
    if any(r['wyscig'] == nazwa for r in czytaj_csv('otwarte.csv')):
        print(f'Pominięto (już otwarty): {nazwa}')
        return
    d = dt.date.fromisoformat(data)
    wzor = WZOR_NIZSZE if kat in ('1.2', '2.2', '1.Ncup', '2.Ncup') else WZOR
    tresc = wzor.format(nazwa=nazwa, data=d.strftime('%d.%m.%Y'), kat=kat)
    req = urllib.request.Request(cfg.get('discord', 'webhook_zgloszenia'),
                                 data=json.dumps({'thread_name': f'{nazwa} | termin {d:%d.%m} 12:00', 'content': tresc}).encode(),
                                 headers={'Content-Type': 'application/json', 'User-Agent': 'menadzer-kolarski'})
    urllib.request.urlopen(req, timeout=30)
    dopisz_csv('otwarte.csv', [{'wyscig': nazwa, 'data': data}], ['wyscig', 'data'])
    print(f'Otwarto: {nazwa}')


if __name__ == '__main__':
    cfg = wczytaj_config()
    a = sys.argv[1:]
    if len(a) == 2 and not a[0].startswith('--'):
        otworz(cfg, a[0], a[1])
    elif a[:1] == ['--dni']:
        dni = int(a[1]) if len(a) > 1 else 10
        dzis = dt.date.today()
        with open(os.path.join(TU, 'dane', 'kalendarz.csv'), encoding='utf-8-sig') as f:
            for r in csv.DictReader(f, delimiter=';'):
                d = dt.date.fromisoformat(r['data_startu'])
                if dzis <= d <= dzis + dt.timedelta(days=dni):
                    otworz(cfg, r['wyscig'], r['data_startu'], r.get('kategoria', ''))
    else:
        print(__doc__)
