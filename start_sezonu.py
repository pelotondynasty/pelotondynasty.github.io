"""Wpisuje budżet startowy (config.ini [gra] budzet_startowy) drużynom, które go jeszcze nie dostały.
Użycie: python start_sezonu.py"""
import gra

sezon = int(gra.liczba('sezon', 2027))
opis = f'budżet startowy {sezon}'
juz = {r['druzyna'] for r in gra.czytaj('stan/ksiega.csv') if r['wyscig'] == opis}
b = gra.liczba('budzet_startowy', 0)
for d in gra.gracze():
    if d not in juz:
        gra.operacja(d, opis, b)
        print(f'{d}: +{b:.0f} C')
