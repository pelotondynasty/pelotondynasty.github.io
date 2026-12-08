"""Buduje stronę Peloton Dynasty: folder "strona" z podstroną dla każdego kolarza i drużyny.

Użycie:  dwuklik na strona.bat  albo:  python strona.py
Nic nie pobiera z internetu. Czyta to, co już masz:
  kolarze\\            - zapisane profile kolarzy (zakładka "Zapisz kolarza"), wszystkie sezony
  archiwum\\           - strony rozliczonych wyścigów (kopiuje je tam rozlicz.py --zapisz)
  wyniki\\             - wyniki drużyn w grze (rozlicz.py)
  dane\\gracze.csv, dane\\druzyny.csv, wartosci.csv, stan\\ksiega.csv, stan\\historia.csv
  dane\\kolarze_info.csv (opcjonalnie: pcs_slug;kraj;ekipa - ręczna poprawka kraju/ekipy)
Wynik: folder "strona" - otwórz strona\\index.html. Cały folder można wrzucić na darmowy hosting.
Strona powstaje w dwóch językach: polska w strona\\, angielska w strona\\en\\ (wspólne flagi, stroje i styl).
"""
import datetime as dt, functools, html, json, os, re, shutil, subprocess
from collections import defaultdict

import gra, jezyk, pcs, rozlicz
from punktacja import punkty_wyscigu as punkty_profilu, sezon_juniorski
from wartosci import parsuj, wczytaj as wczytaj_profil

TU = gra.TU
WYJ = os.path.join(TU, 'strona')
E = html.escape
MIES = ['', 'sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']
MIES_EN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
JEZ = 'pl'      # język budowanej właśnie wersji
OUT = WYJ       # jej folder: strona/ albo strona/en/


def L(pl, en):
    return en if JEZ == 'en' else pl


def A(gleb):
    """Ścieżka do wspólnych plików (flagi, stroje, styl) - angielska wersja leży piętro niżej."""
    return '../' * gleb + ('../' if JEZ == 'en' else '')


SPOSOBY_EN = {'oferta w ciemno': 'sealed bid', 'licytacja': 'auction', 'przydział (minimum składu)': 'assigned (minimum squad)',
              'cofnięty zakup (debet przed sezonem)': 'purchase reversed (pre-season debt)', 'zwolnienie (ponad limit składu)': 'released (over squad limit)',
              'koniec kontraktu': 'contract ended', 'wymiana': 'swap', 'zwolnienie': 'released', 'zwolnienie (doping/koniec kariery)': 'released (doping/retirement)'}
def sposob(t):
    return SPOSOBY_EN.get(t, t) if JEZ == 'en' else t


def uwagi(t):
    return jezyk.przetlumacz_uwagi(t, JEZ)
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
        return f'<img class="fl" src="{A(gleb)}flagi/{kod}.svg" alt="{kod.upper()}" title="{E(nazwa_k)}">'
    return ''


def kraj_html(kraj, gleb=0):
    kod, nazwa = kraj_info(kraj)
    if not nazwa:
        return '–'
    if kod and os.path.exists(os.path.join(FLAGI, kod + '.svg')):
        UZYTE_FLAGI.add(kod)
        return f'<img class="fl" src="{A(gleb)}flagi/{kod}.svg" alt="{kod.upper()}" title="{E(nazwa)}"> {E(nazwa)}'
    return E(nazwa)


def liczba(x, miejsca=0):
    s = f'{x:,.{miejsca}f}'
    return s if JEZ == 'en' else s.replace(',', ' ').replace('.', ',')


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
    return f'{dz} {(MIES_EN if JEZ == "en" else MIES)[m]} {r}' if m else str(r)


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


@functools.lru_cache(maxsize=None)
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


@functools.lru_cache(maxsize=None)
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


