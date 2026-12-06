"""Oferty w ciemno: koperty Timevault, rozstrzygnięcie, założenie licytacji (pkt 4.2-4.5, 14.2).

Użycie (koperty Timevault - domyślnie):
  1) python oferty.py --termin "2026-12-31 20:00"
     po terminie: czyta #koperty, sprawdza godzinę otwarcia każdej koperty i zapisuje
     koperty_do_otwarcia.txt (koperty) oraz koperty_otwarte.txt (szablon na odszyfrowane oferty).
     Każdą kopertę wklejasz na timevault.drand.love -> Decrypt, a wynik wklejasz pod nazwą drużyny
     w koperty_otwarte.txt.
  2) python oferty.py --termin "2026-12-31 20:00" --otwarte koperty_otwarte.txt     podgląd rozstrzygnięcia
  ... --zapisz        wpisuje wygrane do składów i kasy, zapisuje licytacje do stan/licytacje.csv
  ... --otworz        zakłada wątki licytacji na forum #licytacje (razem z --zapisz)
  ... --koniec "2027-01-05 20:00"   planowany koniec licytacji (domyślnie termin + 5 dni)
  ... --wyslij        publikuje wynik i wszystkie oferty na #wyniki
  ... --koperty PLIK   tryb testowy: wiadomości z #koperty z pliku zamiast Discorda
  ... --sejf --ujawnienia PLIK    stary tryb Sejfu (kod + ujawnienie), zapasowo
"""
import datetime as dt, difflib, math, os, re, sys
import gra


def dopasuj(fraza, wolni):
    nr = gra.numer_pd(fraza)
    if nr:  # numer PD rozstrzyga zawsze (pkt 2.4)
        slug = gra.po_pd().get(nr)
        if slug in wolni:
            return slug, None
        return None, (f'{nr} ({slug}) - nie ma go wśród dostępnych kolarzy' if slug else f'{nr} - nie ma takiego numeru w bazie')
    f = re.sub(r'[^a-z0-9]+', '-', gra.bez_ogonkow(fraza).lower()).strip('-')
    if f in wolni:
        return f, None
    tok = set(f.split('-'))
    # nazwisko z listy wolnych (np. "Pedro Portuondo Torres") albo identyfikator z adresu (np. "pedro-portuondo")
    nazwy = {k: set(re.sub(r'[^a-z0-9]+', '-', gra.bez_ogonkow(w.get('kolarz', '')).lower()).strip('-').split('-'))
             for k, w in wolni.items()}
    dokladne = [k for k in wolni if tok == nazwy[k]]
    if len(dokladne) == 1:
        return dokladne[0], None
    kand = [k for k in wolni if tok <= set(k.split('-')) or tok <= nazwy[k]]
    if len(kand) == 1:
        return kand[0], None
    if len(kand) > 1:
        return None, f'„{fraza}” pasuje do kilku kolarzy ({", ".join(f"{k} {gra.pd(k)}" for k in kand[:4])}) - oferta niejednoznaczna, nieważna (pkt 4.2)'
    podobne = difflib.get_close_matches(f, list(wolni), n=2, cutoff=0.85)
    if len(podobne) == 1:
        return podobne[0], None
    return None, f'nie rozpoznano „{fraza}” wśród wolnych zawodników'


def lista_wolnych():
    sezon = int(gra.liczba('sezon', 2027))
    zajeci = {k['slug'] for s in gra.sklady().values() for k in s}
    koniec = gra.koniec_kariery()
    wolni = {s: dict(w) for s, w in gra.wartosci().items()
             if s not in zajeci and not (s in koniec and koniec[s] < sezon) and (not w['rocznik'] or int(w['rocznik']) <= sezon - 18)}
    if gra.cfg().get('gra', 'okno', fallback='').strip():
        # okno w trakcie sezonu (pkt 4.7): większa z wartości i punktów sezonu przeliczonych na pełny rok
        pk = [r for r in gra.czytaj('stan/punkty_kolarzy.csv') if r['sezon'] == str(sezon)]
        rozliczone = len({r['wyscig'] for r in gra.czytaj('stan/ksiega.csv')} & set(gra.kalendarz()))
        wszystkie = len(gra.kalendarz())
        if rozliczone and wszystkie:
            suma = {}
            for r in pk:
                suma[r['kolarz']] = suma.get(r['kolarz'], 0) + float(r['punkty'])
            for s, w in wolni.items():
                w['wartosc'] = max(w['wartosc'], suma.get(s, 0) * wszystkie / rozliczone)
    return wolni


