// Licytacje w panelu (pkt 4.4). Stan startowy z dane.json (licytacje.py / oferty.py), przebicia w bazie D1.
// Zasady liczone tak samo jak w licytacje.py (funkcja stan): przebicie min. X% i min. Y C, pas jest ostateczny,
// prowadzący nie może spasować ani przebić sam siebie, przebicie w ostatnich 24 h przedłuża o dobę,
// limit: kasa + debet - kwoty, na których gracz prowadzi w innych licytacjach (z opłatą za miejsce).
// Ostateczny zapis (kolarz do składu, kasa) robi licytacje.py w automacie "Synchronizuj panel".

const H24 = 24 * 3600 * 1000;

export function minimum(cena, lider, z) {
  return lider ? Math.ceil(Math.max(cena * (1 + z.przebicie_proc / 100), cena + z.przebicie_min)) : Math.ceil(cena);
}

// stan jednej licytacji; zob = zobowiązania graczy w INNYCH licytacjach
function stan(l, przebicia, teraz, zob, dane) {
  const z = dane.zasady;
  let cena = l.cena, lider = l.prowadzi || '';
  let koniec = new Date(l.koniec).getTime();
  const pas = new Set(), historia = [];
  for (const p of przebicia) {
    const t = new Date(p.czas).getTime();
    if (t > teraz) break;
    if (t > koniec || !l.uczestnicy.includes(p.druzyna)) continue;
    if (p.tresc === 'pas') { if (p.druzyna !== lider) { pas.add(p.druzyna); historia.push({ druzyna: p.druzyna, pas: true, czas: p.czas }); } continue; }
    const kw = Number(p.tresc);
    if (pas.has(p.druzyna) || p.druzyna === lider || kw < minimum(cena, lider, z)) continue;
    const kasa = dane.druzyny[p.druzyna]?.kasa ?? 0;
    if (kw > kasa + z.debet - (zob[p.druzyna] || 0)) continue;
    cena = kw; lider = p.druzyna;
    historia.push({ druzyna: p.druzyna, kwota: kw, czas: p.czas });
    if (koniec - t < H24) koniec += H24;
  }
  const aktywni = l.uczestnicy.filter((u) => u !== lider && !pas.has(u));
  return { cena, lider, koniec, pas: [...pas], historia, zakonczona: !!lider && (teraz > koniec || !aktywni.length), remis: !lider && teraz > koniec };
}

// stan wszystkich licytacji (dwa przebiegi, jak w licytacje.py) -> {klucz: stan}, zobowiązania
export function stanWszystkich(dane, przebiciaWszystkie, teraz = Date.now()) {
  const op = dane.zasady.oplata_miejsce;
  const lic = [...(dane.licytacje || [])].sort((a, b) => a.koniec.localeCompare(b.koniec) || String(a.pd || 'PD99999').localeCompare(String(b.pd || 'PD99999')));
  const po = {};
  for (const p of przebiciaWszystkie) (po[p.klucz] ||= []).push(p);
  for (const k in po) po[k].sort((a, b) => a.czas.localeCompare(b.czas) || a.id - b.id);
  let wyn = {}, zob = {};
  for (let przebieg = 0; przebieg < 2; przebieg++) {
    const nowe = {};
    for (const l of lic) {
      const inne = { ...zob };
      const w0 = wyn[l.klucz];
      if (w0 && w0.lider) inne[w0.lider] = (inne[w0.lider] || 0) - (w0.cena + op);
      wyn[l.klucz] = stan(l, po[l.klucz] || [], teraz, inne, dane);
      const w = wyn[l.klucz];
      if (w.lider) nowe[w.lider] = (nowe[w.lider] || 0) + w.cena + op;
    }
    zob = nowe;
  }
  return { wyn, zob, lic };
}

