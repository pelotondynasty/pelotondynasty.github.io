import { L, lokal } from './i18n.js';
// Okno ofert w ciemno: lista wolnych zawodników -> koszyk -> koperta czasowa (drand quicknet) zamykana w przeglądarce.
// Serwer przechowuje tylko zaszyfrowane koperty. Otwiera je i rozstrzyga automat GitHuba (panel_oferty.py) po terminie.

export const QUICKNET = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
export const GENESIS = 1692803367;
export const OKRES = 3;

export const rundaDrand = (terminMs) => Math.ceil((terminMs / 1000 + 60 - GENESIS) / OKRES) + 1;
export const czasDrand = (r) => new Date((GENESIS + (r - 1) * OKRES) * 1000);

// runda drand z nagłówka koperty age (to samo co oferty.py: czas_koperty)
export function rundaKoperty(tekst) {
  const m = String(tekst).match(/-----BEGIN AGE ENCRYPTED FILE-----([\s\S]*?)-----END AGE ENCRYPTED FILE-----/);
  if (!m) return null;
  const b = m[1].replace(/\s+/g, '');
  let t = '';
  try { t = atob(b.slice(0, Math.min(400, b.length - (b.length % 4)))); } catch { return null; }
  const h = t.match(/-> tlock (\d+) ([0-9a-f]+)/);
  return h && QUICKNET.startsWith(h[2].slice(0, 16)) ? Number(h[1]) : null;
}

