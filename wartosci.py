"""Liczy wartości kolarzy z zapisanych stron PCS.

Użycie:  dwuklik na uruchom.bat (czyta folder "kolarze" obok skryptu)
         albo: python wartosci.py FOLDER_ZE_STRONAMI
Czyta pliki .html/.htm (z zakładki "Zapisz kolarza" albo Ctrl+S) oraz .mht/.mhtml (zapis z telefonu).
Tworzy w bieżącym folderze:
  wartosci.csv  - jeden wiersz na kolarza, posortowane od najcenniejszego
  szczegoly.csv - punkty kolarza w każdym wyścigu
  problemy.txt  - pliki, których nie udało się odczytać, duplikaty, inny sezon
"""
import csv, email, html as H, os, re, sys
from collections import Counter
import punktacja
from punktacja import punkty_wyscigu, sezon_juniorski, kraj_mistrzostw

SEZON = '2026'


def wczytaj(sciezka):
    if sciezka.lower().endswith(('.mht', '.mhtml')):
        msg = email.message_from_bytes(open(sciezka, 'rb').read())
        for czesc in msg.walk():
            if czesc.get_content_type() == 'text/html':
                return czesc.get_payload(decode=True).decode(czesc.get_content_charset() or 'utf-8', 'replace')
        return ''
    return open(sciezka, encoding='utf-8', errors='replace').read()


def tekst(s):
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def parsuj(h):
    kan = re.search(r'procyclingstats\.com/rider/([a-z0-9-]+)', h)
    imie = re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S)
    i = h.find('Date of birth:')
    # rok tylko z samej daty urodzenia (strona bez daty nie może brać roku z dalszej części, np. z wyników)
    ur = re.match(r'Date of birth:\s*(?:\d{1,2}\w*\s+[A-Za-z]+\s+)?(\d{4})(?!\d)', re.sub(r'<[^>]+>', ' ', h[i:i + 300])) if i >= 0 else None
    tab = re.search(r'<table class="rdrResults">.*?</table>', h, re.S)
    if not (kan and tab):
        return None
    wyscigi, biezacy = [], None
    for klasa, wiersz in re.findall(r'<tr class="(\w+) ?">(.*?)</tr>', tab.group(0), re.S):
        td = re.findall(r'<td[^>]*>(.*?)</td>', wiersz, re.S)
        if len(td) < 5:
            continue
        link = re.search(r'href="(?:https?://www\.procyclingstats\.com/)?/?race/([^"]+)"', td[4])
        slug = link.group(1) if link else ''
        if klasa == 'main':
            kat = re.search(r'\(([^)]+)\)</a>', td[4])
            nazwa = re.search(r'<a [^>]*><span>(.*?)</span>', td[4])
            biezacy = {'nazwa': tekst(nazwa.group(1)) if nazwa else tekst(td[4]),
                       'kat': kat.group(1) if kat else '?', 'slug': slug,
                       'data': tekst(td[0]), 'wynik': tekst(td[1]), 'wiersze': []}
            wyscigi.append(biezacy)
        elif biezacy is not None:
            opis = tekst(re.sub(r'<span class="imob">.*?</span>', '', td[4]))
            biezacy['wiersze'].append({'wynik': tekst(td[1]), 'gc': tekst(td[2]), 'opis': opis,
                                       'slug': slug, 'ttt': 'TTT' in td[4]})
    lata = Counter(re.search(r'-(\d{4})', w['slug']).group(1) for w in wyscigi
                   if re.search(r'-(\d{4})', w['slug']))
    nar = re.search(r'Nationality:\s*(?:<[^>]+>\s*)*([A-Za-z][A-Za-z .\'-]+)', h)
    kraj = nar.group(1).strip().lower().replace(' ', '-') if nar else ''
    if not kraj:
        kraj = next((kraj_mistrzostw(w) for w in wyscigi if w['kat'] == 'NC' and kraj_mistrzostw(w)), '')
    return {'slug': kan.group(1), 'imie': tekst(imie.group(1)) if imie else kan.group(1), 'kraj': kraj,
            'rocznik': ur.group(1) if ur else '', 'sezon': lata.most_common(1)[0][0] if lata else '',
            'wyscigi': wyscigi}


