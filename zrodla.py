"""Czytniki stron wyników z innych źródeł niż PCS: FirstCycling i UCI (Competition Directory / DataRide).

PRZYGOTOWANE NA ZAPAS - gra jeszcze z nich nie korzysta (czekamy na zgodę źródła).
Każdy czytnik zwraca słownik w TYM SAMYM formacie co pcs.strona_wyscigu(), żeby rozliczanie
działało bez zmian:
  {'baza', 'rok', 'czesc', 'id', 'nazwa', 'kat', 'data', 'start', 'sq', 'etapy', 'tabele', 'ttt', 'zrodlo'}
  tabele: nazwa ('Result', 'Stage', 'GC', 'Points', 'KOM', 'Youth', 'Teams') -> lista wierszy
  wiersz: {'rnk', 'slug', 'nazwisko', 'kraj', 'ekipa'} + dodatkowo 'rocznik' (FC) albo 'wiek', 'uci_id' (UCI)

Test na zapisanych plikach:   python zrodla.py plik1.htm plik2.htm ...
"""
import datetime as dt, html as H, re, sys

import pcs

MIES = {m: i for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july',
                                     'august', 'september', 'october', 'november', 'december'], 1)}
tekst = pcs.tekst


def slug_nazwy(s):
    """'Liège-Bastogne-Liège' -> 'liege-bastogne-liege' (jak bazowe nazwy wyścigów na PCS: monumenty, GT)."""
    import unicodedata
    s = unicodedata.normalize('NFKD', H.unescape(s)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def rozpoznaj(h):
    """'pcs', 'fc', 'uci' albo None."""
    if 'procyclingstats.com' in h[:5000] or 'procyclingstats.com/race/' in h:
        return 'pcs'
    if re.search(r'<link rel="canonical" href="https://firstcycling\.com/', h):
        return 'fc'
    if 'uci-competition.tech.uci.ch' in h[:20000] or 'Source: UCI DataRide' in h:
        return 'uci'
    return None


# ======================= FirstCycling =======================
FC_KAT = [(r'^1\.WT\d*$', '1.UWT'), (r'^2\.WT\d*$', '2.UWT'), (r'^1\.UWT$', '1.UWT'), (r'^2\.UWT$', '2.UWT'),
          (r'^CN$', 'NC'), (r'^NC', 'NC')]
FC_ZAKLADKI = {'gc': 'GC', 'point': 'Points', 'mountain': 'KOM', 'youth': 'Youth', 'team': 'Teams'}


def _fc_kat(k):
    for wz, nowa in FC_KAT:
        if re.match(wz, k):
            return nowa
    return k


def _fc_wiersze(fragment):
    out = []
    for tr in re.findall(r'<tr class="rider[^"]*"[^>]*>(.*?)</tr>', fragment, re.S):
        r = re.search(r'href="[^"]*rider\.php\?r=(\d+)[^"]*"[^>]*title="([^"]*)"', tr)
        if not r:
            continue  # klasyfikacja drużynowa - wiersze drużyn, nie kolarzy
        poz = re.search(r'<td class="col-pos">(.*?)</td>', tr, re.S)
        kraj = re.search(r'class="flag flag-(\w*)"', tr)
        ek = re.search(r'class="fc-ellipsis col-team"><a [^>]*title="([^"]*)"', tr)
        ur = re.search(r'class="DoB"[^>]*>(\d{4})<', tr)
        out.append({'rnk': tekst(poz.group(1)) if poz else '', 'slug': f'fc-{r.group(1)}',
                    'nazwisko': H.unescape(r.group(2)), 'kraj': kraj.group(1) if kraj else '',
                    'ekipa': H.unescape(ek.group(1)) if ek else '', 'rocznik': ur.group(1) if ur else ''})
    return out


def fc_strona_wyscigu(h):
    kan = re.search(r'<link rel="canonical" href="https://firstcycling\.com/race\.php\?([^"]+)"', h)
    if not kan:
        return None
    par = dict(p.split('=', 1) for p in H.unescape(kan.group(1)).split('&') if '=' in p)
    h1 = re.search(r'<h1>(.*?)</h1>', h, re.S)
    if not h1 or 'r' not in par:
        return None
    rok_h1 = re.match(r'\s*(\d{4})\s+(.*)', tekst(h1.group(1)))
    rok = par.get('y') or (rok_h1.group(1) if rok_h1 else '')
    nazwa = rok_h1.group(2) if rok_h1 else tekst(h1.group(1))
    info = re.search(r'team-banner-info">(.*?)</div>', h, re.S)
    info = tekst(info.group(1)) if info else ''
    kat = re.search(r'>CAT</td><td[^>]*>([^<]+)<', h)
    kat = _fc_kat(kat.group(1).strip()) if kat else '?'
    data = re.search(r'(\d{1,2})(?:st|nd|rd|th) (\w+) (\d{4})', info)
    start = re.search(r'class="local-time" data-cest="(\d{1,2}):(\d{2})', h)
    baza = slug_nazwy(nazwa)
    wid = f'{baza}-{rok}'
    # etapy z listy rozwijanej (value = numer etapu, pusta = GC)
    etapy = []
    sel = re.search(r'<select id="stageSelect"[^>]*>(.*?)</select>', h, re.S)
    if sel:
        for v, o in re.findall(r'<option value="([^"]*)"[^>]*>(.*?)</option>', sel.group(1), re.S):
            if not v:
                continue
            o = tekst(o)
            cz = 'prologue' if ('Prologue' in o or v == '0') else f'stage-{v}'
            etapy.append((f'{wid}-{cz}', o))
    e = par.get('e', '')
    if etapy:
        czesc = ('prologue' if e == '0' else f'stage-{e}') if e else 'gc'
    else:
        czesc = 'result'
    # tabele: każda zakładka to <div ... race-tab" id="...">
    tabele = {}
    bloki = list(re.finditer(r'race-tab" id="(\w+)"', h))
    for i, b in enumerate(bloki):
        koniec = bloki[i + 1].start() if i + 1 < len(bloki) else len(h)
        nazwa_tab = FC_ZAKLADKI.get(b.group(1)) or ('Stage' if etapy else 'Result')
        w = _fc_wiersze(h[b.start():koniec])
        if w and nazwa_tab not in tabele:
            tabele[nazwa_tab] = w
    return {'baza': baza, 'rok': rok, 'czesc': czesc, 'id': wid, 'nazwa': nazwa, 'kat': kat,
            'data': (int(data.group(3)), MIES.get(data.group(2).lower(), 0), int(data.group(1))) if data else None,
            'start': (int(start.group(1)), int(start.group(2))) if start else None,
            'sq': None, 'etapy': etapy, 'tabele': tabele,
            'ttt': bool(re.search(r'Team time trial|TTT', info, re.I)), 'zrodlo': 'fc', 'zrodlo_id': par['r']}


# ======================= UCI =======================
UCI_ZAKLADKI = [  # (tekst zakładki, nasza nazwa) - pierwsza pasująca wygrywa
    ('Stage General Classification', 'GC'), ('Overall Points Classification', 'Points'),
    ('Overall Mountain Classification', 'KOM'), ('Overall Young', 'Youth'), ('Overall Youth', 'Youth'),
    ('Overall Team', 'Teams'), ('Stage Classification', 'Stage'),
    ('General Classification', 'Result'), ('Final Classification', 'Result'), ('Final Result', 'Result'),
]
UCI_POMIN = ('Stage Points', 'Stage Mountain', 'Stage Young', 'Stage Team', 'Stage Sprint')


def uci_strona_wyscigu(h):
    if '<main' not in h or 'event-page' not in h:
        return None
    nazwa = re.search(r'class="competition-hero__eyebrow">(.*?)</a>', h, re.S)
    etap = re.search(r'class="competition-hero__name">(.*?)</h1>', h, re.S)
    data = re.search(r'class="competition-hero__dates">(\d{2})/(\d{2})/(\d{4})', h)
    komp = re.search(r'competitions/([0-9a-f-]{36})', h)
    if not nazwa or not data:
        return None
    nazwa, etap = tekst(nazwa.group(1)), tekst(etap.group(1)) if etap else ''
    rok = data.group(3)
    baza = slug_nazwy(nazwa)
    wid = f'{baza}-{rok}'
    e = re.match(r'(?:Stage|Étape)\s*(\d+[ab]?)', etap) or None
    czesc = f'stage-{e.group(1)}' if e else ('prologue' if 'Prologue' in etap else 'result')
    # aktywna zakładka = jedyna tabela zapisana na stronie
    akt = re.search(r'role="tab" class="phase-tab[^"]*" aria-selected="true"[^>]*><b[^>]*>(.*?)<span', h, re.S)
    akt = tekst(akt.group(1)) if akt else ''
    if any(akt.startswith(p) for p in UCI_POMIN):
        nazwa_tab = None
    else:
        nazwa_tab = next((n for t, n in UCI_ZAKLADKI if akt.startswith(t)), None)
    kat_wiek = re.search(r'class="uci-chip" title="([^"]+)">(M[EUJ]|W[EUJ])<', h)
    wiersze = []
    tab = re.search(r'<div[^>]*class="results__table">(.*?)</table>', h, re.S)
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', tab.group(1) if tab else '', re.S):
        r = re.search(r'riders/(\d+)/results[^"]*" class="results__rider"><small>(.*?)</small><strong>(.*?)</strong>', tr, re.S)
        if not r:
            continue
        poz = re.search(r'class="results__rank">(.*?)</td>', tr, re.S)
        ek = re.search(r'</a><em[^>]*>(.*?)<span', tr, re.S)
        kraj = re.search(r'class="results__nat"[^>]*>.*?</div>\s*(\w{3})</span>', tr, re.S)
        tdy = re.findall(r'<td[^>]*class="results__optional">(\d+)<!---->', tr)
        wiersze.append({'rnk': tekst(poz.group(1)) if poz else '', 'slug': f'uci-{r.group(1)}', 'uci_id': r.group(1),
                        'nazwisko': f'{tekst(r.group(3))} {tekst(r.group(2))}', 'kraj': kraj.group(1) if kraj else '',
                        'ekipa': tekst(ek.group(1)) if ek else '', 'wiek': tdy[0] if tdy else ''})
    return {'baza': baza, 'rok': rok, 'czesc': czesc, 'id': wid, 'nazwa': nazwa, 'kat': '?',
            'data': (int(rok), int(data.group(2)), int(data.group(1))), 'start': None, 'sq': None,
            'etapy': [], 'tabele': {nazwa_tab: wiersze} if nazwa_tab and wiersze else {},
            'ttt': 'TTT' in etap or 'Team Time Trial' in etap, 'zrodlo': 'uci',
            'zrodlo_id': komp.group(1) if komp else '', 'kategoria_wiekowa': kat_wiek.group(2) if kat_wiek else '',
            'zakladka': akt}


# ======================= wspólne =======================
def strona_wyscigu(h):
    """Rozpoznaje źródło i czyta stronę wyniku. Zwraca słownik albo None."""
    z = rozpoznaj(h)
    if z == 'pcs':
        st = pcs.strona_wyscigu(h)
        if st:
            st['zrodlo'] = 'pcs'
        return st
    if z == 'fc':
        return fc_strona_wyscigu(h)
    if z == 'uci':
        return uci_strona_wyscigu(h)
    return None


def polacz(strony):
    """UCI zapisuje jedną zakładkę na plik: skleja pliki tej samej części wyścigu w jedną stronę."""
    wynik = {}
    for s in strony:
        k = (s['id'], s['czesc'])
        if k not in wynik:
            wynik[k] = s
        else:
            for n, w in s['tabele'].items():
                wynik[k]['tabele'].setdefault(n, w)
    return list(wynik.values())


def kolarz(h):
    """Dane kolarza ze strony kolarza FC albo UCI: {'slug','imie','rocznik','kraj','ekipa','zrodlo'}."""
    z = rozpoznaj(h)
    if z == 'fc':
        kan = re.search(r'<link rel="canonical" href="https://firstcycling\.com/rider\.php\?r=(\d+)', h)
        imie = re.search(r'<h1>(.*?)</h1>', h, re.S)
        ur = re.search(r'born \w+ \d{1,2}(?:st|nd|rd|th)? (\d{4})', h)
        info = re.search(r'team-banner-info">(.*?)<span', h, re.S)
        ek = re.search(r'title="([^"]+)"', info.group(1)) if info else None
        kraj = re.search(r'·\s*([^,<]+),\s*\d+ Years', tekst(info.group(1))) if info else None
        if kan and imie:
            return {'slug': f'fc-{kan.group(1)}', 'imie': tekst(imie.group(1)), 'rocznik': ur.group(1) if ur else '',
                    'kraj': kraj.group(1).strip() if kraj else '', 'ekipa': H.unescape(ek.group(1)) if ek else '',
                    'zrodlo': 'fc'}
    if z == 'uci':
        i = re.search(r'class="rider__first">(.*?)</p><h1[^>]*class="rider__last">(.*?)</h1>', h, re.S)
        uid = re.search(r'UCI ID <b[^>]*>(\d+)</b>', h)
        kraj = re.search(r'class="rider__meta".*?</div>\s*(\w{3})</span>', h, re.S)
        ek = re.search(r'class="rider__m-hide">([^<]+)</span><span[^>]*class="rider__m-hide"><span[^>]*uci-chip', h)
        if i and uid:
            zwiniete = len(re.findall(r'\+ \d+ more results', h))
            return {'slug': f'uci-{uid.group(1)}', 'imie': f'{tekst(i.group(1))} {tekst(i.group(2)).title()}',
                    'rocznik': '', 'kraj': kraj.group(1) if kraj else '', 'ekipa': tekst(ek.group(1)) if ek else '',
                    'zrodlo': 'uci', 'zwiniete_bloki': zwiniete}
    return None


if __name__ == '__main__':
    for p in sys.argv[1:]:
        h = pcs.wczytaj(p)
        print(f'== {p}  [{rozpoznaj(h)}]')
        st = strona_wyscigu(h)
        if st:
            print(f"  {st['id']} | {st['czesc']} | {st['nazwa']} | kat {st['kat']} | data {st['data']} | start {st['start']}"
                  f" | etapów {len(st['etapy'])} | ttt {st['ttt']}")
            if st.get('zakladka'):
                print(f"  zakładka UCI: {st['zakladka']}, kategoria wiekowa: {st.get('kategoria_wiekowa')}")
            for n, w in st['tabele'].items():
                print(f"  {n}: {len(w)} wierszy, np. {w[0]}")
            continue
        k = kolarz(h)
        print(f'  kolarz: {k}' if k else '  nie rozpoznano strony')