// sprawdzenie nowego przebicia przed zapisem; zwraca błąd albo null
export function sprawdz(dane, przebicia, klucz, druzyna, akcja, kwota, teraz = Date.now()) {
  const { wyn, zob, lic } = stanWszystkich(dane, przebicia, teraz);
  const l = lic.find((x) => x.klucz === klucz);
  if (!l) return 'Ta licytacja już się nie toczy.';
  const w = wyn[klucz];
  if (!l.uczestnicy.includes(druzyna)) return 'Licytują tylko drużyny, które złożyły ofertę w kopercie (pkt 4.4).';
  if (w.zakonczona || teraz > w.koniec) return 'Licytacja jest już zakończona.';
  if (w.pas.includes(druzyna)) return 'Spasowałeś – pas jest ostateczny.';
  if (akcja === 'pas') return w.lider === druzyna ? 'Prowadzący nie może spasować.' : null;
  if (w.lider === druzyna) return 'Już prowadzisz.';
  if (dane.zasady.okno_w_sezonie && (dane.druzyny[druzyna]?.sklad?.length || 0) >= dane.zasady.limit_skladu) return 'Pełny skład w trakcie sezonu (pkt 3.4).';
  const min = minimum(w.cena, w.lider, dane.zasady);
  if (!(kwota >= min)) return `Minimum to ${min} C.`;
  const mojeInne = (zob[druzyna] || 0) - (w.lider === druzyna ? w.cena + dane.zasady.oplata_miejsce : 0);
  const dost = (dane.druzyny[druzyna]?.kasa ?? 0) + dane.zasady.debet - mojeInne;
  if (kwota > dost) return `Przekracza Twój budżet z debetem (${Math.floor(dost)} C, po odjęciu licytacji, które prowadzisz) – pkt 4.5.`;
  return null;
}

export function stronaLicytacji() {
  return `
<section class="powitanie">${'<!--profil-->'}<p class="nadtytul">Licytacje</p><h1>Licytacje</h1></section>
<div id="lic-stan" class="komunikat info" hidden></div>
<h2>Twoje licytacje</h2><div id="moje" class="licytacje"><p class="pusto">Ładuję…</p></div>
<h2>Pozostałe</h2><div id="inne" class="licytacje"></div>
<p class="mal">Przebicie: min. 5% i min. 10 C. Pas jest ostateczny. Przebicie w ostatnich 24 h przedłuża licytację o dobę. Licytację kończy czas albo pas wszystkich poza prowadzącym.
Zakończone licytacje automat zapisuje do składów co 30 minut.</p>
<script type="module">${KLIENT}</script>`;
}

