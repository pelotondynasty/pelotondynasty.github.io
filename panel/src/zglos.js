// Zgłoś skład (pkt 9): lista najbliższych wyścigów i formularz zgłoszenia. Zapis w D1, rozlicz.py pobiera je przez /api/zgloszenia.

const ZGLOSZENIA = new Set(['1.UWT', '2.UWT', '1.Pro', '2.Pro', '1.1', '2.1']);   // wybór składu (pkt 9.2)
const TYLKO_PRIO = new Set(['1.2', '2.2', '1.Ncup', '2.Ncup']);                   // bez składu, można dać priorytet
const GT = ['giro-d-italia', 'tour-de-france', 'vuelta-a-espana'];

export function rodzaj(w) {
  if (ZGLOSZENIA.has(w[4])) return 'sklad';
  if (TYLKO_PRIO.has(w[4])) return 'prio';
  return null; // mistrzostwa: bez zgłoszeń
}
export const jestGT = (w) => w[4] === '2.UWT' && GT.some((g) => w[0].startsWith(g));
export const limitSkladu = (w) => (jestGT(w) ? 8 : 7);
export function klasaPrio(w) {
  if (jestGT(w)) return 'gt';
  if (w[4].includes('UWT')) return 'wt';
  if (w[4].includes('Pro')) return 'pro';
  return w[4].endsWith('.1') ? '1' : '2';
}

// treść jak wiadomość w wątku: "slug, slug | rez: slug | priorytet" (rozlicz.py rozumie identyfikatory)
export const tresc = (z) => [JSON.parse(z.sklad).join(', '), JSON.parse(z.rezerwa).length ? 'rez: ' + JSON.parse(z.rezerwa).join(', ') : '', z.priorytet ? 'priorytet' : '']
  .filter(Boolean).join(' | ') || 'priorytet';

export function stronaListy(dane, moje, E, poPolsku) {
  const teraz = Date.now(), za = teraz + 60 * 864e5;
  const lista = (dane.kalendarz || []).filter((w) => rodzaj(w) && new Date(w[5]).getTime() > teraz - 864e5 && new Date(w[5]).getTime() < za)
    .sort((a, b) => a[5].localeCompare(b[5]));
  const wiersze = lista.map((w) => {
    const otwarte = new Date(w[5]).getTime() > teraz, z = moje[w[0]];
    const stan = z ? `<span class="status przyjeta">zgłoszono ${z.n ? z.n + ' kol.' : ''}${z.prio ? ' · priorytet' : ''}</span>` : otwarte ? (rodzaj(w) === 'sklad' ? '<span class="status odrzucona">brak zgłoszenia</span>' : '<span class="mal">bez zgłoszenia (auto)</span>') : '<span class="mal">zamknięte</span>';
    return `<a class="wyscig${otwarte ? '' : ' zamkniety'}" href="/zglos/${encodeURIComponent(w[0])}"><span class="kat">${E(w[4])}</span>
<span class="nazwa"><b>${E(w[1])}</b><small>${E(w[2])}${w[3] !== w[2] ? ' – ' + E(w[3]) : ''}</small></span>
<span class="termin">${otwarte ? 'do ' + E(poPolsku(w[5])) : 'termin minął'}</span>${stan}</a>`;
  }).join('');
  return `<p class="mal">Termin zgłoszeń: 12:00 czasu polskiego w dniu startu (pkt 9.4). Bez zgłoszenia system wystawi Twoich najcenniejszych kolarzy z karą (pkt 9.5).
Wyścigi .2 i U23 liczą się bez składu – możesz tam tylko dać priorytet.</p>
<div class="wyscigi">${wiersze || '<p class="pusto">Brak wyścigów w najbliższych 60 dniach.</p>'}</div>`;
}

