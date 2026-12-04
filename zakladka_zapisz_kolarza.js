// Czytelna wersja zakładki "Zapisz kolarza" (wersja 2: zapisuje też kraj i ekipę). Do przeglądarki wklejasz wersję z pliku ZAKLADKA.txt.
(function () {
  var tab = document.querySelector('table.rdrResults');
  var m = location.pathname.match(/\/rider\/([a-z0-9-]+)/);
  if (!tab || !m) { alert('To nie jest strona kolarza z wynikami na PCS.'); return; }
  if (!/\((1|2)\.(UWT|Pro|1|2|2U|Ncup)\)|\((NC|WC|CC)\)/.test(tab.textContent) &&
      !confirm('Na stronie nie widać wyścigów szosowych (może to przełaj?). Przełącz na Road i kliknij jeszcze raz.\n\nOK = zapisz mimo to')) return;
  var h1 = document.querySelector('h1');
  var ur = (document.body.innerText.match(/Date of birth:[^\n]*?(\d{4})/) || [])[1] || '';
  var sezon = (tab.innerHTML.match(/-(20\d\d)-/) || [])[1] || 'x';
  if (sezon !== '2026' && !confirm('Na stronie jest sezon ' + sezon + ', a potrzebny jest 2026. Wybierz sezon 2026.\n\nOK = zapisz mimo to')) return;
  var cala = document.body.innerText, wyn = tab.innerText;
  var info = (cala.indexOf(wyn) >= 0 ? cala.replace(wyn, '') : cala).slice(0, 30000)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<link rel="canonical" href="https://www.procyclingstats.com/rider/' + m[1] + '">' +
    '</head><body><h1>' + (h1 ? h1.textContent : m[1]) + '</h1>' +
    '<div>Date of birth: ' + ur + '</div>' + tab.outerHTML + '<pre id="pd-info">' + info + '</pre>' + '</body></html>';
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = m[1] + '_' + sezon + '.html';
  document.body.appendChild(a); a.click(); a.remove();
})();
