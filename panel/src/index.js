// Panel Peloton Dynasty - Cloudflare Worker.
// Logowanie przez Discord, zakładanie drużyny, Moja drużyna, panel admina.
// Dane gry (składy, kasa, punkty) czyta z dane.json na stronie gry (budowanej przez strona.py na GitHubie).
import { KRAJE } from './kraje.js';
import { CSS } from './styl.js';
import { stanWszystkich, sprawdz, minimum, stronaLicytacji } from './licytacje.js';
import { stronaListy, stronaFormularza, sprawdzZgloszenie, tresc as trescZgloszenia } from './zglos.js';
import { wyslijBlob, zlecRozliczenie, stronaRozliczen, uruchomSkrypt } from './rozlicz.js';
import './pd-kit.js'; // kreator strojów: ustawia globalThis.PDKit
import { L, mn, lokal, wybierzJezyk, wJezyku, jezyk, sciezka } from './i18n.js';
import { otwartaRunda, stronaOfert, rundaKoperty, rundaDrand, czasDrand, warszawa, poPolsku } from './oferty.js';

const DISCORD_URL = 'https://discord.gg/cK8tAH7U3e';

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
const liczba = (x) => Math.round(x || 0).toLocaleString(lokal()).replace(/ /g, ' ');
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
// jeden strój na sezon (bez alternatywnego)
function paraStrojow(kod, zap, rozmiar) {
  return dekoduj(kod) ? `<div class="stroje-para">${stroj(kod, zap, rozmiar)}</div>` : koszulka(zap?.kolor1, zap?.kolor2, zap?.wzor, rozmiar);
}
// prawdziwe marki i sponsorzy zawodowych grup - w grze tylko fikcyjni sponsorzy (prawa do znaków towarowych)
const MARKI = ['uae', 'emirates', 'visma', 'lease a bike', 'jumbo', 'ineos', 'grenadiers', 'soudal', 'quick step', 'quickstep', 'alpecin', 'deceuninck',
  'lidl', 'trek', 'bora', 'hansgrohe', 'red bull', 'redbull', 'ef education', 'easypost', 'movistar', 'groupama', 'fdj', 'decathlon', 'ag2r', 'cofidis',
  'arkea', 'b&b hotels', 'intermarche', 'wanty', 'lotto', 'dstny', 'jayco', 'alula', 'astana', 'qazaqstan', 'bahrain victorious', 'dsm', 'firmenich',
  'picnic', 'postnl', 'israel premier tech', 'premier tech', 'uno x', 'tudor', 'q36 5', 'totalenergies', 'caja rural', 'euskaltel', 'kern pharma',
  'burgos bh', 'polti', 'kometa', 'vf group', 'bardiani', 'csf', 'corratec', 'eolo', 'novo nordisk', 'human powered health', 'baloise', 'bingoal',
  'orlen', 'voster', 'mazowsze serce polski', 'nike', 'adidas', 'puma', 'castelli', 'rapha', 'santini', 'specialized', 'cannondale', 'pinarello', 'colnago',
  'giant', 'canyon', 'cervelo', 'shimano', 'sram', 'campagnolo', 'coca cola', 'pepsi', 'skoda', 'tissot', 'michelin', 'strava', 'zwift',
  'garmin', 'wahoo', 'tour de france', 'giro d italia', 'la vuelta', 'amazon', 'google', 'apple', 'samsung', 'mcdonalds', 'nestle', 'heineken', 'santander',
  'carrefour', 'rabobank', 'telekom', 't mobile', 'mapei', 'saeco', 'gerolsteiner', 'festina', 'banesto', 'liquigas', 'katusha', 'tinkoff'];
const bezOgonkow = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();
function prawdziwaMarka(teksty) {
  for (const t of teksty) {
    const x = ' ' + bezOgonkow(t).replace(/[^a-z0-9&]+/g, ' ').trim() + ' ';
    const m = MARKI.find((k) => x.includes(' ' + k + ' '));
    if (m) return { tekst: t, marka: m };
  }
  return null;
}
const bladMarki = (m) => L(`„${m.tekst}” to nazwa prawdziwej marki lub sponsora (${m.marka}). W grze używamy tylko fikcyjnych sponsorów – wymyśl własną nazwę albo wylosuj ją w kreatorze.`,
  `“${m.tekst}” is a real brand or sponsor name (${m.marka}). The game uses fictional sponsors only – make up your own or randomise one in the kit creator.`);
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
  if (!st) return { blad: L('Zaprojektuj strój w kreatorze i kliknij „Wczytaj strój z kreatora” (albo wklej kod stroju).', 'Design a kit in the kit creator and click “Load kit from creator” (or paste a kit code).') };
  const inne = (await kodyStrojow(env)).filter((r) => r.id !== pominId);
  const m = prawdziwaMarka([st.name, st.sp1, st.sp2, st.p0, st.p1, st.p2, st.p3]);
  if (m) return { blad: bladMarki(m) };
  const n = najpodobniejszy(st, inne);
  if (n && n.sim >= 1) return { blad: L(`Taki sam strój ma już drużyna ${n.nazwa}.`, `${n.nazwa} already has exactly this kit.`) };
  if (n && n.sim >= 0.85) return { blad: L(`Strój jest prawie identyczny ze strojem drużyny ${n.nazwa} (${Math.round(n.sim * 100)}%). Zmień kolory albo wzór – w peletonie drużyny muszą się odróżniać.`, `Your kit is nearly identical to ${n.nazwa}'s (${Math.round(n.sim * 100)}%). Change the colours or pattern – teams must be distinguishable in the peloton.`) };
  return { kod: PDKit.encode(st), st };
}
// skrypt przeglądarki: wczytanie stroju z kreatora (localStorage 'pd-kit') albo z wklejonego kodu
const KLIENT_STROJ = () => String.raw`
(function(){
const h=document.getElementById('stroj'),p=document.getElementById('podglad'),info=document.getElementById('stroj-info'),f=h.form;
const wypelnij=!!f.nazwa,D=PDKit.DEF;
function ustaw(kod,tekst){let st;try{st=PDKit.decode(kod)}catch(e){info.textContent='${L('To nie jest poprawny kod stroju', 'This is not a valid kit code')} ('+e.message+').';return}
 kod=PDKit.encode(st);h.value=kod;
 p.innerHTML='<div class="stroje-para"><span class="stroj">'+PDKit.render(kod,{size:150})+'</span></div>';
 if(wypelnij){if(!f.nazwa.value&&st.name&&st.name!==D.name)f.nazwa.value=st.name.slice(0,40);
  if(!f.skrot.value&&st.code!==D.code&&/^[A-Za-z]{3}$/.test(st.code||''))f.skrot.value=st.code.toUpperCase();
  if(!f.sponsor1.value&&st.sp1&&st.sp1!==D.sp1)f.sponsor1.value=st.sp1.slice(0,30);}
 info.textContent=tekst}
let znany=null;
function zKreatora(cicho){let t=null,s=null;try{t=localStorage.getItem('pd-kit');s=JSON.parse(t||'null')}catch(e){}
 znany=t;
 if(!s||typeof s!=='object'){if(!cicho)info.textContent='${L('Nie widzę stroju z kreatora w tej przeglądarce – otwórz kreator, zaprojektuj strój i wróć tutaj.', 'No kit from the creator in this browser – open the kit creator, design a kit and come back here.')}';return}
 const kod=PDKit.encode(Object.assign({},D,s));
 if(kod===h.value){if(!cicho)info.textContent='${L('To już jest strój z kreatora.', 'This is already the kit from the creator.')}';return}
 ustaw(kod,'${L('Wczytano strój z kreatora. Zmieniasz go w kreatorze – po powrocie do tej karty odświeży się sam.', 'Kit loaded from the creator. Edit it in the creator – it refreshes here when you come back to this tab.')}')}
document.getElementById('wczytaj').onclick=function(){zKreatora(false)};
document.getElementById('kod').addEventListener('change',function(e){if(e.target.value.trim())ustaw(e.target.value.trim(),'${L('Wczytano strój z kodu.', 'Kit loaded from code.')}')});
window.addEventListener('focus',function(){let t=null;try{t=localStorage.getItem('pd-kit')}catch(e){}if(t&&t!==znany)zKreatora(true)});
if(!h.value)zKreatora(true);else try{znany=localStorage.getItem('pd-kit')}catch(e){}
f.addEventListener('submit',function(e){if(!h.value){e.preventDefault();info.textContent='${L('Najpierw wczytaj strój z kreatora albo wklej jego kod.', 'First load a kit from the creator or paste its code.')}';info.scrollIntoView({block:'center'})}});
})();`;
function poleStroju(kod, opis) {
  return `<div class="barwy-uklad"><div id="podglad">${dekoduj(kod) ? paraStrojow(kod, null, 130) : `<div class="stroj-pusty">${L('Tu pojawi się Twój strój', 'Your kit will appear here')}</div>`}</div>
<div class="pola"><input type="hidden" name="stroj" id="stroj" value="${E(kod)}">
<p class="szer mal" id="stroj-info">${opis}</p>
<div class="szer przyciski"><a class="przycisk drugi maly" href="/generator/" target="_blank" rel="noopener">${L('Otwórz kreator strojów', 'Open the kit creator')} ↗</a><button type="button" class="przycisk maly" id="wczytaj">${L('Wczytaj strój z kreatora', 'Load kit from creator')}</button></div>
<label class="szer">${L('…albo wklej kod stroju', '…or paste a kit code')}<input id="kod" class="mono" placeholder="PD2:…" autocomplete="off"></label></div></div>`;
}

