"""Licytacje z zegarem w wątkach forum #licytacje (pkt 4.4).

Gracz pisze w wątku kolarza samą kwotę (np. 480) albo "pas" (albo 0 - pas ostateczny). Uruchamiaj np. raz dziennie:
  python licytacje.py                stan wszystkich trwających licytacji (podgląd)
  ... --wyslij                       wpisuje aktualny stan do każdego wątku
  ... --zapisz                       zakończone licytacje: kolarz do składu, kasa w dół
  ... --offline PLIK --teraz "2027-01-06 21:00"    test z pliku (treść: slug: kwota)
Zasady: przebicie min. 5% i min. 5 C, prowadzącej oferty nie można wycofać, licytuje tylko ten,
kto złożył ofertę w kopercie, przebicie w ostatnich 24 h przedłuża licytację o dobę,
licytację kończy upływ czasu albo pas wszystkich poza prowadzącym. Edytowane wiadomości się nie liczą.
"""
import datetime as dt, math, re, sys
import gra


def stan(row, wiad, teraz, gracze_id, zobowiazania, kasa, pelne=()):
    cena = float(row['cena'])
    lider = row['prowadzi']
    uczest = [u for u in row['uczestnicy'].split(',') if u]
    pas = set()
    koniec = dt.datetime.fromisoformat(row['koniec'])
    uwagi = []
    proc, mini, debet = gra.liczba('przebicie_proc', 5), gra.liczba('przebicie_min', 10), gra.liczba('debet', 500)
    for m in sorted(wiad, key=lambda m: m['czas']):
        if m['bot']:
            continue
        d = gracze_id.get(m['autor'])
        czas = dt.datetime.fromisoformat(m['czas'])
        if czas > teraz:
            break
        if czas > koniec:
            uwagi.append(f'{d or m["nick"]}: po zakończeniu - pominięte')
            continue
        if not d or d not in uczest:
            uwagi.append(f'{d or m["nick"]}: nie bierze udziału w tej licytacji - pominięte')
            continue
        if m['edycja']:
            uwagi.append(f'{d}: wiadomość edytowana - pominięta')
            continue
        t = gra.bez_ogonkow(m['tresc']).strip()
        if t.startswith('pas') or re.fullmatch(r'0+\s*(c)?', t):  # pas albo 0 - ostateczny (pkt 4.4)
            if d == lider:
                uwagi.append(f'{d}: prowadzący nie może spasować')
            else:
                pas.add(d)
            continue
        liczba = re.search(r'\d+', t.replace(' ', ''))
        if not liczba:
            continue
        kw = int(liczba.group(0))
        if d in pas:
            uwagi.append(f'{d}: już spasował - oferta {kw} C pominięta')
            continue
        minimum = math.ceil(max(cena * (1 + proc / 100), cena + mini)) if lider else math.ceil(cena)
        if d == lider:
            uwagi.append(f'{d}: już prowadzi - oferta {kw} C pominięta')
            continue
        if kw < minimum:
            uwagi.append(f'{d}: {kw} C to za mało (minimum {minimum} C) - pominięte')
            continue
        if d in pelne:
            uwagi.append(f'{d}: pełny skład w trakcie sezonu - oferta {kw} C pominięta (pkt 3.4)')
            continue
        dostepne = kasa.get(d, 0) + debet - zobowiazania.get(d, 0)
        if kw > dostepne:
            uwagi.append(f'{d}: {kw} C przekracza budżet z debetem ({dostepne:.0f} C) - pominięte (pkt 4.5)')
            continue
        cena, lider = kw, d
        if koniec - czas < dt.timedelta(hours=24):
            koniec += dt.timedelta(hours=24)
    aktywni = [u for u in uczest if u != lider and u not in pas]
    zakonczona = bool(lider) and (teraz > koniec or not aktywni)
    return {'cena': cena, 'lider': lider, 'koniec': koniec, 'pas': pas, 'zakonczona': zakonczona, 'uwagi': uwagi}


