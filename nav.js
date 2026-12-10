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
