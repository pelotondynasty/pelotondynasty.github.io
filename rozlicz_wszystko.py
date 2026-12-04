"""Rozlicza hurtem wszystkie wyścigi, których strony leżą w folderze stron, a których nie ma jeszcze w księdze.
Wyścig etapowy bez kompletu etapów jest pomijany (rozliczy się, gdy dołożysz brakujące strony).

  python rozlicz_wszystko.py              podgląd wszystkich
  python rozlicz_wszystko.py --zapisz --wyslij    zapis do księgi i publikacja na Discordzie
"""
import os, sys
import pcs, rozlicz
from gra import czytaj

def do_rozliczenia():
    import gra
    folder = gra.folder('strony', 'strony')
    gotowe = {r['wyscig'] for r in czytaj('stan/ksiega.csv')}
    ids = {}
    for root, _, pliki in os.walk(folder):
        for p in pliki:
            if p.lower().endswith(('.html', '.htm', '.mht', '.mhtml')):
                st = pcs.strona_wyscigu(pcs.wczytaj(os.path.join(root, p)))
                if st and any(st['tabele'].values()) and st['id'] not in gotowe:
                    ids.setdefault(st['id'], st['data'] or (9999, 0, 0))
    return [i for i, _ in sorted(ids.items(), key=lambda x: x[1])]

if __name__ == '__main__':
    opcje = sys.argv[1:]
    lista = do_rozliczenia()
    if not lista:
        print('Nie ma nowych wyścigów do rozliczenia.')
    for wid in lista:
        print('\n' + '=' * 70 + f'\n{wid}\n' + '=' * 70)
        rozlicz.main([wid] + opcje)
