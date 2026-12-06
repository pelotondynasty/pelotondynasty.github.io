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
export const poPolsku = (iso) => new Date(iso).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export async function otwartaRunda(env) {
  return env.DB.prepare("SELECT * FROM rundy WHERE status='otwarta' AND termin > ? ORDER BY termin LIMIT 1").bind(new Date().toISOString()).first();
}

// ---------- strona okna ofert (aplikacja w przeglądarce) ----------
export function stronaOfert(runda) {
  const cfg = JSON.stringify({ runda: { id: runda.id, nazwa: runda.nazwa, termin: runda.termin, drand: runda.drand }, chain: QUICKNET });
  return `
<section class="powitanie okno-naglowek"><p class="nadtytul">Oferty w ciemno · ${runda.nazwa.replace(/[<>&"]/g, '')}</p><h1>Okno transferowe</h1></section>
<div class="pasek" id="pasek">
<div><span>Do końca</span><strong id="zegar">–</strong></div>
<div><span>Oferty</span><strong id="p-oferty">0 / 0</strong></div>
<div><span>W koszyku</span><strong id="p-suma">0 C</strong></div>
<div><span>Kasa</span><strong id="p-kasa">–</strong></div>
<div><span>Zostanie</span><strong id="p-zostanie">–</strong></div>
<div class="p-akcja"><button class="przycisk" id="do-koszyka">Koszyk <b id="p-ile">0</b></button></div>
</div>
<div id="stan-koperty" class="komunikat info" hidden></div>
<section id="widok-lista">
<div class="filtry">
<input id="szukaj" placeholder="Szukaj: nazwisko, PD, kraj…" autocomplete="off">
<select id="kraj"><option value="">Wszystkie kraje</option></select>
<select id="sort"><option value="w">Wartość ↓</option><option value="c">Cena ↑</option><option value="cd">Cena ↓</option><option value="m">Najmłodsi</option><option value="s">Najstarsi</option><option value="n">Nazwisko</option></select>
<label class="przelacznik"><input type="checkbox" id="stac"> tylko na mnie stać</label>
<button class="przycisk maly drugi" id="spoza-otworz" type="button">+ Kolarz spoza bazy</button>
</div>
<dialog id="spoza" class="okno"><form method="dialog" id="spoza-f">
<h2>Kolarz spoza bazy</h2>
<p class="mal">Najczęściej przyszli 18-latkowie. Zgłoszenie sprawdza boss przed rozstrzygnięciem okna. Kwotę wpiszesz w koszyku – zostaje tajna jak każda oferta. Jeśli kolarza zgłosi kilka drużyn, będzie licytacja.</p>
<label>Imię i nazwisko<input name="imie" required maxlength="60" placeholder="np. Jan Kowalski"></label>
<div class="pola"><label>Data urodzenia<input type="date" name="data_ur" required></label>
<label>Narodowość<select name="kraj" required id="spoza-kraj"><option value="">– wybierz –</option></select></label></div>
<label>Link potwierdzający<input name="link" type="url" required placeholder="https://www.procyclingstats.com/rider/..."><small>PCS, FirstCycling, CQ Ranking albo inna baza kolarska. Najlepiej PCS – wtedy wyniki same się połączą.</small></label>
<div id="spoza-blad" class="komunikat blad" hidden></div>
<div class="akcje"><button class="przycisk drugi" value="anuluj" formnovalidate>Anuluj</button><button class="przycisk" id="spoza-wyslij" value="ok">Zgłoś i dodaj do koszyka</button></div>
</form></dialog>
<div class="tabela"><table class="rynek"><thead><tr><th>PD</th><th>Kolarz</th><th class="n">Rocznik</th><th class="n">Wartość</th><th class="n">Cena wyw.</th><th class="n">Twoja oferta</th></tr></thead>
<tbody id="lista"><tr><td colspan="6" class="pusto">Ładuję zawodników…</td></tr></tbody></table></div>
<p class="srodek"><button class="przycisk drugi" id="wiecej" hidden>Pokaż więcej</button></p>
<p class="mal">Wpisz kwotę i wciśnij <kbd>Enter</kbd> – kolarz trafia do koszyka. Na czerwono: cena wywoławcza ponad Twoją kasę z debetem.</p>
</section>
<section id="widok-koszyk" hidden>
<h2>Koszyk</h2>
<div class="tabela"><table><thead><tr><th>PD</th><th>Kolarz</th><th class="n">Cena wyw.</th><th class="n">Oferta</th><th class="n">+ opłata</th><th></th></tr></thead><tbody id="koszyk"></tbody></table></div>
<div id="ostrzezenia"></div>
<div class="akcje"><button class="przycisk drugi" id="wroc">← Wróć do listy</button><button class="przycisk" id="wyslij">Zapieczętuj i wyślij oferty</button></div>
<p class="mal">Oferty zamyka w kopercie czasowej Twoja przeglądarka. Nikt – także boss – nie zobaczy ich przed terminem. Do terminu możesz wysłać nowe: ostatnia koperta zastępuje poprzednią.</p>
</section>
<script type="module">
const CFG = ${cfg};
${KLIENT_JS}
</script>`;
}

