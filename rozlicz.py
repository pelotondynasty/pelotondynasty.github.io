"""Rozliczenie jednego wyścigu.

Użycie:  python rozlicz.py ID_WYSCIGU [opcje]       np.  python rozlicz.py tour-de-pologne-2026
  --termin "2026-08-03 12:00"   termin zgłoszeń (czas polski), gdy ma być inny niż wyliczony
  --tryb-auto                   tryb automatyczny wyścigu (pkt 9.8): auto-zgłoszenia bez kary
  --offline PLIK                zgłoszenia z pliku zamiast z Discorda (do testów)
  --wyslij                      opublikuj wynik na Discordzie (webhook z config.ini)
  --zapisz                      zapisz wynik do księgi (stan/ksiega.csv) i zarchiwizuj strony
  --wymus                       licz mimo brakujących etapów (tylko do testów)

Strony wyników (zapisane zakładką „Zapisz wyścig” albo Ctrl+S) leżą w folderze z config.ini [foldery] strony.
"""
import configparser, csv, datetime as dt, difflib, json, math, os, re, shutil, sys, unicodedata, urllib.request
from collections import defaultdict
import pcs
import gra
import punktacja


def _wczytaj_ranking_krajow():
    pk = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dane', 'ranking_krajow.csv')
    if os.path.exists(pk):
        with open(pk, encoding='utf-8-sig') as f:
            punktacja.RANKING_KRAJOW = [r['kraj'] for r in sorted(csv.DictReader(f, delimiter=';'), key=lambda r: int(r['miejsce']))]


from punktacja import KATEGORIE, MONUMENTY, WIELKIE_TOURY, bazowy_slug, miejsce, pkt as pkt_miejsca

TU = os.path.dirname(os.path.abspath(__file__))
STARTOWE_PROC = 0.006
PRIORYTET = {'gt': 1.35, 'wt': 1.5, 'pro': 1.8, '1': 2.2, '2': 3.0}
AUTO_KARA = [0.8, 0.6, 0.4]


# ---------- pomocnicze ----------
def bez_ogonkow(s):
    s = unicodedata.normalize('NFKD', s.replace('ł', 'l').replace('Ł', 'L'))
    return ''.join(c for c in s if not unicodedata.combining(c)).lower()


def czas_polski_utc(rok, mies, dzien, godz, minuta):
    """Czas polski -> UTC (CET/CEST wg reguły UE, bez bazy stref czasowych)."""
    def ostatnia_niedziela(m):
        d = dt.date(rok, m, 31)
        return d - dt.timedelta(days=(d.weekday() + 1) % 7)
    lok = dt.datetime(rok, mies, dzien, godz, minuta)
    lato = dt.datetime.combine(ostatnia_niedziela(3), dt.time(2)) <= lok < dt.datetime.combine(ostatnia_niedziela(10), dt.time(3))
    return (lok - dt.timedelta(hours=2 if lato else 1)).replace(tzinfo=dt.timezone.utc)


def wczytaj_config():
    import gra
    return gra.cfg()


# ---------- kategorie ----------
def grupa(st):
    """(grupa, zwycięstwo jednodniówki, zwycięstwo etapu, głębokość wyniku/GC, głębokość etapu, głębokość koszulek)
    Skala x10 (pkt 8.3), liczby z punktacja.py."""
    P = punktacja
    k, b, n = st['kat'], st['baza'], st['nazwa']
    brak = (None,) * 6
    if k == '1.UWT' and b in MONUMENTY:
        return ('prestiz', P.MONUMENT, None, P.MONUMENT_GLEB, None, None)
    if k == '2.UWT' and b in WIELKIE_TOURY:
        return ('prestiz', None, P.GT_ETAP, P.GT_GLEB_GC, P.GT_GLEB_ETAP, P.GT_GLEB_KOSZ)
    if k in ('NC',):
        if 'ME' not in n.split():
            return brak
        return ('krajowe', 'tabela', None, None, None, None)  # punkty wg rankingu kraju (pkt 8.4)
    if k in ('WC', 'Olympics', 'OG', 'CC'):
        itt = 'ITT' in n or 'Time Trial' in n
        if k == 'CC':  # pkt 8.3: ME elity, ME U23, mistrzostwa pozostałych kontynentów
            europa = 'europ' in n.lower()
            if 'MU' in n:  # ME U23 należą do grupy U23 (pkt 7.2)
                return ('u23', 260 if itt else 520, None, 20, None, None) if europa else brak
            if europa:
                return ('mistrzostwa', 650 if itt else 1300, None, 30, None, None)
            return ('mistrzostwa', 215 if itt else 430, None, 20, None, None)
        if 'MU' in n:  # MŚ U23 należą do grupy U23 (pkt 7.2)
            return ('u23', 260 if itt else 520, None, 20, None, None)
        if k == 'WC':
            return ('mistrzostwa', 2600 if itt else 3900, None, 30 if itt else 50, None, None)
        return ('mistrzostwa', 2600 if itt else 3450, None, 30 if itt else 50, None, None)
    if k in KATEGORIE:
        j, e, d1, d2, dk = KATEGORIE[k]
        g = 'nizsze' if k in ('1.2', '2.2') else 'u23' if 'Ncup' in k else 'glowne'
        return (g, j, e, d1, d2, dk)
    return brak


