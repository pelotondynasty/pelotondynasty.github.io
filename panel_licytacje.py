"""Zapisuje licytacje z panelu: pobiera przebicia (panel -> /api/przebicia) i uruchamia licytacje.py --offline --zapisz.
Zakończone licytacje: kolarz do składu, kasa w dół (te same zasady co w licytacje.py). Uruchamia go "Synchronizuj panel".
"""
import hashlib, hmac, json, os, subprocess, sys, urllib.request
import gra


def main():
    klucz = os.environ.get('SESJA_KLUCZ', '').strip()
    if not klucz:
        raise SystemExit('Brak SESJA_KLUCZ.')
    if not any(r['status'] == 'trwa' for r in gra.czytaj('stan/licytacje.csv')):
        print('Brak trwających licytacji.')
        return
    url = gra.cfg().get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
    token = hmac.new(klucz.encode(), b'panel-api', hashlib.sha256).hexdigest()
    req = urllib.request.Request(url + '/api/przebicia', headers={'Authorization': 'Bearer ' + token, 'User-Agent': 'PelotonDynasty-sync/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        prz = json.load(r)['przebicia']
    os.makedirs(os.path.join(gra.TU, 'stan', 'licytacje_panel'), exist_ok=True)
    plik = os.path.join(gra.TU, 'stan', 'licytacje_panel', 'przebicia.txt')
    with open(plik, 'w', encoding='utf-8') as f:
        f.write('# przebicia z panelu: discord_id|czas UTC|slug: kwota albo pas\n')
        for p in prz:
            f.write(f'{p["discord_id"]}|{p["czas"].replace("Z", "+00:00")}|{p["slug"]}: {p["tresc"]}\n')
    w = subprocess.run([sys.executable, os.path.join(gra.TU, 'licytacje.py'), '--offline', plik, '--zapisz'],
                       capture_output=True, text=True, encoding='utf-8', cwd=gra.TU)
    print(w.stdout + (('\n' + w.stderr) if w.stderr else ''))
    w.check_returncode()


if __name__ == '__main__':
    main()
