"""Wspólne dane gry: gracze, składy, wartości kolarzy, księga kasy, ustawienia, Discord."""
import configparser, csv, datetime as dt, hashlib, json, os, re, unicodedata, urllib.request

TU = os.path.dirname(os.path.abspath(__file__))


def cfg():
    """config.ini (ustawienia gry, jawne) + sekrety: plik sekrety.ini albo zmienna środowiskowa PD_SEKRETY
    (na GitHubie). Sekrety ([discord]: token bota, webhooki) nigdy nie trafiają do repozytorium."""
    c = configparser.ConfigParser()
    c.read(os.path.join(TU, 'config.ini'), encoding='utf-8')
    c.read(os.path.join(TU, 'sekrety.ini'), encoding='utf-8')
    if os.environ.get('PD_SEKRETY', '').strip():
        c.read_string(os.environ['PD_SEKRETY'])
    return c


def folder(klucz, domyslny):
    """Folder z [foldery] w config.ini; pusty albo względny -> względem folderu gry."""
    f = cfg().get('foldery', klucz, fallback='').strip() or domyslny
    return f if os.path.isabs(f) else os.path.join(TU, f)


def liczba(nazwa, domysl):
    return cfg().getfloat('gra', nazwa, fallback=domysl)


# ---------- pliki CSV ----------
def czytaj(sciezka):
    p = os.path.join(TU, sciezka)
    if not os.path.exists(p):
        return []
    for kod in ('utf-8-sig', 'cp1250'):
        try:
            with open(p, encoding=kod) as f:
                return list(csv.DictReader(f, delimiter=';'))
        except UnicodeDecodeError:
            continue
    raise SystemExit(f'Nie mogę odczytać {sciezka} - zapisz go w Notatniku z kodowaniem UTF-8.')


def zapisz(sciezka, wiersze, pola):
    p = os.path.join(TU, sciezka)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=pola, delimiter=';')
        w.writeheader()
        w.writerows(wiersze)


def dopisz(sciezka, wiersze, pola):
    p = os.path.join(TU, sciezka)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    nowy = not os.path.exists(p)
    with open(p, 'a', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=pola, delimiter=';')
        if nowy:
            w.writeheader()
        w.writerows(wiersze)


# ---------- gracze, składy, wartości ----------
def gracze():
    return {r['druzyna'].strip(): r for r in czytaj('dane/gracze.csv') if r.get('druzyna', '').strip()}


def sklady():
    s = {d: [] for d in gracze()}
    for r in czytaj('dane/druzyny.csv'):
        if r.get('pcs_slug', '').strip():
            slug = r['pcs_slug'].strip().lower().replace(' ', '-')
            s.setdefault(r['druzyna'].strip(), []).append({'slug': slug, 'kontrakt': float((r.get('kontrakt') or '0').replace(',', '.'))})
    return s


def dodaj_do_skladu(druzyna, slug, kontrakt, sposob=''):
    dopisz('dane/druzyny.csv', [{'druzyna': druzyna, 'pcs_slug': slug, 'kontrakt': round(kontrakt)}],
           ['druzyna', 'pcs_slug', 'kontrakt'])
    historia(slug, '', druzyna, kontrakt, sposob)


# ---------- historia kolarzy (do strony) ----------
POLA_HISTORII = ['data', 'kolarz', 'z', 'do', 'kontrakt', 'sposob']


def historia(slug, z, do, kontrakt, sposob):
    """Każda zmiana drużyny kolarza w grze trafia do stan/historia.csv."""
    dopisz('stan/historia.csv', [{'data': dt.date.today().isoformat(), 'kolarz': slug, 'z': z or '', 'do': do or '',
                                  'kontrakt': '' if kontrakt is None else round(kontrakt), 'sposob': sposob}],
           POLA_HISTORII)


def wartosci():
    """pcs_slug -> {'kolarz', 'rocznik', 'wartosc'} z wartosci.csv (wynik wartosci.py).
    Kolarze z bazy bez wyceny mają wartość 1; minimalna wartość każdego kolarza to 1 (pkt 5.1)."""
    w = {}
    for r in czytaj('wartosci.csv'):
        kol = next((k for k in r if k.startswith('punkty_')), 'punkty_2026')
        w[kanon(r['pcs_slug'])] = {'kolarz': r['kolarz'], 'rocznik': r['rocznik'],
                                   'wartosc': max(1.0, float((r[kol] or '0').replace(',', '.'))),
                                   'kraj': r.get('kraj', '')}
    for slug, b in baza().items():
        if slug not in w and not b.get('scalony'):
            w[slug] = {'kolarz': b['kolarz'], 'rocznik': b.get('rocznik', ''), 'wartosc': 1.0, 'kraj': b.get('kraj', '')}
    return w


