"""Punktacja wg regulaminu (szkic, liczby [K] do kalibracji).

Wejście: lista wyścigów z parsera strony kolarza PCS.
Wyjście: punkty kolarza za każdy wyścig (bez mnożnika obsady - zasada przejściowa 2027).
"""
import re

MONUMENTY = {'milano-sanremo', 'ronde-van-vlaanderen', 'paris-roubaix',
             'liege-bastogne-liege', 'il-lombardia'}
WIELKIE_TOURY = {'tour-de-france', 'giro-d-italia', 'vuelta-a-espana'}

# Skala x10: najmniejsza nagroda 1 pkt; 10. miejsce na etapie .2 = 10 pkt (pkt 8) [K]
# Krzywa miejsc 1-10 (% punktów za zwycięstwo); zwycięstwo = 6,5 x 10. miejsce.
KRZYWA = [(1, 100), (2, 73), (3, 57), (4, 46), (5, 38), (6, 32), (7, 27), (8, 22), (9, 18), (10, 15.4)]

# kategoria -> (jednodniówka, etap, głębokość wyniku/GC, głębokość etapu, głębokość koszulek)
KATEGORIE = {
    '1.UWT': (2400, None, 50, None, None), '2.UWT': (None, 430, 50, 25, 8),
    '1.Pro': (1300, None, 40, None, None), '2.Pro': (None, 280, 40, 20, 6),
    '1.1': (780, None, 30, None, None), '2.1': (None, 175, 30, 15, 5),
    '1.2': (260, None, 20, None, None), '2.2': (None, 65, 20, 10, 5),
    '1.Ncup': (520, None, 20, None, None), '2.Ncup': (None, 110, 20, 10, 5),
}
GT_ETAP, GT_GLEB_GC, GT_GLEB_ETAP, GT_GLEB_KOSZ = 650, 50, 30, 10
MONUMENT, MONUMENT_GLEB = 4350, 50
GC_STALA, GC_NA_ETAP = 2, 0.5  # zwycięstwo GC = etap x (GC_STALA + GC_NA_ETAP x liczba etapów)

# Mistrzostwa krajowe wg miejsca kraju w rankingu (średnia 10 najlepszych, bez mistrzostw):
# grupy po 5 krajów: 100, 90, ... 10; dalej 6-4-2. Na czas połowa. Głębokość: do 20. kraju 10, 21-40: 5, dalej 3.
RANKING_KRAJOW = []  # lista slugów krajów od najlepszego (dane/ranking_krajow.csv)


