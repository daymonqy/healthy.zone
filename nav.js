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
  if (!actions) return;

  // Remove any text "Konto" / profil links (avatar replaces them)
  actions.querySelectorAll('a[href="profil.html"]').forEach(function (a) {
    if (!a.classList.contains('topnav-profile')) a.remove();
  });

  // Home button
  var home = actions.querySelector('a.topnav-home[href="index.html"]');
  if (!home) {
    home = document.createElement('a');
    home.className = 'topnav-home';
    home.href = 'index.html';
    home.textContent = 'STRONA GŁÓWNA';
  }
  home.classList.add('topnav-home');
  home.style.order = '10';

  // Avatar — far right
  var avatar = document.getElementById('navAccountLink');
  if (!avatar || !avatar.classList.contains('topnav-profile')) {
    avatar = document.createElement('a');
    avatar.className = 'topnav-profile';
    avatar.id = 'navAccountLink';
    avatar.href = 'profil.html';
    avatar.setAttribute('aria-label', 'Konto / profil');
    avatar.title = 'Konto';
    avatar.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<circle cx="12" cy="8.2" r="3.6" fill="none" stroke="#f5c518" stroke-width="1.9"/>' +
      '<path d="M5.2 19.5c0-3.7 3.1-6.2 6.8-6.2s6.8 2.5 6.8 6.2" fill="none" stroke="#f5c518" stroke-width="1.9" stroke-linecap="round"/>' +
      '</svg>';
  }
  avatar.href = 'profil.html';
  avatar.style.order = '20';

  // Append in final order: home then avatar at end
  actions.appendChild(home);
  actions.appendChild(avatar);

  function updateLabel(state) {
    var link = document.getElementById('navAccountLink');
    if (!link || !state) return;
    link.title = state.loggedIn ? ('Zalogowany: ' + state.name) : 'Zaloguj się / konto';
    link.classList.toggle('is-logged', !!state.loggedIn);
  }
  if (window.HZ) {
    HZ.init().then(updateLabel);
    HZ.onChange(updateLabel);
  } else {
    setTimeout(function () {
      if (window.HZ) {
        HZ.init().then(updateLabel);
        HZ.onChange(updateLabel);
      }
    }, 400);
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