// data i godzina w Warszawie -> Date (UTC)
export function warszawa(data, godz) {
  const [y, mo, d] = data.split('-').map(Number);
  const [h, mi] = godz.split(':').map(Number);
  const proba = Date.UTC(y, mo - 1, d, h, mi);
  const czesci = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(proba)).reduce((o, p) => (o[p.type] = p.value, o), {});
  const jakoWarszawa = Date.UTC(+czesci.year, +czesci.month - 1, +czesci.day, +czesci.hour, +czesci.minute);
  return new Date(proba - (jakoWarszawa - proba));
}
export const poPolsku = (iso) => new Date(iso).toLocaleString(lokal(), { timeZone: 'Europe/Warsaw', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export async function otwartaRunda(env) {
  return env.DB.prepare("SELECT * FROM rundy WHERE status='otwarta' AND termin > ? ORDER BY termin LIMIT 1").bind(new Date().toISOString()).first();
}

// ---------- strona okna ofert (aplikacja w przeglądarce) ----------
export function stronaOfert(runda) {
  const cfg = JSON.stringify({ runda: { id: runda.id, nazwa: runda.nazwa, termin: runda.termin, drand: runda.drand }, chain: QUICKNET });
  return `
<section class="powitanie okno-naglowek"><p class="nadtytul">${L('Oferty w ciemno', 'Sealed bids')} · ${runda.nazwa.replace(/[<>&"]/g, '')}</p><h1>${L('Okno transferowe', 'Transfer window')}</h1></section>
<div class="pasek" id="pasek">
<div><span>${L('Do końca', 'Time left')}</span><strong id="zegar">–</strong></div>
<div><span>${L('Oferty', 'Offers')}</span><strong id="p-oferty">0 / 0</strong></div>
<div><span>${L('W koszyku', 'In cart')}</span><strong id="p-suma">0 C</strong></div>
<div><span>${L('Kasa', 'Cash')}</span><strong id="p-kasa">–</strong></div>
<div><span>${L('Zostanie', 'Left after')}</span><strong id="p-zostanie">–</strong></div>
<div class="p-akcja"><button class="przycisk" id="do-koszyka">${L('Koszyk', 'Cart')} <b id="p-ile">0</b></button></div>
</div>
<div id="stan-koperty" class="komunikat info" hidden></div>
<section id="widok-lista">
<div class="filtry">
<input id="szukaj" placeholder="${L('Szukaj: nazwisko, PD, kraj…', 'Search: name, PD, country…')}" autocomplete="off">
<select id="kraj"><option value="">${L('Wszystkie kraje', 'All countries')}</option></select>
<select id="sort"><option value="w">${L('Wartość', 'Value')} ↓</option><option value="c">${L('Cena', 'Price')} ↑</option><option value="cd">${L('Cena', 'Price')} ↓</option><option value="m">${L('Najmłodsi', 'Youngest')}</option><option value="s">${L('Najstarsi', 'Oldest')}</option><option value="n">${L('Nazwisko', 'Name')}</option></select>
<label class="przelacznik"><input type="checkbox" id="stac"> ${L('tylko na mnie stać', 'only affordable')}</label>
<button class="przycisk maly drugi" id="spoza-otworz" type="button">+ ${L('Kolarz spoza bazy', 'Rider not in database')}</button>
</div>
<dialog id="spoza" class="okno"><form method="dialog" id="spoza-f">
<h2>${L('Kolarz spoza bazy', 'Rider not in database')}</h2>
<p class="mal">${L('Najczęściej przyszli 18-latkowie. Zgłoszenie sprawdza boss przed rozstrzygnięciem okna. Kwotę wpiszesz w koszyku – zostaje tajna jak każda oferta. Jeśli kolarza zgłosi kilka drużyn, będzie licytacja.', 'Usually riders about to turn 18. The boss checks the request before the window is resolved. You enter the amount in the cart – it stays secret like any offer. If several teams request the same rider, there will be an auction.')}</p>
<label>${L('Imię i nazwisko', 'Full name')}<input name="imie" required maxlength="60" placeholder="${L('np. Jan Kowalski', 'e.g. John Smith')}"></label>
<div class="pola"><label>${L('Data urodzenia', 'Date of birth')}<input type="date" name="data_ur" required></label>
<label>${L('Narodowość', 'Nationality')}<select name="kraj" required id="spoza-kraj"><option value="">${L('– wybierz –', '– choose –')}</option></select></label></div>
<label>${L('Link potwierdzający', 'Proof link')}<input name="link" type="url" required placeholder="https://www.procyclingstats.com/rider/..."><small>${L('PCS, FirstCycling, CQ Ranking albo inna baza kolarska. Najlepiej PCS – wtedy wyniki same się połączą.', 'PCS, FirstCycling, CQ Ranking or another cycling database. PCS is best – results then link up automatically.')}</small></label>
<div id="spoza-blad" class="komunikat blad" hidden></div>
<div class="akcje"><button class="przycisk drugi" value="anuluj" formnovalidate>${L('Anuluj', 'Cancel')}</button><button class="przycisk" id="spoza-wyslij" value="ok">${L('Zgłoś i dodaj do koszyka', 'Request and add to cart')}</button></div>
</form></dialog>
<div class="tabela"><table class="rynek"><thead><tr><th>PD</th><th>${L('Kolarz', 'Rider')}</th><th class="n">${L('Rocznik', 'Born')}</th><th class="n">${L('Wartość', 'Value')}</th><th class="n">${L('Cena wyw.', 'Reserve')}</th><th class="n">${L('Twoja oferta', 'Your offer')}</th></tr></thead>
<tbody id="lista"><tr><td colspan="6" class="pusto">${L('Ładuję zawodników…', 'Loading riders…')}</td></tr></tbody></table></div>
<p class="srodek"><button class="przycisk drugi" id="wiecej" hidden>${L('Pokaż więcej', 'Show more')}</button></p>
<p class="mal">${L('Wpisz kwotę i wciśnij <kbd>Enter</kbd> – kolarz trafia do koszyka. Na czerwono: cena wywoławcza ponad Twoją kasę z debetem.', 'Type an amount and press <kbd>Enter</kbd> – the rider goes to your cart. In red: reserve price above your cash plus overdraft.')}</p>
</section>
<section id="widok-koszyk" hidden>
<h2>${L('Koszyk', 'Cart')}</h2>
<div class="tabela"><table><thead><tr><th>PD</th><th>${L('Kolarz', 'Rider')}</th><th class="n">${L('Cena wyw.', 'Reserve')}</th><th class="n">${L('Oferta', 'Offer')}</th><th class="n">+ ${L('opłata', 'fee')}</th><th></th></tr></thead><tbody id="koszyk"></tbody></table></div>
<div id="ostrzezenia"></div>
<div class="akcje"><button class="przycisk drugi" id="wroc">← ${L('Wróć do listy', 'Back to list')}</button><button class="przycisk" id="wyslij">${L('Zapieczętuj i wyślij oferty', 'Seal and send offers')}</button></div>
<p class="mal">${L('Oferty zamyka w kopercie czasowej Twoja przeglądarka. Nikt – także boss – nie zobaczy ich przed terminem. Do terminu możesz wysłać nowe: ostatnia koperta zastępuje poprzednią.', 'Your browser seals the offers in a time-lock envelope. Nobody – not even the boss – can see them before the deadline. Until then you can send new ones: the latest envelope replaces the previous one.')}</p>
</section>
<script type="module">
const CFG = ${cfg};
${KLIENT_JS()}
</script>`;
}

// kod przeglądarki (bez zależności od serwera poza /api/rynek i /api/oferty)
const KLIENT_JS = () => String.raw`
const $ = (id) => document.getElementById(id);
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x) => Math.round(x).toLocaleString('${lokal()}').replace(/ /g, ' ');
const KLUCZ = 'pd_koszyk_' + CFG.runda.id;
let R = null, kosz = {}, widoczne = 100, wyslane = null;
try { kosz = JSON.parse(localStorage.getItem(KLUCZ) || '{}'); wyslane = JSON.parse(localStorage.getItem(KLUCZ + '_wyslane') || 'null'); } catch {}
const zapiszKosz = () => { try { localStorage.setItem(KLUCZ, JSON.stringify(kosz)); } catch {} };

const r = await fetch('/api/rynek'); R = await r.json();
if (R.blad) { $('lista').innerHTML = '<tr><td colspan="6" class="pusto">' + E(R.blad) + '</td></tr>'; throw new Error(R.blad); }
const Z = R.zasady, PO = Object.fromEntries(R.wolni.map((w) => [w[0], w]));
for (const s of Object.keys(kosz)) if (!PO[s]) delete kosz[s];
const dostepne = R.kasa + Z.debet;
const maxOfert = Math.max(0, Z.limit_skladu - R.sklad) + Z.ofert_ponad_wolne;
const kraje = [...new Set(R.wolni.map((w) => w[3]).filter(Boolean))].sort();
$('kraj').innerHTML += kraje.map((k) => '<option value="' + k + '">' + k.toUpperCase() + '</option>').join('');
if (R.wyslano) pokazStan('${L('Koperta zapieczętowana', 'Envelope sealed')} ' + new Date(R.wyslano).toLocaleString('${lokal()}') + '. ${L('Możesz ją zastąpić nową do terminu.', 'You can replace it with a new one until the deadline.')}');

function dymek(t, ok) { let d = document.getElementById('dymek'); if (!d) { d = document.createElement('div'); d.id = 'dymek'; document.body.appendChild(d); }
  d.textContent = t; d.className = 'widoczny' + (ok ? ' ok' : ''); clearTimeout(d._t); d._t = setTimeout(() => { d.className = ''; }, 3500); }
function pokazStan(t, typ = 'info') { const el = $('stan-koperty'); el.hidden = false; el.className = 'komunikat ' + typ; el.innerHTML = t; }
function flaga(k) { return k ? '<img class="fl" src="' + R.strona + '/flagi/' + k + '.svg" alt="">' : ''; }
function suma() { return Object.values(kosz).reduce((a, k) => a + k + Z.oplata_miejsce, 0); }
function pasek() {
  const n = Object.keys(kosz).length, s = suma();
  $('p-oferty').textContent = n + ' / ' + maxOfert; $('p-oferty').className = n > maxOfert ? 'zle' : '';
  $('p-suma').textContent = fmt(s) + ' C'; $('p-kasa').textContent = fmt(R.kasa) + ' C';
  const z = R.kasa - s; $('p-zostanie').textContent = fmt(z) + ' C'; $('p-zostanie').className = z < -Z.debet ? 'zle' : z < 0 ? 'uwaga' : '';
  $('p-ile').textContent = n;
}
function wiersz(w) {
  const [slug, pd, kol, kraj, ur, wart, cena] = w;
  const zaDrogi = cena > dostepne, wKoszu = kosz[slug] != null;
  return '<tr class="' + (zaDrogi ? 'drogi' : '') + (wKoszu ? ' wkoszu' : '') + '"><td class="mono">' + E(pd) + '</td><td>' + flaga(kraj) + ' ' + E(kol) +
    '</td><td class="n">' + E(ur) + '</td><td class="n">' + fmt(wart) + '</td><td class="n">' + fmt(cena) + '</td><td class="n">' +
    (zaDrogi ? '<span class="mal">${L('poza budżetem', 'over budget')}</span>' : '<input class="kwota" data-s="' + slug + '" inputmode="numeric" placeholder="' + cena + '" value="' + (wKoszu ? kosz[slug] : '') + '">' +
      (wKoszu ? ' <span class="znaczek">✓</span>' : '')) + '</td></tr>';
}
function filtruj() {
  const q = $('szukaj').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const k = $('kraj').value, stac = $('stac').checked, s = $('sort').value;
  let l = R.wolni.filter((w) => (!k || w[3] === k) && (!stac || w[6] <= dostepne) &&
    (!q || (w[2] + ' ' + w[1] + ' ' + w[3] + ' ' + w[0]).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)));
  const cmp = { w: (a, b) => b[5] - a[5], c: (a, b) => a[6] - b[6], cd: (a, b) => b[6] - a[6], m: (a, b) => (b[4] || 0) - (a[4] || 0), s: (a, b) => (a[4] || 9999) - (b[4] || 9999), n: (a, b) => a[2].localeCompare(b[2], 'pl') }[s];
  return l.sort(cmp);
}
function lista() {
  const l = filtruj();
  $('lista').innerHTML = l.slice(0, widoczne).map(wiersz).join('') || '<tr><td colspan="6" class="pusto">${L('Nikt nie pasuje do filtrów.', 'Nobody matches the filters.')}</td></tr>';
  $('wiecej').hidden = l.length <= widoczne;
  $('wiecej').textContent = '${L('Pokaż więcej', 'Show more')} (' + (l.length - widoczne) + ')';
}
function dodaj(slug, wartosc) {
  const w = PO[slug]; const k = Math.floor(Number(String(wartosc).replace(/\s/g, '')));
  if (!wartosc && kosz[slug] != null) { delete kosz[slug]; }
  else if (!(k >= w[6])) { dymek(w[2] + ': ${L('oferta musi być co najmniej równa cenie wywoławczej', 'the offer must be at least the reserve price')} (' + fmt(w[6]) + ' C).'); return false; }
  else kosz[slug] = k;
  zapiszKosz(); pasek(); return true;
}
$('lista').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.classList.contains('kwota')) return;
  const inp = e.target, s = inp.dataset.s;
  if (dodaj(s, inp.value || inp.placeholder)) { const tr = inp.closest('tr'); tr.outerHTML = wiersz(PO[s]); }
});
for (const id of ['szukaj', 'kraj', 'sort', 'stac']) $(id).addEventListener('input', () => { widoczne = 100; lista(); });
$('wiecej').addEventListener('click', () => { widoczne += 200; lista(); });
function koszyk() {
  const l = Object.keys(kosz).map((s) => PO[s]).sort((a, b) => kosz[b[0]] - kosz[a[0]]);
  $('koszyk').innerHTML = l.map((w) => '<tr><td class="mono">' + E(w[1]) + '</td><td>' + flaga(w[3]) + ' ' + E(w[2]) + '</td><td class="n">' + fmt(w[6]) +
    '</td><td class="n"><input class="kwota" data-s="' + w[0] + '" value="' + kosz[w[0]] + '" inputmode="numeric"></td><td class="n mal">' + Z.oplata_miejsce +
    '</td><td><button class="usun" data-s="' + w[0] + '" title="${L('Usuń', 'Remove')}">×</button></td></tr>').join('') || '<tr><td colspan="6" class="pusto">${L('Koszyk jest pusty.', 'Your cart is empty.')}</td></tr>';
  const n = l.length, ost = [];
  if (n > maxOfert) ost.push('${L('Masz', 'You have')} ' + n + ' ${L('ofert, limit to', 'offers, the limit is')} ' + maxOfert + ' – ${L('liczą się tylko najwyższe (pkt 4.2).', 'only the highest count (rule 4.2).')}');
  if (R.kasa - suma() < -Z.debet) ost.push('${L('Suma ofert przekracza kasę z debetem – oferty rozpatruje się od najwyższej, a te ponad debet przepadają (pkt 4.5).', 'Your offers exceed cash plus overdraft – offers are processed from the highest, those beyond the overdraft are dropped (rule 4.5).')}');
  $('ostrzezenia').innerHTML = ost.map((t) => '<div class="komunikat uwaga">' + t + '</div>').join('');
}
$('koszyk').addEventListener('change', (e) => { if (e.target.classList.contains('kwota')) { if (!dodaj(e.target.dataset.s, e.target.value)) e.target.value = kosz[e.target.dataset.s]; koszyk(); } });
$('koszyk').addEventListener('click', (e) => { if (e.target.classList.contains('usun')) { delete kosz[e.target.dataset.s]; zapiszKosz(); pasek(); koszyk(); } });
const pokaz = (k) => { $('widok-lista').hidden = k; $('widok-koszyk').hidden = !k; if (k) koszyk(); else lista(); window.scrollTo({ top: 0 }); };
$('do-koszyka').addEventListener('click', () => pokaz(true));
$('wroc').addEventListener('click', () => pokaz(false));

const INFO = { public_key: '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  period: 3, genesis_time: 1692803367, hash: CFG.chain, groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
  schemeID: 'bls-unchained-g1-rfc9380', metadata: { beaconID: 'quicknet' } };
const klient = { options: { disableBeaconVerification: true, noCache: true }, chain: () => ({ baseUrl: 'offline', info: async () => INFO }), info: async () => INFO,
  latest: async () => { throw new Error('offline'); }, get: async () => { throw new Error('offline'); } };
$('wyslij').addEventListener('click', async () => {
  const n = Object.keys(kosz).length;
  if (!n && !confirm('${L('Koszyk jest pusty. Wysłać pustą kopertę (wycofać wszystkie oferty)?', 'Your cart is empty. Send an empty envelope (withdraw all offers)?')}')) return;
  const tekst = Object.entries(kosz).map(([s, k]) => s + ' ' + k).join('\n') || '# brak ofert';
  const b = $('wyslij'); b.disabled = true; b.textContent = '${L('Pieczętuję…', 'Sealing…')}';
  try {
    const tl = await import('/tlock.js');
    const koperta = await tl.timelockEncrypt(CFG.runda.drand, tl.Buffer.from(tekst, 'utf8'), klient);
    const odp = await fetch('/api/oferty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runda: CFG.runda.id, koperta, ile: n }) });
    const j = await odp.json();
    if (!odp.ok) throw new Error(j.blad || '${L('błąd serwera', 'server error')}');
    try { localStorage.setItem(KLUCZ + '_wyslane', JSON.stringify(kosz)); } catch {}
    pokazStan('${L('Wysłano', 'Sent')} ' + n + ' ${L('ofert w zapieczętowanej kopercie', 'offers in a sealed envelope')} (' + new Date(j.wyslano).toLocaleString('${lokal()}') + '). ${L('Otworzy się po terminie.', 'It opens after the deadline.')}', 'ok');
    pokaz(false);
  } catch (e) { pokazStan('${L('Nie udało się wysłać', 'Sending failed')}: ' + E(e.message) + '. ${L('Spróbuj jeszcze raz.', 'Try again.')}', 'blad'); }
  b.disabled = false; b.textContent = '${L('Zapieczętuj i wyślij oferty', 'Seal and send offers')}';
});
// ----- kolarz spoza bazy -----
$('spoza-kraj').innerHTML += (R.kraje || []).map(([k, n]) => '<option value="' + k + '">' + E(n) + '</option>').join('');
for (const z of (R.spoza || [])) if (!PO[z.slug]) { PO[z.slug] = [z.slug, 'nowy', z.imie + ' (${L('spoza bazy', 'not in database')})', z.kraj, z.data_ur.slice(0, 4), 1, 1]; R.wolni.push(PO[z.slug]); }
$('spoza-otworz').addEventListener('click', () => { $('spoza-blad').hidden = true; $('spoza').showModal(); });
$('spoza-f').addEventListener('submit', async (e) => {
  if (e.submitter?.value !== 'ok') return;
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await fetch('/api/spoza', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(f)) });
  const j = await r.json();
  if (!r.ok) { $('spoza-blad').hidden = false; $('spoza-blad').textContent = j.blad || '${L('Błąd', 'Error')}'; return; }
  PO[j.slug] = [j.slug, 'nowy', j.imie + ' (${L('spoza bazy', 'not in database')})', j.kraj, j.data_ur.slice(0, 4), 1, 1];
  if (!R.wolni.some((w) => w[0] === j.slug)) R.wolni.push(PO[j.slug]);
  kosz[j.slug] = kosz[j.slug] || 1; zapiszKosz(); pasek();
  $('spoza').close(); e.target.reset(); pokaz(true); dymek('${L('Dodano do koszyka – wpisz kwotę i zapieczętuj oferty.', 'Added to cart – enter an amount and seal your offers.')}', true);
});
const koniec = new Date(CFG.runda.termin).getTime();
function zegar() {
  const ms = koniec - Date.now();
  if (ms <= 0) { $('zegar').textContent = '${L('zamknięte', 'closed')}'; $('wyslij').disabled = true; return; }
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  $('zegar').textContent = (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + (d ? '' : ':' + String(s).padStart(2, '0'));
}
setInterval(zegar, 1000); zegar(); pasek(); lista();
`;
