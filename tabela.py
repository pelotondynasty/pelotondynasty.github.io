"""Tabela ligi i stan kasy (stan/ksiega.csv).  Użycie: python tabela.py [--wyslij]
Remis w punktach: zwycięstwa (wyścigi i etapy) w WorldTour, potem .Pro, .1, .2 (pkt 1.6), dalej losowanie."""
import sys
from collections import defaultdict
import gra
from jezyk import T, przetlumacz_uwagi

# każdy sezon liczy się od nowa (punkty i zwycięstwa); kasa przechodzi dalej
SEZON = int(gra.liczba('sezon', 2027))
pkt = defaultdict(int, gra.punkty_sezonu(SEZON))
zw = defaultdict(lambda: defaultdict(int))
for r in gra.czytaj('stan/zwyciestwa.csv'):
    if gra.rok_wyscigu(r['wyscig']) in (SEZON, None):
        zw[r['druzyna']][r['klasa']] += 1
KLASY = ('wt', 'pro', '1', '2')
kasa, sk = gra.kasa(), gra.sklady()
kolejnosc = sorted(gra.gracze(), key=lambda d: (-pkt[d],) + tuple(-zw[d][k] for k in KLASY))
linie = [T(f'**Peloton Dynasty – tabela sezonu {SEZON}**', f'**Peloton Dynasty – {SEZON} season standings**')]
for i, d in enumerate(kolejnosc, 1):
    wygr = sum(zw[d].values())
    linie.append(f'{i}. {d}: **{pkt[d]} {T("pkt", "pts")}** | {T("zwycięstwa", "wins")} {wygr} | {T("kasa", "cash")} {kasa.get(d, 0)} C | {T("kolarzy", "riders")} {len(sk.get(d, []))}')
import datetime as dt
for d, od in sorted(gra.minus_od().items()):
    dni = (dt.date.today() - dt.date.fromisoformat(od)).days
    linie.append(T(f'{d}: kasa na minusie od {od} ({dni} dni)', f'{d}: negative cash since {od} ({dni} days)')
                 + (T(' - PONAD 2 MIESIĄCE: przymusowa licytacja (pkt 6.5)', ' - OVER 2 MONTHS: forced auction (rule 6.5)') if dni > 61 else ''))
for a, b in zip(kolejnosc, kolejnosc[1:]):
    if pkt[a] == pkt[b] and all(zw[a][k] == zw[b][k] for k in KLASY):
        linie.append(T(f'UWAGA: {a} i {b} mają pełny remis - o kolejności decyduje losowanie (pkt 1.6).', f'NOTE: {a} and {b} are fully tied - the order is decided by a draw (rule 1.6).'))
raport = '\n'.join(linie)
print(raport)
if '--wyslij' in sys.argv:
    gra.webhook(gra.cfg().get('discord', 'webhook_wyniki'), raport)
