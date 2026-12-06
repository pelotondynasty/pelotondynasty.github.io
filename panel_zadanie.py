"""Odsyła do panelu wynik rozliczenia (automat "Rozlicz z panelu")."""
import hashlib, hmac, json, os, urllib.request
import gra

klucz = os.environ['SESJA_KLUCZ'].encode()
wynik = open('/tmp/wynik.txt', encoding='utf-8', errors='replace').read() if os.path.exists('/tmp/wynik.txt') else 'Brak wyniku - zobacz log na GitHubie.'
kod = open('/tmp/kod.txt').read().strip() if os.path.exists('/tmp/kod.txt') else '1'
url = gra.cfg().get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
req = urllib.request.Request(url + '/api/zadania', data=json.dumps({'id': int(os.environ['ZADANIE']), 'status': 'ok' if kod == '0' else 'blad',
                                                                   'wynik': wynik}).encode(),
                             headers={'Authorization': 'Bearer ' + hmac.new(klucz, b'panel-api', hashlib.sha256).hexdigest(),
                                      'Content-Type': 'application/json', 'User-Agent': 'PelotonDynasty-sync/1.0'})
print(urllib.request.urlopen(req, timeout=30).read().decode())
