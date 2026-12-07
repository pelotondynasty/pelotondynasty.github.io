// Wygląd panelu: hybryda "transmisja TV + koszulki liderów", motyw ciemny i jasny (data-motyw na <html>).
export const CSS = `
:root{--tlo:#0b1020;--top:#060a16;--panel:#141b30;--panel2:#1b2442;--linia:#25304f;--linia2:#34416a;--hover:#18213b;--tekst:#ffffff;--tekst2:#d3dbef;--szary:#93a1c3;
--akcent:#ffd400;--akcent2:#ffe24d;--akt:#ffd400;--akt2:#ffe680;--czerw:#ff6b6b;--ziel:#3ddc84;--drogi:#7d6a8a;--rez-bg:#22305a;--rez-bd:#3d5378;
--k-blad:#ffb3a8;--k-info:#c9d6f5;--k-ok:#b9e6cd;--k-uwaga:#fbe7a0;
--r:4px;--fn:'Saira',system-ui,sans-serif;--fh:'Saira Condensed','Arial Narrow',sans-serif;--fm:'JetBrains Mono',ui-monospace,monospace;color-scheme:dark}
[data-motyw="jasny"]{--tlo:#f5f4ef;--top:#ffffff;--panel:#ffffff;--panel2:#efede6;--linia:#dedbd2;--linia2:#c9c5ba;--hover:#faf8f2;--tekst:#111111;--tekst2:#33312c;--szary:#5c5a52;
--akt:#8a6d00;--akt2:#6b5400;--czerw:#c0392b;--ziel:#13854a;--drogi:#b58f86;--rez-bg:#e3e9f7;--rez-bd:#aab9dc;
--k-blad:#9b2c1f;--k-info:#284a8c;--k-ok:#146b3c;--k-uwaga:#6b5600;color-scheme:light}
*{box-sizing:border-box}html{background:var(--tlo)}
body{margin:0;color:var(--tekst);font:16px/1.55 var(--fn);background:var(--tlo);min-height:100vh}
a{color:var(--akt);text-decoration:none}a:hover{color:var(--akt2)}
.w{max-width:1080px;margin:0 auto;padding:0 22px}
.gora{position:sticky;top:0;z-index:5;background:var(--top);border-bottom:3px solid var(--akcent)}
.gora .w{display:flex;align-items:center;gap:28px;height:62px}
.logo{display:flex;align-items:center;font:italic 900 22px/1 'Archivo',var(--fh);letter-spacing:-.03em;white-space:nowrap;color:var(--tekst)}.logo:hover{color:var(--tekst)}
.logo span{background:var(--akcent);color:#111;padding:2px 6px;margin-left:4px}
.motyw{flex:none;display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--linia);border-radius:6px;background:none;color:var(--szary);cursor:pointer;margin-left:6px}.motyw:hover{border-color:var(--akcent);color:var(--akt)}
.motyw svg{width:17px;height:17px}.motyw .s{display:none}[data-motyw="jasny"] .motyw .s{display:block}[data-motyw="jasny"] .motyw .k{display:none}
.znak{display:grid;place-items:center;width:30px;height:30px;border-radius:7px;background:var(--akcent);color:#111;font:800 15px/1 var(--fh);transform:skewX(-8deg)}
nav{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}nav a{color:var(--szary);font:600 14px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;padding:9px 10px;border-radius:8px;white-space:nowrap}
nav a:hover{color:var(--tekst);background:var(--panel)}
.kto{display:flex;align-items:center;gap:10px;font-size:14px}.kto img{width:28px;height:28px;border-radius:50%}
.wyloguj{color:var(--szary);font-size:13px}
main{padding:34px 22px 70px}
h1{font:800 clamp(34px,5vw,58px)/.98 var(--fh);letter-spacing:-.005em;text-transform:uppercase;margin:6px 0 14px}
h2{font:700 22px/1 var(--fh);letter-spacing:.07em;text-transform:uppercase;margin:42px 0 14px;display:flex;align-items:center;gap:12px}
h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--linia),transparent)}
.nadtytul{font:600 14px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--akt);margin:0}
.lead{font-size:19px;color:var(--tekst2);max-width:640px}
.mal{color:var(--szary);font-size:14px}.mono{font-family:var(--fm);font-size:13px}
.hero,.powitanie{position:relative;padding:46px 0 30px;margin-bottom:10px}
.hero{padding:80px 0 60px}
.profil{position:absolute;left:-22px;right:-22px;bottom:0;width:calc(100% + 44px);height:120px;z-index:-1;opacity:.9}
.profil path{fill:rgba(255,212,0,.045)}.profil .linia{fill:none;stroke:rgba(255,212,0,.35);stroke-width:2;vector-effect:non-scaling-stroke}
.powitanie .profil{height:80px;opacity:.6}
.przycisk{display:inline-flex;align-items:center;gap:10px;background:var(--akcent);color:#111;font:700 17px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;
padding:15px 22px;border:0;border-radius:10px;cursor:pointer;box-shadow:0 8px 24px -10px rgba(255,212,0,.55);transition:transform .12s,background .12s}
.przycisk:hover{background:var(--akcent2);color:#111;transform:translateY(-1px)}
.przycisk.maly{padding:9px 14px;font-size:14px;box-shadow:none}
.przycisk.drugi{background:var(--panel2);color:var(--tekst);border:1px solid var(--linia)}.przycisk.drugi:hover{background:var(--linia);color:var(--tekst)}
.kafle{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.kafel{display:flex;flex-direction:column;gap:4px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:20px;color:var(--tekst);position:relative;overflow:hidden}
.kafel strong{font:700 24px/1.05 var(--fh);text-transform:uppercase;letter-spacing:.02em}
.kafel.duzy{grid-column:1/-1;flex-direction:row;align-items:center;gap:22px;padding:24px 26px}
.kafel.duzy>div{display:flex;flex-direction:column;gap:4px}
a.kafel:hover{border-color:var(--linia2);color:var(--tekst)}
.kafel.akcent{background:linear-gradient(120deg,rgba(255,212,0,.16),rgba(255,212,0,.03) 60%),var(--panel);border-color:rgba(255,212,0,.35)}
.kafel.wkrotce{opacity:.55}
.etykieta{font:600 12px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--szary)}
.koszulka{flex:none;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45))}
.naglowek-druzyny{display:flex;align-items:center;gap:28px;padding:30px;border-radius:18px;margin:10px 0 18px;position:relative;overflow:hidden;
background:linear-gradient(110deg,color-mix(in srgb,var(--k1) 22%,transparent),transparent 55%),var(--panel);border:1px solid var(--linia)}
.naglowek-druzyny::before{content:"";position:absolute;inset:0 auto 0 0;width:6px;background:linear-gradient(var(--k1),var(--k2))}
.naglowek-druzyny h1{margin:6px 0 4px}
.skrot{display:inline-block;font:700 13px/1 var(--fm);letter-spacing:.1em;background:var(--tekst);color:var(--tlo);padding:4px 7px;border-radius:5px;margin-right:8px;vertical-align:2px}
.liczniki{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--linia);border:1px solid var(--linia);border-radius:var(--r);overflow:hidden}
.liczniki div{background:var(--panel);padding:16px 20px}.liczniki span{display:block;font:600 12px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--szary)}
.liczniki strong{font:700 34px/1.2 var(--fh);font-variant-numeric:tabular-nums}.liczniki small{font-size:18px;color:var(--szary)}
.tabela{background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);overflow:auto}
table{width:100%;border-collapse:collapse;font-size:15px}
th{font:600 12px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary);text-align:left;padding:13px 16px;border-bottom:1px solid var(--linia);background:var(--panel2)}
td{padding:11px 16px;border-bottom:1px solid var(--linia)}tbody tr:last-child td{border-bottom:0}tbody tr:hover td{background:var(--hover)}
.n{text-align:right;font-variant-numeric:tabular-nums}td a{color:var(--tekst)}td a:hover{color:var(--akt)}
.fl{height:.78em;width:auto;border-radius:2px;vertical-align:baseline;box-shadow:0 0 0 1px rgba(127,127,127,.35)}
.pusto{color:var(--szary);text-align:center;padding:26px}
.formularz{display:flex;flex-direction:column;gap:22px;max-width:820px}
.pola{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.szer{grid-column:1/-1}
label{display:flex;flex-direction:column;gap:7px;font:600 13px/1 var(--fh);letter-spacing:.12em;text-transform:uppercase;color:var(--szary)}
label small,.pola small{font:400 13px/1.4 var(--fn);letter-spacing:0;text-transform:none;color:var(--szary)}
input,select{font:500 16px var(--fn);color:var(--tekst);background:var(--panel);border:1px solid var(--linia);border-radius:10px;padding:12px 14px;outline:none}
input:focus,select:focus{border-color:var(--akcent);box-shadow:0 0 0 3px rgba(255,212,0,.15)}
input.duze{font-size:22px;letter-spacing:.3em;text-transform:uppercase}
input[type=color]{padding:4px;height:48px;cursor:pointer}
fieldset{border:1px solid var(--linia);border-radius:var(--r);padding:20px;margin:0;background:var(--panel)}
legend{font:700 15px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;padding:0 8px}
.barwy-uklad{display:grid;grid-template-columns:180px 1fr;gap:22px;align-items:center}
#podglad{display:grid;place-items:center;background:radial-gradient(circle,var(--panel2),transparent 70%);border-radius:12px;min-height:170px}
.komunikat{padding:14px 18px;border-radius:12px;margin:14px 0;border:1px solid}.komunikat ul{margin:0;padding-left:18px}
.komunikat.blad{background:rgba(229,98,79,.1);border-color:rgba(229,98,79,.4);color:var(--k-blad)}
.zgloszenie{display:flex;align-items:center;gap:18px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:16px 18px;margin-bottom:10px;flex-wrap:wrap}
.zgloszenie .opis{flex:1;min-width:240px}.zgloszenie strong{font:700 20px/1.1 var(--fh);text-transform:uppercase}
.decyzja{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.decyzja input{padding:8px 10px;font-size:14px}
.status{font:600 13px/1 var(--fh);letter-spacing:.1em;text-transform:uppercase;padding:7px 10px;border-radius:7px}
.status.przyjeta{background:rgba(95,191,143,.12);color:var(--ziel)}.status.odrzucona{background:rgba(229,98,79,.12);color:var(--czerw)}
.stopka{color:var(--szary);font-size:13px;padding:30px 22px 40px;border-top:1px solid var(--linia)}
@media(max-width:720px){.gora .w{gap:12px}nav a{padding:8px 7px;font-size:13px}.kto span{display:none}.liczniki{grid-template-columns:repeat(2,1fr)}
.pola{grid-template-columns:1fr}.barwy-uklad{grid-template-columns:1fr}.kafel.duzy{flex-direction:column;align-items:flex-start}.naglowek-druzyny{flex-direction:column;align-items:flex-start}}
.komunikat.info{background:rgba(120,160,255,.07);border-color:rgba(120,160,255,.3);color:var(--k-info)}
.komunikat.ok{background:rgba(95,191,143,.1);border-color:rgba(95,191,143,.4);color:var(--k-ok)}
.komunikat.uwaga{background:rgba(255,212,0,.08);border-color:rgba(255,212,0,.35);color:var(--k-uwaga)}
.pasek{position:sticky;top:62px;z-index:4;display:grid;grid-template-columns:repeat(5,1fr) auto;gap:1px;background:var(--linia);border:1px solid var(--linia);border-radius:var(--r);overflow:hidden;margin:6px 0 16px;box-shadow:0 14px 30px -18px #000}
.pasek>div{background:var(--panel);padding:12px 16px;display:flex;flex-direction:column;justify-content:center}
.pasek span{font:600 11px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--szary)}
.pasek strong{font:700 24px/1.25 var(--fh);font-variant-numeric:tabular-nums;white-space:nowrap}
.pasek .zle{color:var(--czerw)}.pasek .uwaga{color:var(--akt)}
.pasek .p-akcja{padding:10px 12px}.pasek .p-akcja .przycisk{padding:12px 16px;box-shadow:none}
.pasek .p-akcja b{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:12px;background:#111;color:#ffd400;font-size:14px;padding:0 6px}
.filtry{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.filtry #szukaj{flex:1;min-width:220px}
.przelacznik{flex-direction:row;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font:500 14px var(--fn);color:var(--tekst);cursor:pointer}
.przelacznik input{width:18px;height:18px;accent-color:var(--akcent)}
table.rynek td{padding:7px 16px}
tr.drogi td{color:var(--drogi)}tr.drogi .fl{opacity:.4}
tr.wkoszu td{background:rgba(255,212,0,.06)}
input.kwota{width:110px;padding:7px 10px;text-align:right;font:600 15px var(--fm)}
tr.wkoszu input.kwota{border-color:rgba(255,212,0,.6)}
.znaczek{color:var(--akt);font-weight:700}
.usun{background:none;border:0;color:var(--szary);font-size:22px;cursor:pointer;line-height:1}.usun:hover{color:var(--czerw)}
.akcje{display:flex;justify-content:space-between;gap:12px;margin:16px 0;flex-wrap:wrap}
.srodek{text-align:center}
kbd{font:600 12px var(--fm);background:var(--panel2);border:1px solid var(--linia);border-bottom-width:2px;border-radius:5px;padding:1px 6px}
.nowa-runda{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px}.nowa-runda input[name=nazwa]{flex:1;min-width:220px}
@media(max-width:820px){.pasek{grid-template-columns:repeat(3,1fr)}.pasek .p-akcja{grid-column:1/-1}.pasek strong{font-size:19px}}
#dymek{position:fixed;left:50%;bottom:24px;transform:translate(-50%,30px);opacity:0;transition:.25s;background:#2a1714;border:1px solid rgba(229,98,79,.5);color:#f6c3b9;padding:12px 18px;border-radius:12px;z-index:20;max-width:90vw;box-shadow:0 18px 40px -12px #000;pointer-events:none}
#dymek.widoczny{opacity:1;transform:translate(-50%,0)}#dymek.ok{background:#142a1f;border-color:rgba(95,191,143,.5);color:#b9e6cd}
.licytacje{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}
.lic{background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:16px 18px;display:flex;flex-direction:column;gap:12px;position:relative}
.lic.prow{border-color:rgba(95,191,143,.5);box-shadow:inset 4px 0 0 var(--ziel)}
.lic.przebity{border-color:rgba(255,212,0,.55);box-shadow:inset 4px 0 0 var(--akcent)}
.lic header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.lic header strong{font:700 21px/1.1 var(--fh);text-transform:uppercase;flex:1;min-width:120px}
.lic header .mono{color:var(--szary)}
.zegar{font:600 16px var(--fm);color:var(--akt);background:rgba(255,212,0,.08);padding:5px 9px;border-radius:7px}
.lic-cena{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:1px;background:var(--linia);border-radius:10px;overflow:hidden}
.lic-cena div{background:var(--panel2);padding:9px 12px}.lic-cena span{display:block;font:600 11px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;color:var(--szary)}
.lic-cena b{font:700 19px/1.4 var(--fh);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.uczestnicy{display:flex;flex-wrap:wrap;gap:6px}.ucz{font-size:13px;padding:3px 9px;border-radius:20px;background:var(--panel2);border:1px solid var(--linia)}
.ucz.lider{border-color:var(--ziel);color:var(--ziel)}.ucz.pas{text-decoration:line-through;opacity:.5}.ucz.ja{font-weight:600}
.historia{list-style:none;margin:0;padding:0;font-size:13px;color:var(--szary);display:flex;flex-direction:column;gap:3px}
.historia li{display:grid;grid-template-columns:1fr auto auto;gap:10px}.historia b{color:var(--tekst);font-variant-numeric:tabular-nums}
.lic-akcja{display:flex;gap:8px;align-items:center}.lic-akcja .kwota{flex:1;width:auto}
.lic-akcja.prowadzisz{color:var(--ziel);font-weight:600;font-size:14px}
.zakladki{display:flex;gap:6px;margin:6px 0 14px}.zakl{font:700 15px/1 var(--fh);letter-spacing:.08em;text-transform:uppercase;background:var(--panel);color:var(--szary);border:1px solid var(--linia);border-radius:10px;padding:11px 16px;cursor:pointer}
.zakl.aktywna{color:#111;background:var(--akcent);border-color:var(--akcent)}
.wrzut{background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:20px;display:flex;flex-direction:column;gap:14px}.wrzut p{margin:0}
.upuść{border:2px dashed var(--linia2);border-radius:12px;padding:34px;text-align:center;cursor:pointer;color:var(--szary);font:500 16px var(--fn);text-transform:none;letter-spacing:0;transition:.15s}
.upuść.nad,.upuść:hover{border-color:var(--akcent);color:var(--tekst);background:rgba(255,212,0,.04)}.upuść input{display:none}.upuść u{color:var(--akt)}
.lista-plikow{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}.lista-plikow li{display:flex;gap:10px;align-items:center;background:var(--panel2);border-radius:8px;padding:6px 10px;font-size:14px}
.lista-plikow span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lista-plikow small{color:var(--szary)}
.zadanie{background:var(--panel);border:1px solid var(--linia);border-radius:12px;margin-bottom:8px}.zadanie summary{padding:12px 16px;cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.zadanie summary small{color:var(--szary);margin-left:auto}.zadanie pre{margin:0;padding:14px 16px;border-top:1px solid var(--linia);white-space:pre-wrap;font:13px/1.5 var(--fm);color:var(--tekst2);max-height:480px;overflow:auto}
.wyscigi{display:flex;flex-direction:column;gap:6px}
.wyscig{display:grid;grid-template-columns:70px 1fr auto auto;gap:16px;align-items:center;background:var(--panel);border:1px solid var(--linia);border-radius:12px;padding:12px 16px;color:var(--tekst)}
a.wyscig:hover{border-color:var(--linia2);color:var(--tekst)}.wyscig.zamkniety{opacity:.5}
.wyscig .kat{font:700 13px/1 var(--fm);text-align:center;background:var(--panel2);border-radius:6px;padding:6px 4px;color:var(--akt)}
.wyscig .nazwa{display:flex;flex-direction:column}.wyscig .nazwa b{font:700 18px/1.15 var(--fh);text-transform:uppercase}.wyscig small{color:var(--szary);font-size:13px}
.wyscig .termin{font-size:13px;color:var(--szary);white-space:nowrap}
.pasek-zgl{grid-template-columns:repeat(4,1fr) auto}
.prio{margin:6px 0 12px;font-size:15px}.prio small{color:var(--szary)}
.wybor{text-align:right;white-space:nowrap}.opcja{font:600 13px var(--fh);letter-spacing:.08em;text-transform:uppercase;background:var(--panel2);color:var(--szary);border:1px solid var(--linia);border-radius:8px;padding:7px 11px;margin-left:6px;cursor:pointer}
.opcja.wl[data-v=s]{background:var(--akcent);color:#111;border-color:var(--akcent)}.opcja.wl[data-v=r]{background:var(--rez-bg);color:var(--k-info);border-color:var(--rez-bd)}
tr.w-skladzie td{background:rgba(255,212,0,.06)}tr.w-rezerwie td{background:rgba(120,160,255,.05)}
.kol{display:inline-grid;place-items:center;min-width:26px;height:22px;border-radius:6px;background:var(--panel2);font:600 12px var(--fm);margin-right:4px;color:var(--tekst)}
@media(max-width:720px){.wyscig{grid-template-columns:56px 1fr}.wyscig .termin,.wyscig .status{grid-column:2}.pasek-zgl{grid-template-columns:repeat(2,1fr)}}
dialog.okno{background:var(--panel);color:var(--tekst);border:1px solid var(--linia);border-radius:16px;padding:0;max-width:560px;width:calc(100% - 30px);box-shadow:0 30px 80px -20px #000}
dialog.okno::backdrop{background:rgba(5,6,8,.7);backdrop-filter:blur(3px)}dialog.okno form{display:flex;flex-direction:column;gap:14px;padding:22px}dialog.okno h2{margin:0}
.stroj{display:inline-flex;flex:none;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45))}.stroj svg{display:block;height:auto}
.stroje-para{display:flex;gap:6px;flex:none}.stroje-para .stroj:last-child{opacity:.92}
.barwy-uklad:has(.stroje-para),.barwy-uklad:has(.stroj-pusty){grid-template-columns:280px 1fr}
.stroj-pusty{height:150px;border:2px dashed var(--linia);border-radius:14px;display:grid;place-items:center;color:var(--szary);font-size:14px;text-align:center;padding:10px}
.przyciski{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.zmiana-stroju{margin:0 0 18px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:12px 18px}
.zmiana-stroju summary{cursor:pointer;font:700 15px var(--fh);text-transform:uppercase;letter-spacing:.04em}.zmiana-stroju form{margin-top:14px}
@media(max-width:720px){.barwy-uklad:has(.stroje-para),.barwy-uklad:has(.stroj-pusty){grid-template-columns:1fr}}
.jezyk{font:700 12px/1 var(--fm,monospace);letter-spacing:.08em;padding:6px 8px;border:1px solid var(--linia);border-radius:8px;color:inherit;text-decoration:none;opacity:.75;margin-left:10px;flex:none}.jezyk:hover{opacity:1;border-color:var(--akcent);color:var(--akt)}
header.gora .w{max-width:1340px}
@media(max-width:1320px){.gora .w{gap:16px}nav a{padding:9px 7px;letter-spacing:.04em}.jezyk{margin-left:0}}
.koszulki{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 22px}
.ksz{display:flex;gap:12px;align-items:center;padding:14px 16px;min-height:100px;clip-path:polygon(0 0,100% 0,95% 100%,0 100%);color:#111}.ksz:hover{color:#111;filter:brightness(1.04)}
.ksz .stroj,.ksz .koszulka{filter:none}.ksz svg{width:48px;height:auto;flex:none}.ksz .t{min-width:0;padding:3px 10px 3px 6px}
.ksz .e,.ksz .v{display:block}.ksz .e{font:700 12px/1.15 var(--fh);letter-spacing:.12em;text-transform:uppercase;opacity:.85}.ksz b{display:block;font:800 18px/1.05 var(--fh);text-transform:uppercase;margin:3px 0}.ksz .v{font:600 13px/1.3 var(--fn)}
.ksz.zolta{background:#ffd400}.ksz.zielona{background:#14a44d;color:#fff}.ksz.zielona:hover{color:#fff}.ksz.biala{background:#fff;box-shadow:inset 0 0 0 2px var(--linia)}
.ksz.grochy{background:radial-gradient(circle,#e2231a 4px,transparent 4.5px) 0 0/22px 22px,#fff;box-shadow:inset 0 0 0 2px var(--linia)}.ksz.grochy .t{background:rgba(255,255,255,.9)}
@media(max-width:900px){.koszulki{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.koszulki{grid-template-columns:1fr}}
.kroki{list-style:none;margin:0 0 22px;padding:0;display:flex;flex-direction:column;gap:8px}
.kroki li{display:flex;gap:18px;background:var(--panel);border-left:4px solid var(--akcent);padding:16px 20px}.kroki .nr{flex:none;display:grid;place-items:center;width:44px;height:44px;background:var(--akcent);color:#111;font:800 24px var(--fh)}
.kroki h2{margin:0 0 4px}.kroki h2::after{display:none}.kroki p{margin:0 0 6px;color:var(--tekst2)}
`;