@functools.lru_cache(maxsize=None)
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
:root{--tlo:#0b1020;--top:#060a16;--panel:#141b30;--panel2:#1b2442;--linia:#25304f;--tekst:#fff;--szary:#93a1c3;--akcent:#ffd400;--akt:#ffd400;--ziel:#3ddc84;--czerw:#ff6b6b;--hover:#18213b;--nasz:rgba(255,212,0,.06);
--fn:'Saira',system-ui,sans-serif;--fh:'Saira Condensed','Arial Narrow',sans-serif;--fm:'JetBrains Mono',ui-monospace,monospace;color-scheme:dark}
[data-motyw="jasny"]{--tlo:#f5f4ef;--top:#ffffff;--panel:#ffffff;--panel2:#efede6;--linia:#dedbd2;--tekst:#111111;--szary:#5c5a52;--akt:#8a6d00;--ziel:#13854a;--czerw:#c0392b;--hover:#faf8f2;--nasz:rgba(255,212,0,.16);color-scheme:light}
*{box-sizing:border-box}html{background:var(--tlo)}
body{margin:0;color:var(--tekst);font:15.5px/1.5 var(--fn);background:var(--tlo)}
a{color:var(--tekst);text-decoration:none}a:hover{color:var(--akt)}
header{position:sticky;top:0;z-index:5;background:var(--top);border-bottom:3px solid var(--akcent)}
header .w{display:flex;align-items:center;gap:22px;height:62px}
.logo{display:flex;align-items:center;font:italic 900 23px/1 'Archivo',var(--fh);letter-spacing:-.03em;white-space:nowrap;color:var(--tekst)}.logo span{background:var(--akcent);color:#111;padding:2px 6px;margin-left:4px}
.logo:hover{color:var(--tekst)}
nav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}nav a{color:var(--szary);font:700 15px/1 var(--fh);letter-spacing:.09em;text-transform:uppercase;padding:9px 11px;border-bottom:3px solid transparent;white-space:nowrap}
nav a:hover{color:var(--tekst);border-bottom-color:var(--akcent)}nav a.panel{color:var(--tekst);background:var(--panel2)}
.jezyk{margin-left:auto;flex:none;font:700 12px/1 var(--fm);letter-spacing:.08em;padding:7px 9px;border:1px solid var(--linia);border-radius:6px;color:var(--szary)}.jezyk:hover{border-color:var(--akcent);color:var(--akt)}
.motyw{flex:none;display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--linia);border-radius:6px;background:none;color:var(--szary);cursor:pointer}.motyw:hover{border-color:var(--akcent);color:var(--akt)}
.motyw svg{width:17px;height:17px}.motyw .s{display:none}[data-motyw="jasny"] .motyw .s{display:block}[data-motyw="jasny"] .motyw .k{display:none}
.w{max-width:1180px;margin:0 auto;padding:0 20px}main.w{padding:28px 20px 60px}
h1{font:800 clamp(32px,4.8vw,56px)/.95 var(--fh);text-transform:uppercase;margin:6px 0 10px}
h2{font:800 22px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;margin:36px 0 12px;display:flex;align-items:center;gap:12px}
h2::after{content:"";flex:1;height:2px;background:var(--linia)}
h3{font:700 17px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;margin:22px 0 8px;color:var(--szary)}
.pod{color:var(--szary);margin:0 0 18px}
.karty{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin:16px 0}
.karta{background:var(--panel);border-top:3px solid var(--akcent);padding:12px 18px}.karta .e{font:700 12px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary)}
.karta .v{font:800 24px/1.3 var(--fh)}
.tw{overflow-x:auto;background:var(--panel);border:1px solid var(--linia)}
table{width:100%;border-collapse:collapse;font-size:14.5px}
th{text-align:left;font:700 12px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary);padding:12px;background:var(--panel2);white-space:nowrap}
td{padding:9px 12px;border-bottom:1px solid var(--linia);vertical-align:top}tbody tr:last-child td{border-bottom:0}tbody tr:hover td{background:var(--hover)}
img.fl{height:.78em;width:auto;vertical-align:baseline;border-radius:2px;margin-right:3px;box-shadow:0 0 0 1px rgba(127,127,127,.35)}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.mal{font-size:12.5px;color:var(--szary)}
.czas{font-family:var(--fm);font-size:13px;white-space:nowrap}
.suma td{font-weight:700;background:var(--panel2)}
.pd,.wolny{display:inline-block;padding:1px 7px;font:700 12px/1.6 var(--fh);letter-spacing:.06em;text-transform:uppercase}
.pd{background:var(--akcent);color:#111}.wolny{background:var(--panel2);color:var(--szary)}
.dr img.ik{width:20px;height:20px;flex:none}.stroje{float:right;display:flex;gap:4px;margin:0 0 8px 16px}.stroje figure{margin:0;text-align:center}.stroje img{width:130px;height:auto;display:block}.stroje figcaption{font:700 11px var(--fh);color:var(--szary);text-transform:uppercase;letter-spacing:.1em}@media(max-width:640px){.stroje{float:none;margin:0 0 8px}.stroje img{width:96px}}
.dr{display:inline-flex;align-items:center;gap:7px}.dr i{width:10px;height:10px;flex:none;box-shadow:0 0 0 1px rgba(127,127,127,.4)}
tr.nasz td{background:var(--nasz)}
.szukaj{width:100%;max-width:420px;padding:11px 14px;border:1px solid var(--linia);font:500 15px var(--fn);margin:6px 0 14px;background:var(--panel);color:var(--tekst)}
.szukaj:focus{outline:none;border-color:var(--akcent)}
table.sort th{cursor:pointer}table.sort th:hover{color:var(--akt)}.pusto{color:var(--szary);font-style:italic}
details.etap{background:var(--panel);border:1px solid var(--linia);margin-bottom:6px}
details.etap summary{padding:12px 16px;cursor:pointer;font:700 17px/1 var(--fh);letter-spacing:.05em;text-transform:uppercase}
details.etap[open] summary{border-bottom:1px solid var(--linia)}details.etap .tw{border:0}
.mies{font:800 30px/1 var(--fh);text-transform:uppercase;margin:34px 0 10px;color:var(--szary)}
.kal{display:flex;flex-direction:column;gap:4px}
.kal a,.kal div{display:grid;grid-template-columns:110px 70px 1fr auto;gap:14px;align-items:center;background:var(--panel);border-left:4px solid var(--linia);padding:11px 16px}
.kal a{border-left-color:var(--akcent)}.kal a:hover{background:var(--hover)}.kal .d{font:600 14px var(--fm);color:var(--szary)}.kal .k{font:700 12px/1 var(--fm);text-align:center;background:var(--panel2);padding:6px 4px;color:var(--akt)}
.kal b{font:700 18px/1.15 var(--fh);text-transform:uppercase}.kal .s{font-size:13px;color:var(--szary);text-align:right}.kal .s.ok{color:var(--ziel)}
.kal .przyszly{opacity:.75}
.koszulki{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:4px 0 26px}
.ksz{display:flex;gap:12px;align-items:center;padding:14px 16px;min-height:104px;clip-path:polygon(0 0,100% 0,95% 100%,0 100%);color:#111}
.ksz svg,.ksz img{width:50px;height:50px;flex:none}.ksz .t{min-width:0;padding:3px 10px 3px 6px}
.ksz .e,.ksz .v{display:block}.ksz .e{font:700 12px/1.15 var(--fh);letter-spacing:.12em;text-transform:uppercase;opacity:.85}.ksz b{display:block;font:800 19px/1.05 var(--fh);text-transform:uppercase;margin:3px 0}.ksz .v{font:600 13px/1.3 var(--fn)}
.ksz.zolta{background:#ffd400}.ksz.zielona{background:#14a44d;color:#fff}.ksz.biala{background:#fff;box-shadow:inset 0 0 0 2px var(--linia)}
.ksz.grochy{background:radial-gradient(circle,#e2231a 4px,transparent 4.5px) 0 0/22px 22px,#fff;box-shadow:inset 0 0 0 2px var(--linia)}.ksz.grochy .t{background:rgba(255,255,255,.9)}
.glowna{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:30px;align-items:start}
.wieza{display:flex;flex-direction:column;gap:4px}
.wieza a{display:grid;grid-template-columns:48px 44px minmax(0,1fr) auto 80px;align-items:center;min-height:50px;background:var(--panel);color:var(--tekst)}
.wieza a:hover{background:var(--hover);color:var(--tekst)}
.wieza .p{align-self:stretch;display:grid;place-items:center;background:var(--panel2);font:800 23px var(--fh)}.wieza a:first-child .p{background:var(--akcent);color:#111}
.wieza img,.wieza svg{width:30px;height:30px;justify-self:center}.wieza i{width:14px;height:14px;justify-self:center}
.wieza .n{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:10px;padding:4px 0;min-width:0}.wieza .n b{font:700 20px/1.1 var(--fh);text-transform:uppercase;letter-spacing:.02em}.wieza .n span{font-size:13px;color:var(--szary)}
.wieza .pk{font:800 23px var(--fh);text-align:right}.wieza .s{font:600 15px var(--fh);color:var(--szary);text-align:right;padding-right:14px}
.boczna{display:flex;flex-direction:column;gap:14px}
.box{background:var(--panel);padding:16px 20px}.box.ak{border-top:4px solid var(--akcent)}
.box .e{margin:0;font:700 13px/1.2 var(--fh);letter-spacing:.15em;text-transform:uppercase;color:var(--akt)}.box h3{margin:6px 0 2px;color:var(--tekst);font:800 30px/1 var(--fh)}
.box ul{list-style:none;margin:6px 0 0;padding:0}.box li{padding:7px 0;border-top:1px solid var(--linia)}.box li b{font:700 16px/1.2 var(--fh);text-transform:uppercase}
.belka{display:flex;justify-content:space-between;align-items:center;background:var(--akcent);color:#111;padding:14px 20px;font:800 20px var(--fh);text-transform:uppercase;letter-spacing:.04em}.belka:hover{color:#111;filter:brightness(1.05)}
.regulamin{display:grid;grid-template-columns:230px minmax(0,1fr);gap:34px;align-items:start}
.spis{position:sticky;top:84px;display:flex;flex-direction:column;gap:2px;max-height:calc(100vh - 100px);overflow:auto;font-size:13.5px}
.spis b{font:700 13px var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary);margin-bottom:6px}.spis a{color:var(--szary);padding:4px 8px;border-left:2px solid var(--linia)}.spis a:hover{color:var(--tekst);border-left-color:var(--akcent)}
.regulamin article{max-width:780px;font-size:16px;line-height:1.65}.regulamin article p{margin:0 0 12px}.regulamin article ul{margin:0 0 14px;padding-left:22px}.regulamin article li{margin:3px 0}
.regulamin article h2{scroll-margin-top:84px}.regulamin article p[id]{scroll-margin-top:84px}.regulamin .nr{font:800 15px var(--fh);color:var(--akt);margin-right:4px}
.regulamin .tw{margin:6px 0 16px}.regulamin td{vertical-align:top}.wzor{font:600 15px var(--fm);background:var(--panel);border-left:4px solid var(--akcent);padding:12px 16px;overflow-x:auto}
.pml{list-style:none;padding:0;margin:10px 0 0}.pml li{display:flex;align-items:center;gap:8px;margin:5px 0}.sez{margin-top:26px}
.pm{width:14px;height:14px;flex:none;border:1px solid var(--linia);border-radius:3px}.pm.zolta{background:#ffd400}.pm.zielona{background:#3ddc84}.pm.biala{background:#fff}
.pm.grochy{background:#fff radial-gradient(circle,#e3262f 32%,transparent 34%) 0 0/7px 7px}
.regulamin code{font:13.5px var(--fm);background:var(--panel2);padding:1px 5px}
@media(max-width:900px){.regulamin{grid-template-columns:minmax(0,1fr)}.spis{position:static;max-height:none;flex-direction:row;flex-wrap:wrap}.spis b{width:100%}.spis a{border:1px solid var(--linia)}}
footer{border-top:1px solid var(--linia);color:var(--szary);font-size:13px;padding:24px 20px 36px}
@media(max-width:900px){.koszulki{grid-template-columns:repeat(2,minmax(0,1fr))}.glowna{grid-template-columns:1fr}}
@media(max-width:640px){td,th{padding:7px 6px;font-size:13.5px}.ukryj{display:none}.kal a,.kal div{grid-template-columns:62px 1fr}.kal .k{display:none}.kal .s{grid-column:2;text-align:left}
header .w{flex-wrap:wrap;height:auto;padding-top:9px;padding-bottom:4px;row-gap:4px}nav{order:5;width:100%}
.koszulki{grid-template-columns:1fr}.wieza a{grid-template-columns:40px 38px minmax(0,1fr) auto 0}.wieza .s{display:none}.wieza .n b{font-size:17px}.logo{font-size:19px}}
"""

JS = """
document.querySelectorAll('input.szukaj').forEach(function(inp){var t=document.getElementById(inp.dataset.tab);
inp.addEventListener('input',function(){var q=inp.value.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');
t.querySelectorAll('tbody tr').forEach(function(r){r.style.display=r.dataset.s.indexOf(q)>=0?'':'none'})})});
document.querySelectorAll('table.sort').forEach(function(t){t.querySelectorAll('th').forEach(function(th,i){th.addEventListener('click',function(){
var b=t.tBodies[0],rs=[].slice.call(b.rows),num=th.classList.contains('n'),kier=th.dataset.k=th.dataset.k==='1'?'-1':'1';
rs.sort(function(a,c){var x=a.cells[i].dataset.v||a.cells[i].innerText,y=c.cells[i].dataset.v||c.cells[i].innerText;
if(num){x=parseFloat(x)||0;y=parseFloat(y)||0;return (x-y)*kier}return x.localeCompare(y,'pl')*kier});rs.forEach(function(r){b.appendChild(r)})})})});
document.querySelectorAll('.motyw').forEach(function(b){b.addEventListener('click',function(){var m=document.documentElement.dataset.motyw==='jasny'?'ciemny':'jasny';document.documentElement.dataset.motyw=m;try{localStorage.setItem('pd_motyw',m)}catch(e){}})});
document.querySelectorAll('a.jezyk').forEach(function(a){a.addEventListener('click',function(){try{localStorage.setItem('pd_jezyk',a.dataset.j)}catch(e){}})});
"""


MIES_PELNE = (['', 'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'],
              ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])


def md_na_html(tekst):
    """Prosty markdown regulaminu (dane/regulamin_pl.md / _en.md): nagłówki #/##, akapity, listy "- " (wcięcie 2 spacje),
    tabele |...|, wzory $$...$$, **pogrubienie**, `kod`. Akapit "4.2 ..." dostaje kotwicę #p4-2, rozdział "## 4." -> #r4."""
    def inl(s):
        s = E(s)
        s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
        return re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    out, spis, lista, tab = [], [], 0, None

    def zamknij_liste(do=0):
        nonlocal lista
        while lista > do:
            out.append('</ul>')
            lista -= 1

    def zamknij_tabele():
        nonlocal tab
        if tab is not None:
            out.append('<div class="tw"><table><thead><tr>' + ''.join(f'<th>{inl(c)}</th>' for c in tab[0]) + '</tr></thead><tbody>'
                       + ''.join('<tr>' + ''.join(f'<td>{inl(c)}</td>' for c in w) + '</tr>' for w in tab[1:]) + '</tbody></table></div>')
            tab = None
    for linia in tekst.splitlines():
        s = linia.rstrip()
        if s.startswith('|'):
            zamknij_liste()
            kom = [c.strip() for c in s.strip('|').split('|')]
            if all(re.fullmatch(r'-+', c) for c in kom):
                continue
            tab = (tab or []) + [kom]
            continue
        zamknij_tabele()
        m = re.match(r'^( *)- (.*)$', s)
        if m:
            poz = len(m.group(1)) // 2 + 1
            if poz > lista:
                while lista < poz:
                    out.append('<ul>')
                    lista += 1
            else:
                zamknij_liste(poz)
            out.append(f'<li>{inl(m.group(2))}</li>')
            continue
        if not s.strip():
            continue
        zamknij_liste()
        if s.startswith('## '):
            t = s[3:]
            nr = re.match(r'(\d+)\.', t)
            kotw = f'r{nr.group(1)}' if nr else 'z' + str(len(spis))
            spis.append((kotw, t))
            out.append(f'<h2 id="{kotw}">{inl(t)}</h2>')
        elif s.startswith('# '):
            out.append(f'<h1>{inl(s[2:])}</h1>')
        elif s.startswith('$$'):
            out.append(f'<p class="wzor">{E(s.strip("$ "))}</p>')
        else:
            m = re.match(r'^(\d+)\.(\d+) (.*)$', s)
            if m:
                out.append(f'<p id="p{m.group(1)}-{m.group(2)}"><a class="nr" href="#p{m.group(1)}-{m.group(2)}">{m.group(1)}.{m.group(2)}</a> {inl(m.group(3))}</p>')
            else:
                out.append(f'<p>{inl(s)}</p>')
    zamknij_liste()
    zamknij_tabele()
    return '\n'.join(out), spis


def policz_koszulki(wg, arch, ksiega, hist, sklady, rok, biezacy=True):
    """Koszulki liderów sezonu `rok` (każdy sezon liczy się od nowa): żółta (lider tabeli), zielona (najwięcej
    punktów w miesiącu; w bieżącym sezonie - bieżący miesiąc, a bez wyników w nim ostatni z wynikami), grochy
    (najwięcej koszulek zdobytych w wyścigach etapowych: końcowa generalna, punktowa, górska - liczy się drużyna,
    która zgłosiła kolarza), biała (punkty / suma kontraktów podpisanych w sezonie, także kolarzy już sprzedanych
    lub zwolnionych). Dodatkowo 'miesiace': [(miesiac, druzyna, pkt)] - zwycięzcy wszystkich miesięcy sezonu."""
    rok = int(rok)
    pkt = gra.punkty_sezonu(rok, ksiega)
    k = {'pkt': pkt}
    ranking = sorted(pkt, key=lambda d: (-pkt[d], d))
    if ranking and pkt[ranking[0]] > 0:
        k['zolta'] = {'druzyna': ranking[0], 'wartosc': pkt[ranking[0]]}
    k['ranking'] = ranking

    def rok_w(wid):
        a = arch.get(wid)
        return gra.rok_wyscigu(wid) or (a['data'][0] if a and a.get('data') else None)
    wg_s = {wid: rows for wid, rows in wg.items() if rok_w(wid) == rok}

    mies = defaultdict(lambda: defaultdict(int))
    for wid, rows in wg_s.items():
        a = arch.get(wid)
        if not a or not a.get('data'):
            continue
        for r in rows:
            mies[a['data'][1]][r['druzyna']] += int(float(r['punkty'] or 0))
    k['miesiace'] = []
    for m in sorted(mies):
        d, v = max(mies[m].items(), key=lambda x: (x[1], -ranking.index(x[0]) if x[0] in ranking else -999))
        if v > 0:
            k['miesiace'].append((m, d, v))
    if k['miesiace']:
        teraz = dt.date.today()
        akt = [x for x in k['miesiace'] if biezacy and teraz.year == rok and x[0] == teraz.month]
        m, d, v = (akt or k['miesiace'])[-1]
        k['zielona'] = {'druzyna': d, 'wartosc': v, 'miesiac': m}

    zdobyte = defaultdict(lambda: {'gc': 0, 'pkt': 0, 'gor': 0})
    for wid, rows in wg_s.items():
        a = arch.get(wid)
        if not a or not a.get('etapowy') or not a.get('strony'):
            continue
        kto = {r['kolarz']: r['druzyna'] for r in rows if r.get('kolarz')}
        for tab, pole in (('GC', 'gc'), ('Points', 'pkt'), ('KOM', 'gor')):
            t = a['strony'][-1]['tabele'].get(tab) or []
            if t and t[0].get('rnk') == '1' and t[0].get('slug') in kto:
                zdobyte[kto[t[0]['slug']]][pole] += 1
    if zdobyte:
        d, z = max(zdobyte.items(), key=lambda x: (sum(x[1].values()), pkt.get(x[0], 0)))
        k['grochy'] = {'druzyna': d, 'wartosc': sum(z.values()), **z}

    od, do = gra.okno_sezonu(rok, ksiega)
    wydane = defaultdict(float)
    for r in hist:
        if r.get('do') and (r.get('kontrakt') or '').strip() and od <= (r.get('data') or '') <= do:
            wydane[r['do']] += float(r['kontrakt'])
    wsp = {}
    for d in set(pkt) | set(wydane):
        koszt = wydane.get(d) or (sum(float(x.get('kontrakt') or 0) for x in sklady.get(d, [])) if biezacy else 0)
        if koszt > 0 and pkt.get(d, 0) > 0:
            wsp[d] = pkt[d] / koszt
    if wsp:
        d = max(wsp, key=wsp.get)
        k['biala'] = {'druzyna': d, 'wartosc': round(wsp[d], 2)}
    return k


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
    return f"""<!DOCTYPE html><html lang="{JEZ}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(tytul)} – Peloton Dynasty</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@600;700;800&family=Saira:wght@400;500;600&family=Archivo:ital,wght@1,900&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<script>try{{document.documentElement.dataset.motyw=localStorage.getItem('pd_motyw')||(matchMedia('(prefers-color-scheme: light)').matches?'jasny':'ciemny')}}catch(e){{}}</script>
<link rel="stylesheet" href="{A(gleb)}styl.css"></head><body>
<header><div class="w"><a class="logo" href="{u}index.html">PELOTON<span>DYNASTY</span></a>
<nav><a href="{u}index.html">{L('Tabela', 'Standings')}</a><a href="{u}kalendarz.html">{L('Kalendarz', 'Calendar')}</a><a href="{u}wyniki.html">{L('Wyniki', 'Results')}</a><a href="{u}kolarze.html">{L('Kolarze', 'Riders')}</a><a href="{u}palmares.html">Palmares</a><a href="{u}regulamin.html">{L('Regulamin', 'Rules')}</a><a class="panel" href="https://panel.pelotondynasty.workers.dev/jezyk?l={JEZ}&amp;r=/">Panel ↗</a><a class="panel" href="https://discord.gg/cK8tAH7U3e" target="_blank" rel="noopener">Discord ↗</a></nav><!--PRZELACZ--><button class="motyw" type="button" aria-label="{L('Jasny / ciemny motyw', 'Light / dark theme')}" title="{L('Jasny / ciemny motyw', 'Light / dark theme')}"><svg class="k" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button></div></header>
<main class="w">{tresc}</main>
<footer class="w">Peloton Dynasty – {L('gra fantasy fanów kolarstwa', 'a fantasy game for cycling fans')}. {L('Aktualizacja', 'Updated')}: {teraz}. · <a href="https://discord.gg/cK8tAH7U3e" target="_blank" rel="noopener">Discord</a></footer><script src="{A(gleb)}skrypt.js"></script></body></html>"""


def zapisz(sciezka, tresc):
    if sciezka.endswith('.html'):  # przełącznik języka: ta sama podstrona w drugiej wersji
        gleb = sciezka.count('/')
        cel = ('../' * gleb + 'en/' + sciezka, 'EN', 'English') if JEZ == 'pl' else ('../' * (gleb + 1) + sciezka, 'PL', 'Polski')
        tresc = tresc.replace('<!--PRZELACZ-->', f'<a class="jezyk" href="{cel[0]}" title="{cel[2]}" data-j="{cel[1].lower()}">{cel[1]}</a>')
    p = os.path.join(OUT, sciezka)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(tresc)


def karty(pary):
    return '<div class="karty">' + ''.join(f'<div class="karta"><div class="e">{E(e)}</div><div class="v">{v}</div></div>'
                                           for e, v in pary) + '</div>'


def tabela(naglowki, wiersze, klasa='', tid='', pusty=None):
    pusty = pusty or L('Brak danych.', 'No data.')
    if not wiersze:
        return f'<p class="pusto">{pusty}</p>'
    def kl(n):
        return ' '.join(x for x in ('n' if '#' in n[:2] else '', 'ukryj' if n.startswith('~') else '') if x)
    th = ''.join(f'<th class="{kl(n)}">{E(n.lstrip("~#"))}</th>' for n in naglowki)
    return (f'<div class="tw"><table class="{klasa}"{f" id={tid}" if tid else ""}><thead><tr>{th}</tr></thead><tbody>'
            + ''.join(wiersze) + '</tbody></table></div>')


def szczegoly(pkt):
    """Krótki opis punktów z etapówki: 'GC 4., et. 16 ITT: 4., 3× dzień lidera'."""
    nazwy = {'GC': 'GC', 'Points': L('punktowa', 'points'), 'Mountains': L('górska', 'mountains'), 'Youth': L('młodzieżowa', 'youth')}
    czesci, lider = [], 0
    for o, m, _ in pkt:
        if o == 'wynik':
            continue
        if o == 'dzień lidera':
            lider += 1
            continue
        e = re.match(r'(Stage (\d+[ab]?)|Prologue)', o)
        if e:
            et = f'{L("et.", "st.")} {e.group(2)}' if e.group(2) else L('prolog', 'prologue')
            if 'TTT' in o:
                et += ' TTT'
            elif 'ITT' in o:
                et += ' ITT'
            czesci.append(f'{et}: {m}.')
        else:
            czesci.append(f'{nazwy.get(o, o)} {m}.')
    czesci.reverse()
    if lider:
        czesci.append(f'{lider}× {L("dzień lidera", "day in the lead")}')
    return ', '.join(czesci)


def szczegoly_arch(opisy):
    """Opis z rozliczenia: [('stage-2', pkt), ('GC', pkt), ('dzień lidera stage-3', pkt)] -> 'za: et. 2, GC, 1× dzień lidera'."""
    czesci, lider = [], 0
    for o, _ in opisy:
        if o.startswith('dzień lidera'):
            lider += 1
            continue
        e = re.match(r'stage-(\d+[ab]?)(.*)', o)
        czesci.append(f'{L("et.", "st.")} {e.group(1)}{e.group(2)}' if e else L('prolog', 'prologue') if o.startswith('prologue') else o)
    if lider:
        czesci.append(f'{lider}× {L("dzień lidera", "day in the lead")}')
    return (L('punkty za: ', 'points for: ') + ', '.join(czesci)) if czesci else ''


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

    if JEZ == 'pl':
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
    # punkty liczą się w każdym sezonie od nowa (kasa przechodzi dalej)
    pkt_druz = defaultdict(int, gra.punkty_sezonu(sezon, ksiega))
    kasa = gra.kasa()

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
            znak = f'<img class="ik" src="{A(gleb)}stroje/{ident(d)}_ikona.svg" alt="" loading="lazy">'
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
            status = f'<span class="wolny">{L("koniec kariery", "retired")}</span>'
            status_l = 'koniec kariery'
        else:
            status = f'<span class="wolny">{L("wolny", "free agent")}</span>'
            status_l = ''
        pary = [(L('Numer', 'Number'), gra.pd(s) or '–'), (L('Rocznik', 'Born'), E(rocznik(s)) or '–'), (L('Kraj', 'Country'), kraj_html(kraj, 1)),
                (L('Ekipa (świat)', 'Real team'), E(ekipa) or '–'), ('Peloton Dynasty', status)]
        if druz:
            pary.append((L('Kontrakt', 'Contract'), f'{liczba(druz[1])} C'))
        if wartosc is not None:
            pary.append((L('Wartość', 'Value'), liczba(wartosc)))
            if not druz:
                pary.append((L('Cena wywoławcza', 'Reserve price'), f'{gra.cena_wywolawcza(wartosc)} C'))
        t = f'<h1>{E(nazwa(s))}</h1>'
        t += karty(pary)

        # w grze
        t += f'<h2>{L("W Peloton Dynasty", "In Peloton Dynasty")}</h2>'
        w = []
        suma = 0
        for wid, d, p in sorted(pkt_kolarza.get(s, []), key=lambda x: klucz_daty(x[0])):
            suma += p
            w.append(f'<tr><td class="mal">{data_txt(klucz_daty(wid)) if klucz_daty(wid)[0] else ""}</td><td>{link_w(wid, 1)}</td>'
                     f'<td>{link_d(d, 1)}</td><td class="n">{p}</td></tr>')
        if w:
            w.append(f'<tr class="suma"><td></td><td>{L("Razem", "Total")}</td><td></td><td class="n">{suma}</td></tr>')
        t += tabela([L('Data', 'Date'), L('Wyścig', 'Race'), L('Drużyna', 'Team'), L('#Punkty', '#Points')], w, pusty=L('Jeszcze nie punktował w grze.', 'No points in the game yet.'))
        h = [r for r in hist if r['kolarz'] == s]
        if h:
            t += f'<h2>{L("Historia w grze", "Game history")}</h2>'
            t += tabela([L('Data', 'Date'), L('Z drużyny', 'From'), L('Do drużyny', 'To'), L('#Kontrakt', '#Contract'), L('Sposób', 'How')],
                        [f'<tr><td class="mal">{E(r["data"])}</td><td>{link_d(r["z"], 1) if r["z"] else "–"}</td>'
                         f'<td>{link_d(r["do"], 1) if r["do"] else "–"}</td><td class="n">{E(r["kontrakt"])}</td>'
                         f'<td>{E(sposob(r["sposob"]))}</td></tr>' for r in h])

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
            w.append(f'<tr class="suma"><td></td><td>{L("Razem", "Total")}</td><td></td><td class="n">{suma}</td></tr>')
            t += f'<h2>{L("Sezon", "Season")} {rok} – {L("wyścigi rozliczone w grze", "races scored in the game")}</h2>'
            t += f'<p class="mal">{L("Punkty według skali gry z mnożnikiem obsady – tyle kolarz daje drużynie, która go zgłosi.", "Points on the game scale with the field-strength multiplier – what the rider earns for the team that enters him.")}</p>'
            t += tabela([L('Data', 'Date'), L('Wyścig', 'Race'), L('#Miejsce', '#Place'), L('#Punkty', '#Points')], w)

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
            w.append(f'<tr class="suma"><td></td><td>{L("Razem", "Total")}</td><td></td><td class="n">{liczba(suma)}</td></tr>')
            t += f'<h2>{L("Sezon", "Season")} {E(sz)} – {L("wszystkie wyniki", "all results")}</h2>'
            t += (f'<p class="mal">{L("Sezon juniorski – wyniki juniorów nie dają punktów w grze.", "Junior season – junior results score no game points.")}</p>' if sezon_juniorski(k)
                  else f'<p class="mal">{L("Punkty według skali gry (bez mnożnika obsady).", "Points on the game scale (without the field-strength multiplier).")}</p>')
            t += tabela([L('Data', 'Date'), L('Wyścig', 'Race'), L('#Wynik', '#Result'), L('#Punkty', '#Points')], w)
        zapisz(f'kolarz/{s}.html', strona(nazwa(s), t, 1))
        pkt_gra = sum(p for _, _, p in pkt_kolarza.get(s, []))
        lista.append((s, kraj, ekipa, status_l, wartosc, pkt_gra))

    # ----- lista kolarzy -----
    w = []
    for s, kraj, ekipa, d, wartosc, pg in sorted(lista, key=lambda x: (-(x[4] or 0), nazwa(x[0]))):
        szuk = gra.bez_ogonkow(f'{gra.pd(s)} {nazwa(s)} {kraj_info(kraj)[1]} {ekipa} {d}').lower()
        w.append(f'<tr data-s="{E(szuk)}"><td class="mal ukryj">{gra.pd(s)}</td><td>{link_k(s, 0)}</td><td class="n ukryj">{E(rocznik(s))}</td><td>{kraj_html(kraj)}</td>'
                 f'<td class="ukryj">{E(ekipa)}</td><td>{"<span class=mal>" + L("koniec kariery", "retired") + "</span>" if d == "koniec kariery" else link_d(d, 0) if d else "<span class=mal>" + L("wolny", "free agent") + "</span>"}</td>'
                 f'<td class="n" data-v="{wartosc or 0}">{liczba(wartosc) if wartosc is not None else ""}</td>'
                 f'<td class="n ukryj">{pg or ""}</td></tr>')
    t = (f'<h1>{L("Kolarze", "Riders")}</h1><p class="pod">{len(lista)} {L("kolarzy. Kliknij nagłówek, żeby posortować.", "riders. Click a column header to sort.")}</p>'
         f'<input class="szukaj" data-tab="tk" placeholder="{L("Szukaj: nazwisko, numer PD, kraj, ekipa, drużyna…", "Search: name, PD number, country, team…")}">'
         + tabela([L('~Nr', '~No.'), L('Kolarz', 'Rider'), L('~#Rocznik', '~#Born'), L('Kraj', 'Country'), L('~Ekipa (świat)', '~Real team'), L('Drużyna PD', 'PD team'), L('#Wartość', '#Value'), f'~#{L("Pkt", "Pts")} {sezon}'], w, 'sort', 'tk'))
    zapisz('kolarze.html', strona(L('Kolarze', 'Riders'), t))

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
            t = (f'<div class="stroje"><figure><img src="{A(1)}stroje/{ident(d)}.svg" alt="{L("Strój", "Kit")} {E(d)}"><figcaption>{L("strój", "kit")} {sezon}</figcaption></figure></div>')
        else:
            t = ''
        t += f'<h1>{E(d)}</h1><p class="pod">{L("Menadżer", "Manager")}: {E(gracze[d].get("menadzer", ""))}</p>'
        t += karty([(L('Punkty', 'Points'), liczba(pkt_druz.get(d, 0))), (L('Kasa', 'Cash'), f'{liczba(kasa.get(d, 0))} C'),
                    (L('Kolarzy', 'Riders'), f'{len(sk)}'), (L('Miejsce', 'Rank'), f'{ranking.index(d) + 1}.')])
        t += f'<h2>{L("Skład", "Squad")}</h2>' + tabela([L('Kolarz', 'Rider'), L('#Rocznik', '#Born'), L('Kraj', 'Country'), L('~Ekipa (świat)', '~Real team'), L('#Kontrakt', '#Contract'), L('#Wartość', '#Value'), L('#Pkt', '#Pts')],
                                       w, 'sort', pusty=L('Skład jest pusty.', 'The squad is empty.'))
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
        t += f'<h2>{L("Wyniki", "Results")}</h2>' + tabela([L('Data', 'Date'), L('Wyścig', 'Race'), L('#Punkty', '#Points'), L('#Startowe', '#Entry fee')], w, pusty=L('Jeszcze bez wyników.', 'No results yet.'))
        h = [r for r in hist if d in (r['z'], r['do'])]
        if h:
            t += f'<h2>{L("Ruchy kadrowe", "Transfers")}</h2>' + tabela(
                [L('Data', 'Date'), L('Kolarz', 'Rider'), L('Ruch', 'Move'), L('#Kontrakt', '#Contract'), L('Sposób', 'How')],
                [f'<tr><td class="mal">{E(r["data"])}</td><td>{link_k(r["kolarz"], 1)}</td>'
                 f'<td>{L("przyszedł", "joined") + ((L(" z ", " from ")) + link_d(r["z"], 1) if r["z"] else "") if r["do"] == d else L("odszedł", "left") + ((L(" do ", " to ")) + link_d(r["do"], 1) if r["do"] else "")}</td>'
                 f'<td class="n">{E(r["kontrakt"])}</td><td>{E(sposob(r["sposob"]))}</td></tr>' for r in reversed(h)])
        zapisz(f'druzyna/{ident(d)}.html', strona(d, t, 1))

    # ----- wyścigi -----
    for wid in kolejnosc:
        a = arch.get(wid)
        rows = wg.get(wid, [])
        t = f'<h1>{E(a["nazwa"] if a else wid)}</h1>'
        if a:
            t += karty([(L('Data', 'Date'), data_txt(a['data']) or '–'), (L('Kategoria', 'Category'), E(a['kat'])),
                        (L('Wskaźnik obsady', 'Field strength'), liczba(a['wo']) if a['wo'] else '–'), (L('Mnożnik obsady', 'Field multiplier'), liczba(a['mn'], 2))])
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
                     f'{f"<br><span class=mal>{E(uwagi(uw))}</span>" if uw else ""}</td><td class="n">{p}</td>'
                     f'<td class="n">{rr[0].get("startowe_druzyny", "")}</td></tr>')
        t += f'<h2>{L("Drużyny Peloton Dynasty", "Peloton Dynasty teams")}</h2>' + tabela(['#', L('Drużyna', 'Team'), L('#Punkty', '#Points'), L('#Startowe', '#Entry fee')], w,
                                                          pusty=L('Wyścig nie jest jeszcze rozliczony w grze.', 'This race is not scored in the game yet.'))
        if zera:
            t += f'<p class="mal">{L("Bez punktów", "No points")}: {zera} {L("drużyn (szczegóły na stronach drużyn).", "teams (details on the team pages).")}</p>'
        if a:
            top = sorted(a['pkt'].items(), key=lambda x: -x[1])[:30]
            w = []
            for s, p in top:
                if not p:
                    continue
                d = w_druzynie.get(s, ('',))[0]
                w.append(f'<tr><td>{link_k(s, 1)}</td><td class="ukryj">{E(a["kolarze"][s]["ekipa"]) if s in a["kolarze"] else ""}</td>'
                         f'<td class="n">{E(a["miejsca"].get(s, ""))}</td><td>{link_d(d, 1) if d else "<span class=mal>" + L("wolny", "free agent") + "</span>"}</td>'
                         f'<td class="n">{p}</td></tr>')
            t += f'<h2>{L("Najwięcej punktów wg skali gry", "Most points on the game scale")}</h2>' + tabela(
                [L('Kolarz', 'Rider'), L('~Ekipa (świat)', '~Real team'), L('#Miejsce', '#Place'), L('Drużyna PD', 'PD team'), L('#Punkty', '#Points')], w)
            NAZWY_TAB = {'Result': L('Wynik', 'Result'), 'Stage': L('Etap', 'Stage'), 'GC': L('Klasyfikacja generalna', 'General classification'), 'Points': L('Punktowa', 'Points'),
                         'KOM': L('Górska', 'Mountains'), 'Youth': L('Młodzieżowa', 'Youth'), 'Teams': L('Drużynowa', 'Teams')}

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
                return tabela(['#', L('Kolarz', 'Rider'), L('Drużyna PD', 'PD team'), L('~Ekipa (świat)', '~Real team'), '#' + (L('Czas', 'Time') if czasowa else L('Pkt', 'Pts')), L('#Pkt gry', '#Game pts')], wiersze)

            if not a['etapowy']:
                tab = next((x['tabele'].get('Result') for x in a['strony'] if x['tabele'].get('Result')), None) \
                    or next(iter(a['strony'][0]['tabele'].values()), [])
                t += f'<h2>{L("Wyniki", "Results")}</h2>' + wyniki_tabeli(tab)
            else:
                ost = a['strony'][-1]['tabele']
                t += f'<h2>{L("Klasyfikacje końcowe", "Final classifications")}</h2>'
                for k in ('GC', 'Points', 'KOM', 'Youth'):
                    if ost.get(k):
                        t += f'<h3>{NAZWY_TAB[k]}</h3>' + wyniki_tabeli(ost[k], k in ('GC', 'Youth'))
                t += f'<h2>{L("Etapy", "Stages")}</h2>'
                for x in a['strony']:
                    tab = x['tabele'].get('Stage') or x['tabele'].get('Result') or []
                    if not tab:
                        continue
                    nazwa_et = x['czesc'].replace('stage-', L('Etap ', 'Stage ')).replace('prologue', L('Prolog', 'Prologue')) or L('Etap', 'Stage')
                    t += f'<details class="etap"><summary>{E(nazwa_et)} · {L("wygrał", "won by")} {E(nazwa(tab[0]["slug"]))}</summary>{wyniki_tabeli(tab)}</details>'
        zapisz(f'wyscig/{wid}.html', strona(a['nazwa'] if a else wid, t, 1))

    w = []
    for wid in reversed(kolejnosc):
        rows = wg.get(wid, [])
        sumy = defaultdict(int)
        for r in rows:
            sumy[r['druzyna']] += int(float(r['punkty'] or 0))
        najl = max(sumy.items(), key=lambda x: x[1]) if sumy else None
        w.append(f'<tr><td class="mal">{data_txt(klucz_daty(wid)) if klucz_daty(wid)[0] else ""}</td><td>{link_w(wid, 0)}</td>'
                 f'<td>{link_d(najl[0], 0) + " – " + str(najl[1]) if najl else "<span class=mal>" + L("nierozliczony", "not scored") + "</span>"}</td></tr>')
    zapisz('wyniki.html', strona(L('Wyniki', 'Results'), f'<h1>{L("Wyniki", "Results")}</h1><p class="pod">{L("Od najnowszych.", "Newest first.")}</p>' +
                                 tabela([L('Data', 'Date'), L('Wyścig', 'Race'), L('Najlepsza drużyna', 'Best team')], w, pusty=L('Brak rozliczonych wyścigów.', 'No scored races yet.'))))

    # ----- kalendarz -----
    MIES = L(['', 'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'],
             ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])
    dzis = dt.date.today().isoformat()
    t, mies_akt = f'<h1>{L("Kalendarz", "Calendar")}</h1><p class="pod">{L("Sezon", "Season")} ' + E(sezon) + L('. Kliknij rozliczony wyścig, żeby zobaczyć pełne wyniki z drużynami Peloton Dynasty.', '. Click a scored race to see full results with Peloton Dynasty teams.') + '</p>', ''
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
            stan = f'<span class="s ok">{E(najl[0]) + " · " + str(najl[1]) + L(" pkt", " pts") if najl and najl[1] else L("rozliczony", "scored")}</span>'
            t += f'<a href="wyscig/{wid}.html"><span class="d">{daty}</span><span class="k">{E(r["kategoria"])}</span><b>{E(r["wyscig"])}</b>{stan}</a>'
        else:
            za = (dt.date.fromisoformat(d1) - dt.date.today()).days
            stan = '<span class="s">' + (L('czeka na wyniki', 'awaiting results') if d2 < dzis else L(f'za {za} dni', f'in {za} days') if d1 > dzis else L('trwa', 'in progress')) + '</span>'
            t += f'<div class="{"przyszly" if d1 > dzis else ""}"><span class="d">{daty}</span><span class="k">{E(r["kategoria"])}</span><b>{E(r["wyscig"])}</b>{stan}</div>'
    t += '</div>' if mies_akt else f'<p class="pusto">{L("Kalendarz jest pusty.", "The calendar is empty.")}</p>'
    zapisz('kalendarz.html', strona(L('Kalendarz', 'Calendar'), t))

    # ----- strona główna -----
    koszulki = policz_koszulki(wg, arch, ksiega, hist, sklady, sezon)
    wyscigi_sezonu = sum(1 for wid in wg if (gra.rok_wyscigu(wid) or (arch[wid]['data'][0] if wid in arch and arch[wid].get('data') else 0)) == int(sezon))
    info_d = {r['druzyna']: r for r in gra.czytaj('dane/druzyny_info.csv')}

    def ikona(d, rozm=50):
        if ident(d) in stroje:
            return f'<img src="{A(0)}stroje/{ident(d)}_ikona.svg" alt="" width="{rozm}" height="{rozm}">'
        c1 = info_d.get(d, {}).get('kolor1', '') or '#8892a6'
        c2 = info_d.get(d, {}).get('kolor2', '') or '#ffffff'
        c1, c2 = (x if re.fullmatch(r'#[0-9a-fA-F]{6}', x) else '#8892a6' for x in (c1, c2))
        return (f'<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 4 20 7 27 4 37 11 33 18 29 15 29 36 11 36 11 15 7 18 3 11Z" fill="{c1}" stroke="#111" stroke-width="1.5"/>'
                f'<path d="M11 19h18v5H11z" fill="{c2}"/></svg>')

    OPIS_K = {'zolta': (L('Żółta · lider', 'Yellow · leader'), lambda k: L(f'{liczba(k["wartosc"])} pkt w sezonie', f'{liczba(k["wartosc"])} pts this season')),
              'zielona': (L('Zielona · lider miesiąca', 'Green · leader of the month'), lambda k: L(f'+{liczba(k["wartosc"])} pkt · {MIES_PELNE[0][k["miesiac"]]}', f'+{liczba(k["wartosc"])} pts · {MIES_PELNE[1][k["miesiac"]]}')),
              'grochy': (L('Grochy · król koszulek', 'Polka dots · jersey king'), lambda k: L(f'{k["wartosc"]} koszulek w wyścigach: {k["gc"]} GC, {k["pkt"]} pkt, {k["gor"]} górskie', f'{k["wartosc"]} race jerseys: {k["gc"]} GC, {k["pkt"]} points, {k["gor"]} mountains')),
              'biala': (L('Biała · łowca okazji', 'White · bargain hunter'), lambda k: L(f'{liczba(k["wartosc"], 2)} pkt za każdy 1 C', f'{liczba(k["wartosc"], 2)} pts per 1 C spent'))}
    t = '<div class="koszulki">'
    for kl in ('zolta', 'zielona', 'grochy', 'biala'):
        k = koszulki.get(kl)
        tytul, opis = OPIS_K[kl]
        if k:
            t += (f'<a class="ksz {kl}" href="druzyna/{ident(k["druzyna"])}.html">{ikona(k["druzyna"])}<span class="t"><span class="e">{tytul}</span>'
                  f'<b>{E(k["druzyna"])}</b><span class="v">{E(opis(k))}</span></span></a>')
        else:
            t += (f'<div class="ksz {kl}">{ikona("")}<span class="t"><span class="e">{tytul}</span><b>—</b>'
                  f'<span class="v">{L("po pierwszych wynikach", "after the first results")}</span></span></div>')
    t += '</div><div class="glowna"><section>'
    t += f'<h1>{L("Klasyfikacja drużyn", "Team standings")}</h1><p class="pod">{L("Sezon", "Season")} {E(sezon)} · {L("po", "after")} {wyscigi_sezonu} {L("wyścigach", "races")}</p>'
    lider_pkt = pkt_druz.get(ranking[0], 0) if ranking else 0
    if ranking:
        t += '<div class="wieza">' + ''.join(
            f'<a href="druzyna/{ident(d)}.html"><span class="p">{i}</span>{ikona(d, 30)}<span class="n"><b>{E(d)}</b><span>{E(gracze[d].get("menadzer", ""))}</span></span>'
            f'<span class="pk">{liczba(pkt_druz.get(d, 0))}</span><span class="s">{L("lider", "leader") if i == 1 else "−" + liczba(lider_pkt - pkt_druz.get(d, 0))}</span></a>'
            for i, d in enumerate(ranking, 1)) + '</div>'
    else:
        t += f'<p class="pusto">{L("Brak drużyn.", "No teams yet.")}</p>'
    t += '</section><aside class="boczna">'
    dzis = dt.date.today().isoformat()
    nast = next((r for r in sorted(gra.czytaj('dane/kalendarz.csv'), key=lambda r: r['data_startu']) if r['data_startu'] >= dzis), None)
    if nast:
        za = (dt.date.fromisoformat(nast['data_startu']) - dt.date.today()).days
        kiedy = L('dziś', 'today') if za == 0 else L(f'za {za} dni', f'in {za} days') if za > 1 else L('jutro', 'tomorrow')
        t += (f'<div class="box ak"><p class="e">{L("Następny start", "Next start")} · {kiedy}</p><h3>{E(re.sub(r" 20\d\d$", "", nast["wyscig"]))}</h3>'
              f'<p class="mal">{E(nast["kategoria"])} · {data_txt(tuple(int(x) for x in nast["data_startu"].split("-")))} · {L("zgłoszenia do 12:00 w dniu startu", "entries close 12:00 (Polish time) on the start day")}</p></div>')
    ost = [wid for wid in reversed(kolejnosc) if wid in wg][:5]
    if ost:
        t += f'<div class="box"><p class="e" style="color:var(--szary)">{L("Ostatnie wyścigi", "Latest races")}</p><ul>'
        for wid in ost:
            sumy = defaultdict(int)
            for x in wg[wid]:
                sumy[x['druzyna']] += int(float(x['punkty'] or 0))
            najl = max(sumy.items(), key=lambda x: x[1]) if sumy else None
            t += (f'<li><a href="wyscig/{wid}.html"><b>{E(arch[wid]["nazwa"] if wid in arch else wid)}</b></a><br><span class="mal">'
                  + (f'{E(najl[0])} · {najl[1]} {L("pkt", "pts")}' if najl and najl[1] else L('bez punktów', 'no points')) + '</span></li>')
        t += '</ul></div>'
    t += f'<a class="belka" href="https://panel.pelotondynasty.workers.dev/jezyk?l={JEZ}&amp;r=/licytacje">{L("Licytacje na żywo", "Live auctions")} <span>▸</span></a></aside></div>'
    if JEZ == 'pl':  # pierwsza wizyta z nie-polskiej przeglądarki -> wersja angielska
        t += '<script>try{if(!localStorage.getItem("pd_jezyk")&&!/^pl/i.test(navigator.language||""))location.replace("en/")}catch(e){}</script>'
    zapisz('index.html', strona(L('Tabela', 'Standings'), t))

    # ----- palmares: osiągnięcia z zakończonych sezonów -----
    zakonczone = [rk for rk in gra.lata_z_punktami(ksiega) if rk < int(sezon)]
    hall = defaultdict(lambda: defaultdict(int))
    sezony_html = ''

    def nazwa_d(d):
        return link_d(d, 0) if d in gracze else E(d)
    for rk in reversed(zakonczone):
        ks = policz_koszulki(wg, arch, ksiega, hist, sklady, rk, biezacy=False)
        rnk, pk = ks['ranking'], ks['pkt']
        for i, d in enumerate(rnk[:3]):
            hall[d]['podium'] += 1
            if i == 0:
                hall[d]['tytul'] += 1
        for d in rnk:
            hall[d]['pkt'] += pk[d]
            hall[d]['sezony'] += 1
        for kl in ('zolta', 'grochy', 'biala'):
            if ks.get(kl):
                hall[ks[kl]['druzyna']][kl] += 1
        for _, d, _ in ks['miesiace']:
            hall[d]['zielona'] += 1
        wiersze = [f'<tr><td class="n">{i}.</td><td>{nazwa_d(d)}</td><td class="n">{liczba(pk[d])}</td></tr>' for i, d in enumerate(rnk[:3], 1)]
        kosz = []
        if ks.get('zolta'):
            kosz.append(f'<li><span class="pm zolta"></span>{L("Żółta (mistrz)", "Yellow (champion)")}: {nazwa_d(ks["zolta"]["druzyna"])}</li>')
        for m, d, v in ks['miesiace']:
            kosz.append(f'<li><span class="pm zielona"></span>{L("Zielona", "Green")} · {MIES_PELNE[0 if JEZ == "pl" else 1][m]}: {nazwa_d(d)} ({liczba(v)} {L("pkt", "pts")})</li>')
        if ks.get('grochy'):
            kosz.append(f'<li><span class="pm grochy"></span>{L("Grochy", "Polka dots")}: {nazwa_d(ks["grochy"]["druzyna"])} ({ks["grochy"]["wartosc"]})</li>')
        if ks.get('biala'):
            kosz.append(f'<li><span class="pm biala"></span>{L("Biała", "White")}: {nazwa_d(ks["biala"]["druzyna"])} ({liczba(ks["biala"]["wartosc"], 2)} {L("pkt za 1 C", "pts per 1 C")})</li>')
        sezony_html += (f'<section class="sez"><h2>{L("Sezon", "Season")} {rk}</h2>'
                        + tabela(['#', L('Drużyna', 'Team'), L('#Punkty', '#Points')], wiersze)
                        + '<ul class="pml">' + ''.join(kosz) + '</ul></section>')
    t = f'<h1>Palmares</h1><p class="pod">{L("Osiągnięcia drużyn ze wszystkich zakończonych sezonów. Każdy sezon liczy się od nowa – tu zostaje historia.", "Team achievements from all completed seasons. Every season starts from zero – the history stays here.")}</p>'
    if hall:
        kol = sorted(hall, key=lambda d: (-hall[d]['tytul'], -hall[d]['podium'], -hall[d]['zolta'] - hall[d]['grochy'] - hall[d]['biala'] - hall[d]['zielona'], -hall[d]['pkt'], d))
        t += f'<h2>{L("Tabela wszech czasów", "All-time table")}</h2>' + tabela(
            ['#', L('Drużyna', 'Team'), L('#Tytuły', '#Titles'), L('#Podia', '#Podiums'), L('#Zielone', '#Green'), L('#Grochy', '#Polka'), L('#Białe', '#White'), L('~#Sezony', '~#Seasons'), L('#Punkty', '#Points')],
            [f'<tr><td class="n">{i}.</td><td>{nazwa_d(d)}</td>' + ''.join(f'<td class="n{" ukryj" if x == "sezony" else ""}">{liczba(hall[d][x])}</td>' for x in ('tytul', 'podium', 'zielona', 'grochy', 'biala', 'sezony', 'pkt')) + '</tr>'
             for i, d in enumerate(kol, 1)]) + sezony_html
    else:
        t += f'<p class="pusto">{L("Pierwszy sezon jeszcze trwa. Po jego zakończeniu pojawią się tu mistrz, podium i zdobywcy koszulek.", "The first season is still running. When it ends, the champion, podium and jersey winners will appear here.")}</p>'
    zapisz('palmares.html', strona('Palmares', t))

    # ----- regulamin (dane/regulamin_pl.md, dane/regulamin_en.md) -----
    plik_reg = os.path.join(TU, 'dane', f'regulamin_{JEZ}.md')
    if os.path.exists(plik_reg):
        with open(plik_reg, encoding='utf-8') as f:
            tresc_reg, spis = md_na_html(f.read())
        t = ('<div class="regulamin"><aside class="spis" aria-label="' + L('Spis treści', 'Contents') + '"><b>' + L('Spis treści', 'Contents') + '</b>'
             + ''.join(f'<a href="#{k}">{E(n)}</a>' for k, n in spis) + '</aside><article>' + tresc_reg + '</article></div>')
        zapisz('regulamin.html', strona(L('Regulamin', 'Rules'), t))

    if JEZ != 'pl':
        print(f'English: {len(lista)} riders, {len(ranking)} teams.')
        return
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
    dane['zasady']['jezyk_discord'] = jezyk.jezyk()
    dane['koszulki'] = {kl: v for kl, v in koszulki.items() if kl in ('zolta', 'zielona', 'grochy', 'biala')}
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


def zbuduj():
    """Obie wersje językowe: najpierw polska (czyści folder strona), potem angielska w strona/en."""
    global JEZ, OUT
    for j in ('pl', 'en'):
        JEZ, OUT = j, (WYJ if j == 'pl' else os.path.join(WYJ, 'en'))
        main()


if __name__ == '__main__':
    os.chdir(TU)
    zbuduj()
