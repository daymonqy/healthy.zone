/**
 * healthy.zone – auto-uzupełnianie kalkulatorów z konta
 */
(function () {
  function setVal(id, val) {
    var el = document.getElementById(id);
    if (!el || val == null || val === '') return;
    if (el.value) return;
    el.value = val;
  }
  function tip(text) {
    if (document.getElementById('hz-prefill-tip')) return;
    var el = document.createElement('p');
    el.id = 'hz-prefill-tip';
    el.style.color = '#86efac';
    el.style.fontSize = '.85rem';
    el.style.margin = '0 0 12px';
    el.textContent = text;
    var h1 = document.querySelector('.calc-card h1, .calc-shell h1, h1');
    if (h1) h1.insertAdjacentElement('afterend', el);
  }
  function applySex(sex) {
    if (!sex) return;
    var btn = document.querySelector('.sex-btn[data-sex="' + sex + '"]');
    if (!btn) return;
    document.querySelectorAll('.sex-btn').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    if (typeof setSex === 'function') {
      try { setSex(btn); } catch (e) {}
    }
  }
  function apply(state) {
    if (!state || !state.loggedIn) return;
    var path = (location.pathname || '').split('/').pop() || '';
    var w = state.latestWeight != null ? Math.round(state.latestWeight * 100) / 100 : null;
    var h = state.profile && state.profile.height != null ? state.profile.height : null;
    var age = state.age;
    var sex = state.profile && state.profile.sex;
    var filled = false;
    if (path.indexOf('bmi') >= 0) {
      setVal('bmi-height', h);
      setVal('bmi-weight', w);
      filled = !!(h || w);
    } else if (path.indexOf('woda') >= 0) {
      setVal('w-age', age);
      setVal('w-weight', w);
      applySex(sex);
      filled = !!(age || w || sex);
    } else if (path.indexOf('zapotrzebowanie') >= 0) {
      setVal('calc-age', age);
      setVal('calc-height', h);
      setVal('calc-weight', w);
      applySex(sex);
      filled = !!(age || h || w || sex);
    } else if (path.indexOf('masa') >= 0) {
      setVal('m-height', h);
      setVal('m-weight', w);
      filled = !!(h || w);
    }
    if (filled) tip('Uzupełniono z konta (profil / ostatnia waga). Możesz zmienić wartości.');
  }
  if (window.HZ) {
    HZ.init().then(apply);
    HZ.onChange(apply);
  }
})();