def main(a):
    def opt(n, dom=None):
        return a[a.index(n) + 1] if n in a else dom
    c = gra.cfg()
    teraz = gra.czas_polski_utc(opt('--teraz')) if '--teraz' in a else dt.datetime.now(dt.timezone.utc)
    rows = gra.czytaj('stan/licytacje.csv')
    trwa = [r for r in rows if r['status'] == 'trwa']
    if not trwa:
        print('Brak trwających licytacji.')
        return
    gracze_id = {g['discord_id'].strip(): d for d, g in gra.gracze().items()}
    kasa = gra.kasa()
    oplata = gra.liczba('oplata_miejsce', 50)
    offline = gra.wczytaj_offline(opt('--offline')) if '--offline' in a else None
    pelne = set()
    if c.get('gra', 'okno', fallback='').strip():  # w trakcie sezonu limit składu jest twardy (pkt 3.4)
        lim = gra.liczba('limit_skladu', 30)
        pelne = {d for d, s in gra.sklady().items() if len(s) >= lim}
    # licytacje kończące się jednocześnie: kolejność według numeru PD (pkt 3.4)
    trwa.sort(key=lambda r: (r['koniec'], gra.pd(r['slug']) or 'PD99999'))
    # pierwsze przejście: kto ile ma zablokowane jako prowadzący w innych licytacjach
    wyniki, zob = {}, {}
    for przebieg in range(2):
        nowe_zob = {}
        for r in trwa:
            if offline is not None:
                wiad = [dict(m, tresc=m['tresc'].split(':', 1)[1]) for m in offline
                        if m['tresc'].split(':', 1)[0].strip() == r['slug']]
            else:
                wiad = gra.wiadomosci_kanalu(r['watek']) if r['watek'] else []
            # zobowiązania gracza bez tej licytacji
            inne = {d: v - (wyniki[r['slug']]['cena'] + oplata if r['slug'] in wyniki and wyniki[r['slug']]['lider'] == d else 0)
                    for d, v in zob.items()}
            wyniki[r['slug']] = stan(r, wiad, teraz, gracze_id, inne, kasa, pelne)
            w = wyniki[r['slug']]
            if w['lider']:
                nowe_zob[w['lider']] = nowe_zob.get(w['lider'], 0) + w['cena'] + oplata
        zob = nowe_zob
    from jezyk import T, data
    linie = [f'**{T("Licytacje - stan na", "Auctions - status at")} {data(teraz)}**']
    for r in trwa:
        w = wyniki[r['slug']]
        if w['zakonczona']:
            linie.append(f'- {r["kolarz"]}: **{T("ZAKOŃCZONA", "FINISHED")}** → {w["lider"]} {T("za", "for")} {w["cena"]:.0f} C')
        else:
            linie.append(f'- {r["kolarz"]}: {T("prowadzi", "leader")} {w["lider"] or T("nikt (remis)", "nobody (tie)")} {w["cena"]:.0f} C, '
                         f'{T("koniec", "ends")} {data(w["koniec"])}' + (f', {T("spasowali", "passed")}: {", ".join(sorted(w["pas"]))}' if w['pas'] else ''))
        if not w['lider'] and teraz > w['koniec']:
            linie.append(T('   - nikt nie przebił remisu - decyzja bossa (np. losowanie)', '   - nobody broke the tie - the boss decides (e.g. a draw)'))
        for u in w['uwagi']:
            linie.append(f'   - {u}')
    raport = '\n'.join(linie)
    print(raport)
    if '--wyslij' in a and offline is None:
        url = c.get('discord', 'webhook_licytacje')
        for r in trwa:
            w = wyniki[r['slug']]
            if r['watek']:
                gra.webhook(url, (f'**{T("Zakończona", "Finished")}:** {w["lider"]} {T("za", "for")} {w["cena"]:.0f} C' if w['zakonczona'] else
                                  f'{T("Stan: prowadzi", "Status: leader")} {w["lider"] or T("nikt", "nobody")} **{w["cena"]:.0f} C**, {T("koniec", "ends")} {data(w["koniec"])}'),
                            watek=r['watek'])
        gra.webhook(c.get('discord', 'webhook_wyniki'), raport)
        print('Wysłano na Discord.')
    if '--zapisz' in a:
        n = 0
        kolej = sorted(rows, key=lambda r: (wyniki[r['slug']]['koniec'].isoformat() if r['slug'] in wyniki else '',
                                            gra.pd(r['slug']) or 'PD99999'))
        for r in kolej:
            w = wyniki.get(r['slug'])
            if r['status'] == 'trwa' and w and w['zakonczona']:
                kasa = gra.kasa()
                if kasa.get(w['lider'], 0) + gra.liczba('debet', 500) < w['cena'] + oplata:
                    r.update(status='uniewazniona', prowadzi=w['lider'], cena=round(w['cena']))
                    print(f'{w["lider"]}: wygrana {r["slug"]} zeszłaby poniżej debetu - nieważna, kolarz wraca do wolnych (pkt 4.5)')
                    continue
                if pelne and len(gra.sklady().get(w['lider'], [])) >= gra.liczba('limit_skladu', 30):
                    r.update(status='uniewazniona', prowadzi=w['lider'], cena=round(w['cena']))
                    print(f'{w["lider"]}: pełny skład - nie może wygrać {r["slug"]}; decyzja bossa: kolejny licytujący (pkt 3.4)')
                    continue
                gra.dodaj_do_skladu(w['lider'], r['slug'], w['cena'], 'licytacja')
                gra.operacja(w['lider'], f'licytacja: {r["slug"]}', -(w['cena'] + oplata))
                r.update(status='zakonczona', prowadzi=w['lider'], cena=round(w['cena']))
                n += 1
        gra.zapisz('stan/licytacje.csv', rows, list(rows[0].keys()))
        print(f'Zapisano {n} zakończonych licytacji.')


if __name__ == '__main__':
    main(sys.argv[1:])
