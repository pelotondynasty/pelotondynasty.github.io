// Panel Peloton Dynasty - Cloudflare Worker.
// Logowanie przez Discord, zakładanie drużyny, Moja drużyna, panel admina.
// Dane gry (składy, kasa, punkty) czyta z dane.json na stronie gry (budowanej przez strona.py na GitHubie).
import { KRAJE } from './kraje.js';
import { CSS } from './styl.js';
import { stanWszystkich, sprawdz, minimum, stronaLicytacji } from './licytacje.js';
import { stronaListy, stronaFormularza, sprawdzZgloszenie, tresc as trescZgloszenia } from './zglos.js';
import { wyslijBlob, zlecRozliczenie, stronaRozliczen, uruchomSkrypt } from './rozlicz.js';
import './pd-kit.js'; // kreator strojów: ustawia globalThis.PDKit
import { otwartaRunda, stronaOfert, rundaKoperty, rundaDrand, czasDrand, warszawa, poPolsku } from './oferty.js';

const KRAJ = Object.fromEntries(KRAJE);
const PDKit = globalThis.PDKit;
const WZORY = { jednolita: 'Jednolita', pas: 'Pas poziomy', szarfa: 'Szarfa', pasy: 'Pasy pionowe', ramiona: 'Kolorowe ramiona' };
const COOKIE = 'pd_sesja';
const DNI_SESJI = 30;

// ---------- narzędzia ----------
const E = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const teraz = () => new Date().toISOString();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uTekst = (s) => b64u(new TextEncoder().encode(s));
const zB64u = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