def mistrzostwa_krajowe(kraj, itt):
    """(punkty za miejsca 1..n) dla mistrzostw kraju."""
    try:
        i = RANKING_KRAJOW.index(kraj)
    except ValueError:
        i = 10 ** 6
    if i >= 50:
        pkt = [6, 4, 2]
    else:
        zw = 100 - 10 * (i // 5)
        gleb = 10 if i < 20 else 5 if i < 40 else 3
        pkt = [zw * procent(m, gleb, zw) for m in range(1, gleb + 1)]
    return [round(x / 2) if itt else round(x) for x in pkt]


def sezon_juniorski(k):
    """Kolarz kończący w danym sezonie najwyżej 18 lat był juniorem (UCI: junior = 17-18 lat).
    PCS oznacza wyścigi juniorów zwykłymi klasami (np. 2.1, 1.Ncup), więc odsiewamy po wieku."""
    try:
        return int(k['sezon']) - int(k['rocznik']) <= 18
    except (KeyError, TypeError, ValueError):
        return False


def procent(miejsce, glebokosc=50, zwyciestwo=100):
    """Ułamek punktów za zwycięstwo. Miejsca 1-10 z krzywej; od 11. do ostatniego punktowanego
    punkty maleją równo do 1 pkt (pkt 8.2)."""
    if miejsce < 1 or miejsce > glebokosc:
        return 0.0
    if miejsce <= 10:
        return dict(KRZYWA)[miejsce] / 100
    p10 = dict(KRZYWA)[10] / 100 * zwyciestwo
    if glebokosc <= 10:
        return 0.0
    pkt = p10 + (1 - p10) * (miejsce - 10) / (glebokosc - 10)
    return max(pkt, 1) / zwyciestwo


def pkt(zwyciestwo, miejsce, glebokosc):
    return round(zwyciestwo * procent(miejsce, glebokosc, zwyciestwo))


def miejsce(tekst):
    return int(tekst) if tekst.isdigit() else None


def bazowy_slug(slug):
    return re.sub(r'-\d{4}.*$', '', slug)


def kraj_mistrzostw(wyscig):
    """'nc-belgium-2026-result' -> 'belgium'."""
    m = re.match(r'nc-([a-z-]+?)-\d{4}', wyscig['slug'])
    if not m:
        return ''
    k = re.sub(r'-(itt|mu|me|mj|wu|we|crit)(-.*)?$', '', m.group(1))
    return {'switserland': 'switzerland', 'hongkong': 'hong-kong', 'trinidad': 'trinidad-and-tobago'}.get(k, k)


def _mistrzostwa(wyscig):
    """Lista punktów za miejsca 1..n dla WC/NC/CC albo None, jeśli wyścig nie punktuje (pkt 8.3)."""
    k, n = wyscig['kat'], wyscig['nazwa']
    itt = 'ITT' in n or 'Time Trial' in n
    me = ' ME ' in f' {n} ' or 'ME -' in n
    mu = 'MU' in n
    zw = None
    if k == 'WC':
        zw = ((2600, 30) if itt else (3900, 50)) if me else ((260, 20) if itt else (520, 20)) if mu else None
    elif k == 'NC':
        return mistrzostwa_krajowe(kraj_mistrzostw(wyscig), itt) if me else None
    elif k == 'CC':
        europa = 'europ' in n.lower()
        if me:
            zw = ((650, 30) if itt else (1300, 30)) if europa else ((215, 20) if itt else (430, 20))
        elif mu and europa:
            zw = (260, 20) if itt else (520, 20)
    if not zw:
        return None
    return [pkt(zw[0], m, zw[1]) for m in range(1, zw[1] + 1)]


def punkty_wyscigu(w):
    """Lista (opis, miejsce, punkty) dla jednego wyścigu."""
    k, b = w['kat'], bazowy_slug(w['slug'])
    wynik = []
    tabela = None  # jednodniówka: punkty za miejsca 1..n
    if k == '1.UWT' and b in MONUMENTY:
        tabela = [pkt(MONUMENT, m, MONUMENT_GLEB) for m in range(1, MONUMENT_GLEB + 1)]
    elif k in ('WC', 'NC', 'CC'):
        tabela = _mistrzostwa(w)
        if tabela is None:
            return []
    elif k in KATEGORIE and KATEGORIE[k][0]:
        zw, gl = KATEGORIE[k][0], KATEGORIE[k][2]
        tabela = [pkt(zw, m, gl) for m in range(1, gl + 1)]
    if tabela is not None:
        p = miejsce(w['wynik'])
        if p and p <= len(tabela):
            wynik.append(('wynik', p, tabela[p - 1]))
        return wynik
    if k not in KATEGORIE:
        return []  # np. 2.2U, 1.2U, juniorzy - poza kalendarzem gry
    etap, gleb_gc, gleb_etap, gleb_kosz = KATEGORIE[k][1], KATEGORIE[k][2], KATEGORIE[k][3], KATEGORIE[k][4]
    if b in WIELKIE_TOURY:
        etap, gleb_gc, gleb_etap, gleb_kosz = GT_ETAP, GT_GLEB_GC, GT_GLEB_ETAP, GT_GLEB_KOSZ
    gleb_ttt = max(5, gleb_etap // 2)
    etapy = [r for r in w['wiersze'] if re.search(r'-(stage-\d+[ab]?|prologue)$', r['slug'])]
    n = len(etapy)  # UWAGA: przy DNF to liczba etapów przejechanych, ale wtedy GC i tak nie punktuje
    gc_zw = etap * (GC_STALA + GC_NA_ETAP * n)
    for r in etapy:
        p = miejsce(r['wynik'])
        if p and r['ttt'] and p <= gleb_ttt:
            wynik.append((r['opis'][:30], p, max(1, round(0.25 * pkt(etap, p, gleb_ttt)))))
        elif p and not r['ttt'] and p <= gleb_etap:
            wynik.append((r['opis'][:30], p, pkt(etap, p, gleb_etap)))
        if r['gc'] == '1':
            wynik.append(('dzień lidera', 1, round(0.05 * etap)))
    for r in w['wiersze']:
        p = miejsce(r['wynik'])
        if not p:
            continue
        o = r['opis']
        if o.startswith('General'):
            if p <= gleb_gc:
                wynik.append(('GC', p, pkt(gc_zw, p, gleb_gc)))
        elif o.startswith(('Points', 'Mountains')) and p <= gleb_kosz:
            wynik.append((o.split()[0], p, max(1, pkt(0.2 * gc_zw, p, gleb_kosz))))
        elif o.startswith('Youth') and p == 1:
            wynik.append(('Youth', p, round(0.1 * gc_zw)))
    return wynik