def koperty(wiad_k, wiad_u, termin, gracze_id, problemy):
    """druzyna -> lista linii ofert ze zweryfikowanej koperty."""
    kody = {}
    for m in sorted(wiad_k, key=lambda m: m['czas']):
        if m['bot']:
            continue
        d = gracze_id.get(m['autor'])
        kod = re.search(r'\b[0-9a-f]{64}\b', m['tresc'].lower())
        if not d or not kod:
            continue
        if dt.datetime.fromisoformat(m['czas']) > termin:
            problemy.append(f'{d}: kod koperty po terminie - nieważny.')
            continue
        if m['edycja']:
            problemy.append(f'{d}: wiadomość z kodem była edytowana - kod nieważny (pkt 14.2).')
            kody.pop(d, None)
            continue
        kody[d] = kod.group(0)  # liczy się ostatni kod przed terminem
    oferty = {}
    for m in sorted(wiad_u, key=lambda m: m['czas']):
        d = gracze_id.get(m['autor'])
        if m['bot'] or not d or d in oferty or d not in kody:
            continue
        if dt.datetime.fromisoformat(m['czas']) > termin + dt.timedelta(hours=24):
            problemy.append(f'{d}: ujawnienie po 24 h - oferty nieważne.')
            continue
        wynik = gra.sejf_sprawdz(kody[d], m['tresc'])
        if wynik:
            oferty[d] = wynik[1]
    for d in kody:
        if d not in oferty:
            problemy.append(f'{d}: brak ujawnienia pasującego do kodu - wszystkie oferty nieważne (pkt 14.2).')
    return oferty


# ---------- koperty Timevault (drand quicknet) ----------
QUICKNET = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971'
QUICKNET_START, QUICKNET_OKRES = 1692803367, 3


def czas_koperty(tekst):
    """Godzina otwarcia koperty Timevault (UTC) z jej nagłówka albo None."""
    import base64
    m = re.search(r'-----BEGIN AGE ENCRYPTED FILE-----(.*?)-----END AGE ENCRYPTED FILE-----', tekst, re.S)
    if not m:
        return None
    b = re.sub(r'\s+', '', m.group(1))
    try:
        naglowek = base64.b64decode(b[:400 - len(b[:400]) % 4]).decode('latin-1')
    except Exception:
        return None
    t = re.search(r'-> tlock (\d+) ([0-9a-f]+)', naglowek)
    if not t or not QUICKNET.startswith(t.group(2)[:16]):
        return None
    return dt.datetime.fromtimestamp(QUICKNET_START + (int(t.group(1)) - 1) * QUICKNET_OKRES, dt.timezone.utc)


def koperty_timevault(wiad_k, termin, gracze_id, problemy):
    """druzyna -> tekst koperty (ostatnia ważna przed terminem, pkt 14.2)."""
    kop = {}
    for m in sorted(wiad_k, key=lambda m: m['czas']):
        d = gracze_id.get(m['autor'])
        if m['bot'] or not d or 'BEGIN AGE ENCRYPTED FILE' not in m['tresc']:
            continue
        if dt.datetime.fromisoformat(m['czas']) > termin:
            problemy.append(f'{d}: koperta po terminie - nieważna.')
            continue
        if m['edycja']:
            problemy.append(f'{d}: koperta edytowana - nieważna (pkt 14.2).')
            kop.pop(d, None)
            continue
        cz = czas_koperty(m['tresc'])
        if not cz:
            problemy.append(f'{d}: nie rozpoznaję koperty Timevault - nieważna.')
            kop.pop(d, None)
            continue
        if not (termin <= cz <= termin + dt.timedelta(minutes=10)):
            problemy.append(f'{d}: koperta otwiera się {gra.po_polsku(cz)}, a termin to {gra.po_polsku(termin)} - nieważna (pkt 14.2).')
            kop.pop(d, None)
            continue
        kop[d] = m['tresc'].strip()
    return kop


def wczytaj_otwarte(plik, kop, problemy):
    """Plik z odszyfrowanymi ofertami: sekcje '## Drużyna', pod nimi linie 'kolarz kwota'."""
    linie, d = {}, None
    for l in open(plik, encoding='utf-8-sig'):
        l = l.strip()
        if l.startswith('## '):
            d = l[3:].strip()
            linie.setdefault(d, [])
        elif d and l and not l.startswith('#') and not l.startswith('('):
            linie[d].append(l)
    wynik = {}
    for d in kop:
        if linie.get(d):
            wynik[d] = linie[d]
        else:
            problemy.append(f'{d}: brak odszyfrowanej treści koperty w {plik} - wpisz ją albo oferty są nieważne.')
    for d in linie:
        if d not in kop and linie[d]:
            problemy.append(f'{d}: oferty w {plik}, ale brak ważnej koperty na #koperty - pominięte.')
    return wynik