def main(folder):
    kolarze, problemy, szczegoly = {}, [], []
    for root, _, pliki in os.walk(folder):
        for p in sorted(pliki):
            if not p.lower().endswith(('.html', '.htm', '.mht', '.mhtml')):
                continue
            sc = os.path.join(root, p)
            k = parsuj(wczytaj(sc))
            if not k:
                problemy.append(f'{p}: to nie jest strona kolarza z wynikami')
                continue
            szosa = {'1.UWT', '2.UWT', '1.Pro', '2.Pro', '1.1', '2.1', '1.2', '2.2', '1.2U', '2.2U', '1.Ncup', '2.Ncup',
                     'NC', 'WC', 'CC', 'Olympics'}
            if k['wyscigi'] and not any(w['kat'] in szosa for w in k['wyscigi']):
                problemy.append(f'{p}: same wyścigi spoza szosy (np. przełaj) - zapisz jeszcze raz z zakładką Road')
                continue
            if k['sezon'] and k['sezon'] != SEZON:
                problemy.append(f'{p}: sezon {k["sezon"]} zamiast {SEZON} - pominięty')
                continue
            if k['slug'] in kolarze:
                problemy.append(f'{p}: duplikat kolarza {k["slug"]} - użyto pierwszego pliku')
                continue
            kolarze[k['slug']] = k
    # narodowości uzupełnione ręcznie (dane/narodowosci.csv: pcs_slug;kolarz;kraj)
    recznie = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dane', 'narodowosci.csv')
    if os.path.exists(recznie):
        for r in csv.DictReader(open(recznie, encoding='utf-8-sig'), delimiter=';'):
            if r['pcs_slug'] in kolarze and r['kraj'].strip():
                kolarze[r['pcs_slug']]['kraj'] = r['kraj'].strip()
    # ranking krajów (pkt 8.4): średnia 10 najlepszych kolarzy kraju, z punktów bez mistrzostw
    po_kraju = {}
    for k in kolarze.values():
        bez = 0 if sezon_juniorski(k) else sum(x[2] for w in k['wyscigi'] if w['kat'] not in ('NC', 'CC', 'WC')
                                               for x in punkty_wyscigu(w))
        if k['kraj']:
            po_kraju.setdefault(k['kraj'], []).append(bez)
    ranking = sorted(((sum(sorted(v, reverse=True)[:10]) / 10, c) for c, v in po_kraju.items()), reverse=True)
    punktacja.RANKING_KRAJOW = [c for _, c in ranking]
    os.makedirs('dane', exist_ok=True)
    with open(os.path.join('dane', 'ranking_krajow.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['miejsce', 'kraj', 'srednia_10'])
        for i, (sr, c) in enumerate(ranking, 1):
            w.writerow([i, c, str(round(sr, 1)).replace('.', ',')])
    bez_kraju = [k['imie'] for k in kolarze.values() if not k['kraj']]
    if bez_kraju:
        problemy.append(f'Bez narodowości ({len(bez_kraju)}) - dopisz w dane/narodowosci.csv: ' + ', '.join(bez_kraju[:50]))
    for k in kolarze.values():
            p = k['slug']
            suma = 0
            if sezon_juniorski(k):
                problemy.append(f'{p}: {k["imie"]} (rocznik {k["rocznik"]}) w sezonie {k["sezon"]} był juniorem - wyniki juniorskie nie punktują, wartość 0')
            for w in ([] if sezon_juniorski(k) else k['wyscigi']):
                pkt = sum(x[2] for x in punkty_wyscigu(w))
                suma += pkt
                if pkt:
                    szczegoly.append([k['slug'], w['data'], w['kat'], w['nazwa'], round(pkt, 1)])
            k['punkty'] = round(suma, 1)
    lista = sorted(kolarze.values(), key=lambda k: -k['punkty'])
    with open('wartosci.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['miejsce', 'kolarz', 'pcs_slug', 'rocznik', 'wyscigow', 'punkty_2026', 'kraj'])
        for i, k in enumerate(lista, 1):
            w.writerow([i, k['imie'], k['slug'], k['rocznik'], len(k['wyscigi']),
                        str(k['punkty']).replace('.', ','), k['kraj']])
    with open('szczegoly.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f, delimiter=';')
        w.writerow(['pcs_slug', 'data', 'kategoria', 'wyscig', 'punkty'])
        for r in szczegoly:
            w.writerow(r[:4] + [str(r[4]).replace('.', ',')])
    with open('problemy.txt', 'w', encoding='utf-8') as f:
        f.write('\n'.join(problemy) or 'Brak problemów.')
    print(f'Kolarzy: {len(lista)}, problemów: {len(problemy)}')
    for k in lista[:10]:
        print(f'{k["punkty"]:>9}  {k["imie"]}')


if __name__ == '__main__':
    tu = os.path.dirname(os.path.abspath(__file__))
    os.chdir(tu)
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(tu, 'kolarze'))
