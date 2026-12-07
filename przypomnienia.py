"""Przypomnienia na Discordzie: kto nie zgłosił składu na wyścig, którego termin mija w ciągu ~30 godzin.
Uruchamia go automat "Przypomnienia" codziennie rano (dzień przed i w dniu startu). Na komputerze:
  set SESJA_KLUCZ=...   ->   python przypomnienia.py [--wyslij]
Gracz dostaje oznaczenie @ (Discord ID z dane/gracze.csv). Drużyny na urlopie (dane/urlopy.csv) są pomijane.
Webhook: zmienna PD_WEBHOOK_POWIADOMIENIA (sekret na GitHubie), albo [discord] webhook_powiadomienia,
a bez nich [discord] webhook_wyniki.
"""
import datetime as dt
import hashlib
import hmac
import json
import os
import sys
import urllib.parse
import urllib.request

import gra
from jezyk import T, data

ZE_SKLADEM = {'1.UWT', '2.UWT', '1.Pro', '2.Pro', '1.1', '2.1'}   # pkt 9.2 - tak jak w panelu (zglos.js)
OKNO_H = 30


def zgloszenia(url, klucz, wid):
    token = hmac.new(klucz.encode(), b'panel-api', hashlib.sha256).hexdigest()
    req = urllib.request.Request(f'{url}/api/zgloszenia?wyscig={urllib.parse.quote(wid)}',
                                 headers={'Authorization': 'Bearer ' + token, 'User-Agent': 'PelotonDynasty-przypomnienia/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return {z['discord_id'] for z in json.load(r)['zgloszenia']}


def webhook_powiadomien(c):
    return (os.environ.get('PD_WEBHOOK_POWIADOMIENIA', '').strip() or c.get('discord', 'webhook_powiadomienia', fallback='').strip()
            or c.get('discord', 'webhook_wyniki', fallback='').strip())


def main(a):
    klucz = os.environ.get('SESJA_KLUCZ', '').strip()
    if not klucz:
        raise SystemExit('Brak SESJA_KLUCZ (sekret na GitHubie).')
    c = gra.cfg()
    url = c.get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
    teraz = dt.datetime.now(dt.timezone.utc)
    gracze = {d: g for d, g in gra.gracze().items() if g.get('discord_id', '').strip()}
    wiadomosci = []
    for r in gra.czytaj('dane/kalendarz.csv'):
        wid, start = r.get('pcs', '').strip(), r.get('data_startu', '').strip()
        if not wid or not start or r.get('kategoria', '').strip() not in ZE_SKLADEM:
            continue
        termin = gra.termin_zgloszen(start)
        if not (teraz < termin <= teraz + dt.timedelta(hours=OKNO_H)):
            continue
        try:
            zgl = zgloszenia(url, klucz, wid)
        except Exception as e:  # panel chwilowo niedostępny - nie pingujemy wszystkich na ślepo
            print(f'! {wid}: nie pobrano zgłoszeń ({e}) - pomijam')
            continue
        dzien = dt.date.fromisoformat(start)
        brak = sorted(d for d, g in gracze.items() if g['discord_id'] not in zgl and not gra.na_urlopie(d, dzien))
        print(f'{r["wyscig"]}: termin {termin:%Y-%m-%d %H:%M} UTC, bez zgłoszenia {len(brak)} z {len(gracze)}')
        if brak:
            wiadomosci.append(
                f'⏰ **{r["wyscig"]}** ({r["kategoria"]}) – {T("zgłoszenia do", "entries close")} **{data(termin)}**\n'
                + T('Brak zgłoszenia składu: ', 'No squad entered yet: ') + ' '.join(f'<@{gracze[d]["discord_id"]}>' for d in brak) + '\n'
                + T('Bez zgłoszenia system wystawi najcenniejszych kolarzy z karą (pkt 9.5). Zgłoś: ',
                    'Without an entry the system fields your most valuable riders with a penalty (rule 9.5). Enter here: ')
                + f'<{url}/zglos/{urllib.parse.quote(wid)}>')
    for w in wiadomosci:
        print('\n' + w)
    if not wiadomosci:
        print('Nic do przypomnienia.')
    elif '--wyslij' in a:
        hook = webhook_powiadomien(c)
        if not hook:
            raise SystemExit('Brak webhooka (PD_WEBHOOK_POWIADOMIENIA albo [discord] webhook_wyniki).')
        for w in wiadomosci:
            gra.webhook(hook, w)
        print(f'\nWysłano {len(wiadomosci)} przypomnień.')


if __name__ == '__main__':
    main(sys.argv[1:])
