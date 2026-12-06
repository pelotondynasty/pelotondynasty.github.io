"""Buduje stronę Peloton Dynasty: folder "strona" z podstroną dla każdego kolarza i drużyny.

Użycie:  dwuklik na strona.bat  albo:  python strona.py
Nic nie pobiera z internetu. Czyta to, co już masz:
  kolarze\\            - zapisane profile kolarzy (zakładka "Zapisz kolarza"), wszystkie sezony
  archiwum\\           - strony rozliczonych wyścigów (kopiuje je tam rozlicz.py --zapisz)
  wyniki\\             - wyniki drużyn w grze (rozlicz.py)
  dane\\gracze.csv, dane\\druzyny.csv, wartosci.csv, stan\\ksiega.csv, stan\\historia.csv
  dane\\kolarze_info.csv (opcjonalnie: pcs_slug;kraj;ekipa - ręczna poprawka kraju/ekipy)
Wynik: folder "strona" - otwórz strona\\index.html. Cały folder można wrzucić na darmowy hosting.
"""
import datetime as dt, html, json, os, re, shutil, subprocess
from collections import defaultdict

import gra, pcs, rozlicz
from punktacja import punkty_wyscigu as punkty_profilu, sezon_juniorski
from wartosci import parsuj, wczytaj as wczytaj_profil

TU = gra.TU
WYJ = os.path.join(TU, 'strona')
E = html.escape
MIES = ['', 'sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']
PARTYKULY = {'van', 'de', 'der', 'den', 'del', 'della', 'da', 'di', 'le', 'la', 'du', 'dos', 'das', 'von', 'ten', 'ter'}


def ident(s):
    return re.sub(r'[^a-z0-9]+', '-', gra.bez_ogonkow(s).lower()).strip('-') or 'x'


KRAJE = None
FLAGI = os.path.join(TU, 'flagi')
UZYTE_FLAGI = set()


def kraj_info(kraj):
    """kraj (kod 'nl', nazwa 'Netherlands' albo 'great-britain') -> (kod ISO, nazwa)."""
    global KRAJE
    if KRAJE is None:
        KRAJE = {r['kraj']: (r['kod'], r['nazwa']) for r in gra.czytaj('dane/kraje.csv')}
    k = (kraj or '').strip()
    if not k:
        return '', ''
    if len(k) == 2 and k.isalpha():
        kod = k.lower()
        nazwa = next((n for kk, n in KRAJE.values() if kk == kod), k.upper())
        return kod, nazwa
    slug = ident(k)
    if slug in KRAJE:
        return KRAJE[slug]
    return '', k


def flaga_img(kraj, gleb=0):
    kod, nazwa_k = kraj_info(kraj)
    if kod and os.path.exists(os.path.join(FLAGI, kod + '.svg')):
        return f'<img class="fl" src="{"../" * gleb}flagi/{kod}.svg" alt="{kod.upper()}" title="{E(nazwa_k)}">'
    return ''


def kraj_html(kraj, gleb=0):
    kod, nazwa = kraj_info(kraj)
    if not nazwa:
        return '–'
    if kod and os.path.exists(os.path.join(FLAGI, kod + '.svg')):
        UZYTE_FLAGI.add(kod)
        return f'<img class="fl" src="{"../" * gleb}flagi/{kod}.svg" alt="{kod.upper()}" title="{E(nazwa)}"> {E(nazwa)}'
    return E(nazwa)


def liczba(x, miejsca=0):
    s = f'{x:,.{miejsca}f}'.replace(',', ' ').replace('.', ',')
    return s


def imie_z_pcs(nazwisko):
    """'POGAČAR Tadej' -> 'Tadej Pogačar'."""
    sl = nazwisko.split()
    duze = [w for w in sl if w.upper() == w and any(c.isalpha() for c in w)]
    reszta = [w for w in sl if w not in duze]
    if not duze or not reszta:
        return nazwisko
    nazw = ' '.join(w.lower() if w.lower() in PARTYKULY else w.capitalize() for w in duze)
    return ' '.join(reszta) + ' ' + nazw


def data_txt(d):
    if not d:
        return ''
    r, m, dz = d
    return f'{dz} {MIES[m]} {r}' if m else str(r)


# ---------- wczytywanie ----------
def info_profilu(h):
    m = re.search(r'<pre id="pd-info">(.*?)</pre>', h, re.S)
    if not m:
        return {}
    t = html.unescape(m.group(1))
    out = {}
    kraj = re.search(r'Nationality:\s*([^\n\t]+)', t)
    if kraj:
        out['kraj'] = kraj.group(1).strip()
    ekipy = []
    for linia in t.splitlines():
        e = re.match(r'\s*(20\d\d)\s+(.+?)\s*\((WT|PRT|PRO|CT|CTW|WTW|ND|NAT|CL)\)\s*$', linia)
        if e:
            ekipy.append((e.group(1), e.group(2).strip()))
    if ekipy:
        out['ekipy'] = sorted(set(ekipy), reverse=True)
    return out


def profile():
    folder = gra.folder('kolarze', 'kolarze')
    wynik = defaultdict(dict)
    if not os.path.isdir(folder):
        return wynik
    for root, _, pliki in os.walk(folder):
        for p in pliki:
            if not p.lower().endswith(('.html', '.htm', '.mht', '.mhtml')):
                continue
            h = wczytaj_profil(os.path.join(root, p))
            k = parsuj(h)
            if not k:
                continue
            k['info'] = info_profilu(h)
            for w in k['wyscigi']:
                w['pkt'] = [] if sezon_juniorski(k) else punkty_profilu(w)
            wynik[k['slug']].setdefault(k['sezon'] or '?', k)
    return wynik


