// Licytacje w panelu (pkt 4.4). Stan startowy z dane.json (licytacje.py / oferty.py), przebicia w bazie D1.
// Zasady liczone tak samo jak w licytacje.py (funkcja stan): przebicie min. X% i min. Y C, pas jest ostateczny,
// prowadzący nie może spasować ani przebić sam siebie, przebicie w ostatnich 24 h przedłuża o dobę,
// limit: kasa + debet - kwoty, na których gracz prowadzi w innych licytacjach (z opłatą za miejsce).
// Ostateczny zapis (kolarz do składu, kasa) robi licytacje.py w automacie "Synchronizuj panel".

import { L, lokal } from './i18n.js';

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
  if (!l) return L('Ta licytacja już się nie toczy.', 'This auction is no longer running.');
  const w = wyn[klucz];
  if (!l.uczestnicy.includes(druzyna)) return L('Licytują tylko drużyny, które złożyły ofertę w kopercie (pkt 4.4).', 'Only teams that made a sealed offer can bid (rule 4.4).');
  if (w.zakonczona || teraz > w.koniec) return L('Licytacja jest już zakończona.', 'The auction has already ended.');
  if (w.pas.includes(druzyna)) return L('Spasowałeś – pas jest ostateczny.', 'You passed – a pass is final.');
  if (akcja === 'pas') return w.lider === druzyna ? L('Prowadzący nie może spasować.', 'The leader cannot pass.') : null;
  if (w.lider === druzyna) return L('Już prowadzisz.', 'You are already leading.');
  if (dane.zasady.okno_w_sezonie && (dane.druzyny[druzyna]?.sklad?.length || 0) >= dane.zasady.limit_skladu) return L('Pełny skład w trakcie sezonu (pkt 3.4).', 'Full squad during the season (rule 3.4).');
  const min = minimum(w.cena, w.lider, dane.zasady);
  if (!(kwota >= min)) return L(`Minimum to ${min} C.`, `The minimum is ${min} C.`);
  const mojeInne = (zob[druzyna] || 0) - (w.lider === druzyna ? w.cena + dane.zasady.oplata_miejsce : 0);
  const dost = (dane.druzyny[druzyna]?.kasa ?? 0) + dane.zasady.debet - mojeInne;
  if (kwota > dost) return L(`Przekracza Twój budżet z debetem (${Math.floor(dost)} C, po odjęciu licytacji, które prowadzisz) – pkt 4.5.`, `Exceeds your budget with overdraft (${Math.floor(dost)} C, after the auctions you are leading) – rule 4.5.`);
  return null;
}

export function stronaLicytacji() {
  return `
<section class="powitanie">${'<!--profil-->'}<p class="nadtytul">${L('Licytacje', 'Auctions')}</p><h1>${L('Licytacje', 'Auctions')}</h1></section>
<div id="lic-stan" class="komunikat info" hidden></div>
<h2>${L('Twoje licytacje', 'Your auctions')}</h2><div id="moje" class="licytacje"><p class="pusto">${L('Ładuję…', 'Loading…')}</p></div>
<h2>${L('Pozostałe', 'Other auctions')}</h2><div id="inne" class="licytacje"></div>
<p class="mal">${L('Przebicie: min. 5% i min. 10 C. Pas jest ostateczny. Przebicie w ostatnich 24 h przedłuża licytację o dobę. Licytację kończy czas albo pas wszystkich poza prowadzącym. Zakończone licytacje automat zapisuje do składów co 30 minut.', 'Raise: at least 5% and at least 10 C. A pass is final. A raise in the last 24 h extends the auction by a day. An auction ends when time runs out or everyone except the leader has passed. Finished auctions are added to squads every 30 minutes.')}</p>
<script type="module">${KLIENT()}</script>`;
}

