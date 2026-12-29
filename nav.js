document.addEventListener('DOMContentLoaded', function () {
  var dropdowns = Array.prototype.slice.call(document.querySelectorAll('.dropdown'));
  dropdowns.forEach(function (dropdown) {
    var btn = dropdown.querySelector('.dropdown-btn');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !dropdown.classList.contains('open');
      dropdowns.forEach(function (d) {
        d.classList.remove('open');
        var b = d.querySelector('.dropdown-btn');
        if (b) b.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        dropdown.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
    var menu = dropdown.querySelector('.dropdown-menu');
    if (menu) menu.addEventListener('click', function (e) { e.stopPropagation(); });
  });
  document.addEventListener('click', function () {
    dropdowns.forEach(function (d) {
      d.classList.remove('open');
      var b = d.querySelector('.dropdown-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  });
});

document.addEventListener('DOMContentLoaded', function () {
  var actions = document.querySelector('.topnav-actions');
  if (actions && !actions.querySelector('a[href="profil.html"]')) {
    var link = document.createElement('a');
    link.className = 'topnav-home';
    link.href = 'profil.html';
    link.id = 'navAccountLink';
    link.textContent = 'Konto';
    var home = actions.querySelector('a.topnav-home[href="index.html"]');
    if (home) actions.insertBefore(link, home);
    else actions.appendChild(link);
  }
  function updateLabel(state) {
    var link = document.getElementById('navAccountLink') || document.querySelector('a[href="profil.html"]');
    if (!link || !state) return;
    link.textContent = state.loggedIn ? (state.name || 'Konto') : 'Konto';
    link.title = state.loggedIn ? ('Zalogowany: ' + state.name) : 'Zaloguj się';
  }
  if (window.HZ) {
    HZ.init().then(updateLabel);
    HZ.onChange(updateLabel);
  }
});

/* Auto-load account modules on calculator pages */
(function () {
  var path = (location.pathname || '').split('/').pop() || '';
  var needAuth = /(bmi|woda|zapotrzebowanie|masa|waga|profil|index)/.test(path);
  var needPrefill = /(bmi|woda|zapotrzebowanie|masa)/.test(path);
  if (!needAuth) return;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[src="' + src + '"]')) { resolve(); return; }
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }

  function ensureSupabase() {
    if (window.supabase) return Promise.resolve();
    return loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
  }

  ensureSupabase()
    .then(function () { return loadScript('auth.js'); })
    .then(function () {
      if (needPrefill) return loadScript('prefill.js');
    })
    .catch(function (e) { console.warn('HZ load', e); });
})();