export function stronaFormularza(w, d, dane, z, E, poPolsku, strona) {
  const otwarte = new Date(w[5]).getTime() > Date.now();
  const lim = limitSkladu(w), r = rodzaj(w);
  const sklad = z ? JSON.parse(z.sklad) : [], rez = z ? JSON.parse(z.rezerwa) : [];
  const p = d.priorytety || { razem: 0, gt: 0, wt: 0 }, kl = klasaPrio(w);
  const prioBlad = p.razem >= 5 ? 'wykorzystałeś już 5 priorytetów' : kl === 'gt' && p.gt >= 1 ? 'priorytet na Wielki Tour już wykorzystany' : kl === 'wt' && p.wt >= 2 ? 'wykorzystałeś już 2 priorytety WorldTour' : '';
  const kasaInfo = d.kasa < 0 ? `<div class="komunikat uwaga">Kasa na minusie (${d.kasa} C): zgłaszasz najwyżej ${d.kasa < -dane.zasady.debet ? 3 : lim - 3} kolarzy, bez rezerwowych (pkt 6.5) – stan liczy się w chwili terminu.</div>` : '';
  const wiersze = (d.sklad || []).map((k) => {
    const st = sklad.includes(k.slug) ? 's' : rez.includes(k.slug) ? 'r' : '';
    return `<tr data-s="${E(k.slug)}" class="${st === 's' ? 'w-skladzie' : st === 'r' ? 'w-rezerwie' : ''}"><td class="mono">${E(k.pd)}</td><td>${k.kraj ? `<img class="fl" src="${strona}/flagi/${E(k.kraj)}.svg" alt="">` : ''} ${E(k.kolarz)}</td>
<td class="n">${E(k.rocznik)}</td><td class="n">${Math.round(k.wartosc).toLocaleString('pl-PL')}</td>
<td class="wybor">${r === 'sklad' ? `<button type="button" class="opcja${st === 's' ? ' wl' : ''}" data-v="s">Skład</button><button type="button" class="opcja${st === 'r' ? ' wl' : ''}" data-v="r">Rezerwa</button>` : ''}</td></tr>`;
  }).join('');
  return `${kasaInfo}
<div class="pasek pasek-zgl"><div><span>Termin</span><strong id="zegar" data-k="${new Date(w[5]).getTime()}">${otwarte ? '' : 'minął'}</strong></div>
${r === 'sklad' ? `<div><span>Skład</span><strong id="n-s">0 / ${lim}</strong></div><div><span>Rezerwa</span><strong id="n-r">0 / 3</strong></div>` : '<div><span>Rodzaj</span><strong>bez składu</strong></div>'}
<div><span>Priorytety</span><strong>${p.razem} / 5</strong></div>
<div class="p-akcja"><button class="przycisk" id="zapisz"${otwarte ? '' : ' disabled'}>Zapisz zgłoszenie</button></div></div>
${z ? `<div class="komunikat ok">Zgłoszenie zapisane ${E(new Date(z.czas).toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' }))}. Możesz je zmienić do terminu.</div>` : ''}
<label class="przelacznik prio"><input type="checkbox" id="prio"${z && z.priorytet ? ' checked' : ''}${prioBlad || !otwarte ? ' disabled' : ''}> Priorytet na ten wyścig (×${{ gt: '1,35', wt: '1,5', pro: '1,8', 1: '2,2', 2: '3,0' }[kl]}) ${prioBlad ? '<small>– ' + prioBlad + '</small>' : ''}</label>
${r === 'sklad' ? `<p class="mal">Kliknij „Skład” albo „Rezerwa” przy kolarzu. Liczy się kolejność wyboru – pierwszy rezerwowy wchodzi za pierwszego niestartującego. Startujących sprawdź na liście startowej wyścigu.</p>
<div class="tabela"><table><thead><tr><th>PD</th><th>Kolarz</th><th class="n">Rocznik</th><th class="n">Wartość</th><th></th></tr></thead><tbody id="kolarze">${wiersze}</tbody></table></div>` : ''}
<div id="z-stan" class="komunikat" hidden></div>
<script type="module">
const LIM=${lim}, RODZAJ=${JSON.stringify(r)}, WID=${JSON.stringify(w[0])};
let S=${JSON.stringify(sklad)}, R=${JSON.stringify(rez)};
const $=(id)=>document.getElementById(id);
function odswiez(){ if(RODZAJ!=='sklad')return; $('n-s').textContent=S.length+' / '+LIM; $('n-s').className=S.length>LIM?'zle':''; $('n-r').textContent=R.length+' / 3'; $('n-r').className=R.length>3?'zle':'';
  for(const tr of document.querySelectorAll('#kolarze tr')){const s=tr.dataset.s, v=S.includes(s)?'s':R.includes(s)?'r':''; tr.className=v==='s'?'w-skladzie':v==='r'?'w-rezerwie':'';
    for(const b of tr.querySelectorAll('.opcja')) b.classList.toggle('wl', b.dataset.v===v);
    const n=tr.querySelector('.kol'); if(n) n.remove(); if(v){const i=(v==='s'?S:R).indexOf(s)+1; tr.querySelector('.wybor').insertAdjacentHTML('afterbegin','<span class="kol">'+(v==='s'?'':'R')+i+'</span>');}}}
document.addEventListener('click',(e)=>{const b=e.target.closest('.opcja'); if(!b)return; const s=b.closest('tr').dataset.s, v=b.dataset.v;
  const bylo=S.includes(s)?'s':R.includes(s)?'r':''; S=S.filter(x=>x!==s); R=R.filter(x=>x!==s);
  if(bylo!==v){ if(v==='s'){ if(S.length>=LIM){ alert('Skład pełny ('+LIM+').'); } else S.push(s);} else { if(R.length>=3){ alert('Najwyżej 3 rezerwowych.'); } else R.push(s);} } odswiez();});
function zegar(){const z=$('zegar'), ms=Number(z.dataset.k)-Date.now(); if(ms<=0){z.textContent='minął'; $('zapisz').disabled=true; return;}
  const d=Math.floor(ms/864e5),h=Math.floor(ms/36e5)%24,m=Math.floor(ms/6e4)%60,s=Math.floor(ms/1e3)%60; z.textContent=(d?d+'d ':'')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+(d?'':':'+String(s).padStart(2,'0'));}
setInterval(zegar,1000); zegar(); odswiez();
$('zapisz').addEventListener('click', async()=>{
  if(RODZAJ==='sklad' && !S.length){ alert('Wybierz kolarzy do składu.'); return; }
  const r=await fetch('/api/zglos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({wyscig:WID,sklad:S,rezerwa:R,priorytet:$('prio').checked})});
  const j=await r.json(); const el=$('z-stan'); el.hidden=false;
  if(r.ok){ el.className='komunikat ok'; el.textContent='Zapisano zgłoszenie ('+new Date(j.czas).toLocaleTimeString('pl-PL')+'). Możesz je zmieniać do terminu.'; }
  else { el.className='komunikat blad'; el.textContent=j.blad||'Błąd'; }
  el.scrollIntoView({behavior:'smooth',block:'center'});
});
</script>`;
}

// walidacja zapisu
export function sprawdzZgloszenie(w, d, dane, b) {
  if (!w) return 'Nie ma takiego wyścigu w kalendarzu.';
  const r = rodzaj(w);
  if (!r) return 'Do mistrzostw się nie zgłasza (pkt 9).';
  if (new Date(w[5]).getTime() <= Date.now()) return 'Termin zgłoszeń minął.';
  const moi = new Set((d.sklad || []).map((k) => k.slug));
  const sklad = [...new Set((b.sklad || []).map(String))], rez = [...new Set((b.rezerwa || []).map(String))].filter((s) => !sklad.includes(s));
  if (r === 'prio' && (sklad.length || rez.length)) return 'W wyścigach .2/U23 nie zgłasza się składu.';
  if ([...sklad, ...rez].some((s) => !moi.has(s))) return 'Możesz zgłaszać tylko swoich kolarzy.';
  if (sklad.length > limitSkladu(w)) return `Limit składu to ${limitSkladu(w)}.`;
  if (rez.length > 3) return 'Najwyżej 3 rezerwowych.';
  if (r === 'sklad' && !sklad.length) return 'Wybierz kolarzy do składu.';
  return { sklad, rez };
}