def archiwum():
    """Rozliczone wyścigi: id -> dane wyścigu z wynikami kolarzy (punkty wg skali gry)."""
    c = gra.cfg()
    folder = os.path.join(TU, 'archiwum')
    wyscigi = {}
    if not os.path.isdir(folder):
        return wyscigi
    for wid in sorted(os.listdir(folder)):
        strony = []
        for root, _, pliki in os.walk(os.path.join(folder, wid)):
            for p in pliki:
                if p.lower().endswith(('.html', '.htm', '.mht', '.mhtml')):
                    st = pcs.strona_wyscigu(pcs.wczytaj(os.path.join(root, p)))
                    if st and any(st['tabele'].values()):
                        strony.append(st)
        if not strony:
            continue
        unik = {}
        for s in strony:
            unik.setdefault(s['czesc'], s)
        strony = list(unik.values())
        kol = [v for v, _ in strony[0]['etapy']]
        strony.sort(key=lambda s: kol.index(f'{s["id"]}-{s["czesc"]}') if f'{s["id"]}-{s["czesc"]}' in kol else 99)
        st = strony[0]
        g = rozlicz.grupa(st)
        if not g[0]:
            continue
        pkt, start, n, _ = rozlicz.punkty_wyscigu(strony, g)
        mn, wo = rozlicz.mnoznik_obsady(strony, g, c, [])
        if g[1]:
            tab = st['tabele'].get('Result') or next(iter(st['tabele'].values()), [])
        else:
            tab = next((s['tabele'].get('GC', []) for s in reversed(strony) if s['tabele'].get('GC')), [])
        miejsca = {w['slug']: w['rnk'] for w in tab}
        kolarze = {}
        for s in strony:
            for t in s['tabele'].values():
                for w in t:
                    kolarze.setdefault(w['slug'], w)
        wyscigi[st['id']] = {'id': st['id'], 'nazwa': st['nazwa'], 'kat': st['kat'], 'data': st['data'],
                             'strony': [{'czesc': x['czesc'], 'tabele': x['tabele']} for x in strony],
                             'wo': wo, 'mn': mn, 'etapowy': not g[1], 'kolarze': kolarze,
                             'miejsca': miejsca, 'pkt': {k: round(sum(x[1] for x in v) * mn) for k, v in pkt.items()},
                             'opisy': {k: v for k, v in pkt.items()}}
    return wyscigi


def wyniki_gry():
    """id wyścigu -> lista {druzyna, kolarz, punkty, startowe, uwagi} z folderu wyniki."""
    out = {}
    folder = os.path.join(TU, 'wyniki')
    if not os.path.isdir(folder):
        return out
    for p in sorted(os.listdir(folder)):
        if p.endswith('.csv'):
            out[p[:-4]] = gra.czytaj(os.path.join('wyniki', p))
    return out


# ---------- HTML ----------
CSS = """
:root{--tlo:#0f1013;--panel:#17191e;--panel2:#1d2027;--linia:#2a2d35;--tekst:#ece8df;--szary:#8f8b83;--akcent:#f2c94c;--ziel:#5fbf8f;--czerw:#e5624f;
--fn:'Barlow',system-ui,sans-serif;--fh:'Barlow Condensed','Arial Narrow',sans-serif;--fm:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}html{background:var(--tlo)}
body{margin:0;color:var(--tekst);font:15.5px/1.5 var(--fn);background:radial-gradient(1200px 500px at 85% -10%,rgba(242,201,76,.07),transparent 60%),var(--tlo)}
a{color:var(--tekst);text-decoration:none}a:hover{color:var(--akcent)}
header{position:sticky;top:0;z-index:5;background:rgba(15,16,19,.88);backdrop-filter:blur(10px);border-bottom:1px solid var(--linia)}
header .w{display:flex;align-items:center;gap:26px;height:60px}
.logo{display:flex;align-items:center;gap:9px;font:700 20px/1 var(--fh);letter-spacing:.04em;text-transform:uppercase}.logo span{color:var(--akcent)}
.logo i{display:grid;place-items:center;width:28px;height:28px;border-radius:7px;background:var(--akcent);color:#16130a;font:800 14px/1 var(--fh);font-style:normal;transform:skewX(-8deg)}
nav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}nav a{color:var(--szary);font:600 14px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;padding:9px 10px;border-radius:8px;white-space:nowrap}
nav a:hover{color:var(--tekst);background:var(--panel)}nav a.panel{color:var(--akcent)}
.w{max-width:1100px;margin:0 auto;padding:0 20px}main{padding:30px 20px 60px}
h1{font:800 clamp(30px,4.6vw,52px)/1 var(--fh);text-transform:uppercase;margin:6px 0 10px}
h2{font:700 21px/1 var(--fh);letter-spacing:.07em;text-transform:uppercase;margin:38px 0 12px;display:flex;align-items:center;gap:12px}
h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--linia),transparent)}
h3{font:700 17px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;margin:22px 0 8px;color:var(--szary)}
.pod{color:var(--szary);margin:0 0 18px}
.karty{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:16px 0}
.karta{background:var(--panel);border:1px solid var(--linia);border-radius:12px;padding:14px 18px}.karta .e{font:600 11px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--szary)}
.karta .v{font:700 21px/1.3 var(--fh)}
.tw{overflow-x:auto;border:1px solid var(--linia);border-radius:14px;background:var(--panel)}
table{width:100%;border-collapse:collapse;font-size:14.5px}
th{text-align:left;font:600 11.5px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary);padding:12px 12px;background:var(--panel2);border-bottom:1px solid var(--linia);white-space:nowrap}
td{padding:9px 12px;border-bottom:1px solid #22252c;vertical-align:top}tbody tr:last-child td{border-bottom:0}tbody tr:hover td{background:#1b1e24}
img.fl{height:.78em;width:auto;vertical-align:baseline;border-radius:2px;margin-right:3px;box-shadow:0 0 0 1px rgba(255,255,255,.12)}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.mal{font-size:12.5px;color:var(--szary)}
.czas{font-family:var(--fm);font-size:13px;color:#cfcac0;white-space:nowrap}
.suma td{font-weight:700;background:var(--panel2)}
.pd,.wolny{display:inline-block;border-radius:5px;padding:1px 7px;font:600 12px/1.6 var(--fh);letter-spacing:.06em;text-transform:uppercase}
.pd{background:var(--akcent);color:#16130a}.wolny{background:var(--panel2);color:var(--szary)}
.dr img.ik{width:18px;height:18px;flex:none}.stroje{float:right;display:flex;gap:4px;margin:0 0 8px 16px}.stroje figure{margin:0;text-align:center}.stroje img{width:120px;height:auto;display:block}.stroje figcaption{font-size:11px;color:#8b909a;text-transform:uppercase;letter-spacing:.08em}@media(max-width:640px){.stroje{float:none;margin:0 0 8px}.stroje img{width:96px}}
.dr{display:inline-flex;align-items:center;gap:6px}.dr i{width:9px;height:9px;border-radius:2px;flex:none;box-shadow:0 0 0 1px rgba(255,255,255,.15)}
tr.nasz td{background:rgba(242,201,76,.045)}
.szukaj{width:100%;max-width:420px;padding:11px 14px;border:1px solid var(--linia);border-radius:10px;font:500 15px var(--fn);margin:6px 0 14px;background:var(--panel);color:var(--tekst)}
.szukaj:focus{outline:none;border-color:var(--akcent)}
table.sort th{cursor:pointer}table.sort th:hover{color:var(--akcent)}.pusto{color:var(--szary);font-style:italic}
details.etap{background:var(--panel);border:1px solid var(--linia);border-radius:12px;margin-bottom:8px}
details.etap summary{padding:12px 16px;cursor:pointer;font:700 16px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase}
details.etap[open] summary{border-bottom:1px solid var(--linia)}details.etap .tw{border:0;border-radius:0 0 12px 12px}
.mies{font:800 28px/1 var(--fh);text-transform:uppercase;margin:34px 0 10px;color:var(--szary)}
.kal{display:flex;flex-direction:column;gap:6px}
.kal a,.kal div{display:grid;grid-template-columns:110px 70px 1fr auto;gap:14px;align-items:center;background:var(--panel);border:1px solid var(--linia);border-radius:12px;padding:11px 16px}
.kal a:hover{border-color:#3a3e48}.kal .d{font:600 14px var(--fm);color:var(--szary)}.kal .k{font:700 12px/1 var(--fm);text-align:center;background:var(--panel2);border-radius:6px;padding:6px 4px;color:var(--akcent)}
.kal b{font:700 17px/1.15 var(--fh);text-transform:uppercase}.kal .s{font-size:13px;color:var(--szary);text-align:right}.kal .s.ok{color:var(--ziel)}
.kal .przyszly{opacity:.75}
footer{border-top:1px solid #1f2127;color:#5d5a55;font-size:13px;padding:24px 20px 36px}
@media(max-width:640px){td,th{padding:7px 6px;font-size:13.5px}.ukryj{display:none}.kal a,.kal div{grid-template-columns:62px 1fr}.kal .k{display:none}.kal .s{grid-column:2;text-align:left}}
"""

