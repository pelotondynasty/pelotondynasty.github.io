"""Odczyt zapisanych stron PCS (wyniki wyścigu / etapu). Nic nie pobiera z internetu."""
import email, html as H, re

MIESIACE = {m: i for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july',
                                         'august', 'september', 'october', 'november', 'december'], 1)}


def wczytaj(sciezka):
    if sciezka.lower().endswith(('.mht', '.mhtml')):
        msg = email.message_from_bytes(open(sciezka, 'rb').read())
        for czesc in msg.walk():
            if czesc.get_content_type() == 'text/html':
                return czesc.get_payload(decode=True).decode(czesc.get_content_charset() or 'utf-8', 'replace')
        return ''
    return open(sciezka, encoding='utf-8', errors='replace').read()


def tekst(s):
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def _wiersze(tabela):
    naglowek = tabela.split('</thead>')[0]
    kody = re.findall(r'data-code="([^"]+)"', naglowek)
    wynik = []
    for tr in re.findall(r'<tr data-filters="[^"]*">(.*?)</tr>', tabela, re.S):
        td = re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)
        w = dict(zip(kody, td))
        rider = re.search(r'href="(?:https?://www\.procyclingstats\.com/)?/?rider/([a-z0-9-]+)"', w.get('rider', ''))
        if not rider:
            continue
        flaga = re.search(r'class="flag (\w+)"', w.get('rider', ''))
        wynik.append({'rnk': tekst(w.get('rnk', '')), 'slug': rider.group(1),
                      'nazwisko': tekst(re.sub(r'<div.*', '', w['rider'], flags=re.S)),
                      'kraj': flaga.group(1) if flaga else '', 'ekipa': tekst(w.get('riderteam', '')),
                      'czas': tekst(w.get('timelag', '') or w.get('time', '')).replace(' ,', ','),
                      'pnt': tekst(w.get('pnt', ''))})
    return wynik


def strona_wyscigu(h):
    """Zwraca słownik z danymi strony wyniku albo None, jeśli to nie jest strona wyniku wyścigu."""
    kan = re.search(r'<link rel="canonical" href="https://www\.procyclingstats\.com/race/([^"]+)"', h)
    if not kan:
        return None
    seg = kan.group(1).split('/')[0]
    m = re.match(r'(.+?)-(\d{4})(?:-(.+))?$', seg)
    if not m:
        return None
    baza, rok, reszta = m.group(1), m.group(2), m.group(3) or ''
    h1m = re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S)
    h1 = tekst(h1m.group(1)) if h1m else ''
    kat = re.search(r'\(([^)]+)\)\s*$', h1)
    nazwa = re.sub(r'\s*\([^)]*\)\s*$', '', h1.split('»')[-1]).strip()
    nazwa = re.sub(r'^\d+(st|nd|rd|th)\s+', '', nazwa)
    t = tekst(h)
    data = re.search(r'Date (\d{1,2}) (\w+) (\d{4})', t)
    start = re.search(r'Start time: (\d{1,2}):(\d{2})', t)
    sq = re.search(r'Startlist quality score: (\d+)', t)
    # lista etapów z rozwijanego menu wyścigu
    etapy = []
    for sel in re.findall(r'<select[^>]*>(.*?)</select>', h, re.S):
        opcje = re.findall(r'<option value="(?:https?://www\.procyclingstats\.com/)?/?race/([^"]+)"[^>]*>(.*?)</option>', sel, re.S)
        if any(re.search(r'-(stage-\d+[ab]?|prologue)$', v) for v, _ in opcje):
            etapy = [(v, tekst(o)) for v, o in opcje if re.search(r'-(stage-\d+[ab]?|prologue)$', v)]
            break
    # tabele wyników: nazwa zakładki -> wiersze
    nazwy = {}
    for a in re.finditer(r'<a [^>]*data-navid="(\d+)"[^>]*>(.*?)</a>', h, re.S):
        nazwy.setdefault(a.group(1), tekst(a.group(2)))
    tabele = {}
    pozycje = [(m2.start(), m2.group(1)) for m2 in re.finditer(r'<div class="resultCont[^"]*" data-navid="(\d*)"', h)]
    for t2 in re.finditer(r'<table class="unit results[^"]*">.*?</table>', h, re.S):
        wcz = [p for p in pozycje if p[0] < t2.start()]
        if not wcz:
            continue
        nid = wcz[-1][1]
        nazwa_tab = nazwy.get(nid, 'Result') if nid else 'Result'
        if nazwa_tab not in tabele:
            tabele[nazwa_tab] = _wiersze(t2.group(0))
    # strona etapu zapisana na innej zakładce (np. GC): numer etapu z linku zakładki "Stage"
    if tabele.get('Stage') and not re.match(r'(stage-\d+[ab]?|prologue)$', reszta):
        for link in re.finditer(r'href="(?:https?://www\.procyclingstats\.com/)?/?race/' + re.escape(f'{baza}-{rok}-') +
                                r'((?:stage-\d+[ab]?|prologue))"[^>]*>(.*?)</a>', h, re.S):
            if tekst(link.group(2)) == 'Stage':
                reszta, seg = link.group(1), f'{baza}-{rok}-{link.group(1)}'
                break
    return {'baza': baza, 'rok': rok, 'czesc': reszta, 'id': f'{baza}-{rok}', 'nazwa': nazwa,
            'kat': kat.group(1) if kat else '?',
            'data': (int(data.group(3)), MIESIACE.get(data.group(2).lower(), 0), int(data.group(1))) if data else None,
            'start': (int(start.group(1)), int(start.group(2))) if start else None,
            'sq': int(sq.group(1)) if sq else None, 'etapy': etapy, 'tabele': tabele,
            'ttt': any(v == seg and '(TTT)' in o for v, o in etapy)}
