/* Public marketing pages only. Never load on private workflow URLs or local previews. */
(function () {
  const origin = 'https://nittinchughani.github.io';
  const root = '/TurnAhead/';
  const allowed = new Set(['', 'index.html', 'pricing.html', 'about.html', 'help.html', 'privacy.html', 'terms.html', 'demo.html'].map(name => root + name));
  if (location.origin !== origin || !allowed.has(location.pathname) || location.search || location.hash) return;
  if (document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.search || ref.hash || (ref.origin === origin && !allowed.has(ref.pathname))) return;
    } catch { return; }
  }
  if (document.querySelector('script[data-cf-beacon]')) return;
  const script = document.createElement('script');
  script.type = 'module';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({token:'e34dc7932ccb4c1a8070e433f60e10df'}));
  document.body.append(script);
})();
