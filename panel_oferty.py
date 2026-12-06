"""Rozstrzyga okna ofert z panelu: pobiera koperty po terminie, otwiera je (drand, narzedzia/tlock_otworz.mjs)
i uruchamia zwykłe oferty.py (--zapisz --wyslij --otworz). Uruchamia go automat "Synchronizuj panel".
Potrzebuje: SESJA_KLUCZ (sekret), node z tlock-js w narzedzia/ (automat instaluje sam).
"""
import datetime as dt, hashlib, hmac, json, os, subprocess, sys, urllib.request
from zoneinfo import ZoneInfo
import gra

TU = gra.TU


def api(url, token, dane=None):
    req = urllib.request.Request(url, data=json.dumps(dane).encode() if dane is not None else None,
                                 headers={'Authorization': 'Bearer ' + token, 'User-Agent': 'PelotonDynasty-sync/1.0',
                                          'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    klucz = os.environ.get('SESJA_KLUCZ', '').strip()
    if not klucz:
        raise SystemExit('Brak SESJA_KLUCZ.')
    url = gra.cfg().get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
    token = hmac.new(klucz.encode(), b'panel-api', hashlib.sha256).hexdigest()
    rundy = api(url + '/api/rundy', token)['rundy']
    if not rundy:
        print('Brak okien ofert do rozstrzygnięcia.')
        return
    os.makedirs(os.path.join(TU, 'stan', 'oferty_panel'), exist_ok=True)
    for r in rundy:
        rid = r['id']
        termin_pl = dt.datetime.fromisoformat(r['termin'].replace('Z', '+00:00')).astimezone(ZoneInfo('Europe/Warsaw'))
        termin_txt = termin_pl.strftime('%Y-%m-%d %H:%M')
        print(f'== {r["nazwa"]} (termin {termin_txt}), kopert: {len(r["koperty"])}')
        spoza = r.get('spoza', [])
        czeka = sorted({z['imie'] for z in spoza if z['status'] == 'oczekuje'})
        if czeka:
            print(f'Czekam na decyzję bossa o kolarzach spoza bazy: {", ".join(czeka)} (panel -> Admin). Okno rozstrzygnie się po decyzji.')
            continue
        przyjeci = {z['slug']: z for z in spoza if z['status'] == 'przyjety'}
        if przyjeci:
            for d in gra.dodaj_do_bazy([{'pcs_slug': z['slug'], 'kolarz': z['imie'], 'rocznik': z['data_ur'][:4], 'kraj': z['kraj']}
                                        for z in przyjeci.values()]):
                print(f'Nowy kolarz w bazie: {d["pd"]} {d["kolarz"]} ({d["pcs_slug"]})')
        odrz = [z for z in spoza if z['status'] == 'odrzucony']
        if odrz:
            juz = {x['pcs_slug'] for x in gra.czytaj('dane/kolarze_odrzuceni.csv')}
            nowe = {z['slug']: {'pcs_slug': z['slug'], 'kolarz': z['imie'], 'powod': z.get('powod') or ''} for z in odrz if z['slug'] not in juz}
            if nowe:
                gra.dopisz('dane/kolarze_odrzuceni.csv', list(nowe.values()), ['pcs_slug', 'kolarz', 'powod'])
        baza = os.path.join(TU, 'stan', 'oferty_panel', f'runda_{rid}')
        with open(baza + '_koperty.json', 'w', encoding='utf-8') as f:
            json.dump([{'druzyna': k['druzyna'], 'koperta': k['koperta']} for k in r['koperty']], f)
        subprocess.run(['node', os.path.join(TU, 'narzedzia', 'tlock_otworz.mjs'), baza + '_koperty.json', baza + '_otwarte.json'],
                       check=True, cwd=os.path.join(TU, 'narzedzia'))
        otw = json.load(open(baza + '_otwarte.json', encoding='utf-8'))
        ids = {g['discord_id']: d for d, g in gra.gracze().items()}
        with open(baza + '_koperty.txt', 'w', encoding='utf-8') as f:
            for k in r['koperty']:
                f.write(f'{k["discord_id"]}|{k["wyslano"]}|{k["koperta"].strip().replace(chr(10), chr(92) + "n")}\n')
        with open(baza + '_oferty.txt', 'w', encoding='utf-8') as f:
            for k in r['koperty']:
                d = ids.get(k['discord_id'], k['druzyna'])
                o = otw.get(k['druzyna'], {})
                if o.get('ok'):
                    f.write(f'## {d}\n{o["tekst"].strip()}\n\n')
                else:
                    print(f'! {d}: koperty nie da się otworzyć ({o.get("blad")}) - oferty nieważne')
        polecenie = [sys.executable, os.path.join(TU, 'oferty.py'), '--termin', termin_txt,
                     '--koperty', baza + '_koperty.txt', '--otwarte', baza + '_oferty.txt', '--zapisz']
        if os.environ.get('PD_SEKRETY', '').strip():
            polecenie += ['--wyslij']  # licytacje toczą się w panelu (bez wątków na Discordzie)
        p = subprocess.run(polecenie, capture_output=True, text=True, encoding='utf-8', cwd=TU)
        wynik = p.stdout + (('\n' + p.stderr) if p.stderr else '')
        print(wynik)
        open(baza + '_wynik.txt', 'w', encoding='utf-8').write(wynik)
        if p.returncode == 0 and ('Zapisano' in wynik or 'już zapisana' in wynik):
            api(url + '/api/rundy', token, {'id': rid, 'wynik': wynik[-15000:]})
            print(f'Okno {rid} rozstrzygnięte.')
        else:
            print(f'Okno {rid}: oferty.py nie zapisał wyniku - sprawdź log; spróbuję przy następnym uruchomieniu.')


if __name__ == '__main__':
    main()
