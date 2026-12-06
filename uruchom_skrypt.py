"""Uruchamia skrypt gry na GitHubie (zakładka Actions -> "Uruchom skrypt" -> Run workflow).

Polecenie wpisujesz tak samo jak na komputerze, bez słowa "python", np.:
  rozlicz.py tour-down-under-2027 --zapisz --wyslij
  przed_sezonem.py
  kalendarz.py --zapisz
Dozwolone są tylko skrypty gry z listy poniżej. Wynik skryptu pojawia się w podsumowaniu uruchomienia.
"""
import os, shlex, subprocess, sys

DOZWOLONE = {
    'baza_kolarzy.py', 'kalendarz.py', 'koniec_kariery.py', 'licytacje.py', 'lista_wolnych.py', 'oferty.py',
    'otworz.py', 'przed_sezonem.py', 'przedluzenia.py', 'reset_testow.py', 'rozlicz.py', 'rozlicz_wszystko.py', 'start_sezonu.py',
    'strona.py', 'tabela.py', 'transfery.py', 'wartosci.py',
}
TU = os.path.dirname(os.path.abspath(__file__))


def main():
    polecenie = os.environ.get('POLECENIE', '').strip()
    if polecenie.lower().startswith('python '):
        polecenie = polecenie[7:].strip()
    try:
        czesci = shlex.split(polecenie)
    except ValueError as e:
        raise SystemExit(f'Nie rozumiem polecenia: {e}')
    if not czesci or czesci[0] not in DOZWOLONE:
        raise SystemExit(f'Skrypt „{czesci[0] if czesci else ""}” nie jest na liście dozwolonych: '
                         + ', '.join(sorted(DOZWOLONE)))
    wynik = subprocess.run([sys.executable, os.path.join(TU, czesci[0])] + czesci[1:], cwd=TU,
                           capture_output=True, text=True, encoding='utf-8', errors='replace')
    tekst = (wynik.stdout or '') + (('\n' + wynik.stderr) if wynik.stderr else '')
    print(tekst)
    podsum = os.environ.get('GITHUB_STEP_SUMMARY')
    if podsum:
        with open(podsum, 'a', encoding='utf-8') as f:
            f.write(f'### {polecenie}\n\n```\n{tekst[-60000:]}\n```\n')
    sys.exit(wynik.returncode)


if __name__ == '__main__':
    main()
