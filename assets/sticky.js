/* Onglets figés en haut de page sur ordinateur : l'en-tête reste collé avec seulement la barre d'onglets visible */
(function () {
  var h = document.querySelector('header.top'), n = h && h.querySelector('.tabs'); if (!h || !n) return;
  function f() { var d = h.offsetHeight - n.offsetHeight; document.documentElement.style.setProperty('--stick', (d > 0 ? d : 0) + 'px'); }
  f(); addEventListener('resize', f); addEventListener('load', f);
  if (window.ResizeObserver) new ResizeObserver(f).observe(h);
})();
