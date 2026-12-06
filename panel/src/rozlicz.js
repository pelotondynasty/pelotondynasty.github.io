// Panel admina: wrzucanie stron z wynikami -> commit do repozytorium gry (folder strony/) -> automat "Rozlicz z panelu".
// Wymaga sekretu GITHUB_TOKEN (token z prawem do Contents i Actions w repozytorium gry).

async function gh(env, metoda, sciezka, cialo) {
  const r = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}${sciezka}`, {
    method: metoda,
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'PelotonDynasty-panel', 'X-GitHub-Api-Version': '2022-11-28',
      ...(cialo ? { 'Content-Type': 'application/json' } : {}) },
    body: cialo ? JSON.stringify(cialo) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}

export async function wyslijBlob(env, b64) {
  return (await gh(env, 'POST', '/git/blobs', { content: b64, encoding: 'base64' })).sha;
}

// jeden commit ze wszystkimi stronami + uruchomienie automatu
export async function zlecRozliczenie(env, pliki, opis, idZadania) {
  for (let proba = 0; proba < 3; proba++) {
    const ref = await gh(env, 'GET', '/git/ref/heads/main');
    const commit = await gh(env, 'GET', `/git/commits/${ref.object.sha}`);
    const drzewo = await gh(env, 'POST', '/git/trees', { base_tree: commit.tree.sha,
      tree: pliki.map((p) => ({ path: `strony/${p.nazwa}`, mode: '100644', type: 'blob', sha: p.sha })) });
    const nowy = await gh(env, 'POST', '/git/commits', { message: `Panel: strony wyników (${opis})`, tree: drzewo.sha, parents: [ref.object.sha] });
    try {
      await gh(env, 'PATCH', '/git/refs/heads/main', { sha: nowy.sha });
      break;
    } catch (e) {
      if (proba === 2) throw e; // ktoś (automat) zapisał w międzyczasie - ponów od nowej głowy
    }
  }
  await gh(env, 'POST', '/actions/workflows/rozlicz_panel.yml/dispatches', { ref: 'main', inputs: { zadanie: String(idZadania) } });
}

// uruchamia automat "Uruchom skrypt" (skrypt.yml) z poleceniem z listy dozwolonych (uruchom_skrypt.py)
export async function uruchomSkrypt(env, polecenie) {
  await gh(env, 'POST', '/actions/workflows/skrypt.yml/dispatches', { ref: 'main', inputs: { polecenie } });
}

export function stronaRozliczen() {
  return `