// koszulki liderów gry (liczy je strona.py -> dane.json "koszulki")
function koszulkiLiderow(env, dane) {
  const k = dane.koszulki || {};
  const MIES = L(['', 'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'],
    ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
  const opis = {
    zolta: [L('Żółta · lider', 'Yellow · leader'), (x) => L(`${liczba(x.wartosc)} pkt w sezonie`, `${liczba(x.wartosc)} pts this season`)],
    zielona: [L('Zielona · lider miesiąca', 'Green · leader of the month'), (x) => L(`+${liczba(x.wartosc)} pkt · ${MIES[x.miesiac]}`, `+${liczba(x.wartosc)} pts · ${MIES[x.miesiac]}`)],
    grochy: [L('Grochy · król koszulek', 'Polka dots · jersey king'), (x) => L(`${x.wartosc} koszulek: ${x.gc} GC, ${x.pkt} pkt, ${x.gor} górskie`, `${x.wartosc} jerseys: ${x.gc} GC, ${x.pkt} points, ${x.gor} mountains`)],
    biala: [L('Biała · łowca okazji', 'White · bargain hunter'), (x) => L(`${String(x.wartosc).replace('.', ',')} pkt za 1 C`, `${x.wartosc} pts per 1 C`)],
  };
  return '<div class="koszulki">' + Object.entries(opis).map(([kl, [tytul, f]]) => {
    const x = k[kl];
    const inf = x ? dane.druzyny?.[x.druzyna]?.info || {} : {};
    const ik = x ? stroj(inf.stroj, inf, 48) : stroj('', { kolor1: '#8892a6', kolor2: '#ffffff' }, 48);
    return x
      ? `<a class="ksz ${kl}" href="${stronaGry(env)}druzyna/${encodeURIComponent(identDruzyny(x.druzyna))}.html" target="_blank" rel="noopener">${ik}<span class="t"><span class="e">${tytul}</span><b>${E(x.druzyna)}</b><span class="v">${E(f(x))}</span></span></a>`
      : `<div class="ksz ${kl}">${ik}<span class="t"><span class="e">${tytul}</span><b>—</b><span class="v">${L('po pierwszych wynikach', 'after the first results')}</span></span></div>`;
  }).join('') + '</div>';
}
// ten sam identyfikator strony drużyny co ident() w strona.py
const identDruzyny = (d) => String(d).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// profil etapu w nagłówku (dekoracja)
const PROFIL = `<svg class="profil" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 110 L80 104 L150 96 L210 100 L260 82 L300 86 L360 60 L400 66 L450 40 L480 46 L520 22 L560 30 L600 70 L650 78 L700 74 L760 50 L800 54 L840 34 L880 12 L910 18 L960 62 L1010 84 L1060 80 L1110 92 L1200 96 L1200 120 L0 120 Z"/>
<path class="linia" d="M0 110 L80 104 L150 96 L210 100 L260 82 L300 86 L360 60 L400 66 L450 40 L480 46 L520 22 L560 30 L600 70 L650 78 L700 74 L760 50 L800 54 L840 34 L880 12 L910 18 L960 62 L1010 84 L1060 80 L1110 92 L1200 96"/></svg>`;

// ---------- szablon ----------
function strona(env, s, tytul, tresc, { admin = false } = {}) {
  const nav = s
    ? `<a href="/">${L('Start', 'Home')}</a><a href="/druzyna">${L('Moja drużyna', 'My team')}</a><a href="/oferty">${L('Oferty', 'Offers')}</a><a href="/licytacje">${L('Licytacje', 'Auctions')}</a><a href="/zglos">${L('Zgłoś skład', 'Race entries')}</a>${admin ? '<a href="/admin">Admin</a>' : ''}<a href="${stronaGry(env)}" target="_blank" rel="noopener">${L('Tabela', 'Standings')} ↗</a>`
    : `<a href="${stronaGry(env)}" target="_blank" rel="noopener">${L('Tabela', 'Standings')} ↗</a>`;
  const inny = jezyk() === 'en' ? 'pl' : 'en';
  const przelacz = `<a class="jezyk" href="/jezyk?l=${inny}&amp;r=${encodeURIComponent(sciezka())}" title="${inny === 'en' ? 'English' : 'Polski'}">${inny.toUpperCase()}</a>`;
  const kto = s
    ? `<div class="kto">${s.avatar ? `<img src="https://cdn.discordapp.com/avatars/${E(s.id)}/${E(s.avatar)}.png?size=64" alt="">` : ''}<span>${E(s.nazwa)}</span><a class="wyloguj" href="/auth/logout">${L('Wyloguj', 'Log out')}</a></div>`
    : `<a class="przycisk maly" href="/auth/login">${L('Zaloguj przez Discord', 'Log in with Discord')}</a>`;
  return `<!doctype html><html lang="${jezyk()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(tytul)} · Peloton Dynasty</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@500;600;700;800&family=Saira:wght@400;500;600&family=Archivo:ital,wght@1,900&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<script>try{document.documentElement.dataset.motyw=localStorage.getItem('pd_motyw')||(matchMedia('(prefers-color-scheme: light)').matches?'jasny':'ciemny')}catch(e){}</script>
<style>${CSS}</style></head><body>
<header class="gora"><div class="w"><a class="logo" href="/">PELOTON<span>DYNASTY</span></a><nav>${nav}</nav>${przelacz}<button class="motyw" type="button" aria-label="${L('Jasny / ciemny motyw', 'Light / dark theme')}" title="${L('Jasny / ciemny motyw', 'Light / dark theme')}" onclick="var m=document.documentElement.dataset.motyw==='jasny'?'ciemny':'jasny';document.documentElement.dataset.motyw=m;try{localStorage.setItem('pd_motyw',m)}catch(e){}"><svg class="k" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>${kto}</div></header>
<main class="w">${tresc}</main>
<footer class="w stopka">Peloton Dynasty · ${L('gra menadżerska na prawdziwych wynikach', 'a cycling manager game on real race results')} · <a href="/jak-grac">${L('jak grać', 'how to play')}</a> · <a href="${stronaGry(env)}regulamin.html">${L('regulamin', 'rules')}</a> · <a href="${stronaGry(env)}palmares.html">palmares</a> · <a href="${stronaGry(env)}">${L('strona gry', 'game website')}</a> · <a href="${DISCORD_URL}" target="_blank" rel="noopener">Discord</a></footer>
</body></html>`;
}
// strona gry w języku panelu (angielska wersja jest w /en/)
const stronaGry = (env) => env.STRONA_URL + (jezyk() === 'en' ? '/en/' : '/');
function komunikat(typ, tekst) { return `<div class="komunikat ${typ}">${tekst}</div>`; }

// ---------- strony ----------
async function start(req, env, s) {
  if (!s) {
    return html(strona(env, s, L('Witaj', 'Welcome'), `
<section class="hero">${PROFIL}
<p class="nadtytul">${L('Sezon 2027 · gra menadżerska', 'Season 2027 · manager game')}</p>
<h1>${L('Zbuduj zespół.<br>Ścigaj się prawdziwymi wynikami.', 'Build a team.<br>Race on real results.')}</h1>
<p class="lead">${L('Kupujesz kolarzy w tajnych ofertach, licytujesz się z innymi menadżerami i zbierasz punkty z każdego prawdziwego wyścigu – od Tour Down Under po Il Lombardia.', 'Sign riders with sealed bids, battle other managers in auctions and score points from every real race – from the Tour Down Under to Il Lombardia.')}</p>
<a class="przycisk" href="/auth/login"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>${L('Zaloguj przez Discord', 'Log in with Discord')}</a>
<p class="mal">${L('Logujesz się kontem Discord – nie zakładasz nowego konta i nie podajesz hasła.', 'You log in with your Discord account – no new account, no password.')}</p>
</section>${koszulkiLiderow(env, await daneGry(env))}`));
  }
  const dane = await daneGry(env);
  const moja = mojaDruzyna(dane, s);
  const zgl = await env.DB.prepare("SELECT * FROM zgloszenia_druzyn WHERE discord_id=? ORDER BY id DESC LIMIT 1").bind(s.id).first();
  const runda = await otwartaRunda(env);
  let karta;
  if (moja) {
    karta = `<a class="kafel duzy" href="/druzyna">${stroj((zgl?.status === 'przyjeta' && zgl.stroj) || moja.info?.stroj, moja.info, 84)}
<div><span class="etykieta">${L('Twoja drużyna', 'Your team')}</span><strong>${E(moja.nazwa)}</strong><span class="mal">${L(`${moja.miejsce}. miejsce`, `rank ${moja.miejsce}`)} · ${liczba(moja.punkty)} ${L('pkt', 'pts')} · ${liczba(moja.kasa)} C</span></div></a>`;
  } else if (zgl && zgl.status === 'oczekuje') {
    karta = `<div class="kafel duzy">${stroj(zgl.stroj, zgl, 84)}<div><span class="etykieta">${L('Zgłoszenie czeka na akceptację', 'Application awaiting approval')}</span><strong>${E(zgl.nazwa)}</strong><span class="mal">${L('Boss sprawdzi nazwę i skrót – dostaniesz wiadomość na Discordzie.', 'The game boss will check the name and code – you will get a message on Discord.')}</span></div></div>`;
  } else if (zgl && zgl.status === 'przyjeta') {
    karta = `<div class="kafel duzy">${stroj(zgl.stroj, zgl, 84)}<div><span class="etykieta">${L('Drużyna przyjęta', 'Team approved')}</span><strong>${E(zgl.nazwa)}</strong><span class="mal">${L('Pojawi się w grze przy najbliższej aktualizacji strony.', 'It will appear in the game with the next site update.')}</span></div></div>`;
  } else {
    karta = `<a class="kafel duzy akcent" href="/zaloz"><div><span class="etykieta">${L('Nie masz jeszcze drużyny', 'No team yet')}</span><strong>${L('Załóż drużynę', 'Create a team')} →</strong>
<span class="mal">${zgl && zgl.status === 'odrzucona' ? `${L('Poprzednie zgłoszenie odrzucone', 'Previous application rejected')}: ${E(zgl.powod || L('bez uzasadnienia', 'no reason given'))}` : L('Nazwa, skrót, kraj i strój z kreatora – zajmie kilka minut.', 'Name, code, country and a kit from the kit creator – takes a few minutes.')}</span></div></a>`;
  }
  return html(strona(env, s, L('Start', 'Home'), `
<section class="powitanie">${PROFIL}<p class="nadtytul">${L('Cześć', 'Hi')}, ${E(s.nazwa)}</p><h1>${L('Pulpit menadżera', 'Manager dashboard')}</h1></section>${koszulkiLiderow(env, dane)}
<div class="kafle">${karta}
<a class="kafel" href="${DISCORD_URL}" target="_blank" rel="noopener"><span class="etykieta">${L('Ogłoszenia i powiadomienia', 'Announcements and alerts')}</span><strong>${L('Dołącz na Discorda', 'Join our Discord')} ↗</strong><span class="mal">${L('Tam są terminy okien ofert, przypomnienia o zgłoszeniach i pingi, gdy ktoś Cię przebije.', 'Offer window dates, entry reminders and a ping when someone outbids you.')}</span></a>
${runda ? `<a class="kafel akcent" href="/oferty"><span class="etykieta">${L('Okno otwarte do', 'Window open until')} ${E(poPolsku(runda.termin))}</span><strong>${L('Oferty w ciemno', 'Sealed bids')} →</strong><span class="mal">${E(runda.nazwa)} – ${L('wybierz kolarzy i zapieczętuj oferty.', 'pick riders and seal your bids.')}</span></a>`
  : `<div class="kafel wkrotce"><span class="etykieta">${L('Okno zamknięte', 'Window closed')}</span><strong>${L('Oferty w ciemno', 'Sealed bids')}</strong><span class="mal">${L('Termin kolejnego okna poda boss.', 'The boss will announce the next window.')}</span></div>`}
${moja && (dane.licytacje || []).some((l) => l.uczestnicy.includes(moja.nazwa)) ? `<a class="kafel akcent" href="/licytacje"><span class="etykieta">${L('Bierzesz udział', 'You are bidding')}</span><strong>${L('Licytacje', 'Auctions')} →</strong><span class="mal">${(dane.licytacje || []).filter((l) => l.uczestnicy.includes(moja.nazwa)).length} ${L('licytacji z Twoim udziałem.', 'auctions with your team.')}</span></a>`
  : `<a class="kafel" href="/licytacje"><span class="etykieta">${(dane.licytacje || []).length} ${L('trwa', 'running')}</span><strong>${L('Licytacje', 'Auctions')}</strong><span class="mal">${L('Podbij albo spasuj.', 'Raise or pass.')}</span></a>`}
<a class="kafel" href="/jak-grac"><span class="etykieta">${L('Nowy w grze?', 'New here?')}</span><strong>${L('Jak grać', 'How to play')} →</strong><span class="mal">${L('5 kroków i najważniejsze zasady.', '5 steps and the key rules.')}</span></a>
<a class="kafel" href="/zglos"><span class="etykieta">${L('Wyścigi', 'Races')}</span><strong>${L('Zgłoś skład', 'Race entries')}</strong><span class="mal">${L('Najbliższe wyścigi i zgłoszenia.', 'Upcoming races and your entries.')}</span></a>
</div>`, { admin: jestAdminem(env, s) }));
}

async function druzyna(req, env, s, wiadomosc = '') {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return przekieruj('/');
  const inf = d.info || {};
  const zg = await env.DB.prepare("SELECT id, stroj, stroj_sezon FROM zgloszenia_druzyn WHERE discord_id=? AND status='przyjeta' ORDER BY id DESC LIMIT 1").bind(s.id).first();
  const kod = zg?.stroj || inf.stroj || '';
  const sezon = Number(dane.sezon) || 0;
  const zablokowany = zg && wolnoZmienic(zg, sezon) === false;
  const zmiana = zablokowany ? `<p class="mal">${L(`Strój na sezon ${sezon} jest ustalony – jeden wzór na rok. Nowy zaprojektujesz przed sezonem ${sezon + 1}.`, `Your kit for the ${sezon} season is set – one design per year. You can design a new one before the ${sezon + 1} season.`)}</p>`
    : zg ? `<details class="zmiana-stroju"${wiadomosc.includes('blad') ? ' open' : ''}><summary>${zg.stroj ? L('Zmień strój', 'Change kit') : L('Ustaw strój drużyny', 'Set your team kit')}</summary>
<form method="post" action="/druzyna/stroj" class="formularz">${poleStroju('', L(`Zaprojektuj strój w kreatorze (otworzy się w nowej karcie), wróć tutaj i kliknij „Zapisz strój”. Uwaga: jeden wzór na sezon – po zapisaniu zmienisz go dopiero przed sezonem ${sezon + 1}. Strój nie może być prawie identyczny z cudzym.`, `Design your kit in the kit creator (opens in a new tab), come back here and click “Save kit”. Note: one design per season – once saved, you can only change it before the ${sezon + 1} season. It must not be nearly identical to another team’s kit.`))}
<button class="przycisk" type="submit">${L('Zapisz strój', 'Save kit')}</button></form>
<script src="/pd-kit.js"></script><script>${KLIENT_STROJ()}</script></details>` : '';
  const wiersze = (d.sklad || []).map((k) => `<tr><td class="mono">${E(k.pd)}</td><td>${flaga(env, k.kraj)} <a href="${stronaGry(env)}kolarz/${E(k.slug)}.html" target="_blank" rel="noopener">${E(k.kolarz)}</a></td>
<td class="n">${E(k.rocznik)}</td><td class="n">${liczba(k.kontrakt)}</td><td class="n">${liczba(k.wartosc)}</td></tr>`).join('');
  const sponsorzy = [inf.sponsor1, inf.sponsor2].filter(Boolean).join(' – ');
  return html(strona(env, s, d.nazwa, `
<section class="naglowek-druzyny" style="--k1:${E(inf.kolor1 || '#e8e4da')};--k2:${E(inf.kolor2 || '#14161b')}">
${paraStrojow(kod, inf, 132)}
<div><p class="nadtytul">${inf.skrot ? `<span class="skrot">${E(inf.skrot)}</span>` : ''}${flaga(env, inf.kraj)} ${E(KRAJ[inf.kraj] || '')}${inf.miasto ? ' · ' + E(inf.miasto) : ''}</p>
<h1>${E(d.nazwa)}</h1>${sponsorzy ? `<p class="mal">${E(sponsorzy)}</p>` : ''}</div></section>
${wiadomosc}${zmiana}
<div class="liczniki">
<div><span>${L('Miejsce', 'Rank')}</span><strong>${d.miejsce}.</strong></div>
<div><span>${L('Punkty', 'Points')}</span><strong>${liczba(d.punkty)}</strong></div>
<div><span>${L('Kasa', 'Cash')}</span><strong>${liczba(d.kasa)} <small>C</small></strong></div>
<div><span>${L('Kolarzy', 'Riders')}</span><strong>${(d.sklad || []).length}</strong></div></div>
<h2>${L('Skład', 'Squad')}</h2>
<div class="tabela"><table><thead><tr><th>PD</th><th>${L('Kolarz', 'Rider')}</th><th class="n">${L('Rocznik', 'Born')}</th><th class="n">${L('Kontrakt', 'Contract')}</th><th class="n">${L('Wartość', 'Value')}</th></tr></thead>
<tbody>${wiersze || `<tr><td colspan="5" class="pusto">${L('Skład jest pusty – kolarzy kupisz w oknie ofert.', 'Your squad is empty – sign riders in the offer window.')}</td></tr>`}</tbody></table></div>
<p class="mal">${L('Dane z', 'Data from')} ${E((dane.aktualizacja || '').replace('T', ' ').slice(0, 16))} UTC. ${L('Historia, wyniki i ruchy kadrowe', 'History, results and transfers')}: <a href="${stronaGry(env)}" target="_blank" rel="noopener">${L('strona gry', 'game website')}</a>.</p>`,
    { admin: jestAdminem(env, s) }));
}

// jeden wzór stroju na sezon: zmiana tylko gdy drużyna nie ma stroju albo ma go z poprzedniego sezonu
const wolnoZmienic = (zg, sezon) => !zg.stroj || !zg.stroj_sezon || Number(zg.stroj_sezon) < sezon;
async function druzynaStroj(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const zg = await env.DB.prepare("SELECT id, stroj, stroj_sezon FROM zgloszenia_druzyn WHERE discord_id=? AND status='przyjeta' ORDER BY id DESC LIMIT 1").bind(s.id).first();
  if (!zg) return przekieruj('/druzyna');
  const sezon = Number((await daneGry(env)).sezon) || 0;
  if (!wolnoZmienic(zg, sezon)) return druzyna(req, env, s, komunikat('blad', L('Strój na ten sezon jest już ustalony – jeden wzór na rok.', 'Your kit for this season is already set – one design per year.')));
  const f = await req.formData();
  const w = await sprawdzStroj(env, f.get('stroj'), zg.id);
  if (w.blad) return druzyna(req, env, s, komunikat('blad', E(w.blad)));
  await env.DB.prepare('UPDATE zgloszenia_druzyn SET stroj=?, stroj_sezon=?, kolor1=?, kolor2=? WHERE id=?').bind(w.kod, sezon || null, w.st.c1, w.st.c2, zg.id).run();
  return druzyna(req, env, s, komunikat('ok', L('Strój zapisany na ten sezon. Tutaj widać go od razu, na stronie gry pojawi się po najbliższej synchronizacji (do 30 minut).', 'Kit saved for this season. You can see it here right away; the game website shows it after the next sync (up to 30 minutes).')));
}

function formularz(env, w = {}, bledy = []) {
  const opcjeKraj = KRAJE.map(([k, n]) => `<option value="${k}"${w.kraj === k ? ' selected' : ''}>${E(n)}</option>`).join('');
  return `${bledy.length ? komunikat('blad', '<ul>' + bledy.map((b) => `<li>${E(b)}</li>`).join('') + '</ul>') : ''}
<form method="post" action="/zaloz" class="formularz" id="f">
<div class="pola">
<label class="szer">${L('Nazwa drużyny', 'Team name')}<input name="nazwa" required minlength="4" maxlength="40" value="${E(w.nazwa)}" placeholder="${L('np. Baltic Breeze Cycling', 'e.g. Baltic Breeze Cycling')}">
<small>${L('Fikcyjna, nie obraźliwa, brzmiąca jak zespół kolarski. Nie może to być nazwa prawdziwej grupy.', 'Fictional, not offensive, sounding like a cycling team. It must not be the name of a real team.')}</small></label>
<label>${L('Skrót', 'Code')}<input name="skrot" required pattern="[A-Za-z]{3}" maxlength="3" value="${E(w.skrot)}" placeholder="BBC" class="mono duze">
<small>${L('3 litery, jak kody UCI. Unikalny.', '3 letters, like UCI codes. Must be unique.')}</small></label>
<label>${L('Kraj', 'Country')}<select name="kraj" required><option value="">${L('– wybierz –', '– choose –')}</option>${opcjeKraj}</select></label>
<label>${L('Siedziba (miasto)', 'Home city')}<input name="miasto" maxlength="40" value="${E(w.miasto)}" placeholder="${L('opcjonalnie', 'optional')}"></label>
<label>${L('Sponsor tytularny', 'Title sponsor')}<input name="sponsor1" maxlength="30" value="${E(w.sponsor1)}" placeholder="${L('opcjonalnie, fikcyjny', 'optional, fictional')}"></label>
<label>${L('Drugi sponsor', 'Second sponsor')}<input name="sponsor2" maxlength="30" value="${E(w.sponsor2)}" placeholder="${L('opcjonalnie, fikcyjny', 'optional, fictional')}"></label>
</div>
<fieldset class="barwy"><legend>${L('Strój', 'Kit')}</legend>
${poleStroju(w.stroj, L('Strój projektujesz w kreatorze (otworzy się w nowej karcie). Gotowy strój zapisuje się w tej przeglądarce – po powrocie tutaj pojawi się sam. Nazwę, skrót i sponsora z kreatora wpiszę za Ciebie, jeśli pola są puste.', 'Design your kit in the kit creator (opens in a new tab). The kit is saved in this browser and appears here when you come back. Name, code and sponsor from the creator fill in the empty fields.'))}
</fieldset>
<button class="przycisk" type="submit">${L('Wyślij zgłoszenie', 'Submit application')}</button>
<p class="mal">${L('Zgłoszenie sprawdza boss gry. Jedna osoba – jedna drużyna.', 'The game boss reviews every application. One person – one team.')}</p>
</form>
<script src="/pd-kit.js"></script>
<script>
const sk=document.getElementById('f').skrot; sk.addEventListener('input',()=>{sk.value=sk.value.replace(/[^a-z]/gi,'').toUpperCase()});
${KLIENT_STROJ()}
</script>`;
}

async function zaloz(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  if (mojaDruzyna(dane, s)) return przekieruj('/druzyna');
  const czeka = await env.DB.prepare("SELECT id FROM zgloszenia_druzyn WHERE discord_id=? AND status IN ('oczekuje','przyjeta')").bind(s.id).first();
  if (czeka) return przekieruj('/');
  const tytul = '<section class="powitanie">' + PROFIL + `<p class="nadtytul">${L('Nowy zespół', 'New team')}</p><h1>${L('Załóż drużynę', 'Create a team')}</h1></section>`;
  if (req.method === 'GET') return html(strona(env, s, L('Załóż drużynę', 'Create a team'), tytul + formularz(env), { admin: jestAdminem(env, s) }));

  const f = await req.formData();
  const w = {};
  for (const k of ['nazwa', 'skrot', 'kraj', 'miasto', 'sponsor1', 'sponsor2', 'stroj']) w[k] = String(f.get(k) || '').trim().replace(/\s+/g, ' ');
  w.skrot = w.skrot.toUpperCase();
  const bledy = [];
  if (!/^[\p{L}\p{N}][\p{L}\p{N} .&'’-]{2,39}$/u.test(w.nazwa)) bledy.push(L('Nazwa: 3–40 znaków, litery, cyfry, spacje i - . & \'.', 'Name: 3–40 characters – letters, digits, spaces and - . & \'.'));
  if (!/^[A-Z]{3}$/.test(w.skrot)) bledy.push(L('Skrót: dokładnie 3 litery.', 'Code: exactly 3 letters.'));
  if (!KRAJ[w.kraj]) bledy.push(L('Wybierz kraj z listy.', 'Choose a country from the list.'));
  const ks = await sprawdzStroj(env, w.stroj);
  if (ks.blad) bledy.push(ks.blad);
  else { w.stroj = ks.kod; w.kolor1 = ks.st.c1; w.kolor2 = ks.st.c2; }
  w.wzor = 'jednolita';
  const mf = prawdziwaMarka([w.nazwa, w.sponsor1, w.sponsor2]);
  if (mf) bledy.push(bladMarki(mf));
  for (const k of ['miasto', 'sponsor1', 'sponsor2']) if (w[k] && !/^[\p{L}\p{N} .&'’-]{1,40}$/u.test(w[k])) bledy.push(L(`Pole ${k}: tylko litery, cyfry i spacje.`, `Field ${k}: letters, digits and spaces only.`));
  const male = w.nazwa.toLowerCase();
  const zajete = Object.keys(dane.druzyny || {}).map((n) => n.toLowerCase());
  const skroty = Object.values(dane.druzyny || {}).map((d) => (d.info?.skrot || '').toUpperCase());
  const wBazie = await env.DB.prepare("SELECT nazwa, skrot FROM zgloszenia_druzyn WHERE status IN ('oczekuje','przyjeta')").all();
  for (const r of wBazie.results || []) { zajete.push(r.nazwa.toLowerCase()); skroty.push(r.skrot); }
  if (zajete.includes(male)) bledy.push(L('Taka nazwa jest już zajęta.', 'This name is already taken.'));
  if (skroty.includes(w.skrot)) bledy.push(L('Taki skrót jest już zajęty.', 'This code is already taken.'));
  if (bledy.length) return html(strona(env, s, L('Załóż drużynę', 'Create a team'), tytul + formularz(env, w, bledy), { admin: jestAdminem(env, s) }), 400);

  await env.DB.prepare(`INSERT INTO zgloszenia_druzyn (discord_id, menadzer, nazwa, skrot, kraj, kolor1, kolor2, wzor, miasto, sponsor1, sponsor2, stroj, stroj_sezon, utworzono)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(s.id, s.nazwa, w.nazwa, w.skrot, w.kraj, w.kolor1, w.kolor2, w.wzor, w.miasto, w.sponsor1, w.sponsor2, w.stroj, Number(dane.sezon) || null, teraz()).run();
  return przekieruj('/');
}

async function admin(req, env, s) {
  if (!jestAdminem(env, s)) return html(strona(env, s, L('Brak dostępu', 'No access'), komunikat('blad', L('Ta strona jest tylko dla bossa gry.', 'This page is for the game boss only.'))), 403);
  if (req.method === 'POST') {
    const f = await req.formData();
    const id = Number(f.get('id'));
    const decyzja = f.get('decyzja');
    const powod = String(f.get('powod') || '').trim().slice(0, 200);
    if (decyzja === 'przyjmij') await env.DB.prepare("UPDATE zgloszenia_druzyn SET status='przyjeta', decyzja=? WHERE id=? AND status='oczekuje'").bind(teraz(), id).run();
    if (decyzja === 'odrzuc') await env.DB.prepare("UPDATE zgloszenia_druzyn SET status='odrzucona', powod=?, decyzja=? WHERE id=? AND status='oczekuje'").bind(powod || 'bez uzasadnienia', teraz(), id).run();
    return przekieruj('/admin');
  }
  const wszystkie = (await env.DB.prepare('SELECT z.*, u.login FROM zgloszenia_druzyn z LEFT JOIN uzytkownicy u ON u.discord_id = z.discord_id ORDER BY z.id DESC LIMIT 300').all()).results || [];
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
<span class="mal">Menadżer: ${E(z.menadzer)}${z.login ? ` · login Discord <strong class="mono">${E(z.login)}</strong>` : ''} · <a href="https://discord.com/users/${E(z.discord_id)}" target="_blank" rel="noopener">profil Discord ↗</a> · ID <span class="mono">${E(z.discord_id)}</span> · ${E(z.utworzono.slice(0, 16).replace('T', ' '))}</span>${podobny(z)}</div>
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
${await sekcjaKont(env, dane)}
${dane.zasady?.testy ? SEKCJA_RESETU : ''}`, { admin: true }));
}

// ---------- wiele kont jednej osoby: sygnały dla bossa ----------
// Discord ID zawiera datę założenia konta (snowflake): świeże konta to częsty znak multikonta.
const dataKonta = (id) => { try { return new Date(Number((BigInt(id) >> 22n) + 1420070400000n)); } catch { return null; } };
async function sekcjaKont(env, dane) {
  const druzynaPo = {};
  for (const [n, d] of Object.entries(dane.druzyny || {})) if (d.discord_id) druzynaPo[d.discord_id] = n;
  for (const z of (await env.DB.prepare("SELECT discord_id, nazwa FROM zgloszenia_druzyn WHERE status IN ('oczekuje','przyjeta')").all()).results || []) druzynaPo[z.discord_id] ||= z.nazwa + ' (zgłoszenie)';
  const nazwy = Object.fromEntries(((await env.DB.prepare('SELECT discord_id, nazwa FROM uzytkownicy').all()).results || []).map((u) => [u.discord_id, u.nazwa]));
  const grupy = (await env.DB.prepare(`SELECT ip, GROUP_CONCAT(DISTINCT discord_id) AS konta, COUNT(DISTINCT discord_id) AS n, MAX(czas) AS ost, MAX(kraj) AS kraj
    FROM logowania GROUP BY ip HAVING n > 1 ORDER BY n DESC, ost DESC LIMIT 40`).all()).results || [];
  const kto = (id) => `${E(nazwy[id] || id)}${druzynaPo[id] ? ` – <b>${E(druzynaPo[id])}</b>` : ' <span class="mal">(bez drużyny)</span>'}`;
  const wiersze = grupy.filter((g) => g.konta.split(',').filter((id) => druzynaPo[id]).length > 1 || g.n > 2)
    .map((g) => `<tr><td class="mono">${E(g.ip.slice(0, 8))}…</td><td>${g.konta.split(',').map(kto).join('<br>')}</td><td>${E(g.kraj || '')}</td><td class="mal">${E(g.ost.slice(0, 16).replace('T', ' '))}</td></tr>`).join('');
  const teraz = Date.now();
  const swieze = Object.keys(druzynaPo).map((id) => [id, dataKonta(id)]).filter(([, d]) => d && teraz - d < 60 * 864e5)
    .map(([id, d]) => `<li>${kto(id)} – konto Discord z ${E(d.toISOString().slice(0, 10))}</li>`).join('');
  return `<h2>Możliwe multikonta</h2>
<p class="mal">Ten sam adres internetowy (zapisany tylko jako skrót, kasowany po 90 dniach) przy różnych kontach Discord. To sygnał, nie dowód: domownicy, akademik, praca czy sieć komórkowa też dają wspólny adres. Sprawdź transfery i licytacje między tymi drużynami, zanim podejmiesz decyzję.</p>
${wiersze ? `<div class="tabela"><table><thead><tr><th>Adres (skrót)</th><th>Konta</th><th>Kraj</th><th>Ostatnio</th></tr></thead><tbody>${wiersze}</tbody></table></div>` : '<p class="pusto">Brak wspólnych adresów między drużynami.</p>'}
${swieze ? `<h3>Świeże konta Discord (młodsze niż 60 dni)</h3><ul>${swieze}</ul>` : ''}`;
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
  // po czyszczeniu testów każdy może raz jeszcze zaprojektować strój na pierwszy sezon
  await env.DB.prepare('UPDATE zgloszenia_druzyn SET stroj_sezon=NULL').run();
  return wynik('ok', 'Panel wyczyszczony. Automat czyści pliki gry i wpisuje budżety – za 2–3 minuty strona gry i panel pokażą czysty stan. Przebieg: GitHub → Actions → „Uruchom skrypt”.');
}

// ---------- oferty w ciemno ----------
async function oferty(req, env, s) {
  if (!s) return przekieruj('/auth/login');
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  const tytul = '<section class="powitanie">' + PROFIL + `<p class="nadtytul">${L('Oferty w ciemno', 'Sealed bids')}</p><h1>${L('Okno transferowe', 'Transfer window')}</h1></section>`;
  if (!d) return html(strona(env, s, L('Oferty', 'Offers'), tytul + komunikat('info', L('Oferty składa drużyna przyjęta do gry. <a href="/">Wróć na pulpit</a>.', 'Only approved teams can make offers. <a href="/">Back to dashboard</a>.')), { admin: jestAdminem(env, s) }));
  const runda = await otwartaRunda(env);
  if (!runda) {
    const ost = await env.DB.prepare("SELECT * FROM rundy ORDER BY termin DESC LIMIT 1").first();
    return html(strona(env, s, L('Oferty', 'Offers'), tytul + komunikat('info', L('Okno ofert jest zamknięte.', 'The offer window is closed.') + (ost ? ` ${L('Ostatnie', 'Last one')}: ${E(ost.nazwa)} (${L('termin', 'deadline')} ${E(poPolsku(ost.termin))}) – ${ost.status === 'rozstrzygnieta' ? L('rozstrzygnięte, sprawdź skład.', 'resolved, check your squad.') : L('czeka na otwarcie kopert przez automat.', 'waiting for the envelopes to be opened.')}` : '')), { admin: jestAdminem(env, s) }));
  }
  return html(strona(env, s, L('Oferty', 'Offers'), stronaOfert(runda), { admin: jestAdminem(env, s) }));
}

async function apiRynek(req, env, s) {
  if (!s) return json({ blad: L('Zaloguj się.', 'Please log in.') }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: L('Nie masz drużyny w grze.', 'You have no team in the game.') }, 403);
  const runda = await otwartaRunda(env);
  const moja = runda ? await env.DB.prepare('SELECT wyslano FROM oferty WHERE runda_id=? AND discord_id=?').bind(runda.id, s.id).first() : null;
  const spoza = runda ? (await env.DB.prepare("SELECT slug, imie, kraj, data_ur FROM kolarze_spoza WHERE runda_id=? AND discord_id=? AND status!='odrzucony'").bind(runda.id, s.id).all()).results || [] : [];
  return json({ kasa: d.kasa, sklad: (d.sklad || []).length, zasady: dane.zasady || {}, wolni: dane.wolni || [], strona: env.STRONA_URL, wyslano: moja?.wyslano || null, kraje: KRAJE, spoza });
}

async function apiOferty(req, env, s) {
  if (!s) return json({ blad: L('Zaloguj się.', 'Please log in.') }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: L('Nie masz drużyny w grze.', 'You have no team in the game.') }, 403);
  const runda = await otwartaRunda(env);
  let b;
  try { b = await req.json(); } catch { return json({ blad: L('Zły format.', 'Bad format.') }, 400); }
  if (!runda || Number(b.runda) !== runda.id) return json({ blad: L('Okno ofert jest już zamknięte.', 'The offer window is already closed.') }, 409);
  const k = String(b.koperta || '');
  if (k.length > 60000) return json({ blad: L('Za dużo ofert w jednej kopercie.', 'Too many offers in one envelope.') }, 413);
  if (rundaKoperty(k) !== runda.drand) return json({ blad: L('Koperta nie jest zamknięta na termin tego okna.', 'The envelope is not sealed for this window’s deadline.') }, 400);
  const t = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO oferty (runda_id, discord_id, druzyna, koperta, wyslano) VALUES (?,?,?,?,?)
ON CONFLICT(runda_id, discord_id) DO UPDATE SET koperta=excluded.koperta, wyslano=excluded.wyslano, druzyna=excluded.druzyna`).bind(runda.id, s.id, d.nazwa, k, t).run();
  return json({ ok: true, wyslano: t });
}

// kolarz spoza bazy: zgłoszenie do sprawdzenia przez bossa (pkt 5.1)
const BAZY = /(^|\.)(procyclingstats\.com|firstcycling\.com|cqranking\.com|cyclingdatabase\.|cycling-?db|.*cycling.*)$/i;
const slugify = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function apiSpoza(req, env, s) {
  if (!s) return json({ blad: L('Zaloguj się.', 'Please log in.') }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: L('Nie masz drużyny w grze.', 'You have no team in the game.') }, 403);
  const runda = await otwartaRunda(env);
  if (!runda) return json({ blad: L('Okno ofert jest zamknięte.', 'The offer window is closed.') }, 409);
  let b;
  try { b = await req.json(); } catch { return json({ blad: L('Zły format.', 'Bad format.') }, 400); }
  const imie = String(b.imie || '').trim().replace(/\s+/g, ' ');
  const data = String(b.data_ur || '');
  if (!/^[\p{L}][\p{L} .'’-]{2,59}$/u.test(imie)) return json({ blad: L('Podaj imię i nazwisko.', 'Enter the full name.') }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return json({ blad: L('Podaj datę urodzenia.', 'Enter the date of birth.') }, 400);
  if (Number(data.slice(0, 4)) > Number(dane.sezon || 2027) - 18) return json({ blad: L(`Kolarz musi mieć skończone 18 lat w sezonie ${dane.sezon} – urodzony najpóźniej w ${Number(dane.sezon || 2027) - 18} (pkt 2.2).`, `The rider must turn 18 in the ${dane.sezon} season – born in ${Number(dane.sezon || 2027) - 18} or earlier (rule 2.2).`) }, 400);
  if (!KRAJ[b.kraj]) return json({ blad: L('Wybierz narodowość.', 'Choose the nationality.') }, 400);
  let url;
  try { url = new URL(String(b.link || '')); } catch { return json({ blad: L('Podaj poprawny link.', 'Enter a valid link.') }, 400); }
  if (!/^https?:$/.test(url.protocol) || !BAZY.test(url.hostname)) return json({ blad: L('Link musi prowadzić do bazy kolarskiej (PCS, FirstCycling, CQ Ranking…).', 'The link must point to a cycling database (PCS, FirstCycling, CQ Ranking…).') }, 400);
  const pcs = url.hostname.endsWith('procyclingstats.com') && url.pathname.match(/\/rider\/([a-z0-9-]+)/);
  const slug = pcs ? pcs[1] : slugify(imie);
  if ((dane.wolni || []).some((w) => w[0] === slug)) return json({ blad: L('Ten kolarz jest już na liście wolnych – wyszukaj go i złóż zwykłą ofertę.', 'This rider is already on the free agent list – search for him and make a normal offer.') }, 409);
  if (Object.values(dane.druzyny || {}).some((x) => (x.sklad || []).some((k) => k.slug === slug))) return json({ blad: L('Ten kolarz jest już w składzie innej drużyny.', 'This rider is already in another team’s squad.') }, 409);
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
  return html(strona(env, s, L('Licytacje', 'Auctions'), stronaLicytacji().replace('<!--profil-->', PROFIL), { admin: jestAdminem(env, s) }));
}
async function apiLicytacje(req, env, s) {
  if (!s) return json({ blad: L('Zaloguj się.', 'Please log in.') }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  const prz = await przebiciaAktywne(env, dane);
  if (req.method === 'POST') {
    if (!d) return json({ blad: L('Nie masz drużyny w grze.', 'You have no team in the game.') }, 403);
    let b;
    try { b = await req.json(); } catch { return json({ blad: L('Zły format.', 'Bad format.') }, 400); }
    const akcja = b.akcja === 'pas' ? 'pas' : 'podbij';
    const kwota = Math.floor(Number(b.kwota));
    const blad = sprawdz(dane, prz, String(b.klucz), d.nazwa, akcja, kwota);
    if (blad) return json({ blad }, 400);
    const czas = teraz(), tresc = akcja === 'pas' ? 'pas' : String(kwota);
    await env.DB.prepare('INSERT INTO przebicia (klucz, slug, discord_id, druzyna, tresc, czas) VALUES (?,?,?,?,?,?)')
      .bind(String(b.klucz), String(b.klucz).split('|')[0], s.id, d.nazwa, tresc, czas).run();
    if (akcja === 'podbij') await powiadomOPrzebiciu(env, dane, prz, { klucz: String(b.klucz), druzyna: d.nazwa, tresc, czas, id: 9e15 });
    return json({ ok: true });
  }
  const { wyn, lic } = stanWszystkich(dane, prz);
  return json({ druzyna: d?.nazwa || '', strona: env.STRONA_URL,
    licytacje: lic.map((l) => ({ ...l, stan: wyn[l.klucz], min: minimum(wyn[l.klucz].cena, wyn[l.klucz].lider, dane.zasady) })) });
}
// "przebito Cię" na Discordzie: @oznaczenie poprzedniego prowadzącego (webhook DISCORD_WEBHOOK_POWIADOMIENIA)
async function powiadomOPrzebiciu(env, dane, prz, nowe) {
  if (!env.DISCORD_WEBHOOK_POWIADOMIENIA) return;
  try {
    const przed = stanWszystkich(dane, prz).wyn[nowe.klucz];
    const po = stanWszystkich(dane, [...prz, nowe]).wyn[nowe.klucz];
    if (!przed?.lider || przed.lider === po?.lider || po?.lider !== nowe.druzyna) return;
    const kto = dane.druzyny?.[przed.lider]?.discord_id;
    const l = (dane.licytacje || []).find((x) => x.klucz === nowe.klucz);
    if (!kto || !l) return;
    const en = (dane.zasady?.jezyk_discord || 'en') === 'en';
    const kon = new Date(po.koniec).toLocaleString(en ? 'en-GB' : 'pl-PL', { timeZone: 'Europe/Warsaw', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const tekst = en
      ? `🔔 <@${kto}> you were outbid on **${l.kolarz}**: ${nowe.druzyna} leads with **${po.cena} C**. Ends ${kon} (Polish time). <${env.PANEL_URL}/licytacje>`
      : `🔔 <@${kto}> przebito Cię: **${l.kolarz}** – prowadzi ${nowe.druzyna}, **${po.cena} C**. Koniec ${kon}. <${env.PANEL_URL}/licytacje>`;
    await fetch(env.DISCORD_WEBHOOK_POWIADOMIENIA, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: tekst, allowed_mentions: { users: [kto] } }) });
  } catch (e) { console.error('powiadomienie', e); }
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
  if (!d) return html(strona(env, s, L('Zgłoś skład', 'Race entries'), komunikat('info', L('Zgłoszenia składa drużyna przyjęta do gry.', 'Only approved teams can enter races.')), adm));
  const wid = decodeURIComponent(url.pathname.slice('/zglos/'.length));
  if (url.pathname === '/zglos' || !wid) {
    const r = (await env.DB.prepare('SELECT wyscig, sklad, priorytet FROM zgloszenia_skladu WHERE discord_id=?').bind(s.id).all()).results || [];
    const moje = Object.fromEntries(r.map((z) => [z.wyscig, { n: JSON.parse(z.sklad).length, prio: !!z.priorytet }]));
    return html(strona(env, s, L('Zgłoś skład', 'Race entries'), `<section class="powitanie">${PROFIL}<p class="nadtytul">${L('Zgłoszenia', 'Entries')}</p><h1>${L('Zgłoś skład', 'Race entries')}</h1></section>` + stronaListy(dane, moje, E, poPolsku), adm));
  }
  const w = (dane.kalendarz || []).find((x) => x[0] === wid);
  if (!w) return html(strona(env, s, L('Zgłoś skład', 'Race entries'), komunikat('blad', L('Nie ma takiego wyścigu. <a href="/zglos">Wróć do listy</a>.', 'No such race. <a href="/zglos">Back to the list</a>.')), adm), 404);
  const z = await env.DB.prepare('SELECT * FROM zgloszenia_skladu WHERE wyscig=? AND discord_id=?').bind(wid, s.id).first();
  return html(strona(env, s, w[1], `<section class="powitanie">${PROFIL}<p class="nadtytul"><a href="/zglos">← ${L('Zgłoś skład', 'Race entries')}</a> · ${E(w[4])} · ${E(w[2])}</p><h1>${E(w[1])}</h1></section>`
    + stronaFormularza(w, d, dane, z, E, poPolsku, env.STRONA_URL) + await zgloszeniaInnych(env, dane, wid, s.id), adm));
}
// pkt 9.9 / 14.3: zgłoszenia są jawne dla wszystkich menadżerów
async function zgloszeniaInnych(env, dane, wid, ja) {
  const r = (await env.DB.prepare('SELECT * FROM zgloszenia_skladu WHERE wyscig=? ORDER BY druzyna').bind(wid).all()).results || [];
  const imie = {};
  for (const d of Object.values(dane.druzyny || {})) for (const k of d.sklad || []) imie[k.slug] = k.kolarz;
  const lista = (sl) => sl.map((x) => E(imie[x] || x)).join(', ');
  const wiersze = r.filter((z) => z.discord_id !== ja).map((z) => {
    const sk = JSON.parse(z.sklad || '[]'), rez = JSON.parse(z.rezerwa || '[]');
    return `<tr><td><b>${E(z.druzyna)}</b>${z.priorytet ? ` <span class="status przyjeta">${L('priorytet', 'priority')}</span>` : ''}</td><td>${sk.length ? lista(sk) : '<span class="mal">—</span>'}${rez.length ? `<br><span class="mal">${L('rez.', 'res.')}: ${lista(rez)}</span>` : ''}</td><td class="mal">${E(poPolsku(z.czas))}</td></tr>`;
  }).join('');
  return `<h2>${L('Zgłoszenia innych drużyn', 'Other teams\' entries')} (${r.filter((z) => z.discord_id !== ja).length})</h2>
<p class="mal">${L('Zgłoszenia są jawne (regulamin, pkt 9.9) – każdy widzi je przed terminem, także boss.', 'Entries are public (rules, 9.9) – everyone sees them before the deadline, the boss included.')}</p>
${wiersze ? `<div class="tabela"><table><thead><tr><th>${L('Drużyna', 'Team')}</th><th>${L('Skład', 'Squad')}</th><th>${L('Zapisano', 'Saved')}</th></tr></thead><tbody>${wiersze}</tbody></table></div>` : `<p class="pusto">${L('Nikt inny jeszcze nie zgłosił składu.', 'No other team has entered yet.')}</p>`}`;
}

// ---------- jak grać ----------
function jakGrac(env, s) {
  const kroki = [
    [L('Załóż drużynę', 'Create a team'), L('Wymyśl fikcyjną nazwę, trzyliterowy skrót i kraj, zaprojektuj strój w kreatorze (jeden na sezon). Boss sprawdza zgłoszenie – dostaniesz wiadomość na Discordzie.', 'Pick a fictional name, a three-letter code and a country, and design your kit in the kit creator (one per season). The boss reviews the application – you get a message on Discord.'), '/zaloz'],
    [L('Kup kolarzy w ofertach w ciemno', 'Sign riders with sealed bids'), L('W oknie ofert wpisujesz kwoty przy wybranych kolarzach i pieczętujesz koszyk. Nikt nie zobaczy ofert przed terminem, nawet boss. Budżet: 25 000 C, oferta co najmniej cena wywoławcza, każdy kolarz kosztuje też 50 C opłaty za miejsce.', 'In the offer window you type amounts next to the riders you want and seal your cart. Nobody sees offers before the deadline, not even the boss. Budget: 25,000 C, an offer must be at least the reserve price, and every rider also costs a 50 C squad place fee.'), '/oferty'],
    [L('Licytuj, gdy jest konkurencja', 'Bid when there is competition'), L('Jeśli kilku menadżerów chce tego samego kolarza i nikt nie ma wyraźnej przewagi, rusza licytacja: przebijasz o co najmniej 5% (min. 10 C) albo pasujesz. Przebicie w ostatnich 24 h przedłuża licytację o dobę.', 'If several managers want the same rider and nobody has a clear lead, an auction starts: you raise by at least 5% (min. 10 C) or pass. A raise in the last 24 h extends the auction by a day.'), '/licytacje'],
    [L('Zgłaszaj skład przed wyścigami', 'Enter your squad before races'), L('Do 12:00 czasu polskiego w dniu startu: 7 kolarzy (w Wielkim Tourze 8) i do 3 rezerwowych. Bez zgłoszenia system wystawi Twoich najcenniejszych kolarzy, ale z karą punktową. W wyścigach .2, U23 i mistrzostwach nic nie zgłaszasz.', 'By 12:00 Polish time on the start day: 7 riders (8 in a Grand Tour) and up to 3 reserves. Without an entry the system fields your most valuable riders, but with a points penalty. In .2, U23 races and championships you enter nothing.'), '/zglos'],
    [L('Pilnuj kasy i punktów', 'Watch your cash and points'), L('1 punkt = 1 C, a kasa przechodzi na kolejne sezony – budujesz dynastię na lata. Za każdego startującego kolarza płacisz startowe. Na minusie zgłaszasz mniej kolarzy, a po 2 miesiącach na minusie boss sprzedaje Twoich kolarzy. 5 priorytetów na sezon mnoży punkty drużyny w wybranych wyścigach.', '1 point = 1 C, and your cash carries over to the next seasons – you build a dynasty for years. You pay an entry fee for every rider who starts. In the red you enter fewer riders, and after 2 months in the red the boss auctions your riders. 5 priorities per season multiply your team points in chosen races.'), '/druzyna'],
  ];
  return html(strona(env, s, L('Jak grać', 'How to play'), `<section class="powitanie">${PROFIL}<p class="nadtytul">Peloton Dynasty</p><h1>${L('Jak grać w 5 krokach', 'How to play in 5 steps')}</h1></section>
<ol class="kroki">${kroki.map(([t, o, h], i) => `<li><span class="nr">${i + 1}</span><div><h2>${t}</h2><p>${o}</p>${s ? `<a href="${h}">${L('Przejdź', 'Go')} →</a>` : ''}</div></li>`).join('')}</ol>
<div class="komunikat info">${L('Koszulki liderów: żółta (lider), zielona (lider miesiąca), w grochy (najwięcej koszulek w wyścigach), biała (najwięcej punktów za 1 C). Powiadomienia o zgłoszeniach i przebiciach dostajesz na Discordzie.', 'Leader jerseys: yellow (leader), green (leader of the month), polka dots (most race jerseys), white (most points per 1 C). Entry reminders and outbid alerts come on Discord.')}</div>
<p><a class="przycisk" href="${stronaGry(env)}regulamin.html" target="_blank" rel="noopener">${L('Pełny regulamin', 'Full rules')} ↗</a></p>`, { admin: jestAdminem(env, s) }));
}
async function apiZglos(req, env, s) {
  if (!s) return json({ blad: L('Zaloguj się.', 'Please log in.') }, 401);
  const dane = await daneGry(env);
  const d = mojaDruzyna(dane, s);
  if (!d) return json({ blad: L('Nie masz drużyny w grze.', 'You have no team in the game.') }, 403);
  let b;
  try { b = await req.json(); } catch { return json({ blad: L('Zły format.', 'Bad format.') }, 400); }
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
  if (!kod || !stan || stan !== ciastka(req).pd_stan) return html(strona(env, null, L('Błąd logowania', 'Login error'), komunikat('blad', L('Logowanie przerwane albo wygasło. <a href="/auth/login">Spróbuj jeszcze raz</a>.', 'Login was interrupted or expired. <a href="/auth/login">Try again</a>.'))), 400);
  const t = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: kod, redirect_uri: env.PANEL_URL + '/auth/callback' }),
  });
  if (!t.ok) return html(strona(env, null, L('Błąd logowania', 'Login error'), komunikat('blad', L('Discord nie potwierdził logowania. <a href="/auth/login">Spróbuj jeszcze raz</a>.', 'Discord did not confirm the login. <a href="/auth/login">Try again</a>.'))), 502);
  const { access_token } = await t.json();
  const u = await (await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + access_token } })).json();
  if (!u.id) return html(strona(env, null, L('Błąd logowania', 'Login error'), komunikat('blad', L('Nie udało się pobrać konta Discord.', 'Could not fetch your Discord account.'))), 502);
  const nazwa = u.global_name || u.username;
  await env.DB.prepare(`INSERT INTO uzytkownicy (discord_id, nazwa, avatar, login, utworzono, ostatnio) VALUES (?,?,?,?,?,?)
ON CONFLICT(discord_id) DO UPDATE SET nazwa=excluded.nazwa, avatar=excluded.avatar, login=excluded.login, ostatnio=excluded.ostatnio`).bind(u.id, nazwa, u.avatar || '', u.username || '', teraz(), teraz()).run();
  try { // ślad logowania dla bossa (wiele kont): skrót IP i przeglądarki, bez surowych danych
    const ip = req.headers.get('CF-Connecting-IP') || '';
    if (ip) {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO logowania (discord_id, ip, ua, kraj, czas) VALUES (?,?,?,?,?)')
          .bind(u.id, (await hmacHex(env.SESJA_KLUCZ, 'ip|' + ip)).slice(0, 20), (await hmacHex(env.SESJA_KLUCZ, 'ua|' + (req.headers.get('User-Agent') || ''))).slice(0, 12), req.cf?.country || '', teraz()),
        env.DB.prepare("DELETE FROM logowania WHERE czas < ?").bind(new Date(Date.now() - 90 * 864e5).toISOString()),
      ]);
    }
  } catch (e) { console.error(e); }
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
    if (url.pathname === '/jezyk') {
      const l = url.searchParams.get('l') === 'pl' ? 'pl' : 'en';
      const r = url.searchParams.get('r') || '/';
      return przekieruj(r.startsWith('/') && !r.startsWith('//') ? r : '/', { 'Set-Cookie': `pd_jezyk=${l}; Path=/; Secure; SameSite=Lax; Max-Age=31536000` });
    }
    return wJezyku(wybierzJezyk(req), url.pathname + url.search, () => obsluz(req, env, url));
  },
};

async function obsluz(req, env, url) {
    const s = await sesja(req, env);
    // formularze tylko z tej samej strony (ochrona przed podszywaniem się innych stron)
    if (req.method === 'POST') {
      const o = req.headers.get('Origin');
      if (o && o !== url.origin) return new Response(L('Zły adres', 'Bad origin'), { status: 403 });
    }
    try {
      switch (url.pathname) {
        case '/': return start(req, env, s);
        case '/druzyna': return druzyna(req, env, s);
        case '/jak-grac': return jakGrac(env, s);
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
          return html(strona(env, s, L('Nie ma takiej strony', 'Page not found'), komunikat('blad', L('Nie ma takiej strony. <a href="/">Wróć na start</a>.', 'Page not found. <a href="/">Back to home</a>.'))), 404);
      }
    } catch (e) {
      console.error(e);
      return html(strona(env, s, L('Błąd', 'Error'), komunikat('blad', L('Coś poszło nie tak. Spróbuj za chwilę.', 'Something went wrong. Try again in a moment.'))), 500);
    }
}
