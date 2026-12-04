"""Lista wolnych zawodników z cenami wywoławczymi -> lista_wolnych.csv (do opublikowania przed ofertami).
Użycie: python lista_wolnych.py"""
import csv, os
import gra
from oferty import lista_wolnych

w = sorted(lista_wolnych().items(), key=lambda x: -x[1]['wartosc'])
with open(os.path.join(gra.TU, 'lista_wolnych.csv'), 'w', newline='', encoding='utf-8-sig') as f:
    z = csv.writer(f, delimiter=';')
    z.writerow(['pd', 'kolarz', 'pcs_slug', 'rocznik', 'wartosc', 'cena_wywolawcza'])
    for slug, d in w:
        z.writerow([gra.pd(slug), d['kolarz'], slug, d['rocznik'], round(d['wartosc']), gra.cena_wywolawcza(d['wartosc'])])
print(f'Wolnych zawodników: {len(w)}. Zapisano lista_wolnych.csv')