# ---------- baza kolarzy z numerami PD (pkt 2.4) ----------
POLA_BAZY = ['pd', 'pcs_slug', 'kolarz', 'rocznik', 'kraj', 'fc', 'uci', 'scalony', 'dodano']
_BAZA = None


def baza():
    """pcs_slug -> wiersz dane/baza_kolarzy.csv."""
    global _BAZA
    if _BAZA is None:
        _BAZA = {r['pcs_slug']: r for r in czytaj('dane/baza_kolarzy.csv') if r.get('pcs_slug')}
    return _BAZA


def zapisz_baze(b):
    global _BAZA
    zapisz('dane/baza_kolarzy.csv', sorted(b.values(), key=lambda r: r['pd']), POLA_BAZY)
    _BAZA = None


def kanon(slug):
    """Zduplikowany rekord (pkt 2.4) -> slug rekordu, do którego go scalono."""
    b = baza().get(slug)
    return b['scalony'] if b and b.get('scalony') else slug


def pd(slug):
    return baza().get(slug, {}).get('pd', '')


def po_pd():
    return {r['pd']: kanon(s) for s, r in baza().items()}


def numer_pd(fraza):
    """'PD00123', 'pd 123' -> 'PD00123' albo None."""
    m = re.search(r'\bpd\s*0*(\d{1,6})\b', fraza, re.I)
    return f'PD{int(m.group(1)):05d}' if m else None


def dodaj_do_bazy(nowi):
    """nowi: lista dictów z pcs_slug, kolarz, [rocznik, kraj]. Nadaje kolejne numery PD. Zwraca dodanych."""
    b = dict(baza())
    nr = max([int(r['pd'][2:]) for r in b.values() if r.get('pd', '')[2:].isdigit()] or [0])
    dodani = []
    for k in nowi:
        if not k.get('pcs_slug') or k['pcs_slug'] in b:
            continue
        nr += 1
        r = {p: k.get(p, '') for p in POLA_BAZY}
        r.update(pd=f'PD{nr:05d}', dodano=dt.date.today().isoformat())
        b[r['pcs_slug']] = r
        dodani.append(r)
    if dodani:
        zapisz_baze(b)
    return dodani


def cena_wywolawcza(wartosc):
    return max(1, round(liczba('cena_wywolawcza_proc', 70) / 100 * wartosc))


# ---------- księga kasy ----------
POLA_KSIEGI = ['data', 'wyscig', 'druzyna', 'punkty', 'kasa']


def operacja(druzyna, opis, kasa, punkty=0):
    dopisz('stan/ksiega.csv', [{'data': dt.date.today().isoformat(), 'wyscig': opis, 'druzyna': druzyna,
                                'punkty': punkty, 'kasa': round(kasa)}], POLA_KSIEGI)


def kasa(przed=None):
    """Stan kasy drużyn; przed=data - tylko operacje zapisane przed tym dniem."""
    k = {d: 0 for d in gracze()}
    for r in czytaj('stan/ksiega.csv'):
        if przed and r['data'] >= przed.isoformat():
            continue
        k[r['druzyna']] = k.get(r['druzyna'], 0) + int(float(r['kasa']))
    return k


# ---------- sezony (każdy sezon liczy się od nowa; kasa przechodzi dalej) ----------
def rok_wyscigu(wid, data=''):
    """Sezon wyścigu: rok z końcówki id (np. tour-de-france-2027), a bez niego rok z daty wpisu."""
    kon = str(wid).rsplit('-', 1)[-1]
    if kon.isdigit() and len(kon) == 4:
        return int(kon)
    return int(data[:4]) if str(data)[:4].isdigit() else None


def punkty_sezonu(rok, ksiega=None):
    """druzyna -> punkty zdobyte w wyścigach danego sezonu."""
    pkt = {}
    for r in ksiega if ksiega is not None else czytaj('stan/ksiega.csv'):
        p = int(float(r.get('punkty') or 0))
        if p and rok_wyscigu(r.get('wyscig', ''), r.get('data', '')) == int(rok):
            pkt[r['druzyna']] = pkt.get(r['druzyna'], 0) + p
    return pkt


def lata_z_punktami(ksiega=None):
    lata = set()
    for r in ksiega if ksiega is not None else czytaj('stan/ksiega.csv'):
        if int(float(r.get('punkty') or 0)):
            rok = rok_wyscigu(r.get('wyscig', ''), r.get('data', ''))
            if rok:
                lata.add(rok)
    return sorted(lata)


