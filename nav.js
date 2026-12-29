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

  var path = (location.pathname || '').split('/').pop() || '';

  // Remove text Konto links — replaced by avatar
  actions.querySelectorAll('a[href="profil.html"]').forEach(function (a) {
    if (!a.classList.contains('topnav-profile')) a.remove();
  });

  // Ensure home link exists (especially on profil page)
  var home = actions.querySelector('a.topnav-home[href="index.html"]');
  if (!home) {
    home = document.createElement('a');
    home.className = 'topnav-home';
    home.href = 'index.html';
    home.textContent = 'STRONA GŁÓWNA';
    actions.appendChild(home);
  }

  // Profile avatar — always far right
  var avatar = actions.querySelector('a.topnav-profile');
  if (!avatar) {
    avatar = document.createElement('a');
    avatar.className = 'topnav-profile';
    avatar.href = 'profil.html';
    avatar.id = 'navAccountLink';
    avatar.setAttribute('aria-label', 'Konto / profil');
    avatar.title = 'Konto';
    avatar.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<circle cx="12" cy="8" r="4" fill="none" stroke="#f5c518" stroke-width="1.8"/>' +
      '<path d="M4 20c0-4.2 3.6-7 8-7s8 2.8 8 7" fill="none" stroke="#f5c518" stroke-width="1.8" stroke-linecap="round"/>' +
      '</svg>';
    actions.appendChild(avatar);
  } else {
    actions.appendChild(avatar);
  }
  if (home) actions.insertBefore(home, avatar);

  function updateLabel(state) {
    var link = document.getElementById('navAccountLink') || document.querySelector('a.topnav-profile');
    if (!link || !state) return;
    link.title = state.loggedIn ? ('Zalogowany: ' + state.name) : 'Zaloguj się / konto';
    link.classList.toggle('is-logged', !!state.loggedIn);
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
