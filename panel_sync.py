"""Dopisuje do gry drużyny przyjęte w panelu (panel.pelotondynasty.workers.dev -> Admin).
Uruchamia go automat GitHuba "Synchronizuj panel" (co 30 minut i ręcznie). Na komputerze:
  set SESJA_KLUCZ=...   (ten sam co sekret na GitHubie)   ->   python panel_sync.py
- nowa drużyna trafia do dane/gracze.csv i dostaje budżet startowy (start_sezonu.py),
- skrót, kraj, barwy, kod stroju z kreatora, miasto i sponsorzy trafiają do dane/druzyny_info.csv (strona i panel je pokazują).
"""
import hashlib, hmac, json, os, sys, urllib.request
import gra

POLA_INFO = ['druzyna', 'skrot', 'kraj', 'kolor1', 'kolor2', 'wzor', 'miasto', 'sponsor1', 'sponsor2', 'stroj']


def main():
    klucz = os.environ.get('SESJA_KLUCZ', '').strip()
    if not klucz:
        raise SystemExit('Brak SESJA_KLUCZ (sekret na GitHubie).')
    url = gra.cfg().get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
    token = hmac.new(klucz.encode(), b'panel-api', hashlib.sha256).hexdigest()
    req = urllib.request.Request(url + '/api/druzyny', headers={'Authorization': 'Bearer ' + token,
                                                                'User-Agent': 'PelotonDynasty-sync/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        druzyny = json.load(r)['druzyny']
    gracze = gra.gracze()
    po_id = {g.get('discord_id'): d for d, g in gracze.items()}
    info = {r['druzyna']: r for r in gra.czytaj('dane/druzyny_info.csv')}
    nowe, zmiany = [], 0
    for z in druzyny:
        n = z['nazwa']
        if n not in gracze:
            if z['discord_id'] in po_id:
                print(f'! {n}: menadżer {z["menadzer"]} ma już drużynę {po_id[z["discord_id"]]} - pominięto')
                continue
            nowe.append({'druzyna': n, 'menadzer': z['menadzer'], 'discord_id': z['discord_id']})
            po_id[z['discord_id']] = n
        wiersz = {'druzyna': n, **{k: z.get(k) or '' for k in POLA_INFO[1:]}}
        if info.get(n) != wiersz:
            info[n] = wiersz
            zmiany += 1
    if nowe:
        gra.dopisz('dane/gracze.csv', nowe, ['druzyna', 'menadzer', 'discord_id'])
        for r in nowe:
            print(f'+ nowa drużyna: {r["druzyna"]} ({r["menadzer"]})')
    if zmiany:
        gra.zapisz('dane/druzyny_info.csv', list(info.values()), POLA_INFO)
        print(f'Zaktualizowano dane {zmiany} drużyn.')
    if nowe:
        import subprocess
        subprocess.run([sys.executable, os.path.join(gra.TU, 'start_sezonu.py')], check=True)
    if not nowe and not zmiany:
        print('Bez zmian.')


if __name__ == '__main__':
    main()
