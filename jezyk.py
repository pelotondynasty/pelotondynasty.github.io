"""Język wiadomości bota na Discordzie i tłumaczenia wspólne dla skryptów gry.

config.ini [gra] jezyk_discord = en   (en = angielski, pl = polski)
Raporty (wyniki wyścigów, oferty, licytacje, tabela) powstają w tym języku - tak samo w konsoli i w panelu.
Uwagi zapisane w wyniki/*.csv zostają po polsku; tłumaczy je przetlumacz_uwagi() przy publikacji i na angielskiej stronie.
"""
import datetime as dt
import re

import gra


def jezyk():
    j = gra.cfg().get('gra', 'jezyk_discord', fallback='en').strip().lower()
    return j if j in ('pl', 'en') else 'en'


def T(pl, en):
    """T('tekst po polsku', 'text in English') - według jezyk_discord."""
    return en if jezyk() == 'en' else pl


def data(utc):
    """datetime UTC -> czas polski: '06.12 20:00' albo po angielsku '6 Dec 20:00 CET'."""
    txt = gra.po_polsku(utc)
    if jezyk() != 'en':
        return txt
    d = dt.datetime.strptime(txt, '%d.%m %H:%M')
    strefa = 'CEST' if (utc + dt.timedelta(hours=2)).strftime('%d.%m %H:%M') == txt else 'CET'
    return f'{d.day} {d.strftime("%b")} {d.strftime("%H:%M")} {strefa}'


def liczba(x, miejsca=2):
    s = f'{x:.{miejsca}f}'
    return s if jezyk() == 'en' else s.replace('.', ',')


# uwagi z rozliczeń (rozlicz.py) i błędy zgłoszeń -> angielski
UWAGI_EN = [
    (r'kasa (-?\d+) C - limit zgłoszeń (\d+), bez rezerwowych \(pkt 6\.5\)', r'cash \1 C - entry limit \2, no reserves (rule 6.5)'),
    (r'zgłoszono (\d+), limit (\d+) - liczeni pierwsi (\d+)', r'\1 entered, limit \2 - first \3 count'),
    (r'(\S+) nie wystartował', r'\1 did not start'),
    (r'rezerwowy (\S+) wszedł do składu', r'reserve \1 moved into the squad'),
    (r'tryb automatyczny - bez kary', 'automatic mode - no penalty'),
    (r'urlop - auto-zgłoszenie bez kary \(pkt 1\.10\)', 'holiday - auto entry without penalty (rule 1.10)'),
    (r'auto-zgłoszenie nr (\d+) w miesiącu - (\d+)% punktów', r'auto entry no. \1 this month - \2% of points'),
    (r'kasa (-?\d+) C - punktuje najwyżej (\d+) \(pkt 6\.5\)', r'cash \1 C - at most \2 score (rule 6.5)'),
    (r'mistrzostwa nie mogą być priorytetem \(pkt 10\.5\)', 'championships cannot be a priority (rule 10.5)'),
    (r'wykorzystano już 5 priorytetów', 'all 5 priorities already used'),
    (r'priorytet na Wielki Tour już wykorzystany', 'Grand Tour priority already used'),
    (r'wykorzystano już 2 priorytety WorldTour', 'both WorldTour priorities already used'),
    (r'priorytet przepadł - nikt nie wystartował', 'priority lost - nobody started'),
    (r'priorytet odrzucony', 'priority rejected'),
    (r'priorytet ×(\d+),(\d+)', r'priority ×\1.\2'),
    (r'priorytet', 'priority'),
    (r'(\S+) \((\S+)\) - nie ma go wśród dostępnych kolarzy', r'\1 (\2) - not among the available riders'),
    (r'(\S+) - nie ma takiego numeru w bazie', r'\1 - no such number in the database'),
    (r'pusta nazwa', 'empty name'),
    (r'„(.+?)” pasuje do kilku: (.+) - kolarz niejednoznaczny, niezgłoszony \(pkt 9\.9\)', r'"\1" matches several: \2 - ambiguous rider, not entered (rule 9.9)'),
    (r'nie rozpoznano „(.+?)”', r'"\1" not recognised'),
    (r'\(może: ', '(maybe: '),
]


def przetlumacz_uwagi(t, j=None):
    if (j or jezyk()) != 'en':
        return t
    for wz, za in UWAGI_EN:
        t = re.sub(wz, za, t)
    return t