<section class="powitanie"><!--profil--><p class="nadtytul">Panel bossa</p><h1>Rozlicz wyścig</h1></section>
<div class="zakladki"><button class="zakl aktywna" data-t="1">Wyścig jednodniowy</button><button class="zakl" data-t="n">Wyścig etapowy</button></div>
<div class="wrzut" id="wrzut">
<p id="opis-1">Wrzuć stronę wyniku (zapisaną zakładką „Zapisz wyścig” albo Ctrl+S). Możesz wrzucić kilka wyścigów naraz.</p>
<p id="opis-n" hidden>Wrzuć <b>wszystkie</b> strony wyścigu naraz: każdy etap (z klasyfikacjami). Brakujący etap = wyścig poczeka, aż go dołożysz – automat poda, którego brakuje.</p>
<label class="upuść" id="upusc"><input type="file" id="pliki" multiple accept=".html,.htm,.mht,.mhtml"><span>Przeciągnij pliki tutaj albo <u>wybierz z dysku</u></span></label>
<ul id="lista-plikow" class="lista-plikow"></ul>
<button class="przycisk" id="rozlicz" disabled>Rozlicz</button>
</div>
<div id="r-stan" class="komunikat info" hidden></div>
<h2>Ostatnie rozliczenia</h2><div id="zadania"><p class="pusto">Ładuję…</p></div>
<script type="module">${KLIENT}</script>`;
}

const KLIENT = String.raw`
const $ = (id) => document.getElementById(id);
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let pliki = [], typ = '1';
for (const b of document.querySelectorAll('.zakl')) b.addEventListener('click', () => {
  typ = b.dataset.t; for (const x of document.querySelectorAll('.zakl')) x.classList.toggle('aktywna', x === b);
  $('opis-1').hidden = typ !== '1'; $('opis-n').hidden = typ !== 'n';
});
function pokaz() {
  $('lista-plikow').innerHTML = pliki.map((f, i) => '<li><span>' + E(f.name) + '</span><small>' + Math.round(f.size / 1024) + ' kB</small><button data-i="' + i + '" class="usun">×</button></li>').join('');
  $('rozlicz').disabled = !pliki.length; $('rozlicz').textContent = pliki.length ? 'Rozlicz (' + pliki.length + ' ' + (pliki.length === 1 ? 'plik' : 'pliki') + ')' : 'Rozlicz';
}
const dodaj = (fl) => { for (const f of fl) if (/\.(html?|mht(ml)?)$/i.test(f.name) && !pliki.some((p) => p.name === f.name && p.size === f.size)) pliki.push(f); pokaz(); };
$('pliki').addEventListener('change', (e) => { dodaj(e.target.files); e.target.value = ''; });
$('upusc').addEventListener('dragover', (e) => { e.preventDefault(); $('upusc').classList.add('nad'); });
$('upusc').addEventListener('dragleave', () => $('upusc').classList.remove('nad'));
$('upusc').addEventListener('drop', (e) => { e.preventDefault(); $('upusc').classList.remove('nad'); dodaj(e.dataTransfer.files); });
$('lista-plikow').addEventListener('click', (e) => { if (e.target.dataset.i) { pliki.splice(+e.target.dataset.i, 1); pokaz(); } });
function stan(t, typ = 'info') { const el = $('r-stan'); el.hidden = false; el.className = 'komunikat ' + typ; el.textContent = t; }
const b64 = async (f) => { const u = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
$('rozlicz').addEventListener('click', async () => {
  const b = $('rozlicz'); b.disabled = true;
  try {
    const wyslane = [];
    for (const [i, f] of pliki.entries()) {
      stan('Wysyłam ' + (i + 1) + '/' + pliki.length + ': ' + f.name + '…');
      const r = await fetch('/api/admin/blob', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ b64: await b64(f) }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.blad || 'błąd wysyłania');
      wyslane.push({ nazwa: f.name, sha: j.sha });
    }
    stan('Zlecam rozliczenie…');
    const r = await fetch('/api/admin/rozlicz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pliki: wyslane, typ }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.blad || 'błąd');
    stan('Zlecono. Automat rozlicza – wynik pojawi się niżej za 1–3 minuty.', 'ok'); pliki = []; pokaz(); zadania();
  } catch (e) { stan('Nie udało się: ' + e.message, 'blad'); }
  b.disabled = !pliki.length;
});
async function zadania() {
  const j = await (await fetch('/api/admin/zadania')).json();
  $('zadania').innerHTML = (j.zadania || []).map((z) => '<details class="zadanie ' + z.status + '"' + (z.status === 'czeka' ? '' : '') + '><summary><span class="status ' + (z.status === 'ok' ? 'przyjeta' : z.status === 'blad' ? 'odrzucona' : '') + '">' +
    (z.status === 'ok' ? 'rozliczono' : z.status === 'blad' ? 'błąd' : 'w toku…') + '</span> ' + E(z.opis) + ' <small>' + new Date(z.utworzono).toLocaleString('pl-PL') + '</small></summary>' +
    (z.wynik ? '<pre>' + E(z.wynik) + '</pre>' : '') + '</details>').join('') || '<p class="pusto">Jeszcze nic nie rozliczano z panelu.</p>';
}
zadania(); setInterval(zadania, 10000);
`;
