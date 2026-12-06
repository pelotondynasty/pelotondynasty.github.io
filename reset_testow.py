"""Czyści stan gry po testach - przed startem prawdziwej gry.
Uruchamia go przycisk w panelu (Admin -> Czyszczenie testów) albo: python reset_testow.py --tak

Zostaje: drużyny (dane/gracze.csv, dane/druzyny_info.csv), baza kolarzy, kalendarz, ustawienia.
Znika: składy, księga (kasa), historia transferów, licytacje, priorytety, kary, wyniki, rozliczone wyścigi,
       wrzucone strony wyników, koperty ofert z panelu, odrzuceni kolarze spoza bazy.
Potem każda drużyna dostaje od nowa budżet startowy (start_sezonu.py).

Działa tylko przy  testy = tak  w config.ini [gra] i samo przestawia to na  testy = nie
(żeby po starcie gry nikt przypadkiem nie wyczyścił sezonu). Chcesz testować dalej -> wpisz z powrotem tak.
"""
import glob, os, re, shutil, subprocess, sys
import gra

TU = gra.TU


def wyczysc_csv(p):
    """Zostawia tylko pierwszą linię (nagłówek, razem z BOM)."""
    with open(p, 'rb') as f:
        naglowek = f.readline()
    with open(p, 'wb') as f:
        f.write(naglowek if naglowek.endswith(b'\n') else naglowek + b'\n')


def oproznij(folder):
    p = os.path.join(TU, folder)
    n = 0
    if os.path.isdir(p):
        for x in os.listdir(p):
            if x == '.gitkeep':
                continue
            q = os.path.join(p, x)
            shutil.rmtree(q) if os.path.isdir(q) else os.remove(q)
            n += 1
    os.makedirs(p, exist_ok=True)
    open(os.path.join(p, '.gitkeep'), 'a').close()
    return n


def main():
    if '--tak' not in sys.argv:
        raise SystemExit(__doc__ + '\nDopisz --tak, żeby naprawdę wyczyścić.')
    if gra.cfg().get('gra', 'testy', fallback='nie').strip().lower() not in ('tak', '1', 'true'):
        raise SystemExit('Tryb testowy jest wyłączony (config.ini [gra] testy = nie) - nic nie czyszczę.')

    for p in sorted(glob.glob(os.path.join(TU, 'stan', '*.csv'))):
        wyczysc_csv(p)
        print(f'stan/{os.path.basename(p)}: wyczyszczony')
    for p in glob.glob(os.path.join(TU, 'stan', '*')):
        if os.path.isdir(p):
            shutil.rmtree(p)
            print(f'stan/{os.path.basename(p)}/: usunięty')
    for f in ('wyniki', 'archiwum', 'strony'):
        print(f'{f}/: usunięto {oproznij(f)} plików/folderów')
    druzyny = os.path.join(TU, 'dane', 'druzyny.csv')
    if os.path.exists(druzyny):
        wyczysc_csv(druzyny)
        print('dane/druzyny.csv: składy wyczyszczone')
    odrz = os.path.join(TU, 'dane', 'kolarze_odrzuceni.csv')
    if os.path.exists(odrz):
        os.remove(odrz)
        print('dane/kolarze_odrzuceni.csv: usunięty')

    cfg = os.path.join(TU, 'config.ini')
    with open(cfg, encoding='utf-8-sig') as f:
        tekst = f.read()
    tekst = re.sub(r'(?m)^(\s*testy\s*=).*$', r'\1 nie', tekst)
    with open(cfg, 'w', encoding='utf-8') as f:
        f.write(tekst)
    print('config.ini: testy = nie')

    print('\nBudżety startowe:')
    subprocess.run([sys.executable, os.path.join(TU, 'start_sezonu.py')], check=True)
    print('\nGotowe. Drużyny zostały, stan gry jest czysty.')


if __name__ == '__main__':
    main()
