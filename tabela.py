"""Tabela ligi i stan kasy (stan/ksiega.csv).  Użycie: python tabela.py [--wyslij]
Remis w punktach: zwycięstwa (wyścigi i etapy) w WorldTour, potem .Pro, .1, .2 (pkt 1.6), dalej losowanie."""
import sys
from collections import defaultdict
import gra

pkt = defaultdict(int)
for r in gra.czytaj('stan/ksiega.csv'):
    pkt[r['druzyna']] += int(float(r['punkty']))
zw = defaultdict(lambda: defaultdict(int))
for r in gra.czytaj('stan/zwyciestwa.csv'):
    zw[r['druzyna']][r['klasa']] += 1
KLASY = ('wt', 'pro', '1', '2')
kasa, sk = gra.kasa(), gra.sklady()
kolejnosc = sorted(gra.gracze(), key=lambda d: (-pkt[d],) + tuple(-zw[d][k] for k in KLASY))
linie = ['**Peloton Dynasty – tabela**']
for i, d in enumerate(kolejnosc, 1):
    wygr = sum(zw[d].values())
    linie.append(f'{i}. {d}: **{pkt[d]} pkt** | zwycięstwa {wygr} | kasa {kasa.get(d, 0)} C | kolarzy {len(sk.get(d, []))}')
import datetime as dt
for d, od in sorted(gra.minus_od().items()):
    dni = (dt.date.today() - dt.date.fromisoformat(od)).days
    linie.append(f'{d}: kasa na minusie od {od} ({dni} dni)' + (' - PONAD 2 MIESIĄCE: przymusowa licytacja (pkt 6.5)' if dni > 61 else ''))
for a, b in zip(kolejnosc, kolejnosc[1:]):
    if pkt[a] == pkt[b] and all(zw[a][k] == zw[b][k] for k in KLASY):
        linie.append(f'UWAGA: {a} i {b} mają pełny remis - o kolejności decyduje losowanie (pkt 1.6).')
raport = '\n'.join(linie)
print(raport)
if '--wyslij' in sys.argv:
    gra.webhook(gra.cfg().get('discord', 'webhook_wyniki'), raport)