// kod przeglądarki (bez zależności od serwera poza /api/rynek i /api/oferty)
const KLIENT_JS = String.raw`
const $ = (id) => document.getElementById(id);
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x) => Math.round(x).toLocaleString('pl-PL').replace(/ /g, ' ');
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
if (R.wyslano) pokazStan('Koperta zapieczętowana ' + new Date(R.wyslano).toLocaleString('pl-PL') + '. Możesz ją zastąpić nową do terminu.');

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
    (zaDrogi ? '<span class="mal">poza budżetem</span>' : '<input class="kwota" data-s="' + slug + '" inputmode="numeric" placeholder="' + cena + '" value="' + (wKoszu ? kosz[slug] : '') + '">' +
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
  $('lista').innerHTML = l.slice(0, widoczne).map(wiersz).join('') || '<tr><td colspan="6" class="pusto">Nikt nie pasuje do filtrów.</td></tr>';
  $('wiecej').hidden = l.length <= widoczne;
  $('wiecej').textContent = 'Pokaż więcej (' + (l.length - widoczne) + ')';
}
function dodaj(slug, wartosc) {
  const w = PO[slug]; const k = Math.floor(Number(String(wartosc).replace(/\s/g, '')));
  if (!wartosc && kosz[slug] != null) { delete kosz[slug]; }
  else if (!(k >= w[6])) { dymek(w[2] + ': oferta musi być co najmniej równa cenie wywoławczej (' + fmt(w[6]) + ' C).'); return false; }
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
    '</td><td><button class="usun" data-s="' + w[0] + '" title="Usuń">×</button></td></tr>').join('') || '<tr><td colspan="6" class="pusto">Koszyk jest pusty.</td></tr>';
  const n = l.length, ost = [];
  if (n > maxOfert) ost.push('Masz ' + n + ' ofert, limit to ' + maxOfert + ' – liczą się tylko najwyższe (pkt 4.2).');
  if (R.kasa - suma() < -Z.debet) ost.push('Suma ofert przekracza kasę z debetem – oferty rozpatruje się od najwyższej, a te ponad debet przepadają (pkt 4.5).');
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
  if (!n && !confirm('Koszyk jest pusty. Wysłać pustą kopertę (wycofać wszystkie oferty)?')) return;
  const tekst = Object.entries(kosz).map(([s, k]) => s + ' ' + k).join('\n') || '# brak ofert';
  const b = $('wyslij'); b.disabled = true; b.textContent = 'Pieczętuję…';
  try {
    const tl = await import('/tlock.js');
    const koperta = await tl.timelockEncrypt(CFG.runda.drand, tl.Buffer.from(tekst, 'utf8'), klient);
    const odp = await fetch('/api/oferty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runda: CFG.runda.id, koperta, ile: n }) });
    const j = await odp.json();
    if (!odp.ok) throw new Error(j.blad || 'błąd serwera');
    try { localStorage.setItem(KLUCZ + '_wyslane', JSON.stringify(kosz)); } catch {}
    pokazStan('Wysłano ' + n + ' ofert w zapieczętowanej kopercie (' + new Date(j.wyslano).toLocaleString('pl-PL') + '). Otworzy się po terminie.', 'ok');
    pokaz(false);
  } catch (e) { pokazStan('Nie udało się wysłać: ' + E(e.message) + '. Spróbuj jeszcze raz.', 'blad'); }
  b.disabled = false; b.textContent = 'Zapieczętuj i wyślij oferty';
});
// ----- kolarz spoza bazy -----
$('spoza-kraj').innerHTML += (R.kraje || []).map(([k, n]) => '<option value="' + k + '">' + E(n) + '</option>').join('');
for (const z of (R.spoza || [])) if (!PO[z.slug]) { PO[z.slug] = [z.slug, 'nowy', z.imie + ' (spoza bazy)', z.kraj, z.data_ur.slice(0, 4), 1, 1]; R.wolni.push(PO[z.slug]); }
$('spoza-otworz').addEventListener('click', () => { $('spoza-blad').hidden = true; $('spoza').showModal(); });
$('spoza-f').addEventListener('submit', async (e) => {
  if (e.submitter?.value !== 'ok') return;
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await fetch('/api/spoza', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(f)) });
  const j = await r.json();
  if (!r.ok) { $('spoza-blad').hidden = false; $('spoza-blad').textContent = j.blad || 'Błąd'; return; }
  PO[j.slug] = [j.slug, 'nowy', j.imie + ' (spoza bazy)', j.kraj, j.data_ur.slice(0, 4), 1, 1];
  if (!R.wolni.some((w) => w[0] === j.slug)) R.wolni.push(PO[j.slug]);
  kosz[j.slug] = kosz[j.slug] || 1; zapiszKosz(); pasek();
  $('spoza').close(); e.target.reset(); pokaz(true); dymek('Dodano do koszyka – wpisz kwotę i zapieczętuj oferty.', true);
});
const koniec = new Date(CFG.runda.termin).getTime();
function zegar() {
  const ms = koniec - Date.now();
  if (ms <= 0) { $('zegar').textContent = 'zamknięte'; $('wyslij').disabled = true; return; }
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  $('zegar').textContent = (d ? d + 'd ' : '') + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + (d ? '' : ':' + String(s).padStart(2, '0'));
}
setInterval(zegar, 1000); zegar(); pasek(); lista();
`;