def main(a):
    def opt(n, dom=None):
        return a[a.index(n) + 1] if n in a else dom
    if '--termin' not in a:
        print(__doc__)
        return
    termin = gra.czas_polski_utc(opt('--termin'))
    koniec = gra.czas_polski_utc(opt('--koniec')) if '--koniec' in a else termin + dt.timedelta(days=5)
    c = gra.cfg()
    gr = gra.gracze()
    gracze_id = {g['discord_id'].strip(): d for d, g in gr.items()}
    problemy = []
    if '--koperty' in a:
        wk = gra.wczytaj_offline(opt('--koperty'))
        wu = gra.wczytaj_offline(opt('--ujawnienia')) if '--ujawnienia' in a else []
    else:
        wk = gra.wiadomosci_kanalu(c.get('discord', 'kanal_koperty'))
        wu = gra.wiadomosci_kanalu(c.get('discord', 'kanal_ujawnienia')) if '--sejf' in a else []
    if '--sejf' in a:
        linie = koperty(wk, wu, termin, gracze_id, problemy)
    else:
        kop = koperty_timevault(wk, termin, gracze_id, problemy)
        if '--otwarte' not in a:
            with open(os.path.join(gra.TU, 'koperty_do_otwarcia.txt'), 'w', encoding='utf-8') as f:
                for d, t in kop.items():
                    f.write(f'## {d}\n{t}\n\n')
            if not os.path.exists(os.path.join(gra.TU, 'koperty_otwarte.txt')):
                with open(os.path.join(gra.TU, 'koperty_otwarte.txt'), 'w', encoding='utf-8') as f:
                    for d in kop:
                        f.write(f'## {d}\n(wklej tu odszyfrowane oferty)\n\n')
            print(f'Ważnych kopert: {len(kop)}: ' + ', '.join(kop))
            if problemy:
                print('\nPROBLEMY:\n- ' + '\n- '.join(problemy))
            print('\nZapisano koperty_do_otwarcia.txt i koperty_otwarte.txt. Otwórz każdą kopertę na timevault.drand.love,'
                  '\nwklej oferty pod nazwą drużyny w koperty_otwarte.txt i uruchom ponownie z --otwarte koperty_otwarte.txt')
            return
        linie = wczytaj_otwarte(opt('--otwarte'), kop, problemy)
    wolni = lista_wolnych()
    baza = gra.baza()
    nowi_w_bazie = {}  # kolarze spoza bazy z ofert (pkt 5.1)
    odrzuceni = {r['pcs_slug']: r.get('powod', '') for r in gra.czytaj('dane/kolarze_odrzuceni.csv')}
    sezon = int(gra.liczba('sezon', 2027))
    zmiany = {}
    for r in gra.czytaj('stan/transfery.csv'):
        if r['sezon'] == str(sezon):
            zmiany[r['kolarz']] = zmiany.get(r['kolarz'], 0) + 1
    sk, kasa = gra.sklady(), gra.kasa()
    limit = int(gra.liczba('limit_skladu', 30))
    ponad = int(gra.liczba('ofert_ponad_wolne', 10))
    sezon = int(gra.liczba('sezon', 2027))
    w_sezonie = bool(c.get('gra', 'okno', fallback='').strip())  # okno w trakcie sezonu: limit składu twardy (pkt 3.4)
    # --- oferty ---
    oferty = {}  # slug -> [(kwota, druzyna)]
    wszystkie = []
    for d, ls in linie.items():
        moje = {}
        for l in ls:
            m = re.match(r'^(.*?)[\s:;=-]+(\d+)\s*(c|C)?$', l.strip())
            if not m:
                problemy.append(f'{d}: nie rozumiem linii „{l}” (wzór: kolarz kwota)')
                continue
            fraza = m.group(1).strip()
            if fraza in odrzuceni:
                problemy.append(f'{d}: {fraza} - zgłoszenie kolarza spoza bazy odrzucone przez bossa ({odrzuceni[fraza]}) - oferta nieważna')
                continue
            if fraza in gra.koniec_kariery():
                problemy.append(f'{d}: {fraza} zakończył karierę - oferta nieważna (pkt 2.7)')
                continue
            if re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)+', fraza) and fraza not in baza:
                # identyfikator z adresu profilu kolarza spoza bazy -> wartość 1 (pkt 5.1)
                nazwa = ' '.join(x.capitalize() for x in fraza.split('-') if not x.isdigit())
                wolni.setdefault(fraza, {'kolarz': nazwa + ' (spoza bazy)', 'rocznik': '', 'wartosc': 1.0})
                nowi_w_bazie[fraza] = {'pcs_slug': fraza, 'kolarz': nazwa}
                slug, blad = fraza, None
            else:
                slug, blad = dopasuj(fraza, wolni)
            if slug and w_sezonie and zmiany.get(slug, 0) >= 2:
                slug, blad = None, f'{slug} zmienił już drużynę 2 razy w tym sezonie - oferta nieważna (pkt 11.3)'
            if not slug:
                problemy.append(f'{d}: {blad}')
                continue
            if slug in gra.zwolnieni_w_sezonie(d, sezon):
                problemy.append(f'{d}: {slug} został przez tę drużynę zwolniony w tym sezonie - oferta nieważna (pkt 11.3)')
                continue
            kw = int(m.group(2))
            cena = gra.cena_wywolawcza(wolni[slug]['wartosc'])
            if kw < cena:
                problemy.append(f'{d}: oferta na {slug} ({kw} C) niższa niż cena wywoławcza {cena} C - nieważna')
                continue
            moje[slug] = max(kw, moje.get(slug, 0))
        dozw = max(0, limit - len(sk.get(d, []))) + ponad
        if len(moje) > dozw:
            problemy.append(f'{d}: {len(moje)} ofert, dozwolone {dozw} - liczą się {dozw} najwyższe')
            moje = dict(sorted(moje.items(), key=lambda x: -x[1])[:dozw])
        for slug, kw in moje.items():
            oferty.setdefault(slug, []).append((kw, d))
            wszystkie.append((wolni[slug]['kolarz'], slug, d, kw))
    # --- rozstrzygnięcie (od najwyższych ofert) ---
    prog = gra.liczba('prog_przewagi', 100)
    debet = gra.liczba('debet', 500)
    oplata = gra.liczba('oplata_miejsce', 50)
    wydane = {d: 0 for d in gr}
    miejsca = {d: max(0, limit - len(sk.get(d, []))) for d in gr}
    wygrane, licytacje = [], []
    kolejka = sorted(oferty.items(), key=lambda x: -max(o[0] for o in x[1]))
    for slug, of in kolejka:
        of = sorted(of, key=lambda o: -o[0])
        while of:
            A, d = of[0]
            if kasa.get(d, 0) + debet - wydane[d] - A - oplata < 0:
                problemy.append(f'{d}: oferta na {slug} ({A} C) zeszłaby poniżej debetu - nieważna (pkt 4.5)')
                of = of[1:]
                continue
            B = of[1][0] if len(of) > 1 else 0
            C = of[2][0] if len(of) > 2 else 0
            przewaga = len(of) == 1 or ((A > B + C if len(of) > 2 else A > 2 * B) and A - B >= prog)
            if not przewaga:
                remis = [o for o in of if o[0] == A]
                if len(remis) == 1:
                    wydane[d] += A + oplata  # prowadzący w licytacji ma te pieniądze zablokowane
                licytacje.append({'slug': slug, 'kolarz': wolni[slug]['kolarz'], 'cena': A,
                                  'prowadzi': remis[0][1] if len(remis) == 1 else '',
                                  'uczestnicy': ','.join(o[1] for o in of)})
                break
            if w_sezonie and miejsca[d] <= 0:
                problemy.append(f'{d}: brak miejsca w składzie - oferta na {slug} pominięta, rozstrzyga reszta ofert')
                of = of[1:]
                continue
            wydane[d] += A + oplata
            miejsca[d] -= 1
            wygrane.append({'slug': slug, 'kolarz': wolni[slug]['kolarz'], 'druzyna': d, 'cena': A,
                            'tryb': 'jedyna oferta' if len(of) == 1 else 'zasada przewagi'})
            break
    for d in gr:
        if not w_sezonie and len(sk.get(d, [])) + sum(w['druzyna'] == d for w in wygrane) > limit:
            problemy.append(f'{d}: skład ponad limit {limit} - nadwyżkę trzeba zwolnić przed pierwszym wyścigiem (pkt 3.4)')
    # --- raport ---
    from jezyk import T, data
    TRYB = {'jedyna oferta': T('jedyna oferta', 'only offer'), 'zasada przewagi': T('zasada przewagi', 'clear-lead rule')}
    r = [f'**{T("Oferty w ciemno - rozstrzygnięcie", "Sealed bids - results")}** ({T("termin", "deadline")} {data(termin)})', '', f'**{T("Kupieni od razu", "Signed outright")}:**']
    for w in sorted(wygrane, key=lambda w: -w['cena']):
        r.append(f'- {w["kolarz"]} → {w["druzyna"]} {T("za", "for")} {w["cena"]} C ({TRYB.get(w["tryb"], w["tryb"])})')
    r += ['', f'**{T("Do licytacji", "To auction")}** ({T("koniec", "ends")} {data(koniec)}, {T("przebicie w ostatnich 24 h przedłuża o dobę", "a raise in the last 24 h extends it by a day")}, '
              f'{T("licytacja w panelu", "bid in the panel")}: {c.get("panel", "url", fallback="https://panel.pelotondynasty.workers.dev")}/licytacje):']
    for l in licytacje:
        r.append(f'- {l["kolarz"]}: start {l["cena"]} C, {T("prowadzi", "leader")} {l["prowadzi"] or T("remis - pierwszy, kto przebije", "tie - first to raise leads")}, '
                 f'{T("licytują", "bidders")}: {l["uczestnicy"].replace(",", ", ")}')
    r += ['', f'**{T("Wszystkie oferty", "All offers")}:**']
    for kolarz, slug, d, kw in sorted(wszystkie, key=lambda x: (x[0], -x[3])):
        r.append(f'- {kolarz}: {d} {kw} C')
    raport = '\n'.join(r)
    print(raport)
    if problemy:
        print('\nPROBLEMY DO SPRAWDZENIA:\n- ' + '\n- '.join(problemy))
    if '--zapisz' in a:
        if any(row['wyscig'].startswith('oferty ' + opt('--termin')) for row in gra.czytaj('stan/ksiega.csv')):
            print('\nUWAGA: ta runda ofert jest już zapisana.')
            return
        if nowi_w_bazie:
            dodani = gra.dodaj_do_bazy(list(nowi_w_bazie.values()))
            for d in dodani:
                print(f'Nowy kolarz w bazie: {d["pd"]} {d["kolarz"]} ({d["pcs_slug"]}) - sprawdź jego rocznik (pkt 2.2) i popraw nazwę w dane/baza_kolarzy.csv.')
        for w in wygrane:
            gra.dodaj_do_skladu(w['druzyna'], w['slug'], w['cena'], 'oferta w ciemno')
            gra.operacja(w['druzyna'], f'oferty {opt("--termin")}: {w["slug"]}', -(w['cena'] + oplata))
        gra.dopisz('stan/licytacje.csv', [{**l, 'koniec': koniec.isoformat(), 'watek': '', 'status': 'trwa',
                                           'start': termin.isoformat()} for l in licytacje],
                   ['slug', 'kolarz', 'cena', 'prowadzi', 'uczestnicy', 'koniec', 'watek', 'status', 'start'])
        print(f'\nZapisano: {len(wygrane)} zakupów, {len(licytacje)} licytacji.')
        if '--otworz' in a:
            url = c.get('discord', 'webhook_licytacje')
            rows = gra.czytaj('stan/licytacje.csv')
            for row in rows:
                if row['status'] == 'trwa' and not row['watek']:
                    tresc = (f'**{T("Licytacja", "Auction")}: {row["kolarz"]}**\nStart: **{row["cena"]} C**, {T("prowadzi", "leader")}: '
                             f'{row["prowadzi"] or T("remis", "tie")}\n{T("Licytują", "Bidders")}: {row["uczestnicy"].replace(",", ", ")}\n'
                             f'{T("Koniec", "Ends")}: {data(dt.datetime.fromisoformat(row["koniec"]))} ({T("przebicie w ostatnich 24 h = +1 doba", "a raise in the last 24 h = +1 day")})\n\n'
                             + T(f'Pisz samą kwotę, np. `{math.ceil(max(float(row["cena"]) * 1.05, float(row["cena"]) + 5))}`, albo `pas`. Nie edytuj wiadomości.',
                                 f'Post just the amount, e.g. `{math.ceil(max(float(row["cena"]) * 1.05, float(row["cena"]) + 5))}`, or `pass`. Do not edit messages.'))
                    row['watek'] = gra.webhook(url, tresc, tytul=f'{row["kolarz"]} | start {row["cena"]} C')
            gra.zapisz('stan/licytacje.csv', rows, list(rows[0].keys()))
            print('Założono wątki licytacji.')
    if '--wyslij' in a:
        gra.webhook(c.get('discord', 'webhook_wyniki'), raport)
        print('Wysłano na Discord.')


if __name__ == '__main__':
    main(sys.argv[1:])