const KLIENT = String.raw`
const $ = (id) => document.getElementById(id);
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x) => Math.round(x).toLocaleString('pl-PL').replace(/ /g, ' ');
let D = null, edytuje = false;
function czas(ms) {
  if (ms <= 0) return 'koniec';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + (d ? '' : ':' + String(s).padStart(2, '0'));
}
function karta(l) {
  const w = l.stan, ja = D.druzyna, moja = l.uczestnicy.includes(ja);
  const prow = w.lider === ja, spas = w.pas.includes(ja), konczy = w.koniec - Date.now();
  const status = w.zakonczona ? '<span class="status przyjeta">zakończona – ' + E(w.lider) + '</span>' : w.remis ? '<span class="status odrzucona">remis – decyzja bossa</span>'
    : '<span class="zegar" data-k="' + w.koniec + '">' + czas(konczy) + '</span>';
  const ucz = l.uczestnicy.map((u) => '<span class="ucz' + (u === w.lider ? ' lider' : '') + (w.pas.includes(u) ? ' pas' : '') + (u === ja ? ' ja' : '') + '">' + E(u) + '</span>').join('');
  const hist = w.historia.slice(-6).reverse().map((h) => '<li><span>' + E(h.druzyna) + '</span><b>' + (h.pas ? 'pas' : fmt(h.kwota) + ' C') + '</b><time>' +
    new Date(h.czas).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</time></li>').join('');
  let akcja = '';
  if (moja && !w.zakonczona && !w.remis && konczy > 0) {
    if (prow) akcja = '<div class="lic-akcja prowadzisz">Prowadzisz – czekaj na ruch rywali.</div>';
    else if (spas) akcja = '<div class="lic-akcja mal">Spasowałeś.</div>';
    else akcja = '<form class="lic-akcja" data-k="' + E(l.klucz) + '"><input class="kwota" name="kwota" inputmode="numeric" value="' + l.min + '"><button class="przycisk maly" name="a" value="podbij">Podbij</button>' +
      '<button class="przycisk maly drugi" name="a" value="pas" type="button">Pas</button></form>';
  }
  return '<article class="lic' + (prow ? ' prow' : '') + (moja && !prow && !spas && !w.zakonczona ? ' przebity' : '') + '"><header><span class="mono">' + E(l.pd || '') + '</span>' +
    (l.kraj ? '<img class="fl" src="' + D.strona + '/flagi/' + l.kraj + '.svg" alt="">' : '') + '<strong>' + E(l.kolarz) + '</strong>' + status + '</header>' +
    '<div class="lic-cena"><div><span>Cena</span><b>' + fmt(w.cena) + ' C</b></div><div><span>Prowadzi</span><b>' + E(w.lider || '— nikt —') + '</b></div><div><span>Wartość</span><b>' + fmt(l.wartosc) + '</b></div></div>' +
    '<div class="uczestnicy">' + ucz + '</div>' + (hist ? '<ol class="historia">' + hist + '</ol>' : '') + akcja + '</article>';
}
async function laduj() {
  if (edytuje) return;
  const r = await fetch('/api/licytacje'); D = await r.json();
  if (D.blad) { $('moje').innerHTML = '<p class="pusto">' + E(D.blad) + '</p>'; return; }
  const moje = D.licytacje.filter((l) => l.uczestnicy.includes(D.druzyna)), inne = D.licytacje.filter((l) => !l.uczestnicy.includes(D.druzyna));
  $('moje').innerHTML = moje.map(karta).join('') || '<p class="pusto">Nie bierzesz udziału w żadnej licytacji.</p>';
  $('inne').innerHTML = inne.map(karta).join('') || '<p class="pusto">Brak innych licytacji.</p>';
}
function info(t, typ) { const el = $('lic-stan'); el.hidden = false; el.className = 'komunikat ' + typ; el.textContent = t; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 6000); }
async function wyslij(klucz, akcja, kwota) {
  const r = await fetch('/api/licytacje', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ klucz, akcja, kwota }) });
  const j = await r.json();
  if (!r.ok) info(j.blad || 'Błąd', 'blad'); else info(akcja === 'pas' ? 'Spasowałeś.' : 'Przebito – prowadzisz z ' + fmt(kwota) + ' C.', 'ok');
  edytuje = false; laduj();
}
document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('kwota')) edytuje = true; });
document.addEventListener('focusout', (e) => { if (e.target.classList?.contains('kwota')) setTimeout(() => { if (!document.activeElement?.classList?.contains('kwota')) edytuje = false; }, 300); });
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form.lic-akcja'); if (!f) return; e.preventDefault();
  const kw = Math.floor(Number(f.kwota.value.replace(/\s/g, '')));
  if (confirm('Podbić do ' + fmt(kw) + ' C? Prowadzącej oferty nie można wycofać.')) wyslij(f.dataset.k, 'podbij', kw); else edytuje = false;
});
document.addEventListener('click', (e) => {
  if (e.target.value !== 'pas') return; const f = e.target.closest('form.lic-akcja'); if (!f) return;
  if (confirm('Spasować? Pas jest ostateczny – nie wrócisz do tej licytacji.')) wyslij(f.dataset.k, 'pas');
});
setInterval(() => { for (const z of document.querySelectorAll('.zegar')) z.textContent = czas(Number(z.dataset.k) - Date.now()); }, 1000);
setInterval(laduj, 15000);
laduj();
`;
