// Runs before anything is drawn (plain script, not a module) so the saved
// colour theme shows from the first frame instead of flashing blue.
(function () {
  // iPhone/iPad Home Screen app on iOS 26 or newer: leave room for the status-bar blur
  // (see --top-pad in styles.css). The iOS version in the user agent is frozen at 18.x since
  // iOS 26, so we test for features that arrived with Safari 26 instead. Any one is enough;
  // a false "yes" only costs a little space, a false "no" would bring the blur back.
  try {
    if (window.navigator.standalone === true) {
      var css = window.CSS;
      var ios26 = !!css && !!css.supports && (css.supports('anchor-name', '--a') ||
        css.supports('animation-timeline', 'scroll()') || css.supports('color', 'contrast-color(red)'));
      if (ios26) document.documentElement.classList.add('ios-app');
    }
  } catch (e) { /* ignore */ }
  try {
    var t = localStorage.getItem('pt-theme');
    if (t && /^(blue|rose|violet|silver)$/.test(t)) document.documentElement.setAttribute('data-theme', t);
  } catch (e) { /* storage blocked: default theme */ }
})();
