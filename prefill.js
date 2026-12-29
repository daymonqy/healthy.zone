/**
 * healthy.zone – przycisk "Użyj danych z profilu" na kalkulatorach
 */
(function () {
  var BTN_ID = 'hz-use-profile-btn';
  var MSG_ID = 'hz-use-profile-msg';

  function setVal(id, val, force) {
    var el = document.getElementById(id);
    if (!el || val == null || val === '') return false;
    if (!force && el.value) return false;
    el.value = val;
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    return true;
  }

  function applySex(sex) {
    if (!sex) return false;
    var btn = document.querySelector('.sex-btn[data-sex="' + sex + '"]');
    if (!btn) return false;
    if (typeof setSex === 'function') {
      try { setSex(btn); return true; } catch (e) {}
    }
    document.querySelectorAll('.sex-btn').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    return true;
  }
  function applyActivity(activity) {
    if (activity == null || activity === '') return false;
    var val = String(activity);
    var btn = document.querySelector('.pal-btn[data-pal="' + val + '"]');
    if (!btn) {
      var n = parseFloat(val);
      if (Number.isFinite(n)) btn = document.querySelector('.pal-btn[data-pal="' + n.toFixed(1) + '"]');
    }
    if (!btn) return false;
    if (typeof setPal === 'function') {
      try { setPal(btn); return true; } catch (e) {}
    }
    document.querySelectorAll('.pal-btn').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    return true;
  }

  function fillFromState(state, force) {
    if (!state || !state.loggedIn) return { ok: false, reason: 'login' };
    var path = (location.pathname || '').split('/').pop() || '';
    var w = state.latestWeight != null ? (Math.round(state.latestWeight * 100) / 100) : null;
    var h = state.profile && state.profile.height != null ? state.profile.height : null;
    var age = state.age;
    var sex = state.profile && state.profile.sex;
    var n = 0;

    if (path.indexOf('bmi') >= 0) {
      if (setVal('bmi-height', h, force)) n++;
      if (setVal('bmi-weight', w, force)) n++;
    } else if (path.indexOf('woda') >= 0) {
      if (setVal('w-age', age, force)) n++;
      if (setVal('w-weight', w, force)) n++;
      if (applySex(sex)) n++;
      if (applyActivity(state.profile && state.profile.activity)) n++;
    } else if (path.indexOf('zapotrzebowanie') >= 0) {
      if (setVal('calc-age', age, force)) n++;
      if (setVal('calc-height', h, force)) n++;
      if (setVal('calc-weight', w, force)) n++;
      if (applySex(sex)) n++;
      if (applyActivity(state.profile && state.profile.activity)) n++;
    } else if (path.indexOf('masa') >= 0) {
      if (setVal('m-height', h, force)) n++;
      if (setVal('m-weight', w, force)) n++;
    } else {
      return { ok: false, reason: 'page' };
    }

    if (!n) {
      var missing = [];
      if (h == null && (path.indexOf('bmi') >= 0 || path.indexOf('zapotrzebowanie') >= 0 || path.indexOf('masa') >= 0)) missing.push('wzrost');
      if (w == null) missing.push('waga (Historia wagi)');
      if (age == null && (path.indexOf('woda') >= 0 || path.indexOf('zapotrzebowanie') >= 0)) missing.push('data urodzenia');
      if (!sex && (path.indexOf('woda') >= 0 || path.indexOf('zapotrzebowanie') >= 0)) missing.push('płeć');
      return { ok: false, reason: 'empty', missing: missing };
    }
    return { ok: true, count: n };
  }

  function setMsg(text, ok) {
    var el = document.getElementById(MSG_ID);
    if (!el) return;
    el.textContent = text || '';
    el.style.color = ok ? '#86efac' : '#fca5a5';
  }

  function ensureUi() {
    if (document.getElementById(BTN_ID)) return;
    var path = (location.pathname || '').split('/').pop() || '';
    if (!/(bmi|woda|zapotrzebowanie|masa)/.test(path)) return;

    var host = document.querySelector('.calc-card .intro, .calc-shell .intro, .calc-card h1, .calc-shell h1');
    var box = document.createElement('div');
    box.id = 'hz-profile-bar';
    box.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 16px;';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = BTN_ID;
    btn.textContent = 'Użyj danych z profilu';
    btn.style.cssText = 'appearance:none;border:1px solid #f5c518;background:rgba(245,197,24,.12);color:#f5c518;border-radius:12px;padding:10px 14px;font-size:.9rem;font-weight:700;cursor:pointer;font-family:inherit;';

    var msg = document.createElement('span');
    msg.id = MSG_ID;
    msg.style.cssText = 'font-size:.82rem;color:#888;line-height:1.35;';

    box.appendChild(btn);
    box.appendChild(msg);

    if (host) host.insertAdjacentElement('afterend', box);
    else {
      var card = document.querySelector('.calc-card, .calc-shell');
      if (card) card.insertBefore(box, card.firstChild);
    }

    btn.addEventListener('click', function () {
      if (!window.HZ) {
        setMsg('Brak modułu konta. Odśwież stronę.', false);
        return;
      }
      var state = HZ.getState();
      if (!state.loggedIn) {
        setMsg('Najpierw zaloguj się w Konto.', false);
        return;
      }
      var res = fillFromState(state, true);
      if (res.ok) setMsg('Wstawiono dane z profilu.', true);
      else if (res.reason === 'empty') {
        setMsg('Brakuje w profilu: ' + (res.missing || []).join(', ') + '. Uzupełnij w Konto / Historii wagi.', false);
      } else setMsg('Nie udało się wstawić danych.', false);
    });
  }

  function boot() {
    ensureUi();
    if (window.HZ) {
      HZ.init().then(function (state) {
        var btn = document.getElementById(BTN_ID);
        if (!btn) return;
        if (!state.loggedIn) setMsg('Zaloguj się w Konto, aby użyć swoich danych.', false);
        else setMsg('Konto: ' + (state.name || 'OK') + ' — kliknij przycisk, aby wstawić dane.', true);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
