/* Onglets figés en haut de page sur ordinateur : l'en-tête reste collé avec seulement la barre d'onglets visible */
(function () {
  var h = document.querySelector('header.top'), n = h && h.querySelector('.tabs'); if (!h || !n) return;
  function f() { var d = h.offsetHeight - n.offsetHeight; d = d > 0 ? d : 0; var r = document.documentElement.style; r.setProperty('--stick', d + 'px'); var p = h.previousElementSibling, t = p ? p.offsetTop + p.offsetHeight : 0; r.setProperty('--stickoff', (t + d) + 'px'); }
  f(); addEventListener('resize', f); addEventListener('load', f);
  if (window.ResizeObserver) new ResizeObserver(f).observe(h);
})();
