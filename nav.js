document.addEventListener('DOMContentLoaded', function () {
  var dropdowns = Array.prototype.slice.call(document.querySelectorAll('.dropdown'));
  if (!dropdowns.length) return;

  dropdowns.forEach(function (dropdown) {
    var btn = dropdown.querySelector('.dropdown-btn');
    if (!btn) return;

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = !dropdown.classList.contains('open');

      // close others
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
    if (menu) {
      menu.addEventListener('click', function (e) {
        e.stopPropagation();
      });
    }
  });

  document.addEventListener('click', function () {
    dropdowns.forEach(function (d) {
      d.classList.remove('open');
      var b = d.querySelector('.dropdown-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  });
});

/* Konto w nawigacji */
document.addEventListener('DOMContentLoaded', function () {
  var actions = document.querySelector('.topnav-actions');
  if (!actions) return;
  if (actions.querySelector('a[href="profil.html"]')) return;
  var link = document.createElement('a');
  link.className = 'topnav-home';
  link.href = 'profil.html';
  link.id = 'navAccountLink';
  link.textContent = 'Konto';
  var home = actions.querySelector('a.topnav-home[href="index.html"]');
  if (home) actions.insertBefore(link, home);
  else actions.appendChild(link);

  function updateLabel(state) {
    if (!state) return;
    link.textContent = state.loggedIn ? (state.name || 'Konto') : 'Konto';
    link.title = state.loggedIn ? 'Zalogowany: ' + state.name : 'Zaloguj się';
  }
  if (window.HZ) {
    HZ.init().then(updateLabel);
    HZ.onChange(updateLabel);
  }
});