def okno_sezonu(rok, ksiega=None):
    """(od, do) dat ISO operacji należących do sezonu: od dnia po ostatnim rozliczeniu poprzedniego sezonu
    (przedłużenia, oferty, licytacje, draft) do ostatniego rozliczenia tego sezonu włącznie."""
    ks = ksiega if ksiega is not None else czytaj('stan/ksiega.csv')
    def ostatnie(r_):
        d = [r['data'] for r in ks if int(float(r.get('punkty') or 0))
             and rok_wyscigu(r.get('wyscig', ''), r.get('data', '')) == r_]
        return max(d) if d else ''
    od = ostatnie(int(rok) - 1)
    if od:
        od = (dt.date.fromisoformat(od) + dt.timedelta(days=1)).isoformat()
    trwa = int(rok) >= int(liczba('sezon', 2027))
    return od, '9999-12-31' if trwa else (ostatnie(int(rok)) or '9999-12-31')


def minus_od():
    """druzyna -> data, od której kasa jest nieprzerwanie poniżej zera (pkt 6.5); brak = nie jest na minusie."""
    k, od = {}, {}
    for r in sorted(czytaj('stan/ksiega.csv'), key=lambda r: r['data']):
        d = r['druzyna']
        k[d] = k.get(d, 0) + int(float(r['kasa']))
        if k[d] < 0:
            od.setdefault(d, r['data'])
        else:
            od.pop(d, None)
    return od


# ---------- tekst ----------
def bez_ogonkow(s):
    s = unicodedata.normalize('NFKD', s.replace('ł', 'l').replace('Ł', 'L'))
    return ''.join(c for c in s if not unicodedata.combining(c)).lower()


def norm(t):
    return '\n'.join(re.sub(r'\s+', ' ', l.strip()) for l in t.replace('\r', '').split('\n') if l.strip())


def czas_polski_utc(tekst):
    """'2026-12-31 20:00' (czas polski) -> datetime UTC. Przyjmuje też 20, 20.00, 20:00 albo samą datę (= 12:00)."""
    m = re.match(r'^\s*(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2})(?:[:.](\d{2}))?)?\s*$', tekst)
    if not m:
        raise SystemExit(f'Nie rozumiem terminu „{tekst}”. Wpisz np. "2026-12-31 12:00" (w cudzysłowie).')
    rok, mies, dzien = int(m.group(1)), int(m.group(2)), int(m.group(3))
    godz = int(m.group(4)) if m.group(4) else 12
    minuta = int(m.group(5)) if m.group(5) else 0
    def ostatnia_niedziela(m):
        x = dt.date(rok, m, 31)
        return x - dt.timedelta(days=(x.weekday() + 1) % 7)
    lok = dt.datetime(rok, mies, dzien, godz, minuta)
    lato = dt.datetime.combine(ostatnia_niedziela(3), dt.time(2)) <= lok < dt.datetime.combine(ostatnia_niedziela(10), dt.time(3))
    return (lok - dt.timedelta(hours=2 if lato else 1)).replace(tzinfo=dt.timezone.utc)


def po_polsku(utc):
    """datetime UTC -> tekst w czasie polskim."""
    for h in (2, 1):
        lok = utc + dt.timedelta(hours=h)
        if czas_polski_utc(lok.strftime('%Y-%m-%d %H:%M')) == utc.replace(second=0, microsecond=0):
            return lok.strftime('%d.%m %H:%M')
    return (utc + dt.timedelta(hours=1)).strftime('%d.%m %H:%M')


# ---------- Sejf ofert (ta sama metoda co strona "Sejf ofert") ----------
def sejf_sprawdz(kod, ujawnienie):
    """Zwraca (nick, linie) gdy ujawnienie pasuje do kodu, inaczej None."""
    t = norm(ujawnienie.replace('```', ''))
    m = re.match(r'^SEJF1\nKOPERTA: (.+)\nKLUCZ: ([A-Z0-9-]+)\n([\s\S]+)$', t)
    if not m:
        return None
    tekst = f'SEJF1\nKOPERTA: {m.group(1)}\nKLUCZ: {m.group(2)}\n{m.group(3)}'
    if hashlib.sha256(tekst.encode('utf-8')).hexdigest() != kod.strip().lower():
        return None
    return m.group(1), m.group(3).split('\n')


# ---------- Discord ----------
def api(sciezka, dane=None, metoda=None):
    c = cfg()
    req = urllib.request.Request('https://discord.com/api/v10' + sciezka, method=metoda,
                                 data=json.dumps(dane).encode() if dane is not None else None,
                                 headers={'Authorization': 'Bot ' + c.get('discord', 'token_bota'),
                                          'Content-Type': 'application/json',
                                          'User-Agent': 'DiscordBot (menadzer-kolarski, 1.0)'})
    return json.load(urllib.request.urlopen(req, timeout=30))


