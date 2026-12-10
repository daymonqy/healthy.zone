document.addEventListener('DOMContentLoaded', function () {
  var dropdown = document.querySelector('.dropdown');
  if (!dropdown) return;

  var btn = dropdown.querySelector('.dropdown-btn');

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    var isOpen = dropdown.classList.toggle('open');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('click', function () {
    dropdown.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  });

  dropdown.querySelector('.dropdown-menu').addEventListener('click', function (e) {
    e.stopPropagation();
  });
});