async function hmac(klucz, dane) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(klucz), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(dane)));
}
async function hmacHex(klucz, dane) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(klucz), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(dane)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function rowne(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function ciastka(req) {
  const c = {};
  for (const p of (req.headers.get('Cookie') || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0) c[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  }
  return c;
}
async function sesja(req, env) {
  const v = ciastka(req)[COOKIE];
  if (!v || !v.includes('.')) return null;
  const [dane, podpis] = v.split('.');
  if (!rowne(podpis, await hmac(env.SESJA_KLUCZ, dane))) return null;
  try {
    const s = JSON.parse(zB64u(dane));
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}
async function ciastkoSesji(env, u) {
  const dane = b64uTekst(JSON.stringify({ id: u.id, nazwa: u.nazwa, avatar: u.avatar, exp: Date.now() + DNI_SESJI * 864e5 }));
  return `${COOKIE}=${dane}.${await hmac(env.SESJA_KLUCZ, dane)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DNI_SESJI * 86400}`;
}
const jestAdminem = (env, s) => !!s && (env.ADMINI || '').split(',').map((x) => x.trim()).includes(s.id);

function html(tresc, status = 200, naglowki = {}) {
  return new Response(tresc, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...naglowki } });
}
const przekieruj = (url, naglowki = {}) => new Response(null, { status: 302, headers: { Location: url, ...naglowki } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

async function daneGry(env) {
  try {
    const r = await fetch(env.DANE_URL, { cf: { cacheTtl: 60 } });
    if (r.ok) return await r.json();
  } catch { /* strona gry chwilowo niedostępna */ }
  return { druzyny: {} };
}
function mojaDruzyna(dane, s) {
  if (!s) return null;
  for (const [nazwa, d] of Object.entries(dane.druzyny || {})) if (d.discord_id === s.id) return { nazwa, ...d };
  return null;
}
const liczba = (x) => Math.round(x || 0).toLocaleString('pl-PL').replace(/ /g, ' ');
const flaga = (env, kod) => (kod ? `<img class="fl" src="${env.STRONA_URL}/flagi/${E(kod)}.svg" alt="${E(kod.toUpperCase())}">` : '');

// ---------- grafika ----------
function koszulka(k1, k2, wzor, rozmiar = 120) {
  const a = /^#[0-9a-f]{6}$/i.test(k1) ? k1 : '#e8e4da';
  const b = /^#[0-9a-f]{6}$/i.test(k2) ? k2 : '#14161b';
  const ksztalt = 'M30 8 L46 2 Q60 12 74 2 L90 8 L112 30 L98 44 L88 36 L88 112 L32 112 L32 36 L22 44 L8 30 Z';
  const id = 'k' + Math.random().toString(36).slice(2, 8);
  const wz = {
    jednolita: '',
    pas: `<rect x="0" y="52" width="120" height="20" fill="${b}"/>`,
    szarfa: `<path d="M20 20 L44 0 L120 100 L120 124 L100 124 Z" fill="${b}"/>`,
    pasy: [24, 48, 72, 96].map((x) => `<rect x="${x - 6}" y="0" width="12" height="120" fill="${b}"/>`).join(''),
    ramiona: `<path d="M0 0 L46 0 L40 40 L0 50 Z M120 0 L74 0 L80 40 L120 50 Z" fill="${b}"/>`,
  }[wzor] ?? '';
  return `<svg class="koszulka" viewBox="0 0 120 116" width="${rozmiar}" height="${Math.round(rozmiar * 116 / 120)}" aria-hidden="true">
<defs><clipPath id="${id}"><path d="${ksztalt}"/></clipPath></defs>
<g clip-path="url(#${id})"><rect width="120" height="120" fill="${a}"/>${wz}</g>
<path d="${ksztalt}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>
<path d="M46 2 Q60 16 74 2" fill="none" stroke="${b}" stroke-width="4"/></svg>`;
}
// ---------- stroje z kreatora (pd-kit.js, kody PD2) ----------
function dekoduj(kod) {
  if (!kod) return null;
  try { return PDKit.decode(String(kod)); } catch { return null; }
}
// strój z kodu albo (stare drużyny bez kodu) prosta koszulka z dwóch kolorów
function stroj(kod, zap, rozmiar, wariant) {
  if (dekoduj(kod)) return `<span class="stroj">${PDKit.render(kod, { size: rozmiar, variant: wariant })}</span>`;
  return koszulka(zap?.kolor1, zap?.kolor2, zap?.wzor, rozmiar);
}
function paraStrojow(kod, zap, rozmiar) {
  return dekoduj(kod) ? `<div class="stroje-para">${stroj(kod, zap, rozmiar)}${stroj(kod, zap, rozmiar, 'alt')}</div>` : koszulka(zap?.kolor1, zap?.kolor2, zap?.wzor, rozmiar);
}
async function kodyStrojow(env) {
  return ((await env.DB.prepare("SELECT id, nazwa, stroj FROM zgloszenia_druzyn WHERE status IN ('oczekuje','przyjeta') AND stroj IS NOT NULL AND stroj != ''").all()).results || []);
}
// najbardziej podobny strój innej drużyny: { nazwa, sim } albo null
function najpodobniejszy(st, inne) {
  const norm = PDKit.encode(st);
  const taki = inne.find((r) => r.stroj === norm);
  if (taki) return { nazwa: taki.nazwa, sim: 1 };
  const { list } = PDKit.compare(st, inne.map((r) => r.stroj));
  const n = list[0];
  return n ? { nazwa: inne.find((r) => r.stroj === n.code)?.nazwa || n.s.name, sim: n.sim } : null;
}
// sprawdzenie stroju przy zgłoszeniu drużyny i zmianie stroju -> { kod, st } albo { blad }
async function sprawdzStroj(env, kod, pominId) {
  const st = dekoduj(String(kod || '').trim().slice(0, 800));
  if (!st) return { blad: 'Zaprojektuj strój w kreatorze i kliknij „Wczytaj strój z kreatora” (albo wklej kod stroju).' };
  const inne = (await kodyStrojow(env)).filter((r) => r.id !== pominId);
  const n = najpodobniejszy(st, inne);
  if (n && n.sim >= 1) return { blad: `Taki sam strój ma już drużyna ${n.nazwa}.` };
  if (n && n.sim >= 0.85) return { blad: `Strój jest prawie identyczny ze strojem drużyny ${n.nazwa} (${Math.round(n.sim * 100)}%). Zmień kolory albo wzór – w peletonie drużyny muszą się odróżniać.` };
  return { kod: PDKit.encode(st), st };
}
// skrypt przeglądarki: wczytanie stroju z kreatora (localStorage 'pd-kit') albo z wklejonego kodu
const KLIENT_STROJ = String.raw`
(function(){
const h=document.getElementById('stroj'),p=document.getElementById('podglad'),info=document.getElementById('stroj-info'),f=h.form;
const wypelnij=!!f.nazwa,D=PDKit.DEF;
function ustaw(kod,tekst){let st;try{st=PDKit.decode(kod)}catch(e){info.textContent='To nie jest poprawny kod stroju ('+e.message+').';return}
 kod=PDKit.encode(st);h.value=kod;
 p.innerHTML='<div class="stroje-para"><span class="stroj">'+PDKit.render(kod,{size:130})+'</span><span class="stroj">'+PDKit.render(kod,{variant:'alt',size:130})+'</span></div>';
 if(wypelnij){if(!f.nazwa.value&&st.name&&st.name!==D.name)f.nazwa.value=st.name.slice(0,40);
  if(!f.skrot.value&&st.code!==D.code&&/^[A-Za-z]{3}$/.test(st.code||''))f.skrot.value=st.code.toUpperCase();
  if(!f.sponsor1.value&&st.sp1&&st.sp1!==D.sp1)f.sponsor1.value=st.sp1.slice(0,30);}
 info.textContent=tekst}
let znany=null;
function zKreatora(cicho){let t=null,s=null;try{t=localStorage.getItem('pd-kit');s=JSON.parse(t||'null')}catch(e){}
 znany=t;
 if(!s||typeof s!=='object'){if(!cicho)info.textContent='Nie widzę stroju z kreatora w tej przeglądarce – otwórz kreator, zaprojektuj strój i wróć tutaj.';return}
 const kod=PDKit.encode(Object.assign({},D,s));
 if(kod===h.value){if(!cicho)info.textContent='To już jest strój z kreatora.';return}
 ustaw(kod,'Wczytano strój z kreatora. Zmieniasz go w kreatorze – po powrocie do tej karty odświeży się sam.')}
document.getElementById('wczytaj').onclick=function(){zKreatora(false)};
document.getElementById('kod').addEventListener('change',function(e){if(e.target.value.trim())ustaw(e.target.value.trim(),'Wczytano strój z kodu.')});
window.addEventListener('focus',function(){let t=null;try{t=localStorage.getItem('pd-kit')}catch(e){}if(t&&t!==znany)zKreatora(true)});
if(!h.value)zKreatora(true);else try{znany=localStorage.getItem('pd-kit')}catch(e){}
f.addEventListener('submit',function(e){if(!h.value){e.preventDefault();info.textContent='Najpierw wczytaj strój z kreatora albo wklej jego kod.';info.scrollIntoView({block:'center'})}});
})();`;
function poleStroju(kod, opis) {
  return `<div class="barwy-uklad"><div id="podglad">${dekoduj(kod) ? paraStrojow(kod, null, 130) : '<div class="stroj-pusty">Tu pojawi się Twój strój</div>'}</div>
<div class="pola"><input type="hidden" name="stroj" id="stroj" value="${E(kod)}">
<p class="szer mal" id="stroj-info">${opis}</p>
<div class="szer przyciski"><a class="przycisk drugi maly" href="/generator/" target="_blank" rel="noopener">Otwórz kreator strojów ↗</a><button type="button" class="przycisk maly" id="wczytaj">Wczytaj strój z kreatora</button></div>
<label class="szer">…albo wklej kod stroju<input id="kod" class="mono" placeholder="PD2:…" autocomplete="off"></label></div></div>`;
}

// profil etapu w nagłówku (dekoracja)
const PROFIL = `<svg class="profil" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 110 L80 104 L150 96 L210 100 L260 82 L300 86 L360 60 L400 66 L450 40 L480 46 L520 22 L560 30 L600 70 L650 78 L700 74 L760 50 L800 54 L840 34 L880 12 L910 18 L960 62 L1010 84 L1060 80 L1110 92 L1200 96 L1200 120 L0 120 Z"/>
<path class="linia" d="M0 110 L80 104 L150 96 L210 100 L260 82 L300 86 L360 60 L400 66 L450 40 L480 46 L520 22 L560 30 L600 70 L650 78 L700 74 L760 50 L800 54 L840 34 L880 12 L910 18 L960 62 L1010 84 L1060 80 L1110 92 L1200 96"/></svg>`;

// ---------- szablon ----------
function strona(env, s, tytul, tresc, { admin = false } = {}) {
  const nav = s
    ? `<a href="/">Start</a><a href="/druzyna">Moja drużyna</a><a href="/oferty">Oferty</a><a href="/licytacje">Licytacje</a><a href="/zglos">Zgłoś skład</a>${admin ? '<a href="/admin">Admin</a>' : ''}<a href="${env.STRONA_URL}" target="_blank" rel="noopener">Tabela ↗</a>`
    : `<a href="${env.STRONA_URL}" target="_blank" rel="noopener">Tabela ↗</a>`;
  const kto = s
    ? `<div class="kto">${s.avatar ? `<img src="https://cdn.discordapp.com/avatars/${E(s.id)}/${E(s.avatar)}.png?size=64" alt="">` : ''}<span>${E(s.nazwa)}</span><a class="wyloguj" href="/auth/logout">Wyloguj</a></div>`
    : `<a class="przycisk maly" href="/auth/login">Zaloguj przez Discord</a>`;
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(tytul)} · Peloton Dynasty</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
<header class="gora"><div class="w"><a class="logo" href="/"><span class="znak">PD</span>Peloton<b>Dynasty</b></a><nav>${nav}</nav>${kto}</div></header>
<main class="w">${tresc}</main>
<footer class="w stopka">Peloton Dynasty · gra menadżerska na prawdziwych wynikach · <a href="${env.STRONA_URL}">strona gry</a></footer>
</body></html>`;
}
function komunikat(typ, tekst) { return `<div class="komunikat ${typ}">${tekst}</div>`; }

// ---------- strony ----------
async function start(req, env, s) {
  if (!s) {
    return html(strona(env, s, 'Witaj', `
<section class="hero">${PROFIL}
<p class="nadtytul">Sezon 2027 · gra menadżerska</p>
<h1>Zbuduj zespół.<br>Ścigaj się prawdziwymi wynikami.</h1>
<p class="lead">Kupujesz kolarzy w tajnych ofertach, licytujesz się z innymi menadżerami i zbierasz punkty z każdego prawdziwego wyścigu – od Tour Down Under po Il Lombardia.</p>
<a class="przycisk" href="/auth/login"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>Zaloguj przez Discord</a>
<p class="mal">Logujesz się kontem Discord – nie zakładasz nowego konta i nie podajesz hasła.</p>
</section>`));
  }
  const dane = await daneGry(env);
  const moja = mojaDruzyna(dane, s);
  const zgl = await env.DB.prepare("SELECT * FROM zgloszenia_druzyn WHERE discord_id=? ORDER BY id DESC LIMIT 1").bind(s.id).first();
  const runda = await otwartaRunda(env);
  let karta;
  if (moja) {
    karta = `<a class="kafel duzy" href="/druzyna">${stroj((zgl?.status === 'przyjeta' && zgl.stroj) || moja.info?.stroj, moja.info, 84)}
<div><span class="etykieta">Twoja drużyna</span><strong>${E(moja.nazwa)}</strong><span class="mal">${moja.miejsce}. miejsce · ${liczba(moja.punkty)} pkt · ${liczba(moja.kasa)} C</span></div></a>`;
  } else if (zgl && zgl.status === 'oczekuje') {
    karta = `<div class="kafel duzy">${stroj(zgl.stroj, zgl, 84)}<div><span class="etykieta">Zgłoszenie czeka na akceptację</span><strong>${E(zgl.nazwa)}</strong><span class="mal">Boss sprawdzi nazwę i skrót – dostaniesz wiadomość na Discordzie.</span></div></div>`;
  } else if (zgl && zgl.status === 'przyjeta') {
    karta = `<div class="kafel duzy">${stroj(zgl.stroj, zgl, 84)}<div><span class="etykieta">Drużyna przyjęta</span><strong>${E(zgl.nazwa)}</strong><span class="mal">Pojawi się w grze przy najbliższej aktualizacji strony.</span></div></div>`;
  } else {
    karta = `<a class="kafel duzy akcent" href="/zaloz"><div><span class="etykieta">Nie masz jeszcze drużyny</span><strong>Załóż drużynę →</strong>
<span class="mal">${zgl && zgl.status === 'odrzucona' ? `Poprzednie zgłoszenie odrzucone: ${E(zgl.powod || 'bez uzasadnienia')}` : 'Nazwa, skrót, kraj i strój z kreatora – zajmie kilka minut.'}</span></div></a>`;
  }
  return html(strona(env, s, 'Start', `
<section class="powitanie">${PROFIL}<p class="nadtytul">Cześć, ${E(s.nazwa)}</p><h1>Pulpit menadżera</h1></section>
<div class="kafle">${karta}
${runda ? `<a class="kafel akcent" href="/oferty"><span class="etykieta">Okno otwarte do ${E(poPolsku(runda.termin))}</span><strong>Oferty w ciemno →</strong><span class="mal">${E(runda.nazwa)} – wybierz kolarzy i zapieczętuj oferty.</span></a>`
  : '<div class="kafel wkrotce"><span class="etykieta">Okno zamknięte</span><strong>Oferty w ciemno</strong><span class="mal">Termin kolejnego okna poda boss.</span></div>'}
${moja && (dane.licytacje || []).some((l) => l.uczestnicy.includes(moja.nazwa)) ? `<a class="kafel akcent" href="/licytacje"><span class="etykieta">Bierzesz udział</span><strong>Licytacje →</strong><span class="mal">${(dane.licytacje || []).filter((l) => l.uczestnicy.includes(moja.nazwa)).length} licytacji z Twoim udziałem.</span></a>`
  : `<a class="kafel" href="/licytacje"><span class="etykieta">${(dane.licytacje || []).length} trwa</span><strong>Licytacje</strong><span class="mal">Podbij albo spasuj.</span></a>`}
<a class="kafel" href="/zglos"><span class="etykieta">Wyścigi</span><strong>Zgłoś skład</strong><span class="mal">Najbliższe wyścigi i zgłoszenia.</span></a>
</div>`, { admin: jestAdminem(env, s) }));
}

async function druzyna(req, env, s, wiadomosc = '') {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return przekieruj('/');
  const inf = d.info || {};
  const zg = await env.DB.prepare("SELECT id, stroj FROM zgloszenia_druzyn WHERE discord_id=? AND status='przyjeta' ORDER BY id DESC LIMIT 1").bind(s.id).first();
  const kod = zg?.stroj || inf.stroj || '';
  const zmiana = zg ? `<details class="zmiana-stroju"${wiadomosc.includes('blad') ? ' open' : ''}><summary>Zmień strój</summary>
<form method="post" action="/druzyna/stroj" class="formularz">${poleStroju('', 'Zaprojektuj nowy strój w kreatorze (otworzy się w nowej karcie), wróć tutaj i kliknij „Zapisz strój”. Strój nie może być prawie identyczny z cudzym.')}
<button class="przycisk" type="submit">Zapisz strój</button></form>
<script src="/pd-kit.js"></script><script>${KLIENT_STROJ}</script></details>` : '';
  const wiersze = (d.sklad || []).map((k) => `<tr><td class="mono">${E(k.pd)}</td><td>${flaga(env, k.kraj)} <a href="${env.STRONA_URL}/kolarz/${E(k.slug)}.html" target="_blank" rel="noopener">${E(k.kolarz)}</a></td>
<td class="n">${E(k.rocznik)}</td><td class="n">${liczba(k.kontrakt)}</td><td class="n">${liczba(k.wartosc)}</td></tr>`).join('');
  const sponsorzy = [inf.sponsor1, inf.sponsor2].filter(Boolean).join(' – ');
  return html(strona(env, s, d.nazwa, `
<section class="naglowek-druzyny" style="--k1:${E(inf.kolor1 || '#e8e4da')};--k2:${E(inf.kolor2 || '#14161b')}">
${paraStrojow(kod, inf, 132)}
<div><p class="nadtytul">${inf.skrot ? `<span class="skrot">${E(inf.skrot)}</span>` : ''}${flaga(env, inf.kraj)} ${E(KRAJ[inf.kraj] || '')}${inf.miasto ? ' · ' + E(inf.miasto) : ''}</p>
<h1>${E(d.nazwa)}</h1>${sponsorzy ? `<p class="mal">${E(sponsorzy)}</p>` : ''}</div></section>
${wiadomosc}${zmiana}
<div class="liczniki">
<div><span>Miejsce</span><strong>${d.miejsce}.</strong></div>
<div><span>Punkty</span><strong>${liczba(d.punkty)}</strong></div>
<div><span>Kasa</span><strong>${liczba(d.kasa)} <small>C</small></strong></div>
<div><span>Kolarzy</span><strong>${(d.sklad || []).length}</strong></div></div>
<h2>Skład</h2>
<div class="tabela"><table><thead><tr><th>PD</th><th>Kolarz</th><th class="n">Rocznik</th><th class="n">Kontrakt</th><th class="n">Wartość</th></tr></thead>
<tbody>${wiersze || '<tr><td colspan="5" class="pusto">Skład jest pusty – kolarzy kupisz w oknie ofert.</td></tr>'}</tbody></table></div>
<p class="mal">Dane z ${E((dane.aktualizacja || '').replace('T', ' ').slice(0, 16))} UTC. Historia, wyniki i ruchy kadrowe: <a href="${env.STRONA_URL}" target="_blank" rel="noopener">strona gry</a>.</p>`,
    { admin: jestAdminem(env, s) }));
}

async function druzynaStroj(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const zg = await env.DB.prepare("SELECT id FROM zgloszenia_druzyn WHERE discord_id=? AND status='przyjeta' ORDER BY id DESC LIMIT 1").bind(s.id).first();
  if (!zg) return przekieruj('/druzyna');
  const f = await req.formData();
  const w = await sprawdzStroj(env, f.get('stroj'), zg.id);
  if (w.blad) return druzyna(req, env, s, komunikat('blad', E(w.blad)));
  await env.DB.prepare('UPDATE zgloszenia_druzyn SET stroj=?, kolor1=?, kolor2=? WHERE id=?').bind(w.kod, w.st.c1, w.st.c2, zg.id).run();
  return druzyna(req, env, s, komunikat('ok', 'Nowy strój zapisany. Tutaj widać go od razu, na stronie gry pojawi się po najbliższej synchronizacji (do 30 minut).'));
}

function formularz(env, w = {}, bledy = []) {
  const opcjeKraj = KRAJE.map(([k, n]) => `<option value="${k}"${w.kraj === k ? ' selected' : ''}>${E(n)}</option>`).join('');
  return `${bledy.length ? komunikat('blad', '<ul>' + bledy.map((b) => `<li>${E(b)}</li>`).join('') + '</ul>') : ''}
<form method="post" action="/zaloz" class="formularz" id="f">
<div class="pola">
<label class="szer">Nazwa drużyny<input name="nazwa" required minlength="4" maxlength="40" value="${E(w.nazwa)}" placeholder="np. Baltic Breeze Cycling">
<small>Fikcyjna, nie obraźliwa, brzmiąca jak zespół kolarski. Nie może to być nazwa prawdziwej grupy.</small></label>
<label>Skrót<input name="skrot" required pattern="[A-Za-z]{3}" maxlength="3" value="${E(w.skrot)}" placeholder="BBC" class="mono duze">
<small>3 litery, jak kody UCI. Unikalny.</small></label>
<label>Kraj<select name="kraj" required><option value="">– wybierz –</option>${opcjeKraj}</select></label>
<label>Siedziba (miasto)<input name="miasto" maxlength="40" value="${E(w.miasto)}" placeholder="opcjonalnie"></label>
<label>Sponsor tytularny<input name="sponsor1" maxlength="30" value="${E(w.sponsor1)}" placeholder="opcjonalnie, fikcyjny"></label>
<label>Drugi sponsor<input name="sponsor2" maxlength="30" value="${E(w.sponsor2)}" placeholder="opcjonalnie, fikcyjny"></label>
</div>
<fieldset class="barwy"><legend>Strój</legend>
${poleStroju(w.stroj, 'Strój projektujesz w kreatorze (otworzy się w nowej karcie). Gotowy strój zapisuje się w tej przeglądarce – po powrocie tutaj pojawi się sam. Nazwę, skrót i sponsora z kreatora wpiszę za Ciebie, jeśli pola są puste.')}
</fieldset>
<button class="przycisk" type="submit">Wyślij zgłoszenie</button>
<p class="mal">Zgłoszenie sprawdza boss gry. Jedna osoba – jedna drużyna.</p>
</form>
<script src="/pd-kit.js"></script>
<script>
const sk=document.getElementById('f').skrot; sk.addEventListener('input',()=>{sk.value=sk.value.replace(/[^a-z]/gi,'').toUpperCase()});
${KLIENT_STROJ}
</script>`;
}

async function zaloz(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  if (mojaDruzyna(dane, s)) return przekieruj('/druzyna');
  const czeka = await env.DB.prepare("SELECT id FROM zgloszenia_druzyn WHERE discord_id=? AND status IN ('oczekuje','przyjeta')").bind(s.id).first();
  if (czeka) return przekieruj('/');
  const tytul = '<section class="powitanie">' + PROFIL + '<p class="nadtytul">Nowy zespół</p><h1>Załóż drużynę</h1></section>';
  if (req.method === 'GET') return html(strona(env, s, 'Załóż drużynę', tytul + formularz(env), { admin: jestAdminem(env, s) }));

  const f = await req.formData();
  const w = {};
  for (const k of ['nazwa', 'skrot', 'kraj', 'miasto', 'sponsor1', 'sponsor2', 'stroj']) w[k] = String(f.get(k) || '').trim().replace(/\s+/g, ' ');
  w.skrot = w.skrot.toUpperCase();
  const bledy = [];
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .&'’-]{2,39}$/u.test(w.nazwa)) bledy.push('Nazwa: 3–40 znaków, litery, cyfry, spacje i - . & \'.');
  if (!/^[A-Z]{3}$/.test(w.skrot)) bledy.push('Skrót: dokładnie 3 litery.');
  if (!KRAJ[w.kraj]) bledy.push('Wybierz kraj z listy.');
  const ks = await sprawdzStroj(env, w.stroj);
  if (ks.blad) bledy.push(ks.blad);
  else { w.stroj = ks.kod; w.kolor1 = ks.st.c1; w.kolor2 = ks.st.c2; }
  w.wzor = 'jednolita';
  for (const k of ['miasto', 'sponsor1', 'sponsor2']) if (w[k] && !/^[\p{L}\p{N} .&'’-]{1,40}$/u.test(w[k])) bledy.push(`Pole ${k}: tylko litery, cyfry i spacje.`);
  const male = w.nazwa.toLowerCase();
  const zajete = Object.keys(dane.druzyny || {}).map((n) => n.toLowerCase());
  const skroty = Object.values(dane.druzyny || {}).map((d) => (d.info?.skrot || '').toUpperCase());
  const wBazie = await env.DB.prepare("SELECT nazwa, skrot FROM zgloszenia_druzyn WHERE status IN ('oczekuje','przyjeta')").all();
  for (const r of wBazie.results || []) { zajete.push(r.nazwa.toLowerCase()); skroty.push(r.skrot); }
  if (zajete.includes(male)) bledy.push('Taka nazwa jest już zajęta.');
  if (skroty.includes(w.skrot)) bledy.push('Taki skrót jest już zajęty.');
  if (bledy.length) return html(strona(env, s, 'Załóż drużynę', tytul + formularz(env, w, bledy), { admin: jestAdminem(env, s) }), 400);

  await env.DB.prepare(`INSERT INTO zgloszenia_druzyn (discord_id, menadzer, nazwa, skrot, kraj, kolor1, kolor2, wzor, miasto, sponsor1, sponsor2, stroj, utworzono)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(s.id, s.nazwa, w.nazwa, w.skrot, w.kraj, w.kolor1, w.kolor2, w.wzor, w.miasto, w.sponsor1, w.sponsor2, w.stroj, teraz()).run();
  return przekieruj('/');
}

async function admin(req, env, s) {
  if (!jestAdminem(env, s)) return html(strona(env, s, 'Brak dostępu', komunikat('blad', 'Ta strona jest tylko dla bossa gry.')), 403);
  if (req.method === 'POST') {
    const f = await req.formData();
    const id = Number(f.get('id'));
    const decyzja = f.get('decyzja');
    const powod = String(f.get('powod') || '').trim().slice(0, 200);
    if (decyzja === 'przyjmij') await env.DB.prepare("UPDATE zgloszenia_druzyn SET status='przyjeta', decyzja=? WHERE id=? AND status='oczekuje'").bind(teraz(), id).run();
    if (decyzja === 'odrzuc') await env.DB.prepare("UPDATE zgloszenia_druzyn SET status='odrzucona', powod=?, decyzja=? WHERE id=? AND status='oczekuje'").bind(powod || 'bez uzasadnienia', teraz(), id).run();
    return przekieruj('/admin');
  }
  const wszystkie = (await env.DB.prepare('SELECT * FROM zgloszenia_druzyn ORDER BY id DESC LIMIT 300').all()).results || [];
  const czeka = wszystkie.filter((z) => z.status === 'oczekuje');
  const zeStrojem = wszystkie.filter((z) => z.stroj && z.status !== 'odrzucona');
  const podobny = (z) => {
    const st = z.status === 'oczekuje' && dekoduj(z.stroj);
    const n = st && najpodobniejszy(st, zeStrojem.filter((x) => x.id !== z.id));
    return n && n.sim >= 0.72 ? `<br><span class="status odrzucona">strój podobny do: ${E(n.nazwa)} (${Math.round(n.sim * 100)}%)</span>` : '';
  };
  const dane = await daneGry(env);
  const karta = (z) => `<article class="zgloszenie">${stroj(z.stroj, z, 72)}
<div class="opis"><strong>${E(z.nazwa)}</strong> <span class="skrot">${E(z.skrot)}</span><br>
<span class="mal">${flaga(env, z.kraj)} ${E(KRAJ[z.kraj] || z.kraj)}${z.miasto ? ' · ' + E(z.miasto) : ''}${z.sponsor1 ? ' · ' + E([z.sponsor1, z.sponsor2].filter(Boolean).join(' – ')) : ''}</span><br>
<span class="mal">Menadżer: ${E(z.menadzer)} · Discord ID <span class="mono">${E(z.discord_id)}</span> · ${E(z.utworzono.slice(0, 16).replace('T', ' '))}</span>${podobny(z)}</div>
${z.status === 'oczekuje' ? `<form method="post" class="decyzja"><input type="hidden" name="id" value="${z.id}">
<button class="przycisk maly" name="decyzja" value="przyjmij">Przyjmij</button>
<input name="powod" placeholder="powód odrzucenia" maxlength="200"><button class="przycisk maly drugi" name="decyzja" value="odrzuc">Odrzuć</button></form>`
    : `<span class="status ${z.status}">${z.status}${z.powod ? ': ' + E(z.powod) : ''}</span>`}</article>`;
  return html(strona(env, s, 'Admin', `
<section class="powitanie">${PROFIL}<p class="nadtytul">Panel bossa</p><h1>Admin</h1></section>
<div class="kafle"><a class="kafel akcent" href="/admin/rozlicz"><span class="etykieta">Wyniki</span><strong>Rozlicz wyścig →</strong><span class="mal">Wrzuć strony wyników – automat policzy punkty i kasę.</span></a></div>
${await sekcjaRund(env)}
<h2>Drużyny</h2>
<p class="mal">Przyjęte drużyny automat dopisuje do gry (dane/gracze.csv) co 30 minut albo po ręcznym uruchomieniu „Synchronizuj panel” na GitHubie.</p>
<h2>Czekają (${czeka.length})</h2>${czeka.map(karta).join('') || '<p class="pusto">Brak nowych zgłoszeń.</p>'}
<h2>Wszystkie</h2>${wszystkie.filter((z) => z.status !== 'oczekuje').map(karta).join('') || '<p class="pusto">Jeszcze nic.</p>'}
${dane.zasady?.testy ? SEKCJA_RESETU : ''}`, { admin: true }));
}

// ---------- czyszczenie testów przed startem gry ----------
const SEKCJA_RESETU = `<h2>Czyszczenie testów</h2>
<div class="komunikat info">Przed startem gry. Kasuje składy, kasę, transfery, licytacje, priorytety, kary, wyniki i rozliczenia, a w panelu okna ofert, koperty, przebicia, zgłoszenia składów i kolarzy spoza bazy.
<b>Drużyny zostają</b> (ze strojami) i dostają od nowa budżet startowy. Po użyciu ta sekcja znika – automat przestawia w config.ini <span class="mono">testy = nie</span>.</div>
<form method="post" action="/admin/reset" class="nowa-runda"><input name="potwierdz" placeholder="wpisz RESET" required pattern="RESET" autocomplete="off"><button class="przycisk maly drugi">Wyczyść stan testowy</button></form>`;
async function adminReset(req, env, s) {
  const tytul = `<section class="powitanie">${PROFIL}<p class="nadtytul">Panel bossa</p><h1>Czyszczenie testów</h1></section>`;
  const wynik = (typ, t) => html(strona(env, s, 'Czyszczenie testów', tytul + komunikat(typ, t) + '<p><a href="/admin">← Admin</a></p>', { admin: true }));
  const f = await req.formData();
  if (String(f.get('potwierdz') || '').trim() !== 'RESET') return wynik('blad', 'Wpisz RESET wielkimi literami, żeby potwierdzić.');
  const dane = await daneGry(env);
  if (!dane.zasady?.testy) return wynik('blad', 'Tryb testowy jest wyłączony (config.ini: testy = nie). Nic nie wyczyszczono.');
  if (!env.GITHUB_TOKEN) return wynik('blad', 'Brak sekretu GITHUB_TOKEN w panelu – automat nie ruszy.');
  try {
    await uruchomSkrypt(env, 'reset_testow.py --tak');
  } catch (e) {
    return wynik('blad', 'Nie udało się uruchomić automatu: ' + E(e.message) + '. Nic nie wyczyszczono.');
  }
  await env.DB.batch(['przebicia', 'oferty', 'kolarze_spoza', 'rundy', 'zgloszenia_skladu', 'zadania'].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
  return wynik('ok', 'Panel wyczyszczony. Automat czyści pliki gry i wpisuje budżety – za 2–3 minuty strona gry i panel pokażą czysty stan. Przebieg: GitHub → Actions → „Uruchom skrypt”.');
}

// ---------- oferty w ciemno ----------
async function oferty(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  const tytul = '<section class="powitanie">' + PROFIL + '<p class="nadtytul">Oferty w ciemno</p><h1>Okno transferowe</h1></section>';
  if (!d) return html(strona(env, s, 'Oferty', tytul + komunikat('info', 'Oferty składa drużyna przyjęta do gry. <a href="/">Wróć na pulpit</a>.'), { admin: jestAdminem(env, s) }));
  const runda = await otwartaRunda(env);
  if (!runda) {
    const ost = await env.DB.prepare("SELECT * FROM rundy ORDER BY termin DESC LIMIT 1").first();
    return html(strona(env, s, 'Oferty', tytul + komunikat('info', 'Okno ofert jest zamknięte.' + (ost ? ` Ostatnie: ${E(ost.nazwa)} (termin ${E(poPolsku(ost.termin))}) – ${ost.status === 'rozstrzygnieta' ? 'rozstrzygnięte, sprawdź skład.' : 'czeka na otwarcie kopert przez automat.'}` : '')), { admin: jestAdminem(env, s) }));
  }
  return html(strona(env, s, 'Oferty', stronaOfert(runda), { admin: jestAdminem(env, s) }));
}

async function apiRynek(req, env, s) {
  if (!s) return json({ blad: 'Zaloguj się.' }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: 'Nie masz drużyny w grze.' }, 403);
  const runda = await otwartaRunda(env);
  const moja = runda ? await env.DB.prepare('SELECT wyslano FROM oferty WHERE runda_id=? AND discord_id=?').bind(runda.id, s.id).first() : null;
  const spoza = runda ? (await env.DB.prepare("SELECT slug, imie, kraj, data_ur FROM kolarze_spoza WHERE runda_id=? AND discord_id=? AND status!='odrzucony'").bind(runda.id, s.id).all()).results || [] : [];
  return json({ kasa: d.kasa, sklad: (d.sklad || []).length, zasady: dane.zasady || {}, wolni: dane.wolni || [], strona: env.STRONA_URL, wyslano: moja?.wyslano || null, kraje: KRAJE, spoza });
}

async function apiOferty(req, env, s) {
  if (!s) return json({ blad: 'Zaloguj się.' }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: 'Nie masz drużyny w grze.' }, 403);
  const runda = await otwartaRunda(env);
  let b;
  try { b = await req.json(); } catch { return json({ blad: 'Zły format.' }, 400); }
  if (!runda || Number(b.runda) !== runda.id) return json({ blad: 'Okno ofert jest już zamknięte.' }, 409);
  const k = String(b.koperta || '');
  if (k.length > 60000) return json({ blad: 'Za dużo ofert w jednej kopercie.' }, 413);
  if (rundaKoperty(k) !== runda.drand) return json({ blad: 'Koperta nie jest zamknięta na termin tego okna.' }, 400);
  const t = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO oferty (runda_id, discord_id, druzyna, koperta, wyslano) VALUES (?,?,?,?,?)
ON CONFLICT(runda_id, discord_id) DO UPDATE SET koperta=excluded.koperta, wyslano=excluded.wyslano, druzyna=excluded.druzyna`).bind(runda.id, s.id, d.nazwa, k, t).run();
  return json({ ok: true, wyslano: t });
}

// kolarz spoza bazy: zgłoszenie do sprawdzenia przez bossa (pkt 5.1)
const BAZY = /(^|\.)(procyclingstats\.com|firstcycling\.com|cqranking\.com|cyclingdatabase\.|cycling-?db|.*cycling.*)$/i;
const slugify = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function apiSpoza(req, env, s) {
  if (!s) return json({ blad: 'Zaloguj się.' }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: 'Nie masz drużyny w grze.' }, 403);
  const runda = await otwartaRunda(env);
  if (!runda) return json({ blad: 'Okno ofert jest zamknięte.' }, 409);
  let b;
  try { b = await req.json(); } catch { return json({ blad: 'Zły format.' }, 400); }
  const imie = String(b.imie || '').trim().replace(/\s+/g, ' ');
  const data = String(b.data_ur || '');
  if (!/^[\p{L}][\p{L} .'’-]{2,59}$/u.test(imie)) return json({ blad: 'Podaj imię i nazwisko.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return json({ blad: 'Podaj datę urodzenia.' }, 400);
  if (Number(data.slice(0, 4)) > Number(dane.sezon || 2027) - 18) return json({ blad: `Kolarz musi mieć skończone 18 lat w sezonie ${dane.sezon} – urodzony najpóźniej w ${Number(dane.sezon || 2027) - 18} (pkt 2.2).` }, 400);
  if (!KRAJ[b.kraj]) return json({ blad: 'Wybierz narodowość.' }, 400);
  let url;
  try { url = new URL(String(b.link || '')); } catch { return json({ blad: 'Podaj poprawny link.' }, 400); }
  if (!/^https?:$/.test(url.protocol) || !BAZY.test(url.hostname)) return json({ blad: 'Link musi prowadzić do bazy kolarskiej (PCS, FirstCycling, CQ Ranking…).' }, 400);
  const pcs = url.hostname.endsWith('procyclingstats.com') && url.pathname.match(/\/rider\/([a-z0-9-]+)/);
  const slug = pcs ? pcs[1] : slugify(imie);
  if ((dane.wolni || []).some((w) => w[0] === slug)) return json({ blad: 'Ten kolarz jest już na liście wolnych – wyszukaj go i złóż zwykłą ofertę.' }, 409);
  if (Object.values(dane.druzyny || {}).some((x) => (x.sklad || []).some((k) => k.slug === slug))) return json({ blad: 'Ten kolarz jest już w składzie innej drużyny.' }, 409);
  const juz = await env.DB.prepare('SELECT id FROM kolarze_spoza WHERE runda_id=? AND discord_id=? AND slug=?').bind(runda.id, s.id, slug).first();
  if (!juz) await env.DB.prepare('INSERT INTO kolarze_spoza (runda_id, discord_id, druzyna, slug, imie, data_ur, kraj, link, utworzono) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(runda.id, s.id, d.nazwa, slug, imie, data, b.kraj, url.href.slice(0, 300), teraz()).run();
  return json({ ok: true, slug, imie, kraj: b.kraj, data_ur: data });
}
async function sekcjaSpoza(env) {
  const r = (await env.DB.prepare("SELECT * FROM kolarze_spoza ORDER BY status='oczekuje' DESC, id DESC LIMIT 60").all()).results || [];
  if (!r.length) return '';
  const wiersze = r.map((z) => `<tr><td><b>${E(z.imie)}</b><br><span class="mal mono">${E(z.slug)}</span></td><td>${E(z.data_ur)}</td><td>${E(KRAJ[z.kraj] || z.kraj)}</td>
<td><a href="${E(z.link)}" target="_blank" rel="noopener noreferrer">sprawdź ↗</a></td><td>${E(z.druzyna)}</td>
<td>${z.status === 'oczekuje' ? `<form method="post" action="/admin/spoza" class="decyzja"><input type="hidden" name="id" value="${z.id}"><button class="przycisk maly" name="decyzja" value="przyjmij">Przyjmij</button><input name="powod" placeholder="powód" maxlength="120"><button class="przycisk maly drugi" name="decyzja" value="odrzuc">Odrzuć</button></form>`
    : `<span class="status ${z.status === 'przyjety' ? 'przyjeta' : 'odrzucona'}">${z.status}${z.powod ? ': ' + E(z.powod) : ''}</span>`}</td></tr>`).join('');
  const n = r.filter((z) => z.status === 'oczekuje').length;
  return `<h2>Kolarze spoza bazy${n ? ` (${n} czeka)` : ''}</h2><p class="mal">Sprawdź link: czy kolarz istnieje, ma 18 lat i dane się zgadzają. Okno ofert rozstrzygnie się dopiero po decyzji o wszystkich zgłoszeniach z tego okna.</p>
<div class="tabela"><table><thead><tr><th>Kolarz</th><th>Ur.</th><th>Kraj</th><th>Link</th><th>Drużyna</th><th></th></tr></thead><tbody>${wiersze}</tbody></table></div>`;
}
async function adminSpoza(req, env) {
  const f = await req.formData();
  const z = await env.DB.prepare('SELECT * FROM kolarze_spoza WHERE id=?').bind(Number(f.get('id'))).first();
  if (z && z.status === 'oczekuje') {
    const przyjmij = f.get('decyzja') === 'przyjmij';
    // decyzja dotyczy kolarza (wszystkich zgłoszeń tego identyfikatora w tym oknie)
    await env.DB.prepare('UPDATE kolarze_spoza SET status=?, powod=? WHERE runda_id=? AND slug=?')
      .bind(przyjmij ? 'przyjety' : 'odrzucony', przyjmij ? null : (String(f.get('powod') || '').trim().slice(0, 120) || 'bez uzasadnienia'), z.runda_id, z.slug).run();
  }
  return przekieruj('/admin');
}

async function adminRundy(req, env) {
  const f = await req.formData();
  if (f.get('akcja') === 'usun') {
    const id = Number(f.get('id'));
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM oferty WHERE runda_id=?').bind(id).first();
    if (!n.n) await env.DB.prepare("DELETE FROM rundy WHERE id=? AND status='otwarta'").bind(id).run();
    return przekieruj('/admin');
  }
  const nazwa = String(f.get('nazwa') || '').trim().slice(0, 60);
  const data = String(f.get('data') || ''), godz = String(f.get('godz') || '');
  if (!nazwa || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(godz)) return przekieruj('/admin');
  const termin = warszawa(data, godz);
  if (termin.getTime() < Date.now() + 60000) return przekieruj('/admin');
  await env.DB.prepare('INSERT INTO rundy (nazwa, termin, drand, utworzono) VALUES (?,?,?,?)').bind(nazwa, termin.toISOString(), rundaDrand(termin.getTime()), teraz()).run();
  return przekieruj('/admin');
}

async function sekcjaRund(env) {
  const r = (await env.DB.prepare('SELECT r.*, (SELECT COUNT(*) FROM oferty o WHERE o.runda_id=r.id) AS koperty FROM rundy r ORDER BY termin DESC LIMIT 20').all()).results || [];
  const wiersze = r.map((x) => `<tr><td>${E(x.nazwa)}</td><td>${E(poPolsku(x.termin))}</td><td class="n">${x.koperty}</td><td>${x.status === 'rozstrzygnieta' ? '<span class="status przyjeta">rozstrzygnięta</span>' : new Date(x.termin) > new Date() ? '<span class="status">otwarta</span>' : '<span class="status odrzucona">czeka na automat</span>'}</td>
<td>${x.status === 'otwarta' && !x.koperty ? `<form method="post" action="/admin/rundy"><input type="hidden" name="id" value="${x.id}"><button class="przycisk maly drugi" name="akcja" value="usun">Usuń</button></form>` : ''}</td></tr>`).join('');
  return (await sekcjaSpoza(env)) + `<h2>Okna ofert</h2>
<form method="post" action="/admin/rundy" class="nowa-runda"><input name="nazwa" placeholder="np. Runda 1 – oferty w ciemno" required maxlength="60">
<input type="date" name="data" required><input type="time" name="godz" value="20:00" required><button class="przycisk maly" name="akcja" value="dodaj">Otwórz okno</button></form>
<p class="mal">Termin podajesz w czasie polskim. Koperty otwierają się minutę po terminie (drand), a automat „Synchronizuj panel” rozstrzyga oferty przy najbliższym uruchomieniu – albo od razu, gdy klikniesz Run workflow na GitHubie.</p>
<div class="tabela"><table><thead><tr><th>Okno</th><th>Termin</th><th class="n">Koperty</th><th>Stan</th><th></th></tr></thead><tbody>${wiersze || '<tr><td colspan="5" class="pusto">Brak okien.</td></tr>'}</tbody></table></div>`;
}

// API dla automatu: okna po terminie i ich koperty; oznaczenie rozstrzygnięcia
async function apiRundy(req, env, url) {
  const klucz = await hmacHex(env.SESJA_KLUCZ, 'panel-api');
  if (!rowne((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), klucz)) return json({ blad: 'brak dostępu' }, 401);
  if (req.method === 'POST') {
    const b = await req.json();
    await env.DB.prepare("UPDATE rundy SET status='rozstrzygnieta', wynik=? WHERE id=?").bind(String(b.wynik || '').slice(0, 20000), Number(b.id)).run();
    return json({ ok: true });
  }
  const gotowe = (await env.DB.prepare("SELECT * FROM rundy WHERE status='otwarta' AND termin <= ? ORDER BY termin").bind(teraz()).all()).results || [];
  const wynik = [];
  for (const r of gotowe) {
    if (czasDrand(r.drand) > new Date()) continue;
    const k = (await env.DB.prepare('SELECT discord_id, druzyna, koperta, wyslano FROM oferty WHERE runda_id=? ORDER BY wyslano').bind(r.id).all()).results || [];
    const sp = (await env.DB.prepare('SELECT slug, imie, data_ur, kraj, link, status, powod FROM kolarze_spoza WHERE runda_id=?').bind(r.id).all()).results || [];
    wynik.push({ ...r, koperty: k, spoza: sp });
  }
  return json({ rundy: wynik });
}

// ---------- licytacje ----------
async function przebiciaAktywne(env, dane) {
  const klucze = (dane.licytacje || []).map((l) => l.klucz);
  if (!klucze.length) return [];
  const r = await env.DB.prepare(`SELECT * FROM przebicia WHERE klucz IN (${klucze.map(() => '?').join(',')}) ORDER BY czas, id`).bind(...klucze).all();
  return r.results || [];
}
async function licytacje(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  return html(strona(env, s, 'Licytacje', stronaLicytacji().replace('<!--profil-->', PROFIL), { admin: jestAdminem(env, s) }));
}
async function apiLicytacje(req, env, s) {
  if (!s) return json({ blad: 'Zaloguj się.' }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  const prz = await przebiciaAktywne(env, dane);
  if (req.method === 'POST') {
    if (!d) return json({ blad: 'Nie masz drużyny w grze.' }, 403);
    let b;
    try { b = await req.json(); } catch { return json({ blad: 'Zły format.' }, 400); }
    const akcja = b.akcja === 'pas' ? 'pas' : 'podbij';
    const kwota = Math.floor(Number(b.kwota));
    const blad = sprawdz(dane, prz, String(b.klucz), d.nazwa, akcja, kwota);
    if (blad) return json({ blad }, 400);
    await env.DB.prepare('INSERT INTO przebicia (klucz, slug, discord_id, druzyna, tresc, czas) VALUES (?,?,?,?,?,?)')
      .bind(String(b.klucz), String(b.klucz).split('|')[0], s.id, d.nazwa, akcja === 'pas' ? 'pas' : String(kwota), teraz()).run();
    return json({ ok: true });
  }
  const { wyn, lic } = stanWszystkich(dane, prz);
  return json({ druzyna: d?.nazwa || '', strona: env.STRONA_URL,
    licytacje: lic.map((l) => ({ ...l, stan: wyn[l.klucz], min: minimum(wyn[l.klucz].cena, wyn[l.klucz].lider, dane.zasady) })) });
}
// eksport przebić dla automatu (licytacje.py --offline)
async function apiPrzebicia(req, env) {
  const klucz = await hmacHex(env.SESJA_KLUCZ, 'panel-api');
  if (!rowne((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), klucz)) return json({ blad: 'brak dostępu' }, 401);
  const dane = await daneGry(env);
  return json({ przebicia: await przebiciaAktywne(env, dane) });
}

// ---------- rozliczanie wyścigów (admin) ----------
async function apiAdminRozlicz(req, env, s, url) {
  if (!jestAdminem(env, s)) return json({ blad: 'Tylko dla bossa.' }, 403);
  if (!env.GITHUB_TOKEN) return json({ blad: 'Brak sekretu GITHUB_TOKEN – zobacz instrukcję.' }, 500);
  if (url.pathname === '/api/admin/zadania') {
    return json({ zadania: (await env.DB.prepare('SELECT * FROM zadania ORDER BY id DESC LIMIT 15').all()).results || [] });
  }
  if (req.method !== 'POST') return json({ blad: 'POST' }, 405);
  const b = await req.json();
  try {
    if (url.pathname === '/api/admin/blob') {
      const b64 = String(b.b64 || '');
      if (!b64 || b64.length > 20e6) return json({ blad: 'Plik pusty albo za duży (max ok. 15 MB).' }, 413);
      return json({ sha: await wyslijBlob(env, b64) });
    }
    const pliki = (b.pliki || []).filter((p) => /^[0-9a-f]{40}$/.test(p.sha)).slice(0, 80);
    if (!pliki.length) return json({ blad: 'Brak plików.' }, 400);
    const znacznik = teraz().slice(0, 19).replace(/[-:T]/g, '');
    const nazwy = pliki.map((p, i) => ({ sha: p.sha, nazwa: `panel_${znacznik}_${String(i + 1).padStart(2, '0')}_${String(p.nazwa).replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80)}` }));
    const opis = `${b.typ === 'n' ? 'etapowy' : 'jednodniowy'}: ${pliki.length} ${pliki.length === 1 ? 'plik' : 'pliki'} (${pliki.slice(0, 3).map((p) => p.nazwa).join(', ')}${pliki.length > 3 ? '…' : ''})`;
    const z = await env.DB.prepare('INSERT INTO zadania (typ, opis, pliki, utworzono) VALUES (?,?,?,?) RETURNING id').bind('rozlicz', opis.slice(0, 300), pliki.length, teraz()).first();
    await zlecRozliczenie(env, nazwy, opis.slice(0, 80), z.id);
    return json({ ok: true, id: z.id });
  } catch (e) {
    return json({ blad: String(e.message || e) }, 502);
  }
}
async function apiZadania(req, env) {
  const klucz = await hmacHex(env.SESJA_KLUCZ, 'panel-api');
  if (!rowne((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), klucz)) return json({ blad: 'brak dostępu' }, 401);
  const b = await req.json();
  await env.DB.prepare('UPDATE zadania SET status=?, wynik=?, zakonczono=? WHERE id=?').bind(b.status === 'ok' ? 'ok' : 'blad', String(b.wynik || '').slice(-30000), teraz(), Number(b.id)).run();
  return json({ ok: true });
}

// ---------- zgłoszenia składów ----------
async function zglos(req, env, s, url) {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  const adm = { admin: jestAdminem(env, s) };
  if (!d) return html(strona(env, s, 'Zgłoś skład', komunikat('info', 'Zgłoszenia składa drużyna przyjęta do gry.'), adm));
  const wid = decodeURIComponent(url.pathname.slice('/zglos/'.length));
  if (url.pathname === '/zglos' || !wid) {
    const r = (await env.DB.prepare('SELECT wyscig, sklad, priorytet FROM zgloszenia_skladu WHERE discord_id=?').bind(s.id).all()).results || [];
    const moje = Object.fromEntries(r.map((z) => [z.wyscig, { n: JSON.parse(z.sklad).length, prio: !!z.priorytet }]));
    return html(strona(env, s, 'Zgłoś skład', `<section class="powitanie">${PROFIL}<p class="nadtytul">Zgłoszenia</p><h1>Zgłoś skład</h1></section>` + stronaListy(dane, moje, E, poPolsku), adm));
  }
  const w = (dane.kalendarz || []).find((x) => x[0] === wid);
  if (!w) return html(strona(env, s, 'Zgłoś skład', komunikat('blad', 'Nie ma takiego wyścigu. <a href="/zglos">Wróć do listy</a>.'), adm), 404);
  const z = await env.DB.prepare('SELECT * FROM zgloszenia_skladu WHERE wyscig=? AND discord_id=?').bind(wid, s.id).first();
  return html(strona(env, s, w[1], `<section class="powitanie">${PROFIL}<p class="nadtytul"><a href="/zglos">← Zgłoś skład</a> · ${E(w[4])} · ${E(w[2])}</p><h1>${E(w[1])}</h1></section>`
    + stronaFormularza(w, d, dane, z, E, poPolsku, env.STRONA_URL), adm));
}
async function apiZglos(req, env, s) {
  if (!s) return json({ blad: 'Zaloguj się.' }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: 'Nie masz drużyny w grze.' }, 403);
  let b;
  try { b = await req.json(); } catch { return json({ blad: 'Zły format.' }, 400); }
  const w = (dane.kalendarz || []).find((x) => x[0] === String(b.wyscig));
  const v = sprawdzZgloszenie(w, d, dane, b);
  if (typeof v === 'string') return json({ blad: v }, 400);
  const t = teraz();
  await env.DB.prepare(`INSERT INTO zgloszenia_skladu (wyscig, discord_id, druzyna, sklad, rezerwa, priorytet, czas) VALUES (?,?,?,?,?,?,?)
ON CONFLICT(wyscig, discord_id) DO UPDATE SET druzyna=excluded.druzyna, sklad=excluded.sklad, rezerwa=excluded.rezerwa, priorytet=excluded.priorytet, czas=excluded.czas`)
    .bind(w[0], s.id, d.nazwa, JSON.stringify(v.sklad), JSON.stringify(v.rez), b.priorytet ? 1 : 0, t).run();
  return json({ ok: true, czas: t });
}
async function apiZgloszenia(req, env, url) {
  const klucz = await hmacHex(env.SESJA_KLUCZ, 'panel-api');
  if (!rowne((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), klucz)) return json({ blad: 'brak dostępu' }, 401);
  const r = (await env.DB.prepare('SELECT * FROM zgloszenia_skladu WHERE wyscig=?').bind(url.searchParams.get('wyscig') || '').all()).results || [];
  return json({ zgloszenia: r.map((z) => ({ discord_id: z.discord_id, druzyna: z.druzyna, czas: z.czas, tresc: trescZgloszenia(z) })) });
}

// ---------- logowanie Discord ----------
async function logowanie(req, env) {
  const stan = b64u(crypto.getRandomValues(new Uint8Array(18)));
  const p = new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, redirect_uri: env.PANEL_URL + '/auth/callback', response_type: 'code', scope: 'identify', state: stan, prompt: 'none' });
  return przekieruj('https://discord.com/oauth2/authorize?' + p, { 'Set-Cookie': `pd_stan=${stan}; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600` });
}
async function powrot(req, env) {
  const url = new URL(req.url);
  const kod = url.searchParams.get('code');
  const stan = url.searchParams.get('state');
  if (!kod || !stan || stan !== ciastka(req).pd_stan) return html(strona(env, null, 'Błąd logowania', komunikat('blad', 'Logowanie przerwane albo wygasło. <a href="/auth/login">Spróbuj jeszcze raz</a>.')), 400);
  const t = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: kod, redirect_uri: env.PANEL_URL + '/auth/callback' }),
  });
  if (!t.ok) return html(strona(env, null, 'Błąd logowania', komunikat('blad', 'Discord nie potwierdził logowania. <a href="/auth/login">Spróbuj jeszcze raz</a>.')), 502);
  const { access_token } = await t.json();
  const u = await (await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + access_token } })).json();
  if (!u.id) return html(strona(env, null, 'Błąd logowania', komunikat('blad', 'Nie udało się pobrać konta Discord.')), 502);
  const nazwa = u.global_name || u.username;
  await env.DB.prepare(`INSERT INTO uzytkownicy (discord_id, nazwa, avatar, utworzono, ostatnio) VALUES (?,?,?,?,?)
ON CONFLICT(discord_id) DO UPDATE SET nazwa=excluded.nazwa, avatar=excluded.avatar, ostatnio=excluded.ostatnio`).bind(u.id, nazwa, u.avatar || '', teraz(), teraz()).run();
  const h = new Headers({ Location: '/' });
  h.append('Set-Cookie', await ciastkoSesji(env, { id: u.id, nazwa, avatar: u.avatar || '' }));
  h.append('Set-Cookie', 'pd_stan=; Path=/auth; Max-Age=0');
  return new Response(null, { status: 302, headers: h });
}

// ---------- API dla automatu GitHuba ----------
async function apiDruzyny(req, env) {
  const klucz = await hmacHex(env.SESJA_KLUCZ, 'panel-api');
  const naglowek = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!rowne(naglowek, klucz)) return json({ blad: 'brak dostępu' }, 401);
  const r = await env.DB.prepare("SELECT nazwa, skrot, kraj, kolor1, kolor2, wzor, miasto, sponsor1, sponsor2, stroj, menadzer, discord_id, decyzja FROM zgloszenia_druzyn WHERE status='przyjeta' ORDER BY id").all();
  return json({ druzyny: r.results || [] });
}
// publiczne: kody strojów zgłoszonych drużyn (kreator porównuje z nimi nowy strój)
async function apiStroje(env) {
  return json({ stroje: (await kodyStrojow(env)).map((r) => ({ nazwa: r.nazwa, kod: r.stroj })) });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const s = await sesja(req, env);
    // formularze tylko z tej samej strony (ochrona przed podszywaniem się innych stron)
    if (req.method === 'POST') {
      const o = req.headers.get('Origin');
      if (o && o !== url.origin) return new Response('Zły adres', { status: 403 });
    }
    try {
      switch (url.pathname) {
        case '/': return start(req, env, s);
        case '/druzyna': return druzyna(req, env, s);
        case '/druzyna/stroj': return req.method === 'POST' ? druzynaStroj(req, env, s) : przekieruj('/druzyna');
        case '/api/stroje': return apiStroje(env);
        case '/admin/reset': return jestAdminem(env, s) && req.method === 'POST' ? adminReset(req, env, s) : przekieruj('/admin');
        case '/zaloz': return zaloz(req, env, s);
        case '/admin': return admin(req, env, s);
        case '/admin/rundy': return jestAdminem(env, s) && req.method === 'POST' ? adminRundy(req, env) : przekieruj('/admin');
        case '/oferty': return oferty(req, env, s);
        case '/zglos': return zglos(req, env, s, url);
        case '/api/rynek': return apiRynek(req, env, s);
        case '/api/oferty': return req.method === 'POST' ? apiOferty(req, env, s) : json({ blad: 'POST' }, 405);
        case '/api/rundy': return apiRundy(req, env, url);
        case '/licytacje': return licytacje(req, env, s);
        case '/api/licytacje': return apiLicytacje(req, env, s);
        case '/api/przebicia': return apiPrzebicia(req, env);
        case '/api/spoza': return req.method === 'POST' ? apiSpoza(req, env, s) : json({ blad: 'POST' }, 405);
        case '/admin/spoza': return jestAdminem(env, s) && req.method === 'POST' ? adminSpoza(req, env) : przekieruj('/admin');
        case '/api/zglos': return req.method === 'POST' ? apiZglos(req, env, s) : json({ blad: 'POST' }, 405);
        case '/api/zgloszenia': return apiZgloszenia(req, env, url);
        case '/admin/rozlicz': return jestAdminem(env, s) ? html(strona(env, s, 'Rozlicz wyścig', stronaRozliczen().replace('<!--profil-->', PROFIL), { admin: true })) : przekieruj('/');
        case '/api/admin/blob': case '/api/admin/rozlicz': case '/api/admin/zadania': return apiAdminRozlicz(req, env, s, url);
        case '/api/zadania': return req.method === 'POST' ? apiZadania(req, env) : json({ blad: 'POST' }, 405);
        case '/koszulka': return new Response(koszulka(url.searchParams.get('k1'), url.searchParams.get('k2'), url.searchParams.get('w'), 150), { headers: { 'Content-Type': 'image/svg+xml' } });
        case '/auth/login': return logowanie(req, env);
        case '/auth/callback': return powrot(req, env);
        case '/auth/logout': return przekieruj('/', { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
        case '/api/druzyny': return apiDruzyny(req, env);
        default:
          if (url.pathname === '/zglos' || url.pathname.startsWith('/zglos/')) return zglos(req, env, s, url);
          return html(strona(env, s, 'Nie ma takiej strony', komunikat('blad', 'Nie ma takiej strony. <a href="/">Wróć na start</a>.')), 404);
      }
    } catch (e) {
      console.error(e);
      return html(strona(env, s, 'Błąd', komunikat('blad', 'Coś poszło nie tak. Spróbuj za chwilę.')), 500);
    }
  },
};