def wiadomosci_kanalu(kanal):
    wiad, przed = [], None
    while True:
        porcja = api(f'/channels/{kanal}/messages?limit=100' + (f'&before={przed}' if przed else ''))
        if not porcja:
            break
        wiad += porcja
        przed = porcja[-1]['id']
    return [{'autor': m['author']['id'], 'nick': m['author'].get('username', ''), 'czas': m['timestamp'],
             'edycja': m.get('edited_timestamp'), 'tresc': m.get('content', ''),
             'bot': bool(m['author'].get('bot') or m.get('webhook_id'))} for m in wiad]


def webhook(url, tresc, watek=None, tytul=None):
    """Publikuje wiadomość; zwraca id wątku, gdy zakłada nowy wątek forum."""
    adres = url + '?wait=true' + (f'&thread_id={watek}' if watek else '')
    wynik = None
    for i in range(0, max(len(tresc), 1), 1900):
        dane = {'content': tresc[i:i + 1900]}
        if tytul and i == 0:
            dane['thread_name'] = tytul[:100]
        req = urllib.request.Request(adres, data=json.dumps(dane).encode(),
                                     headers={'Content-Type': 'application/json', 'User-Agent': 'menadzer-kolarski'})
        odp = json.load(urllib.request.urlopen(req, timeout=30))
        if wynik is None:
            wynik = odp.get('channel_id')
        if tytul and i == 0:
            adres = url + f'?wait=true&thread_id={wynik}'
    return wynik


def wczytaj_offline(plik):
    """Plik testowy: linie autor|czas UTC|treść (\\n = nowa linia)."""
    wiad = []
    for linia in open(plik, encoding='utf-8'):
        if linia.strip() and not linia.startswith('#'):
            autor, czas, tresc = linia.rstrip('\n').split('|', 2)
            wiad.append({'autor': autor.strip(), 'nick': autor.strip(), 'czas': czas.strip(), 'edycja': None,
                         'tresc': tresc.replace('\\n', '\n'), 'bot': False})
    return wiad


def przenies(slug, z, do, kontrakt=None, sposob=''):
    """Przenosi kolarza między drużynami (do=None: usuwa ze składu). Kolejność w pliku zostaje."""
    rows = czytaj('dane/druzyny.csv')
    for r in rows:
        if r['pcs_slug'] == slug and r['druzyna'] == z:
            if do is None:
                rows.remove(r)
            else:
                r['druzyna'] = do
                if kontrakt is not None:
                    r['kontrakt'] = round(kontrakt)
            break
    zapisz('dane/druzyny.csv', rows, ['druzyna', 'pcs_slug', 'kontrakt'])
    historia(slug, z, do, kontrakt, sposob)


def ustaw_kontrakt(slug, druzyna, kontrakt, sposob):
    rows = czytaj('dane/druzyny.csv')
    for r in rows:
        if r['pcs_slug'] == slug and r['druzyna'] == druzyna:
            r['kontrakt'] = round(kontrakt)
    zapisz('dane/druzyny.csv', rows, ['druzyna', 'pcs_slug', 'kontrakt'])
    historia(slug, druzyna, druzyna, kontrakt, sposob)


# ---------- kalendarz, termin zgłoszeń, urlopy ----------
def koniec_kariery():
    """Pkt 2.7: dane/koniec_kariery.csv (pcs_slug;kolarz;ostatni_sezon;zrodlo) -> {slug: ostatni sezon}.
    Kolarz po ostatnim sezonie nie jest wolnym zawodnikiem i nie można go przedłużyć."""
    k = {}
    for r in czytaj('dane/koniec_kariery.csv'):
        s = r.get('pcs_slug', '').strip()
        if s:
            k[kanon(s)] = int(r.get('ostatni_sezon') or 0)
    return k


def kalendarz():
    """id wyścigu (kolumna pcs) -> wiersz dane/kalendarz.csv."""
    return {r['pcs'].strip(): r for r in czytaj('dane/kalendarz.csv') if r.get('pcs', '').strip()}


def termin_zgloszen(data_startu):
    """Pkt 9.4: zawsze 12:00 czasu polskiego w dniu startu, niezależnie od godziny startu wyścigu."""
    return czas_polski_utc(f'{data_startu} 12:00')


def na_urlopie(druzyna, dzien):
    """Pkt 1.10: dane/urlopy.csv (druzyna;od;do, daty RRRR-MM-DD)."""
    d = dzien.isoformat() if hasattr(dzien, 'isoformat') else str(dzien)
    return any(r['druzyna'].strip() == druzyna and r['od'].strip() <= d <= r['do'].strip()
               for r in czytaj('dane/urlopy.csv'))


def zwolnieni_w_sezonie(druzyna, sezon):
    """Kolarze zwolnieni przez drużynę w danym sezonie - nie może ich pozyskać ponownie (pkt 11.3)."""
    return {r['kolarz'] for r in czytaj('stan/transfery.csv')
            if r['typ'] == 'zwolnienie' and r['z'] == druzyna and r['sezon'] == str(sezon)}
