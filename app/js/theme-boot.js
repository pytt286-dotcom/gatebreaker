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
  // 1.10: the language chosen on this device (or the phone's), so Thai text gets the Thai font from the first frame
  try {
    var lg = localStorage.getItem('pt-lang');
    if (lg !== 'en' && lg !== 'th') { var ls = navigator.languages || [navigator.language || '']; lg = 'en'; for (var i = 0; i < ls.length; i++) if (/^th\b/i.test(String(ls[i]))) { lg = 'th'; break; } }
    document.documentElement.lang = lg;
  } catch (e) { /* ignore */ }
  try {
    var t = localStorage.getItem('pt-theme');
    if (t && /^(blue|rose|violet|silver|frost|abyss|nebula|sakura|monarch|eclipse|obsidian|celestial)$/.test(t)) document.documentElement.setAttribute('data-theme', t);
  } catch (e) { /* storage blocked: default theme */ }
  // 1.6: equipped appearance parts (background, frame, bars, effect) from the last visit
  try {
    var look = JSON.parse(localStorage.getItem('pt-look') || '{}');
    var attrs = { bg: 'data-bg', frame: 'data-frame', bar: 'data-bar', fx: 'data-fx' };
    for (var k in attrs) if (look && typeof look[k] === 'string' && /^[a-z]{2,12}$/.test(look[k])) document.documentElement.setAttribute(attrs[k], look[k]);
  } catch (e) { /* ignore */ }
})();
