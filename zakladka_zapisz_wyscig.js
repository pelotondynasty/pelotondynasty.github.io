// Czytelna wersja zakładki "Zapisz wyścig". Do przeglądarki wklejasz wersję z pliku ZAKLADKA_WYSCIG.txt.
(function () {
  var k = document.querySelector('link[rel=canonical]');
  var m = k && k.href.match(/\/race\/([^\/]+)/);
  if (!m || !document.querySelector('table.results')) { alert('To nie jest strona wyniku wyścigu na PCS.'); return; }
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['<!DOCTYPE html>' + document.documentElement.outerHTML], { type: 'text/html' }));
  a.download = m[1] + '.html';
  document.body.appendChild(a); a.click(); a.remove();
})();