JS = """
document.querySelectorAll('input.szukaj').forEach(function(inp){var t=document.getElementById(inp.dataset.tab);
inp.addEventListener('input',function(){var q=inp.value.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');
t.querySelectorAll('tbody tr').forEach(function(r){r.style.display=r.dataset.s.indexOf(q)>=0?'':'none'})})});
document.querySelectorAll('table.sort').forEach(function(t){t.querySelectorAll('th').forEach(function(th,i){th.addEventListener('click',function(){
var b=t.tBodies[0],rs=[].slice.call(b.rows),num=th.classList.contains('n'),kier=th.dataset.k=th.dataset.k==='1'?'-1':'1';
rs.sort(function(a,c){var x=a.cells[i].dataset.v||a.cells[i].innerText,y=c.cells[i].dataset.v||c.cells[i].innerText;
if(num){x=parseFloat(x)||0;y=parseFloat(y)||0;return (x-y)*kier}return x.localeCompare(y,'pl')*kier});rs.forEach(function(r){b.appendChild(r)})})})});
"""


def rysuj_stroje():
    """Kody strojów z kreatora (dane/druzyny_info.csv, kolumna stroj) -> strona/stroje/*.svg.
    Potrzebny Node.js (jest na GitHubie). Bez niego strona pokazuje kolorowe kwadraciki zamiast koszulek."""
    kody = {ident(r['druzyna']): r['stroj'].strip() for r in gra.czytaj('dane/druzyny_info.csv')
            if (r.get('stroj') or '').strip().startswith('PD2:')}
    if not kody:
        return set()
    wyj = os.path.join(WYJ, 'stroje')
    plik = os.path.join(WYJ, '_stroje.json')
    with open(plik, 'w', encoding='utf-8') as f:
        json.dump(kody, f, ensure_ascii=False)
    try:
        r = subprocess.run(['node', os.path.join(TU, 'narzedzia', 'stroje.mjs'), os.path.join(TU, 'panel', 'src', 'pd-kit.js'), plik, wyj],
                           capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
        print((r.stdout + r.stderr).strip())
    except (OSError, subprocess.SubprocessError) as e:
        print(f'Stroje pominięte (brak Node.js?): {e}')
    finally:
        os.remove(plik)
    return {i for i in kody if os.path.exists(os.path.join(wyj, f'{i}_ikona.svg'))}


def strona(tytul, tresc, gleb=0):
    u = '../' * gleb
    teraz = dt.datetime.now().strftime('%d.%m.%Y %H:%M')
    return f"""<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(tytul)} – Peloton Dynasty</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{u}styl.css"></head><body>
<header><div class="w"><a class="logo" href="{u}index.html"><i>PD</i>Peloton <span>Dynasty</span></a>
<nav><a href="{u}index.html">Tabela</a><a href="{u}kalendarz.html">Kalendarz</a><a href="{u}wyniki.html">Wyniki</a><a href="{u}kolarze.html">Kolarze</a><a class="panel" href="https://panel.pelotondynasty.workers.dev">Panel ↗</a></nav></div></header>
<main class="w">{tresc}</main>
<footer class="w">Peloton Dynasty – gra fantasy fanów kolarstwa. Aktualizacja: {teraz}.</footer><script src="{u}skrypt.js"></script></body></html>"""


def zapisz(sciezka, tresc):
    p = os.path.join(WYJ, sciezka)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(tresc)


def karty(pary):
    return '<div class="karty">' + ''.join(f'<div class="karta"><div class="e">{E(e)}</div><div class="v">{v}</div></div>'
                                           for e, v in pary) + '</div>'


def tabela(naglowki, wiersze, klasa='', tid='', pusty='Brak danych.'):
    if not wiersze:
        return f'<p class="pusto">{pusty}</p>'
    def kl(n):
        return ' '.join(x for x in ('n' if '#' in n[:2] else '', 'ukryj' if n.startswith('~') else '') if x)
    th = ''.join(f'<th class="{kl(n)}">{E(n.lstrip("~#"))}</th>' for n in naglowki)
    return (f'<div class="tw"><table class="{klasa}"{f" id={tid}" if tid else ""}><thead><tr>{th}</tr></thead><tbody>'
            + ''.join(wiersze) + '</tbody></table></div>')


def szczegoly(pkt):
    """Krótki opis punktów z etapówki: 'GC 4., et. 16 ITT: 4., 3× dzień lidera'."""
    nazwy = {'GC': 'GC', 'Points': 'punktowa', 'Mountains': 'górska', 'Youth': 'młodzieżowa'}
    czesci, lider = [], 0
    for o, m, _ in pkt:
        if o == 'wynik':
            continue
        if o == 'dzień lidera':
            lider += 1
            continue
        e = re.match(r'(Stage (\d+[ab]?)|Prologue)', o)
        if e:
            et = f'et. {e.group(2)}' if e.group(2) else 'prolog'
            if 'TTT' in o:
                et += ' TTT'
            elif 'ITT' in o:
                et += ' ITT'
            czesci.append(f'{et}: {m}.')
        else:
            czesci.append(f'{nazwy.get(o, o)} {m}.')
    czesci.reverse()
    if lider:
        czesci.append(f'{lider}× dzień lidera')
    return ', '.join(czesci)


def szczegoly_arch(opisy):
    """Opis z rozliczenia: [('stage-2', pkt), ('GC', pkt), ('dzień lidera stage-3', pkt)] -> 'za: et. 2, GC, 1× dzień lidera'."""
    czesci, lider = [], 0
    for o, _ in opisy:
        if o.startswith('dzień lidera'):
            lider += 1
            continue
        e = re.match(r'stage-(\d+[ab]?)(.*)', o)
        czesci.append(f'et. {e.group(1)}{e.group(2)}' if e else 'prolog' if o.startswith('prologue') else o)
    if lider:
        czesci.append(f'{lider}× dzień lidera')
    return ('punkty za: ' + ', '.join(czesci)) if czesci else ''


# ---------- budowa ----------
def main():
    c = gra.cfg()
    sezon = c.get('gra', 'sezon', fallback='2027')
    prof = profile()
    arch = archiwum()
    wg = wyniki_gry()
    gracze = gra.gracze()
    sklady = gra.sklady()
    wart = gra.wartosci()
    koniec = {k for k, ost in gra.koniec_kariery().items() if ost < int(gra.liczba('sezon', 2027))}
    ksiega = gra.czytaj('stan/ksiega.csv')
    hist = gra.czytaj('stan/historia.csv')
    reczne = {r['pcs_slug'].strip().lower(): r for r in gra.czytaj('dane/kolarze_info.csv') if r.get('pcs_slug')}

    if os.path.isdir(WYJ):
        shutil.rmtree(WYJ)
    os.makedirs(WYJ)
    zapisz('styl.css', CSS)
    zapisz('skrypt.js', JS)

    # wyścigi w kolejności dat
    def klucz_daty(wid):
        a = arch.get(wid)
        return a['data'] if a and a['data'] else (0, 0, 0)
    kolejnosc = sorted(set(arch) | set(wg), key=klucz_daty)

    # kto jest w jakiej drużynie gry
    w_druzynie = {}
    for d, lst in sklady.items():
        for k in lst:
            w_druzynie[k['slug']] = (d, k['kontrakt'])

    # wszyscy kolarze
    slugi = set(prof) | set(wart) | set(w_druzynie)
    for a in arch.values():
        slugi |= set(a['kolarze'])
    for rows in wg.values():
        slugi |= {r['kolarz'] for r in rows if r.get('kolarz')}
    slugi.discard('')

    def nazwa(s):
        if s in prof:
            return next(iter(prof[s].values()))['imie']
        if s in wart:
            return wart[s]['kolarz']
        for wid in reversed(kolejnosc):
            a = arch.get(wid)
            if a and s in a['kolarze']:
                return imie_z_pcs(a['kolarze'][s]['nazwisko'])
        return s.replace('-', ' ').title()

    def rocznik(s):
        if s in prof:
            r = next(iter(prof[s].values()))['rocznik']
            if r:
                return r
        return wart.get(s, {}).get('rocznik', '')

    def kraj_ekipa(s):
        kraj, ekipa = '', ''
        for wid in reversed(kolejnosc):
            a = arch.get(wid)
            if a and s in a['kolarze']:
                w = a['kolarze'][s]
                kraj, ekipa = w['kraj'] or '', w['ekipa']
                break
        if s in prof and (not kraj or not ekipa):
            for sz in sorted(prof[s], reverse=True):
                inf = prof[s][sz]['info']
                kraj = kraj or inf.get('kraj', '')
                if not ekipa and inf.get('ekipy'):
                    ekipa = inf['ekipy'][0][1]
        kraj = wart.get(s, {}).get('kraj') or kraj  # narodowość z wartosci.csv ma pierwszeństwo
        if s in reczne:
            kraj = reczne[s].get('kraj') or kraj
            ekipa = reczne[s].get('ekipa') or ekipa
        return kraj.strip(), ekipa

    # punkty w grze: kolarz -> [(wid, druzyna, pkt)], druzyna -> wid -> suma
    pkt_kolarza = defaultdict(list)
    for wid, rows in wg.items():
        for r in rows:
            if r.get('kolarz'):
                pkt_kolarza[r['kolarz']].append((wid, r['druzyna'], int(float(r['punkty'] or 0))))
    pkt_druz = defaultdict(int)
    kasa = gra.kasa()
    for r in ksiega:
        pkt_druz[r['druzyna']] += int(float(r['punkty'] or 0))

    def nazwa_wyscigu(wid):
        a = arch.get(wid)
        return a['nazwa'] + f' ({a["kat"]})' if a else wid

    def link_k(s, gleb):
        return f'<a href="{"../" * gleb}kolarz/{s}.html">{E(nazwa(s))}</a>'

    barwy = {r['druzyna']: r.get('kolor1', '') for r in gra.czytaj('dane/druzyny_info.csv')}
    stroje = rysuj_stroje()

    def link_d(d, gleb):
        k = barwy.get(d, '')
        if ident(d) in stroje:
            znak = f'<img class="ik" src="{"../" * gleb}stroje/{ident(d)}_ikona.svg" alt="" loading="lazy">'
        else:
            znak = f'<i style="background:{E(k)}"></i>' if re.fullmatch(r'#[0-9a-fA-F]{6}', k or '') else ''
        return f'<a class="dr" href="{"../" * gleb}druzyna/{ident(d)}.html">{znak}{E(d)}</a>'

    def link_w(wid, gleb):
        return f'<a href="{"../" * gleb}wyscig/{wid}.html">{E(nazwa_wyscigu(wid))}</a>'

    # ----- podstrony kolarzy -----
    lista = []
    for s in sorted(slugi):
        kraj, ekipa = kraj_ekipa(s)
        druz = w_druzynie.get(s)
        wartosc = wart.get(s, {}).get('wartosc')
        if druz:
            status = f'<span class="pd">{link_d(druz[0], 1)}</span>'.replace('<a ', '<a style="color:#fff" ')
            status_l = druz[0]
        elif s in koniec:
            status = '<span class="wolny">koniec kariery</span>'
            status_l = 'koniec kariery'
        else:
            status = '<span class="wolny">wolny</span>'
            status_l = ''
        pary = [('Numer', gra.pd(s) or '–'), ('Rocznik', E(rocznik(s)) or '–'), ('Kraj', kraj_html(kraj, 1)), ('Ekipa (świat)', E(ekipa) or '–'),
                ('Peloton Dynasty', status)]
        if druz:
            pary.append(('Kontrakt', f'{liczba(druz[1])} C'))
        if wartosc is not None:
            pary.append(('Wartość', liczba(wartosc)))
            if not druz:
                pary.append(('Cena wywoławcza', f'{gra.cena_wywolawcza(wartosc)} C'))
        t = f'<h1>{E(nazwa(s))}</h1>'
        t += karty(pary)

        # w grze
        t += '<h2>W Peloton Dynasty</h2>'
        w = []
        suma = 0
        for wid, d, p in sorted(pkt_kolarza.get(s, []), key=lambda x: klucz_daty(x[0])):
            suma += p
            w.append(f'<tr><td class="mal">{data_txt(klucz_daty(wid)) if klucz_daty(wid)[0] else ""}</td><td>{link_w(wid, 1)}</td>'
                     f'<td>{link_d(d, 1)}</td><td class="n">{p}</td></tr>')
        if w:
            w.append(f'<tr class="suma"><td></td><td>Razem</td><td></td><td class="n">{suma}</td></tr>')
        t += tabela(['Data', 'Wyścig', 'Drużyna', '#Punkty'], w, pusty='Jeszcze nie punktował w grze.')
        h = [r for r in hist if r['kolarz'] == s]
        if h:
            t += '<h2>Historia w grze</h2>'
            t += tabela(['Data', 'Z drużyny', 'Do drużyny', '#Kontrakt', 'Sposób'],
                        [f'<tr><td class="mal">{E(r["data"])}</td><td>{link_d(r["z"], 1) if r["z"] else "–"}</td>'
                         f'<td>{link_d(r["do"], 1) if r["do"] else "–"}</td><td class="n">{E(r["kontrakt"])}</td>'
                         f'<td>{E(r["sposob"])}</td></tr>' for r in h])

        # świat: rozliczone wyścigi (archiwum), osobno każdy rok, od najnowszego
        lata = defaultdict(list)
        for wid in kolejnosc:
            a = arch.get(wid)
            if a and s in a['kolarze']:
                lata[str(a['data'][0]) if a['data'] else wid.rsplit('-', 1)[-1]].append(a)
        for rok in sorted(lata, reverse=True):
            w, suma = [], 0
            for a in reversed(lata[rok]):
                p = a['pkt'].get(s, 0)
                suma += p
                szcz = E(szczegoly_arch(a['opisy'].get(s, []))) if a['etapowy'] else ''
                w.append(f'<tr><td class="mal">{data_txt(a["data"])}</td><td>{link_w(a["id"], 1)}'
                         f'{f"<br><span class=mal>{szcz}</span>" if szcz else ""}</td>'
                         f'<td class="n">{E(a["miejsca"].get(s, ""))}</td><td class="n">{p or ""}</td></tr>')
            w.append(f'<tr class="suma"><td></td><td>Razem</td><td></td><td class="n">{suma}</td></tr>')
            t += f'<h2>Sezon {rok} – wyścigi rozliczone w grze</h2>'
            t += '<p class="mal">Punkty według skali gry z mnożnikiem obsady – tyle kolarz daje drużynie, która go zgłosi.</p>'
            t += tabela(['Data', 'Wyścig', '#Miejsce', '#Punkty'], w)

        # świat: profile PCS (np. sezon 2026)
        for sz in sorted(prof.get(s, {}), reverse=True):
            k = prof[s][sz]
            w, suma = [], 0
            for r in k['wyscigi']:
                p = sum(x[2] for x in r['pkt'])
                suma += p
                szcz = E(szczegoly(r['pkt']))
                w.append(f'<tr><td class="mal">{E(r["data"])}</td><td>{E(r["nazwa"])} <span class="mal">({E(r["kat"])})</span>'
                         f'{f"<br><span class=mal>{szcz}</span>" if szcz else ""}</td><td class="n">{E(r["wynik"])}</td>'
                         f'<td class="n">{liczba(p) if p else ""}</td></tr>')
            w.append(f'<tr class="suma"><td></td><td>Razem</td><td></td><td class="n">{liczba(suma)}</td></tr>')
            t += f'<h2>Sezon {E(sz)} – wszystkie wyniki</h2>'
            t += ('<p class="mal">Sezon juniorski – wyniki juniorów nie dają punktów w grze.</p>' if sezon_juniorski(k)
                  else '<p class="mal">Punkty według skali gry (bez mnożnika obsady).</p>')
            t += tabela(['Data', 'Wyścig', '#Wynik', '#Punkty'], w)
        zapisz(f'kolarz/{s}.html', strona(nazwa(s), t, 1))
        pkt_gra = sum(p for _, _, p in pkt_kolarza.get(s, []))
        lista.append((s, kraj, ekipa, status_l, wartosc, pkt_gra))

    # ----- lista kolarzy -----
    w = []
    for s, kraj, ekipa, d, wartosc, pg in sorted(lista, key=lambda x: (-(x[4] or 0), nazwa(x[0]))):
        szuk = gra.bez_ogonkow(f'{gra.pd(s)} {nazwa(s)} {kraj_info(kraj)[1]} {ekipa} {d}').lower()
        w.append(f'<tr data-s="{E(szuk)}"><td class="mal ukryj">{gra.pd(s)}</td><td>{link_k(s, 0)}</td><td class="n ukryj">{E(rocznik(s))}</td><td>{kraj_html(kraj)}</td>'
                 f'<td class="ukryj">{E(ekipa)}</td><td>{"<span class=mal>koniec kariery</span>" if d == "koniec kariery" else link_d(d, 0) if d else "<span class=mal>wolny</span>"}</td>'
                 f'<td class="n" data-v="{wartosc or 0}">{liczba(wartosc) if wartosc is not None else ""}</td>'
                 f'<td class="n ukryj">{pg or ""}</td></tr>')
    t = (f'<h1>Kolarze</h1><p class="pod">{len(lista)} kolarzy. Kliknij nagłówek, żeby posortować.</p>'
         '<input class="szukaj" data-tab="tk" placeholder="Szukaj: nazwisko, numer PD, kraj, ekipa, drużyna…">'
         + tabela(['~Nr', 'Kolarz', '~#Rocznik', 'Kraj', '~Ekipa (świat)', 'Drużyna PD', '#Wartość', f'~#Pkt {sezon}'], w, 'sort', 'tk'))
    zapisz('kolarze.html', strona('Kolarze', t))

    # ----- drużyny -----
    ranking = sorted(gracze, key=lambda d: (-pkt_druz.get(d, 0), d))
    for d in ranking:
        sk = sklady.get(d, [])
        pkt_sez = defaultdict(int)
        for s, lst in pkt_kolarza.items():
            for wid, dd, p in lst:
                if dd == d:
                    pkt_sez[s] += p
        w = []
        for k in sorted(sk, key=lambda k: -(wart.get(k['slug'], {}).get('wartosc') or 0)):
            s = k['slug']
            kraj, ekipa = kraj_ekipa(s)
            wv = wart.get(s, {}).get('wartosc')
            w.append(f'<tr><td>{link_k(s, 1)}</td><td class="n">{E(rocznik(s))}</td><td>{kraj_html(kraj, 1)}</td><td class="ukryj">{E(ekipa)}</td>'
                     f'<td class="n">{liczba(k["kontrakt"])}</td><td class="n">{liczba(wv) if wv is not None else ""}</td>'
                     f'<td class="n">{pkt_sez.get(s, "") or ""}</td></tr>')
        if ident(d) in stroje:
            t = (f'<div class="stroje"><figure><img src="../stroje/{ident(d)}.svg" alt="Strój podstawowy {E(d)}"><figcaption>podstawowy</figcaption></figure>'
                 f'<figure><img src="../stroje/{ident(d)}_alt.svg" alt="Strój alternatywny {E(d)}"><figcaption>alternatywny</figcaption></figure></div>')
        else:
            t = ''
        t += f'<h1>{E(d)}</h1><p class="pod">Menadżer: {E(gracze[d].get("menadzer", ""))}</p>'
        t += karty([('Punkty', liczba(pkt_druz.get(d, 0))), ('Kasa', f'{liczba(kasa.get(d, 0))} C'),
                    ('Kolarzy', f'{len(sk)}'), ('Miejsce', f'{ranking.index(d) + 1}.')])
        t += '<h2>Skład</h2>' + tabela(['Kolarz', '#Rocznik', 'Kraj', '~Ekipa (świat)', '#Kontrakt', '#Wartość', '#Pkt'],
                                       w, 'sort', pusty='Skład jest pusty.')
        w = []
        for wid in kolejnosc:
            rows = [r for r in wg.get(wid, []) if r['druzyna'] == d]
            if not rows:
                continue
            p = sum(int(float(r['punkty'] or 0)) for r in rows)
            stw = rows[0].get('startowe_druzyny', '')
            kto = ', '.join(f'{link_k(r["kolarz"], 1)} {r["punkty"]}' for r in rows if r.get('kolarz'))
            w.append(f'<tr><td class="mal">{data_txt(klucz_daty(wid)) if klucz_daty(wid)[0] else ""}</td><td>{link_w(wid, 1)}'
                     f'<br><span class="mal">{kto}</span></td><td class="n">{p}</td><td class="n">{("−" + stw) if stw not in ("", "0") else ""}</td></tr>')
        t += '<h2>Wyniki</h2>' + tabela(['Data', 'Wyścig', '#Punkty', '#Startowe'], w, pusty='Jeszcze bez wyników.')
        h = [r for r in hist if d in (r['z'], r['do'])]
        if h:
            t += '<h2>Ruchy kadrowe</h2>' + tabela(
                ['Data', 'Kolarz', 'Ruch', '#Kontrakt', 'Sposób'],
                [f'<tr><td class="mal">{E(r["data"])}</td><td>{link_k(r["kolarz"], 1)}</td>'
                 f'<td>{"przyszedł" + (" z " + link_d(r["z"], 1) if r["z"] else "") if r["do"] == d else "odszedł" + (" do " + link_d(r["do"], 1) if r["do"] else "")}</td>'
                 f'<td class="n">{E(r["kontrakt"])}</td><td>{E(r["sposob"])}</td></tr>' for r in reversed(h)])
        zapisz(f'druzyna/{ident(d)}.html', strona(d, t, 1))

    # ----- wyścigi -----
    for wid in kolejnosc:
        a = arch.get(wid)
        rows = wg.get(wid, [])
        t = f'<h1>{E(a["nazwa"] if a else wid)}</h1>'
        if a:
            t += karty([('Data', data_txt(a['data']) or '–'), ('Kategoria', E(a['kat'])),
                        ('Wskaźnik obsady', liczba(a['wo']) if a['wo'] else '–'), ('Mnożnik obsady', liczba(a['mn'], 2))])
        druz = defaultdict(list)
        for r in rows:
            druz[r['druzyna']].append(r)
        w = []
        zera = 0
        for i, (d, rr) in enumerate(sorted(druz.items(), key=lambda x: -sum(int(float(r['punkty'] or 0)) for r in x[1])), 1):
            p = sum(int(float(r['punkty'] or 0)) for r in rr)
            if not p:
                zera += 1
                continue
            kto = ', '.join(f'{link_k(r["kolarz"], 1)} {r["punkty"]}' for r in rr if r.get('kolarz'))
            uw = rr[0].get('uwagi', '')
            w.append(f'<tr><td class="n">{i}.</td><td>{link_d(d, 1)}<br><span class="mal">{kto}</span>'
                     f'{f"<br><span class=mal>{E(uw)}</span>" if uw else ""}</td><td class="n">{p}</td>'
                     f'<td class="n">{rr[0].get("startowe_druzyny", "")}</td></tr>')
        t += '<h2>Drużyny Peloton Dynasty</h2>' + tabela(['#', 'Drużyna', '#Punkty', '#Startowe'], w,
                                                          pusty='Wyścig nie jest jeszcze rozliczony w grze.')
        if zera:
            t += f'<p class="mal">Bez punktów: {zera} drużyn (szczegóły na stronach drużyn).</p>'
        if a:
            top = sorted(a['pkt'].items(), key=lambda x: -x[1])[:30]
            w = []
            for s, p in top:
                if not p:
                    continue
                d = w_druzynie.get(s, ('',))[0]
                w.append(f'<tr><td>{link_k(s, 1)}</td><td class="ukryj">{E(a["kolarze"][s]["ekipa"]) if s in a["kolarze"] else ""}</td>'
                         f'<td class="n">{E(a["miejsca"].get(s, ""))}</td><td>{link_d(d, 1) if d else "<span class=mal>wolny</span>"}</td>'
                         f'<td class="n">{p}</td></tr>')
            t += '<h2>Najwięcej punktów wg skali gry</h2>' + tabela(
                ['Kolarz', '~Ekipa (świat)', '#Miejsce', 'Drużyna PD', '#Punkty'], w)
            NAZWY_TAB = {'Result': 'Wynik', 'Stage': 'Etap', 'GC': 'Klasyfikacja generalna', 'Points': 'Punktowa',
                         'KOM': 'Górska', 'Youth': 'Młodzieżowa', 'Teams': 'Drużynowa'}

            def wyniki_tabeli(tab, czasowa=True):
                wiersze = []
                for n, r in enumerate(tab):
                    d = w_druzynie.get(r['slug'], ('',))[0]
                    cz = r.get('czas', '') if czasowa else r.get('pnt', '')
                    if czasowa and n > 0 and r.get('rnk', '').isdigit():
                        cz = ('+' + cz) if re.search(r'\d', cz) else ('s.t.' if cz else '')  # ",," na PCS = ten sam czas
                    pg = a['pkt'].get(r['slug'], 0)
                    wiersze.append(f'<tr class="{"nasz" if d else ""}"><td class="n">{E(r["rnk"])}</td>'
                                   f'<td>{flaga_img(r.get("kraj", ""), 1)}{link_k(r["slug"], 1)}</td>'
                                   f'<td>{link_d(d, 1) if d else "<span class=mal>—</span>"}</td><td class="ukryj mal">{E(r.get("ekipa", ""))}</td>'
                                   f'<td class="n czas">{E(cz)}</td><td class="n">{pg or ""}</td></tr>')
                return tabela(['#', 'Kolarz', 'Drużyna PD', '~Ekipa (świat)', '#' + ('Czas' if czasowa else 'Pkt'), '#Pkt gry'], wiersze)

            if not a['etapowy']:
                tab = next((x['tabele'].get('Result') for x in a['strony'] if x['tabele'].get('Result')), None) \
                    or next(iter(a['strony'][0]['tabele'].values()), [])
                t += '<h2>Wyniki</h2>' + wyniki_tabeli(tab)
            else:
                ost = a['strony'][-1]['tabele']
                t += '<h2>Klasyfikacje końcowe</h2>'
                for k in ('GC', 'Points', 'KOM', 'Youth'):
                    if ost.get(k):
                        t += f'<h3>{NAZWY_TAB[k]}</h3>' + wyniki_tabeli(ost[k], k in ('GC', 'Youth'))
                t += '<h2>Etapy</h2>'
                for x in a['strony']:
                    tab = x['tabele'].get('Stage') or x['tabele'].get('Result') or []
                    if not tab:
                        continue
                    nazwa_et = x['czesc'].replace('stage-', 'Etap ').replace('prologue', 'Prolog') or 'Etap'
                    t += f'<details class="etap"><summary>{E(nazwa_et)} · wygrał {E(nazwa(tab[0]["slug"]))}</summary>{wyniki_tabeli(tab)}</details>'
        zapisz(f'wyscig/{wid}.html', strona(a['nazwa'] if a else wid, t, 1))

    w = []
    for wid in reversed(kolejnosc):
        rows = wg.get(wid, [])
        sumy = defaultdict(int)
        for r in rows:
            sumy[r['druzyna']] += int(float(r['punkty'] or 0))
        najl = max(sumy.items(), key=lambda x: x[1]) if sumy else None
        w.append(f'<tr><td class="mal">{data_txt(klucz_daty(wid)) if klucz_daty(wid)[0] else ""}</td><td>{link_w(wid, 0)}</td>'
                 f'<td>{link_d(najl[0], 0) + " – " + str(najl[1]) if najl else "<span class=mal>nierozliczony</span>"}</td></tr>')
    zapisz('wyniki.html', strona('Wyniki', '<h1>Wyniki</h1><p class="pod">Od najnowszych.</p>' +
                                 tabela(['Data', 'Wyścig', 'Najlepsza drużyna'], w, pusty='Brak rozliczonych wyścigów.')))

    # ----- kalendarz -----
    MIES = ['', 'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień']
    dzis = dt.date.today().isoformat()
    t, mies_akt = '<h1>Kalendarz</h1><p class="pod">Sezon ' + E(sezon) + '. Kliknij rozliczony wyścig, żeby zobaczyć pełne wyniki z drużynami Peloton Dynasty.</p>', ''
    for r in sorted(gra.czytaj('dane/kalendarz.csv'), key=lambda r: (r['data_startu'], r['wyscig'])):
        if not r.get('data_startu', '').strip():
            continue
        m = r['data_startu'][:7]
        if m != mies_akt:
            t += ('</div>' if mies_akt else '') + f'<div class="mies">{MIES[int(m[5:7])]} {m[:4]}</div><div class="kal">'
            mies_akt = m
        wid = r.get('pcs', '').strip()
        d1, d2 = r['data_startu'], r['data_konca'] or r['data_startu']
        daty = f'{int(d1[8:])}.{d1[5:7]}' + (f'–{int(d2[8:])}.{d2[5:7]}' if d2 != d1 else '')
        if wid in wg:
            sumy = defaultdict(int)
            for x in wg[wid]:
                sumy[x['druzyna']] += int(float(x['punkty'] or 0))
            najl = max(sumy.items(), key=lambda x: x[1]) if sumy else None
            stan = f'<span class="s ok">{E(najl[0]) + " · " + str(najl[1]) + " pkt" if najl and najl[1] else "rozliczony"}</span>'
            t += f'<a href="wyscig/{wid}.html"><span class="d">{daty}</span><span class="k">{E(r["kategoria"])}</span><b>{E(r["wyscig"])}</b>{stan}</a>'
        else:
            stan = '<span class="s">' + ('czeka na wyniki' if d2 < dzis else 'za ' + str((dt.date.fromisoformat(d1) - dt.date.today()).days) + ' dni' if d1 > dzis else 'trwa') + '</span>'
            t += f'<div class="{"przyszly" if d1 > dzis else ""}"><span class="d">{daty}</span><span class="k">{E(r["kategoria"])}</span><b>{E(r["wyscig"])}</b>{stan}</div>'
    t += '</div>' if mies_akt else '<p class="pusto">Kalendarz jest pusty.</p>'
    zapisz('kalendarz.html', strona('Kalendarz', t))

    # ----- strona główna -----
    w = [f'<tr><td class="n">{i}.</td><td>{link_d(d, 0)}<br><span class="mal">{E(gracze[d].get("menadzer", ""))}</span></td>'
         f'<td class="n">{liczba(pkt_druz.get(d, 0))}</td><td class="n">{liczba(kasa.get(d, 0))} C</td>'
         f'<td class="n">{len(sklady.get(d, []))}</td></tr>' for i, d in enumerate(ranking, 1)]
    t = f'<h1>Peloton Dynasty</h1><p class="pod">Sezon {E(sezon)}</p>'
    t += '<h2>Tabela</h2>' + tabela(['#', 'Drużyna', '#Punkty', '#Kasa', '#Kolarzy'], w, pusty='Brak drużyn w dane/gracze.csv.')
    ost = [wid for wid in reversed(kolejnosc) if wid in wg][:8]
    if ost:
        t += '<h2>Ostatnie wyścigi</h2><ul>' + ''.join(f'<li>{link_w(wid, 0)}</li>' for wid in ost) + '</ul>'
    zapisz('index.html', strona('Tabela', t))

    # ----- dane dla panelu (panel.pelotondynasty.workers.dev czyta ten plik) -----
    info = {r['druzyna']: r for r in gra.czytaj('dane/druzyny_info.csv')}
    dane = {'sezon': sezon, 'aktualizacja': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
            'druzyny': {}}
    for i, d in enumerate(ranking, 1):
        g = gracze.get(d, {})
        dane['druzyny'][d] = {
            'menadzer': g.get('menadzer', ''), 'discord_id': g.get('discord_id', ''),
            'miejsce': i, 'punkty': round(pkt_druz.get(d, 0)), 'kasa': round(kasa.get(d, 0)),
            'info': {k: v for k, v in info.get(d, {}).items() if k != 'druzyna'},
            'sklad': [{'slug': k['slug'], 'pd': gra.pd(k['slug']), 'kolarz': nazwa(k['slug']),
                       'rocznik': rocznik(k['slug']), 'kraj': kraj_info(wart.get(k['slug'], {}).get('kraj', ''))[0],
                       'kontrakt': round(k['kontrakt']), 'wartosc': round(wart.get(k['slug'], {}).get('wartosc', 0))}
                      for k in sorted(sklady.get(d, []), key=lambda k: -k['kontrakt'])],
        }
    dane['zasady'] = {k: gra.liczba(k, d) for k, d in [('limit_skladu', 30), ('ofert_ponad_wolne', 10), ('debet', 500),
                      ('oplata_miejsce', 50), ('budzet_startowy', 25000), ('cena_wywolawcza_proc', 70)]}
    dane['zasady'].update({k: gra.liczba(k, d) for k, d in [('przebicie_proc', 5), ('przebicie_min', 10)]})
    dane['zasady']['okno_w_sezonie'] = bool(c.get('gra', 'okno', fallback='').strip())
    dane['zasady']['testy'] = c.get('gra', 'testy', fallback='nie').strip().lower() in ('tak', '1', 'true')
    # trwające licytacje (stan startowy; przebicia z panelu dolicza panel, zapisuje licytacje.py)
    dane['licytacje'] = [{'klucz': f"{r['slug']}|{r['start']}", 'slug': r['slug'], 'pd': gra.pd(r['slug']), 'kolarz': r['kolarz'],
                          'kraj': kraj_info(wart.get(r['slug'], {}).get('kraj', ''))[0],
                          'wartosc': round(wart.get(r['slug'], {}).get('wartosc', 0)),
                          'cena': float(r['cena']), 'prowadzi': r['prowadzi'], 'uczestnicy': [u for u in r['uczestnicy'].split(',') if u],
                          'koniec': r['koniec'], 'start': r['start']}
                         for r in gra.czytaj('stan/licytacje.csv') if r['status'] == 'trwa']
    # kalendarz dla zakładki "Zgłoś skład" (termin: 12:00 czasu polskiego w dniu startu, pkt 9.4)
    dane['kalendarz'] = [[r['pcs'].strip(), r['wyscig'], r['data_startu'], r['data_konca'], r['kategoria'],
                          gra.termin_zgloszen(r['data_startu']).isoformat()]
                         for r in gra.czytaj('dane/kalendarz.csv') if r.get('pcs', '').strip() and r.get('data_startu', '').strip()]
    prio = gra.czytaj('stan/priorytety.csv')
    for d_, v_ in dane['druzyny'].items():
        moje = [r for r in prio if r['druzyna'] == d_]
        v_['priorytety'] = {'razem': len(moje), 'gt': sum(r['klasa'] == 'gt' for r in moje), 'wt': sum(r['klasa'] == 'wt' for r in moje)}
    from oferty import lista_wolnych
    # wolni zawodnicy dla okna ofert: [slug, PD, nazwisko, kraj, rocznik, wartość, cena wywoławcza]
    dane['wolni'] = sorted(([s_, gra.pd(s_), w_['kolarz'], kraj_info(w_.get('kraj', ''))[0], w_.get('rocznik', ''),
                             round(w_['wartosc']), gra.cena_wywolawcza(w_['wartosc'])]
                            for s_, w_ in lista_wolnych().items()), key=lambda x: -x[5])
    zapisz('dane.json', json.dumps(dane, ensure_ascii=False, separators=(',', ':')))

    print(f'Gotowe: {len(lista)} kolarzy, {len(ranking)} drużyn, {len(kolejnosc)} wyścigów.')
    if os.path.isdir(FLAGI):  # wszystkie flagi - panel pokazuje też kraje drużyn
        shutil.copytree(FLAGI, os.path.join(WYJ, 'flagi'), dirs_exist_ok=True)
    print(f'Otwórz: {os.path.join(WYJ, "index.html")}')


if __name__ == '__main__':
    os.chdir(TU)
    main()