const KLIENT = () => String.raw`
const $ = (id) => document.getElementById(id);
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x) => Math.round(x).toLocaleString('${lokal()}').replace(/ /g, ' ');
let D = null, edytuje = false;
function czas(ms) {
  if (ms <= 0) return '${L('koniec', 'ended')}';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  return (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + (d ? '' : ':' + String(s).padStart(2, '0'));
}
function karta(l) {
  const w = l.stan, ja = D.druzyna, moja = l.uczestnicy.includes(ja);
  const prow = w.lider === ja, spas = w.pas.includes(ja), konczy = w.koniec - Date.now();
  const status = w.zakonczona ? '<span class="status przyjeta">${L('zakończona', 'finished')} – ' + E(w.lider) + '</span>' : w.remis ? '<span class="status odrzucona">${L('remis – decyzja bossa', 'tie – boss decides')}</span>'
    : '<span class="zegar" data-k="' + w.koniec + '">' + czas(konczy) + '</span>';
  const ucz = l.uczestnicy.map((u) => '<span class="ucz' + (u === w.lider ? ' lider' : '') + (w.pas.includes(u) ? ' pas' : '') + (u === ja ? ' ja' : '') + '">' + E(u) + '</span>').join('');
  const hist = w.historia.slice(-6).reverse().map((h) => '<li><span>' + E(h.druzyna) + '</span><b>' + (h.pas ? '${L('pas', 'pass')}' : fmt(h.kwota) + ' C') + '</b><time>' +
    new Date(h.czas).toLocaleString('${lokal()}', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</time></li>').join('');
  let akcja = '';
  if (moja && !w.zakonczona && !w.remis && konczy > 0) {
    if (prow) akcja = '<div class="lic-akcja prowadzisz">${L('Prowadzisz – czekaj na ruch rywali.', 'You are leading – wait for your rivals.')}</div>';
    else if (spas) akcja = '<div class="lic-akcja mal">${L('Spasowałeś.', 'You passed.')}</div>';
    else akcja = '<form class="lic-akcja" data-k="' + E(l.klucz) + '"><input class="kwota" name="kwota" inputmode="numeric" value="' + l.min + '"><button class="przycisk maly" name="a" value="podbij">${L('Podbij', 'Raise')}</button>' +
      '<button class="przycisk maly drugi" name="a" value="pas" type="button">${L('Pas', 'Pass')}</button></form>';
  }
  return '<article class="lic' + (prow ? ' prow' : '') + (moja && !prow && !spas && !w.zakonczona ? ' przebity' : '') + '"><header><span class="mono">' + E(l.pd || '') + '</span>' +
    (l.kraj ? '<img class="fl" src="' + D.strona + '/flagi/' + l.kraj + '.svg" alt="">' : '') + '<strong>' + E(l.kolarz) + '</strong>' + status + '</header>' +
    '<div class="lic-cena"><div><span>${L('Cena', 'Price')}</span><b>' + fmt(w.cena) + ' C</b></div><div><span>${L('Prowadzi', 'Leader')}</span><b>' + E(w.lider || '— ${L('nikt', 'nobody')} —') + '</b></div><div><span>${L('Wartość', 'Value')}</span><b>' + fmt(l.wartosc) + '</b></div></div>' +
    '<div class="uczestnicy">' + ucz + '</div>' + (hist ? '<ol class="historia">' + hist + '</ol>' : '') + akcja + '</article>';
}
async function laduj() {
  if (edytuje) return;
  const r = await fetch('/api/licytacje'); D = await r.json();
  if (D.blad) { $('moje').innerHTML = '<p class="pusto">' + E(D.blad) + '</p>'; return; }
  const moje = D.licytacje.filter((l) => l.uczestnicy.includes(D.druzyna)), inne = D.licytacje.filter((l) => !l.uczestnicy.includes(D.druzyna));
  $('moje').innerHTML = moje.map(karta).join('') || '<p class="pusto">${L('Nie bierzesz udziału w żadnej licytacji.', 'You are not in any auction.')}</p>';
  $('inne').innerHTML = inne.map(karta).join('') || '<p class="pusto">${L('Brak innych licytacji.', 'No other auctions.')}</p>';
}
function info(t, typ) { const el = $('lic-stan'); el.hidden = false; el.className = 'komunikat ' + typ; el.textContent = t; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 6000); }
async function wyslij(klucz, akcja, kwota) {
  const r = await fetch('/api/licytacje', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ klucz, akcja, kwota }) });
  const j = await r.json();
  if (!r.ok) info(j.blad || '${L('Błąd', 'Error')}', 'blad'); else info(akcja === 'pas' ? '${L('Spasowałeś.', 'You passed.')}' : '${L('Przebito – prowadzisz z', 'Raised – you lead with')} ' + fmt(kwota) + ' C.', 'ok');
  edytuje = false; laduj();
}
document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('kwota')) edytuje = true; });
document.addEventListener('focusout', (e) => { if (e.target.classList?.contains('kwota')) setTimeout(() => { if (!document.activeElement?.classList?.contains('kwota')) edytuje = false; }, 300); });
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form.lic-akcja'); if (!f) return; e.preventDefault();
  const kw = Math.floor(Number(f.kwota.value.replace(/\s/g, '')));
  if (confirm('${L('Podbić do', 'Raise to')} ' + fmt(kw) + ' C? ${L('Prowadzącej oferty nie można wycofać.', 'A leading bid cannot be withdrawn.')}')) wyslij(f.dataset.k, 'podbij', kw); else edytuje = false;
});
document.addEventListener('click', (e) => {
  if (e.target.value !== 'pas') return; const f = e.target.closest('form.lic-akcja'); if (!f) return;
  if (confirm('${L('Spasować? Pas jest ostateczny – nie wrócisz do tej licytacji.', 'Pass? A pass is final – you cannot return to this auction.')}')) wyslij(f.dataset.k, 'pas');
});
setInterval(() => { for (const z of document.querySelectorAll('.zegar')) z.textContent = czas(Number(z.dataset.k) - Date.now()); }, 1000);
setInterval(laduj, 15000);
laduj();
`;