def klasa_priorytetu(st, g):
    k = st['kat']
    if g == 'prestiz' and st['baza'] in WIELKIE_TOURY:
        return 'gt'
    if k.endswith('UWT') or g in ('prestiz', 'mistrzostwa'):
        return 'wt'
    if 'Pro' in k:
        return 'pro'
    if k in ('1.1', '2.1'):
        return '1'
    return '2'


# ---------- punkty z wyniku ----------
def kraj_wyscigu(st):
    return punktacja.kraj_mistrzostw({'slug': st['baza'] + '-' + st['rok']})


def punkty_wyscigu(strony, g):
    """Zwraca (punkty: slug -> [(opis, pkt)], startujący: [wiersze], etapow, problemy)."""
    grp, jedn, etap, gleb, gleb_e, gleb_k = g
    pkt = defaultdict(list)
    problemy = []
    if jedn:  # jednodniówka
        st = strony[0]
        wiersze = st['tabele'].get('Result') or next(iter(st['tabele'].values()), [])
        if jedn == 'tabela':  # mistrzostwa krajowe: punkty wg miejsca kraju w rankingu (pkt 8.4)
            kraj = kraj_wyscigu(st)
            if kraj not in punktacja.RANKING_KRAJOW:
                problemy.append(f'Kraju „{kraj}” nie ma w dane/ranking_krajow.csv - liczę jak dla najsłabszych (6-4-2).')
            tabela = punktacja.mistrzostwa_krajowe(kraj, 'ITT' in st['nazwa'] or 'Time Trial' in st['nazwa'])
        else:
            tabela = [pkt_miejsca(jedn, m, gleb) for m in range(1, gleb + 1)]
        for w in wiersze:
            p = miejsce(w['rnk'])
            if p and p <= len(tabela):
                pkt[w['slug']].append(('wynik', tabela[p - 1]))
        start = [w for w in wiersze if w['rnk'] != 'DNS']
        return pkt, start, 1, problemy
    # etapówka
    wszystkie = strony[0]['etapy']
    po_id = {s['baza'] + '-' + s['rok'] + '-' + s['czesc']: s for s in strony if s['czesc']}
    brak = [o for v, o in wszystkie if v not in po_id]
    if brak:
        problemy.append('Brak stron etapów: ' + ', '.join(brak))
    rozegrane = [po_id[v] for v, _ in wszystkie if v in po_id]
    if not rozegrane:
        return pkt, [], 0, problemy + ['Brak jakiejkolwiek strony etapu.']
    n = len(rozegrane)
    gc_zw = etap * (punktacja.GC_STALA + punktacja.GC_NA_ETAP * n)
    gleb_ttt = max(5, gleb_e // 2)
    for s in rozegrane:
        for w in s['tabele'].get('Stage', []):
            p = miejsce(w['rnk'])
            if p and s['ttt'] and p <= gleb_ttt:  # drużynówka: 25% punktów miejsca dla każdego kolarza, min. 1
                pkt[w['slug']].append((s['czesc'] + ' TTT', max(1, round(0.25 * pkt_miejsca(etap, p, gleb_ttt)))))
            elif p and not s['ttt'] and p <= gleb_e:
                pkt[w['slug']].append((s['czesc'], pkt_miejsca(etap, p, gleb_e)))
        if s['ttt']:
            problemy.append(f'{s["czesc"]}: drużynówka - sprawdź ręcznie, czy strona podaje miejsca kolarzy.')
        lider = next((w for w in s['tabele'].get('GC', []) if w['rnk'] == '1'), None)
        if lider:
            pkt[lider['slug']].append(('dzień lidera ' + s['czesc'], round(0.05 * etap)))
    ost = rozegrane[-1]
    for w in ost['tabele'].get('GC', []):
        p = miejsce(w['rnk'])
        if p and p <= gleb:
            pkt[w['slug']].append(('GC', pkt_miejsca(gc_zw, p, gleb)))
    for tab, opis in (('Points', 'punktowa'), ('KOM', 'górska')):
        for w in ost['tabele'].get(tab, []):
            p = miejsce(w['rnk'])
            if p and p <= gleb_k:
                pkt[w['slug']].append((opis, max(1, pkt_miejsca(0.2 * gc_zw, p, gleb_k))))
    for w in ost['tabele'].get('Youth', []):
        if w['rnk'] == '1':
            pkt[w['slug']].append(('młodzieżowa', round(0.1 * gc_zw)))
    start = [w for w in rozegrane[0]['tabele'].get('Stage', []) if w['rnk'] != 'DNS']
    return pkt, start, n, problemy


def zwyciezcy(strony, g):
    """Zwycięstwa do rozstrzygania remisów w tabeli (pkt 1.6): wynik jednodniówki, etapy (bez TTT) i generalka."""
    if g[0] not in ('prestiz', 'glowne', 'nizsze'):
        return []
    zw = []
    if g[1]:
        t = strony[0]['tabele']
        zw += [w['slug'] for w in (t.get('Result') or []) if w['rnk'] == '1']
        return zw
    for s in strony:
        if s['czesc'] and not s['ttt']:
            zw += [w['slug'] for w in s['tabele'].get('Stage', []) if w['rnk'] == '1']
    zw += [w['slug'] for w in strony[-1]['tabele'].get('GC', []) if w['rnk'] == '1']
    return zw


# ---------- wskaźnik obsady (WO) - własny, z wartości kolarzy na starcie ----------
WAGI_OBSADY = ((10, 1.0), (25, 0.6), (50, 0.3))   # miejsca 1-10 w rankingu wartości x1, 11-25 x0,6, 26-50 x0,3


def wskaznik_obsady(strony):
    """WO = ważona suma wartości 50 najcenniejszych kolarzy na starcie (z wartosci.csv)."""
    import gra
    wart = gra.wartosci()
    t = strony[0]['tabele']
    start = t.get('Result') or t.get('Stage') or next(iter(t.values()), [])
    vals = sorted((wart.get(w['slug'], {}).get('wartosc', 0) for w in start if w['rnk'] != 'DNS'), reverse=True)
    wo = 0.0
    for i, v in enumerate(vals[:WAGI_OBSADY[-1][0]], 1):
        wo += v * next(waga for granica, waga in WAGI_OBSADY if i <= granica)
    return round(wo)


def odniesienie_obsady(kat, cfg):
    """Mediana WO rozliczonych wyścigów tej kategorii (stan/obsady.csv); do 3 wyścigów - wartość z config.ini."""
    import gra, statistics
    wo = [float(r['wo']) for r in gra.czytaj('stan/obsady.csv') if r['kategoria'] == kat and float(r['wo'] or 0) > 0]
    if len(wo) >= 3:
        return statistics.median(wo), f'mediana {len(wo)} wyścigów'
    return cfg.getfloat('obsada_odniesienie', kat, fallback=0), 'wartość startowa z config.ini'


def mnoznik_obsady(strony, g, cfg, problemy):
    """Zwraca (mnożnik, WO). Prestiż, mistrzostwa i krajowe zawsze 1,0."""
    st = strony[0]
    wo = wskaznik_obsady(strony)
    if g[0] in ('prestiz', 'mistrzostwa', 'krajowe'):
        return 1.0, wo
    ref, skad = odniesienie_obsady(st['kat'], cfg)
    if not wo or not ref:
        problemy.append(f'Brak wskaźnika obsady albo odniesienia dla {st["kat"]} - mnożnik 1,0 (pkt 8.4).')
        return 1.0, wo
    return min(1.4, max(0.7, math.sqrt(wo / ref))), wo


# ---------- drużyny i zgłoszenia ----------
def wczytaj_druzyny():
    """Drużyny: discord_id z dane/gracze.csv, kolarze z dane/druzyny.csv (kolejność = domyślna kolejność, pkt 9.5)."""
    import gra
    sk = gra.sklady()
    return {d: {'discord_id': g['discord_id'].strip(), 'kolarze': [k['slug'] for k in sk.get(d, [])]}
            for d, g in gra.gracze().items()}


def _api(cfg, sciezka):
    req = urllib.request.Request('https://discord.com/api/v10' + sciezka,
                                 headers={'Authorization': 'Bot ' + cfg.get('discord', 'token_bota'),
                                          'User-Agent': 'DiscordBot (menadzer-kolarski, 1.0)'})
    return json.load(urllib.request.urlopen(req, timeout=30))


def pobierz_discord(cfg, st):
    """Wiadomości z wątku forum #zgloszenia, którego tytuł pasuje do wyścigu."""
    forum, serwer = cfg.get('discord', 'forum_zgloszen'), cfg.get('discord', 'serwer_id')
    watki = [w for w in _api(cfg, f'/guilds/{serwer}/threads/active').get('threads', []) if w.get('parent_id') == forum]
    watki += _api(cfg, f'/channels/{forum}/threads/archived/public?limit=100').get('threads', [])
    pasujace = [w for w in watki if pasuje_do_wyscigu(w['name'], st)]
    wiad = []
    for w in pasujace:
        przed = None
        while True:
            porcja = _api(cfg, f'/channels/{w["id"]}/messages?limit=100' + (f'&before={przed}' if przed else ''))
            if not porcja:
                break
            wiad += porcja
            przed = porcja[-1]['id']
    return [{'autor': m['author']['id'], 'nick': m['author'].get('username', ''), 'czas': m['timestamp'],
             'edycja': m.get('edited_timestamp'), 'tresc': m.get('content', ''),
             'bot': bool(m['author'].get('bot') or m.get('webhook_id'))} for m in wiad], len(pasujace)


def pasuje_do_wyscigu(tytul, st, luzno=False):
    t = re.sub(r'[^a-z0-9 ]', ' ', bez_ogonkow(tytul))
    t = re.sub(r'\s+', ' ', t).strip()
    nazwa = re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', bez_ogonkow(st['nazwa']))).strip()
    baza = st['baza'].replace('-', ' ')
    rok_ok = st['rok'] in t or not re.search(r'20\d\d', t)
    if luzno:
        bez_roku = re.sub(r'\b20\d\d\b', '', t).strip()
        return rok_ok and bool(bez_roku) and (bez_roku in nazwa or bez_roku in baza or nazwa in bez_roku or baza in bez_roku)
    return (nazwa in t or baza in t) and rok_ok


def wczytaj_offline(plik):
    wiad = []
    for linia in open(plik, encoding='utf-8'):
        if linia.strip() and not linia.startswith('#'):
            autor, czas, tresc = linia.rstrip('\n').split('|', 2)
            wiad.append({'autor': autor.strip(), 'nick': autor.strip(), 'czas': czas.strip(), 'edycja': None, 'tresc': tresc.replace('\\n', '\n')})
    return wiad


def dopasuj_kolarza(fraza, kolarze):
    nr = gra.numer_pd(fraza)
    if nr:  # numer PD rozstrzyga zawsze (pkt 2.4)
        slug = gra.po_pd().get(nr)
        if slug in kolarze:
            return slug, None
        return None, (f'{nr} ({slug}) - nie ma go wśród dostępnych kolarzy' if slug else f'{nr} - nie ma takiego numeru w bazie')
    f = re.sub(r'[^a-z0-9]+', '-', bez_ogonkow(fraza)).strip('-')
    if not f:
        return None, 'pusta nazwa'
    if f in kolarze:
        return f, None
    tok = set(f.split('-'))
    kand = [k for k in kolarze if tok <= set(k.split('-'))]
    if len(kand) == 1:
        return kand[0], None
    if len(kand) > 1:
        return None, f'„{fraza}” pasuje do kilku: {", ".join(f"{k} ({gra.pd(k)})" for k in kand)} - kolarz niejednoznaczny, niezgłoszony (pkt 9.9)'
    podobne = difflib.get_close_matches(f, kolarze, n=2, cutoff=0.75) or \
        [k for k in kolarze if any(difflib.SequenceMatcher(None, t, c).ratio() > 0.8 for t in tok for c in k.split('-'))]
    if len(podobne) == 1:
        return podobne[0], None
    return None, f'nie rozpoznano „{fraza}”' + (f' (może: {", ".join(podobne)})' if podobne else '')


def pobierz_panel(wid, problemy):
    """Zgłoszenia złożone w panelu (zakładka Zgłoś skład) jako wiadomości w formacie wątku Discorda."""
    import hashlib, hmac
    klucz = os.environ.get('SESJA_KLUCZ', '').strip()
    if not klucz:
        return []
    url = gra.cfg().get('panel', 'url', fallback='https://panel.pelotondynasty.workers.dev').rstrip('/')
    try:
        req = urllib.request.Request(f'{url}/api/zgloszenia?wyscig={wid}', headers={
            'Authorization': 'Bearer ' + hmac.new(klucz.encode(), b'panel-api', hashlib.sha256).hexdigest(),
            'User-Agent': 'PelotonDynasty-sync/1.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            dane = json.load(r)['zgloszenia']
    except Exception as e:
        problemy.append(f'Nie udało się pobrać zgłoszeń z panelu ({e}) - liczę tylko Discord.')
        return []
    return [{'autor': z['discord_id'], 'nick': z['druzyna'], 'czas': z['czas'].replace('Z', '+00:00'), 'edycja': None,
             'tresc': z['tresc'], 'bot': False} for z in dane]


def zgloszenia_dla_wyscigu(wiad, st, druzyny, termin, wymaga_skladu=True):
    """Ostatnie ważne zgłoszenie każdej drużyny do tego wyścigu."""
    po_id = {d['discord_id']: n for n, d in druzyny.items()}
    wynik, problemy = {}, []
    for m in sorted(wiad, key=lambda m: m['czas']):
        if m.get('bot'):
            continue
        tresc = m['tresc'].strip()
        glowa = tresc.split(':', 1)[0] if ':' in tresc else ''
        if glowa and ',' not in glowa and not bez_ogonkow(glowa).strip().startswith(('rez', 'prio')):
            if not pasuje_do_wyscigu(glowa, st, luzno=True):
                continue  # wiadomość o innym wyścigu (tryb offline)
            tresc = tresc.split(':', 1)[1]
        reszta = tresc
        if not reszta.strip():
            continue
        druz = po_id.get(m['autor'])
        if not druz:
            problemy.append(f'Zgłoszenie od nieznanego gracza {m["nick"]} (ID {m["autor"]}) - pominięte. '
                            f'Sprawdź, czy to ID jest w dane/gracze.csv.')
            continue
        czas = dt.datetime.fromisoformat(m['czas'])
        if czas > termin:
            problemy.append(f'{druz}: zgłoszenie po terminie ({czas:%d.%m %H:%M} UTC) - nieważne.')
            continue
        if m['edycja'] and dt.datetime.fromisoformat(m['edycja']) > termin:
            problemy.append(f'{druz}: zgłoszenie edytowane po terminie - nieważne.')
            continue
        czesci = [c.strip() for c in reszta.split('|')]
        glowni = [x for x in re.split(r'[,;\n]', czesci[0]) if x.strip()]
        rez, prio = [], False
        if bez_ogonkow(czesci[0]).startswith('prio'):
            glowni, prio = [], True
        for c in czesci[1:]:
            cl = bez_ogonkow(c)
            if cl.startswith('rez'):
                rez = [x for x in re.split(r'[,;\n]', c.split(':', 1)[-1]) if x.strip()]
            elif cl.startswith('prio'):
                prio = True
        zg = {'sklad': [], 'rezerwa': [], 'priorytet': prio, 'bledy': []}
        for lista, cel in ((glowni, 'sklad'), (rez, 'rezerwa')):
            for fr in lista:
                k, blad = dopasuj_kolarza(fr.strip(), druzyny[druz]['kolarze'])
                if k:
                    if k not in zg['sklad'] + zg['rezerwa']:
                        zg[cel].append(k)
                else:
                    zg['bledy'].append(blad)
        if not (zg['sklad'] or zg['rezerwa'] or zg['priorytet']):
            continue  # pytanie albo komentarz w wątku - nie kasuje zgłoszenia (pkt 9.9)
        if wymaga_skladu and not zg['sklad']:
            problemy.append(f'{druz}: wiadomość bez kolarzy („{m["tresc"][:40]}”) nie jest zgłoszeniem - pominięta (pkt 9.9).')
            continue
        wynik[druz] = zg  # późniejsza ważna wiadomość zastępuje wcześniejszą
    return wynik, problemy


# ---------- stan (księga, auto-zgłoszenia, priorytety) ----------
def stan_plik(nazwa):
    os.makedirs(os.path.join(TU, 'stan'), exist_ok=True)
    return os.path.join(TU, 'stan', nazwa)


def czytaj_csv(nazwa):
    p = stan_plik(nazwa)
    if not os.path.exists(p):
        return []
    with open(p, encoding='utf-8-sig') as f:
        return list(csv.DictReader(f, delimiter=';'))


def dopisz_csv(nazwa, wiersze, pola):
    p = stan_plik(nazwa)
    nowy = not os.path.exists(p)
    with open(p, 'a', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=pola, delimiter=';')
        if nowy:
            w.writeheader()
        w.writerows(wiersze)


def sprawdz_priorytet(druz, klasa, wyscig):
    uzyte = [r for r in czytaj_csv('priorytety.csv') if r['druzyna'] == druz and r['wyscig'] != wyscig]
    if len(uzyte) >= 5:
        return 'wykorzystano już 5 priorytetów'
    if klasa == 'gt' and any(r['klasa'] == 'gt' for r in uzyte):
        return 'priorytet na Wielki Tour już wykorzystany'
    if klasa == 'wt' and sum(r['klasa'] == 'wt' for r in uzyte) >= 2:
        return 'wykorzystano już 2 priorytety WorldTour'
    return None


# ---------- główne ----------
def main(argv):
    _wczytaj_ranking_krajow()
    if not argv or argv[0].startswith('-'):
        print(__doc__)
        return
    wid, opcje = argv[0], argv[1:]
    def opt(n):
        return opcje[opcje.index(n) + 1] if n in opcje else None
    cfg = wczytaj_config()
    import gra
    folder = gra.folder('strony', 'strony')
    strony = []
    for root, _, pliki in os.walk(folder):
        for p in pliki:
            if p.lower().endswith(('.html', '.htm', '.mht', '.mhtml')):
                sc = os.path.join(root, p)
                st = pcs.strona_wyscigu(pcs.wczytaj(sc))
                if st and st['id'] == wid and any(st['tabele'].values()):
                    st['plik'] = sc
                    strony.append(st)
    if not strony:
        print(f'Nie znaleziono stron wyścigu {wid} w folderze {folder}.')
        return
    # bez duplikatów i w kolejności etapów
    unik = {}
    for s in strony:
        unik.setdefault(s['czesc'], s)
    strony = list(unik.values())
    kol = [v for v, _ in strony[0]['etapy']]
    strony.sort(key=lambda s: kol.index(f'{s["id"]}-{s["czesc"]}') if f'{s["id"]}-{s["czesc"]}' in kol else 99)
    for s in strony:  # scalone duplikaty z bazy (pkt 2.4)
        for tab in s['tabele'].values():
            for w in tab:
                w['slug'] = gra.kanon(w['slug'])
    st = strony[0]
    g = grupa(st)
    if not g[0]:
        print(f'Kategoria {st["kat"]} nie jest w kalendarzu gry.')
        return
    pkt, startujacy, n_etapow, problemy = punkty_wyscigu(strony, g)
    if any(p.startswith('Brak stron') for p in problemy) and '--wymus' not in opcje:
        print('\n'.join(problemy) + '\nDodaj brakujące strony albo użyj --wymus (tylko do testów).')
        return
    mn, wo = mnoznik_obsady(strony, g, cfg, problemy)
    druzyny = wczytaj_druzyny()
    # termin zgłoszeń
    kal = gra.kalendarz().get(wid, {})
    if opt('--termin'):
        termin = gra.czas_polski_utc(opt('--termin'))
    elif kal.get('data_startu', '').strip():
        termin = gra.termin_zgloszen(kal['data_startu'].strip())  # pkt 9.4
    else:
        r, m, dz = st['data'] if strony[0]['data'] else (0, 0, 0)
        if not r:
            print('Nie znaleziono daty wyścigu na stronie - podaj --termin "RRRR-MM-DD GG:MM".')
            return
        termin = czas_polski_utc(r, m, dz, 12, 0)
        problemy.append('Wyścigu nie ma w dane/kalendarz.csv - termin zgłoszeń 12:00 w dniu startu ze strony.')
    dzien_startu = (termin + dt.timedelta(hours=3)).date()
    zgl, prob_zgl = {}, []
    if g[0] in ('prestiz', 'glowne') or True:  # priorytety zgłasza się także do .2/U23
        if opt('--offline'):
            wiad = wczytaj_offline(opt('--offline'))
        else:
            try:
                wiad, n_watkow = pobierz_discord(cfg, st)
            except Exception as e:  # brak Discorda (np. sam panel) - zgłoszenia tylko z panelu
                wiad, n_watkow = [], 0
                problemy.append(f'Discord niedostępny ({type(e).__name__}) - zgłoszenia tylko z panelu.')
            if n_watkow == 0:
                problemy.append('Nie znaleziono wątku zgłoszeń dla tego wyścigu na forum #zgloszenia.')
            elif n_watkow > 1:
                problemy.append(f'Znaleziono {n_watkow} wątki pasujące do wyścigu - zgłoszenia ze wszystkich.')
        z_panelu = pobierz_panel(wid, problemy) if not opt('--offline') else []
        if z_panelu:
            problemy[:] = [p for p in problemy if not p.startswith('Nie znaleziono wątku')]
        wiad = wiad + z_panelu  # panel i Discord razem; liczy się ostatnie ważne zgłoszenie
        zgl, prob_zgl = zgloszenia_dla_wyscigu(wiad, st, druzyny, termin, g[0] in ('prestiz', 'glowne'))
    problemy += prob_zgl
    start_slugi = {w['slug'] for w in startujacy}
    ekipa = defaultdict(int)
    for w in startujacy:
        ekipa[w['ekipa']] += 1
    limit = 8 if (g[0] == 'prestiz' and st['baza'] in WIELKIE_TOURY) else 7  # pkt 9.2: stały limit
    debet = gra.liczba('debet', 500)
    kasy = gra.kasa(przed=(termin + dt.timedelta(hours=1)).date())  # stan kasy w chwili terminu (pkt 6.5)
    wart = gra.wartosci()
    if g[0] in ('mistrzostwa', 'krajowe'):
        baza_startowego = 0
    else:  # startowe za cały wyścig na kolarza; zaokrągla się dopiero suma drużyny (pkt 6.3)
        baza_startowego = (g[1] or g[2]) * STARTOWE_PROC * (1 if g[1] else n_etapow)
    klasa = klasa_priorytetu(st, g[0])
    auto_log = czytaj_csv('auto_zgloszenia.csv')
    wyniki, ksiega, nowe_auto, nowe_prio = [], [], [], []
    premie, zw_druzyn = defaultdict(int), []
    zw_set = zwyciezcy(strony, g)
    klasa_zw = {'gt': 'wt', 'wt': 'wt', 'pro': 'pro', '1': '1', '2': '2'}[klasa]
    for druz, d in druzyny.items():
        moi_start = [k for k in d['kolarze'] if k in start_slugi]
        zg = zgl.get(druz)
        uwagi, czynnik, liczeni = [], 1.0, []
        stan_kasy = kasy.get(druz, 0)
        minus, gleboko = stan_kasy < 0, stan_kasy < -debet   # pkt 6.5
        lim = min(3, limit - 3) if gleboko else limit - 3 if minus else limit
        if g[0] in ('prestiz', 'glowne'):
            if minus:
                uwagi.append(f'kasa {stan_kasy} C - limit zgłoszeń {lim}, bez rezerwowych (pkt 6.5)')
            if zg:
                uwagi += zg['bledy']
                sklad = zg['sklad'][:lim]
                if len(zg['sklad']) > lim:
                    uwagi.append(f'zgłoszono {len(zg["sklad"])}, limit {lim} - liczeni pierwsi {lim}')
                liczeni = [k for k in sklad if k in start_slugi]
                for k in sklad:
                    if k not in start_slugi:
                        uwagi.append(f'{k} nie wystartował')
                for r in ([] if minus else zg['rezerwa'][:3]):
                    if len(liczeni) < len(sklad) and r in start_slugi and r not in liczeni:
                        liczeni.append(r)
                        uwagi.append(f'rezerwowy {r} wszedł do składu')
            elif moi_start:
                liczeni = sorted(moi_start, key=lambda k: -wart.get(k, {}).get('wartosc', 0))[:lim]  # pkt 9.5
                if '--tryb-auto' in opcje:
                    uwagi.append('tryb automatyczny - bez kary')
                elif gra.na_urlopie(druz, dzien_startu):
                    uwagi.append('urlop - auto-zgłoszenie bez kary (pkt 1.10)')
                else:
                    mies = st['data'][:2] if st['data'] else (0, 0)
                    juz = sum(1 for r in auto_log if r['druzyna'] == druz and r['wyscig'] != wid
                              and r['miesiac'] == f'{mies[0]}-{mies[1]:02d}')
                    czynnik = AUTO_KARA[min(juz, 2)]
                    uwagi.append(f'auto-zgłoszenie nr {juz + 1} w miesiącu - {int(czynnik * 100)}% punktów')
                    nowe_auto.append({'druzyna': druz, 'wyscig': wid, 'miesiac': f'{mies[0]}-{mies[1]:02d}'})
            platni = liczeni
        else:
            platni = moi_start
            if g[0] in ('nizsze', 'u23', 'mistrzostwa'):
                ile = (1 if gleboko else 2 if minus else 3) if g[0] != 'mistrzostwa' else (1 if gleboko else 5 if minus else 8)
                if minus and moi_start:
                    uwagi.append(f'kasa {stan_kasy} C - punktuje najwyżej {ile} (pkt 6.5)')
                naj = {}
                for w in startujacy:
                    naj.setdefault(w['slug'], miejsce(w['rnk']) or 999)
                liczeni = sorted(moi_start, key=lambda k: (-sum(x[1] for x in pkt.get(k, [])), naj.get(k, 999)))[:ile]
            else:
                liczeni = moi_start
        prio = 1.0
        if zg and zg['priorytet'] and g[0] in ('mistrzostwa', 'krajowe'):
            uwagi.append('priorytet odrzucony: mistrzostwa nie mogą być priorytetem (pkt 10.5)')
        elif zg and zg['priorytet'] and liczeni:
            blad = sprawdz_priorytet(druz, klasa, wid)
            if blad:
                uwagi.append('priorytet odrzucony: ' + blad)
            else:
                prio = PRIORYTET[klasa]
                nowe_prio.append({'druzyna': druz, 'wyscig': wid, 'klasa': klasa})
                uwagi.append('priorytet ×' + str(prio).replace('.', ','))
        elif zg and zg['priorytet']:
            uwagi.append('priorytet przepadł - nikt nie wystartował')
            if not sprawdz_priorytet(druz, klasa, wid):
                nowe_prio.append({'druzyna': druz, 'wyscig': wid, 'klasa': klasa})
        suma, sklad_pkt = 0, []
        for k in liczeni:
            mnk = mn
            surowe = sum(x[1] for x in pkt.get(k, []))
            p = round(surowe * mnk * prio * czynnik)
            suma += p
            sklad_pkt.append((k, p))
            if prio > 1:
                premie[k] += round(surowe * mnk * (prio - 1))
            zw_druzyn += [{'wyscig': wid, 'druzyna': druz, 'kolarz': k, 'klasa': klasa_zw} for z in zw_set if z == k]
        startowe = round(len(platni) * baza_startowego)
        if liczeni or startowe or uwagi:
            wyniki.append({'druzyna': druz, 'punkty': suma, 'startowe': startowe, 'kolarze': sklad_pkt, 'uwagi': uwagi})
    wyniki.sort(key=lambda w: -w['punkty'])
    # ---------- raport ----------
    from jezyk import T, liczba as lb, przetlumacz_uwagi
    linie = [f'**{st["nazwa"]} {st["rok"]}** ({st["kat"]}, {T("obsada", "field strength")} {wo}, {T("mnożnik obsady", "field multiplier")} {lb(mn)})']
    for i, w in enumerate(wyniki, 1):
        kol = ', '.join(f'{k.split("-")[-1].capitalize()} {p}' for k, p in sorted(w['kolarze'], key=lambda x: -x[1]) if p)
        linie.append(f'{i}. {w["druzyna"]}: **{w["punkty"]} {T("pkt", "pts")}**, {T("startowe", "entry fee")} −{w["startowe"]} C' + (f' ({kol})' if kol else ''))
        for u in w['uwagi']:
            linie.append(f'   - {przetlumacz_uwagi(u)}')
    raport = '\n'.join(linie)
    print(raport)
    if problemy:
        print('\nPROBLEMY DO SPRAWDZENIA:\n- ' + '\n- '.join(dict.fromkeys(problemy)))
    os.makedirs(os.path.join(TU, 'wyniki'), exist_ok=True)
    with open(os.path.join(TU, 'wyniki', wid + '.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        wr = csv.writer(f, delimiter=';')
        wr.writerow(['druzyna', 'kolarz', 'punkty', 'startowe_druzyny', 'uwagi'])
        for w in wyniki:
            for k, p in w['kolarze'] or [('', 0)]:
                wr.writerow([w['druzyna'], k, p, w['startowe'], ' | '.join(w['uwagi'])])
    if '--zapisz' in opcje:
        if any(r['wyscig'] == wid for r in czytaj_csv('ksiega.csv')):
            print(f'\nUWAGA: {wid} jest już w księdze - nie zapisano drugi raz.')
        else:
            dzis = dt.date.today().isoformat()
            dopisz_csv('ksiega.csv', [{'data': dzis, 'wyscig': wid, 'druzyna': w['druzyna'], 'punkty': w['punkty'],
                                       'kasa': w['punkty'] - w['startowe']} for w in wyniki],
                       ['data', 'wyscig', 'druzyna', 'punkty', 'kasa'])
            dopisz_csv('auto_zgloszenia.csv', nowe_auto, ['druzyna', 'wyscig', 'miesiac'])
            dopisz_csv('priorytety.csv', nowe_prio, ['druzyna', 'wyscig', 'klasa'])
            dopisz_csv('obsady.csv', [{'wyscig': wid, 'kategoria': st['kat'], 'wo': wo}], ['wyscig', 'kategoria', 'wo'])
            from strona import imie_z_pcs
            dopisz_csv('zwyciestwa.csv', zw_druzyn, ['wyscig', 'druzyna', 'kolarz', 'klasa'])
            # punkty każdego kolarza (do przedłużeń pkt 5.4 i ceny w oknie pkt 4.7)
            sezon = gra.liczba('sezon', 2027)
            pk_wiersze = []
            for k, lista in pkt.items():
                mnk = mn
                pk_wiersze.append({'sezon': int(sezon), 'wyscig': wid, 'kolarz': k,
                                   'punkty': round(sum(x[1] for x in lista) * mnk), 'premia': premie.get(k, 0)})
            dopisz_csv('punkty_kolarzy.csv', pk_wiersze, ['sezon', 'wyscig', 'kolarz', 'punkty', 'premia'])
            # kolarze spoza bazy trafiają do niej z wartością 1 (pkt 5.1)
            znani = gra.baza()
            nowi = {}
            for s in strony:
                for tab in s['tabele'].values():
                    for w in tab:
                        if w['slug'] and w['slug'] not in znani and w['slug'] not in nowi:
                            nowi[w['slug']] = {'pcs_slug': w['slug'], 'kolarz': imie_z_pcs(w['nazwisko']), 'kraj': w.get('kraj', '')}
            if znani:
                dodani = gra.dodaj_do_bazy(list(nowi.values()))
                if dodani:
                    print(f'Nowi kolarze w bazie ({len(dodani)}): ' + ', '.join(f'{d["pd"]} {d["kolarz"]}' for d in dodani[:20])
                          + (' ...' if len(dodani) > 20 else ''))
            else:
                print('UWAGA: brak dane/baza_kolarzy.csv - uruchom najpierw: python baza_kolarzy.py')
            arch = os.path.join(TU, 'archiwum', wid)
            os.makedirs(arch, exist_ok=True)
            for s in strony:
                if os.path.abspath(os.path.dirname(s['plik'])) != os.path.abspath(arch):
                    shutil.copy2(s['plik'], arch)
            print(f'\nZapisano do księgi, strony skopiowano do archiwum/{wid}.')
    if '--wyslij' in opcje:
        url = cfg.get('discord', 'webhook_wyniki')
        for i in range(0, len(raport), 1900):
            req = urllib.request.Request(url, data=json.dumps({'content': raport[i:i + 1900]}).encode(),
                                         headers={'Content-Type': 'application/json', 'User-Agent': 'menadzer-kolarski'})
            urllib.request.urlopen(req, timeout=30)
        print('Wysłano na Discord.')


if __name__ == '__main__':
    main(sys.argv[1:])
