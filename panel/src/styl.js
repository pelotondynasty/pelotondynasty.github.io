// Wygląd panelu: asfalt nocą, żółta koszulka lidera, profil etapu jako motyw.
export const CSS = `
:root{--tlo:#0f1013;--panel:#17191e;--panel2:#1d2027;--linia:#2a2d35;--tekst:#ece8df;--szary:#8f8b83;--akcent:#f2c94c;--akcent2:#ffde7a;--czerw:#e5624f;--ziel:#5fbf8f;
--r:14px;--fn:'Barlow',system-ui,sans-serif;--fh:'Barlow Condensed','Arial Narrow',sans-serif;--fm:'JetBrains Mono',ui-monospace,monospace}
*{box-sizing:border-box}html{background:var(--tlo)}
body{margin:0;color:var(--tekst);font:16px/1.55 var(--fn);background:
radial-gradient(1200px 500px at 85% -10%,rgba(242,201,76,.07),transparent 60%),
repeating-linear-gradient(115deg,rgba(255,255,255,.012) 0 2px,transparent 2px 9px),var(--tlo);min-height:100vh}
a{color:var(--akcent);text-decoration:none}a:hover{color:var(--akcent2)}
.w{max-width:1080px;margin:0 auto;padding:0 22px}
.gora{position:sticky;top:0;z-index:5;background:rgba(15,16,19,.86);backdrop-filter:blur(10px);border-bottom:1px solid var(--linia)}
.gora .w{display:flex;align-items:center;gap:28px;height:62px}
.logo{display:flex;align-items:center;gap:9px;font:700 21px/1 var(--fh);letter-spacing:.04em;text-transform:uppercase;color:var(--tekst)}
.logo b{color:var(--akcent);font-weight:800;margin-left:-4px}
.znak{display:grid;place-items:center;width:30px;height:30px;border-radius:7px;background:var(--akcent);color:#16130a;font:800 15px/1 var(--fh);transform:skewX(-8deg)}
nav{display:flex;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}nav a{color:var(--szary);font:600 14px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;padding:9px 10px;border-radius:8px;white-space:nowrap}
nav a:hover{color:var(--tekst);background:var(--panel)}
.kto{display:flex;align-items:center;gap:10px;font-size:14px}.kto img{width:28px;height:28px;border-radius:50%}
.wyloguj{color:var(--szary);font-size:13px}
main{padding:34px 22px 70px}
h1{font:800 clamp(34px,5vw,58px)/.98 var(--fh);letter-spacing:-.005em;text-transform:uppercase;margin:6px 0 14px}
h2{font:700 22px/1 var(--fh);letter-spacing:.07em;text-transform:uppercase;margin:42px 0 14px;display:flex;align-items:center;gap:12px}
h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--linia),transparent)}
.nadtytul{font:600 14px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--akcent);margin:0}
.lead{font-size:19px;color:#cfcac0;max-width:640px}
.mal{color:var(--szary);font-size:14px}.mono{font-family:var(--fm);font-size:13px}
.hero,.powitanie{position:relative;padding:46px 0 30px;margin-bottom:10px}
.hero{padding:80px 0 60px}
.profil{position:absolute;left:-22px;right:-22px;bottom:0;width:calc(100% + 44px);height:120px;z-index:-1;opacity:.9}
.profil path{fill:rgba(242,201,76,.045)}.profil .linia{fill:none;stroke:rgba(242,201,76,.35);stroke-width:2;vector-effect:non-scaling-stroke}
.powitanie .profil{height:80px;opacity:.6}
.przycisk{display:inline-flex;align-items:center;gap:10px;background:var(--akcent);color:#16130a;font:700 17px/1 var(--fh);letter-spacing:.06em;text-transform:uppercase;
padding:15px 22px;border:0;border-radius:10px;cursor:pointer;box-shadow:0 8px 24px -10px rgba(242,201,76,.55);transition:transform .12s,background .12s}
.przycisk:hover{background:var(--akcent2);color:#16130a;transform:translateY(-1px)}
.przycisk.maly{padding:9px 14px;font-size:14px;box-shadow:none}
.przycisk.drugi{background:var(--panel2);color:var(--tekst);border:1px solid var(--linia)}.przycisk.drugi:hover{background:var(--linia);color:var(--tekst)}
.kafle{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.kafel{display:flex;flex-direction:column;gap:4px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:20px;color:var(--tekst);position:relative;overflow:hidden}
.kafel strong{font:700 24px/1.05 var(--fh);text-transform:uppercase;letter-spacing:.02em}
.kafel.duzy{grid-column:1/-1;flex-direction:row;align-items:center;gap:22px;padding:24px 26px}
.kafel.duzy>div{display:flex;flex-direction:column;gap:4px}
a.kafel:hover{border-color:#3a3e48;color:var(--tekst)}
.kafel.akcent{background:linear-gradient(120deg,rgba(242,201,76,.16),rgba(242,201,76,.03) 60%),var(--panel);border-color:rgba(242,201,76,.35)}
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
td{padding:11px 16px;border-bottom:1px solid #22252c}tbody tr:last-child td{border-bottom:0}tbody tr:hover td{background:#1b1e24}
.n{text-align:right;font-variant-numeric:tabular-nums}td a{color:var(--tekst)}td a:hover{color:var(--akcent)}
.fl{height:.78em;width:auto;border-radius:2px;vertical-align:baseline;box-shadow:0 0 0 1px rgba(255,255,255,.12)}
.pusto{color:var(--szary);text-align:center;padding:26px}
.formularz{display:flex;flex-direction:column;gap:22px;max-width:820px}
.pola{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.szer{grid-column:1/-1}
label{display:flex;flex-direction:column;gap:7px;font:600 13px/1 var(--fh);letter-spacing:.12em;text-transform:uppercase;color:var(--szary)}
label small,.pola small{font:400 13px/1.4 var(--fn);letter-spacing:0;text-transform:none;color:#6f6c66}
input,select{font:500 16px var(--fn);color:var(--tekst);background:var(--panel);border:1px solid var(--linia);border-radius:10px;padding:12px 14px;outline:none}
input:focus,select:focus{border-color:var(--akcent);box-shadow:0 0 0 3px rgba(242,201,76,.15)}
input.duze{font-size:22px;letter-spacing:.3em;text-transform:uppercase}
input[type=color]{padding:4px;height:48px;cursor:pointer}
fieldset{border:1px solid var(--linia);border-radius:var(--r);padding:20px;margin:0;background:rgba(23,25,30,.6)}
legend{font:700 15px/1 var(--fh);letter-spacing:.14em;text-transform:uppercase;padding:0 8px}
.barwy-uklad{display:grid;grid-template-columns:180px 1fr;gap:22px;align-items:center}
#podglad{display:grid;place-items:center;background:radial-gradient(circle,#252831,transparent 70%);border-radius:12px;min-height:170px}
.komunikat{padding:14px 18px;border-radius:12px;margin:14px 0;border:1px solid}.komunikat ul{margin:0;padding-left:18px}
.komunikat.blad{background:rgba(229,98,79,.1);border-color:rgba(229,98,79,.4);color:#f4b3a8}
.zgloszenie{display:flex;align-items:center;gap:18px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:16px 18px;margin-bottom:10px;flex-wrap:wrap}
.zgloszenie .opis{flex:1;min-width:240px}.zgloszenie strong{font:700 20px/1.1 var(--fh);text-transform:uppercase}
.decyzja{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.decyzja input{padding:8px 10px;font-size:14px}
.status{font:600 13px/1 var(--fh);letter-spacing:.1em;text-transform:uppercase;padding:7px 10px;border-radius:7px}
.status.przyjeta{background:rgba(95,191,143,.12);color:var(--ziel)}.status.odrzucona{background:rgba(229,98,79,.12);color:var(--czerw)}
.stopka{color:#5d5a55;font-size:13px;padding:30px 22px 40px;border-top:1px solid #1f2127}
@media(max-width:720px){.gora .w{gap:12px}nav a{padding:8px 7px;font-size:13px}.kto span{display:none}.liczniki{grid-template-columns:repeat(2,1fr)}
.pola{grid-template-columns:1fr}.barwy-uklad{grid-template-columns:1fr}.kafel.duzy{flex-direction:column;align-items:flex-start}.naglowek-druzyny{flex-direction:column;align-items:flex-start}}
.komunikat.info{background:rgba(120,160,255,.07);border-color:rgba(120,160,255,.3);color:#c9d6f5}
.komunikat.ok{background:rgba(95,191,143,.1);border-color:rgba(95,191,143,.4);color:#b9e6cd}
.komunikat.uwaga{background:rgba(242,201,76,.08);border-color:rgba(242,201,76,.35);color:#f3e2a8}
.pasek{position:sticky;top:62px;z-index:4;display:grid;grid-template-columns:repeat(5,1fr) auto;gap:1px;background:var(--linia);border:1px solid var(--linia);border-radius:var(--r);overflow:hidden;margin:6px 0 16px;box-shadow:0 14px 30px -18px #000}
.pasek>div{background:var(--panel);padding:12px 16px;display:flex;flex-direction:column;justify-content:center}
.pasek span{font:600 11px/1 var(--fh);letter-spacing:.16em;text-transform:uppercase;color:var(--szary)}
.pasek strong{font:700 24px/1.25 var(--fh);font-variant-numeric:tabular-nums;white-space:nowrap}
.pasek .zle{color:var(--czerw)}.pasek .uwaga{color:var(--akcent)}
.pasek .p-akcja{padding:10px 12px}.pasek .p-akcja .przycisk{padding:12px 16px;box-shadow:none}
.pasek .p-akcja b{display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:12px;background:#16130a;color:var(--akcent);font-size:14px;padding:0 6px}
.filtry{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.filtry #szukaj{flex:1;min-width:220px}
.przelacznik{flex-direction:row;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font:500 14px var(--fn);color:var(--tekst);cursor:pointer}
.przelacznik input{width:18px;height:18px;accent-color:var(--akcent)}
table.rynek td{padding:7px 16px}
tr.drogi td{color:#7a5149}tr.drogi .fl{opacity:.4}
tr.wkoszu td{background:rgba(242,201,76,.06)}
input.kwota{width:110px;padding:7px 10px;text-align:right;font:600 15px var(--fm)}
tr.wkoszu input.kwota{border-color:rgba(242,201,76,.6)}
.znaczek{color:var(--akcent);font-weight:700}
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
.lic.przebity{border-color:rgba(242,201,76,.55);box-shadow:inset 4px 0 0 var(--akcent)}
.lic header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.lic header strong{font:700 21px/1.1 var(--fh);text-transform:uppercase;flex:1;min-width:120px}
.lic header .mono{color:var(--szary)}
.zegar{font:600 16px var(--fm);color:var(--akcent);background:rgba(242,201,76,.08);padding:5px 9px;border-radius:7px}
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
.zakl.aktywna{color:#16130a;background:var(--akcent);border-color:var(--akcent)}
.wrzut{background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:20px;display:flex;flex-direction:column;gap:14px}.wrzut p{margin:0}
.upuść{border:2px dashed #3a3e48;border-radius:12px;padding:34px;text-align:center;cursor:pointer;color:var(--szary);font:500 16px var(--fn);text-transform:none;letter-spacing:0;transition:.15s}
.upuść.nad,.upuść:hover{border-color:var(--akcent);color:var(--tekst);background:rgba(242,201,76,.04)}.upuść input{display:none}.upuść u{color:var(--akcent)}
.lista-plikow{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}.lista-plikow li{display:flex;gap:10px;align-items:center;background:var(--panel2);border-radius:8px;padding:6px 10px;font-size:14px}
.lista-plikow span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lista-plikow small{color:var(--szary)}
.zadanie{background:var(--panel);border:1px solid var(--linia);border-radius:12px;margin-bottom:8px}.zadanie summary{padding:12px 16px;cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.zadanie summary small{color:var(--szary);margin-left:auto}.zadanie pre{margin:0;padding:14px 16px;border-top:1px solid var(--linia);white-space:pre-wrap;font:13px/1.5 var(--fm);color:#cfcac0;max-height:480px;overflow:auto}
.wyscigi{display:flex;flex-direction:column;gap:6px}
.wyscig{display:grid;grid-template-columns:70px 1fr auto auto;gap:16px;align-items:center;background:var(--panel);border:1px solid var(--linia);border-radius:12px;padding:12px 16px;color:var(--tekst)}
a.wyscig:hover{border-color:#3a3e48;color:var(--tekst)}.wyscig.zamkniety{opacity:.5}
.wyscig .kat{font:700 13px/1 var(--fm);text-align:center;background:var(--panel2);border-radius:6px;padding:6px 4px;color:var(--akcent)}
.wyscig .nazwa{display:flex;flex-direction:column}.wyscig .nazwa b{font:700 18px/1.15 var(--fh);text-transform:uppercase}.wyscig small{color:var(--szary);font-size:13px}
.wyscig .termin{font-size:13px;color:var(--szary);white-space:nowrap}
.pasek-zgl{grid-template-columns:repeat(4,1fr) auto}
.prio{margin:6px 0 12px;font-size:15px}.prio small{color:var(--szary)}
.wybor{text-align:right;white-space:nowrap}.opcja{font:600 13px var(--fh);letter-spacing:.08em;text-transform:uppercase;background:var(--panel2);color:var(--szary);border:1px solid var(--linia);border-radius:8px;padding:7px 11px;margin-left:6px;cursor:pointer}
.opcja.wl[data-v=s]{background:var(--akcent);color:#16130a;border-color:var(--akcent)}.opcja.wl[data-v=r]{background:#2b3a52;color:#c9d6f5;border-color:#3d5378}
tr.w-skladzie td{background:rgba(242,201,76,.06)}tr.w-rezerwie td{background:rgba(120,160,255,.05)}
.kol{display:inline-grid;place-items:center;min-width:26px;height:22px;border-radius:6px;background:var(--panel2);font:600 12px var(--fm);margin-right:4px;color:var(--tekst)}
@media(max-width:720px){.wyscig{grid-template-columns:56px 1fr}.wyscig .termin,.wyscig .status{grid-column:2}.pasek-zgl{grid-template-columns:repeat(2,1fr)}}
dialog.okno{background:var(--panel);color:var(--tekst);border:1px solid var(--linia);border-radius:16px;padding:0;max-width:560px;width:calc(100% - 30px);box-shadow:0 30px 80px -20px #000}
dialog.okno::backdrop{background:rgba(5,6,8,.7);backdrop-filter:blur(3px)}dialog.okno form{display:flex;flex-direction:column;gap:14px;padding:22px}dialog.okno h2{margin:0}
.stroj{display:inline-flex;flex:none;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45))}.stroj svg{display:block;height:auto}
.stroje-para{display:flex;gap:6px;flex:none}.stroje-para .stroj:last-child{opacity:.92}
.barwy-uklad:has(.stroje-para),.barwy-uklad:has(.stroj-pusty){grid-template-columns:280px 1fr}
.stroj-pusty{height:150px;border:2px dashed var(--linia);border-radius:14px;display:grid;place-items:center;color:var(--mut,#8b909a);font-size:14px;text-align:center;padding:10px}
.przyciski{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.zmiana-stroju{margin:0 0 18px;background:var(--panel);border:1px solid var(--linia);border-radius:var(--r);padding:12px 18px}
.zmiana-stroju summary{cursor:pointer;font:700 15px var(--fh);text-transform:uppercase;letter-spacing:.04em}.zmiana-stroju form{margin-top:14px}
@media(max-width:720px){.barwy-uklad:has(.stroje-para),.barwy-uklad:has(.stroj-pusty){grid-template-columns:1fr}}
.jezyk{font:700 12px/1 var(--fm,monospace);letter-spacing:.08em;padding:6px 8px;border:1px solid var(--linia);border-radius:8px;color:inherit;text-decoration:none;opacity:.75;margin-left:10px;flex:none}.jezyk:hover{opacity:1;border-color:#f2c94c;color:#f2c94c}
header.gora .w{max-width:1340px}
@media(max-width:1320px){.gora .w{gap:16px}nav a{padding:9px 7px;letter-spacing:.04em}.jezyk{margin-left:0}}
`;
