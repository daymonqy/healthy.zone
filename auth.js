/**
 * healthy.zone – wspólne konto (Supabase + szyfrowanie AES-GCM)
 * Profil: data urodzenia, wzrost, płeć, aktywność, cele wagowe + historia wagi
 */
(function (global) {
  const SUPABASE_URL = 'https://msjvyhaptqgodkgessio.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1zanZ5aGFwdHFnb2RrZ2Vzc2lvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNjE1NTQsImV4cCI6MjExMjkzNzU1NH0.VhLNWzcSw0PYfiibh1J6N3yoOiFdgn0a2w-c9kV8dV0';
  const STORAGE_KEY = 'hz_session_v1';

  let supabaseClient = null;
  let session = null;
  let profile = { birthDate: '', height: null, sex: null, activity: null, goalWeight: null, goals: [] };
  let measurements = [];
  let saveTimer = null;
  let dbReady = false;
  const listeners = new Set();

  function emit() {
    listeners.forEach(fn => {
      try { fn(getState()); } catch (e) { console.error(e); }
    });
  }

  function getState() {
    return {
      loggedIn: !!session,
      name: session ? session.name : null,
      profile: Object.assign({}, profile, {
        goals: Array.isArray(profile.goals)
          ? profile.goals.map(function (g) { return Object.assign({}, g); })
          : []
      }),
      measurements: measurements.slice(),
      latestWeight: getLatestWeight(),
      age: getAge(),
      dbReady
    };
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function norm(name) {
    return String(name || '').trim().toLocaleLowerCase('pl-PL');
  }

  function bytesToB64(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < arr.length; i += chunk)
      s += String.fromCharCode.apply(null, arr.subarray(i, i + chunk));
    return btoa(s);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveKey(password, saltBytes) {
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: 210000, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  async function exportKey(key) {
    return crypto.subtle.exportKey('jwk', key);
  }

  async function importKey(jwk) {
    return crypto.subtle.importKey('jwk', jwk, { name: 'AES-GCM', length: 256 }, true, [
      'encrypt',
      'decrypt'
    ]);
  }

  function payloadToStore() {
    return { profile: profile, measurements: measurements };
  }

  function parseGoals(p) {
    function normOne(item, idx) {
      if (!item || typeof item !== 'object') return null;
      var n = Number(String(item.weight != null ? item.weight : '').toString().trim().replace(',', '.'));
      if (!Number.isFinite(n) || n < 30 || n > 300) return null;
      var id = item.id ? String(item.id) : ('g' + idx + '_' + Math.round(n * 100));
      var label =
        item.label != null && String(item.label).trim()
          ? String(item.label).trim().slice(0, 40)
          : 'Cel ' + (idx + 1);
      return { id: id, label: label, weight: Math.round(n * 100) / 100 };
    }
    var arr = Array.isArray(p.goals) ? p.goals.map(normOne).filter(Boolean) : [];
    if (!arr.length && p.goalWeight != null && p.goalWeight !== '') {
      var n = Number(String(p.goalWeight).trim().replace(',', '.'));
      if (Number.isFinite(n) && n >= 30 && n <= 300) {
        arr = [{ id: 'legacy', label: 'Cel', weight: Math.round(n * 100) / 100 }];
      }
    }
    return arr;
  }

  function parsePayload(data) {
    if (Array.isArray(data)) {
      return {
        profile: { birthDate: '', height: null, sex: null, activity: null, goalWeight: null, goals: [] },
        measurements: data
      };
    }
    const p = data && data.profile ? data.profile : {};
    const goals = parseGoals(p);
    return {
      profile: {
        birthDate: p.birthDate || '',
        height: p.height != null && p.height !== '' ? Number(p.height) : null,
        sex: p.sex === 'male' || p.sex === 'female' ? p.sex : null,
        activity: (function () {
          var v = p.activity != null ? String(p.activity) : p.pal != null ? String(p.pal) : '';
          var n = parseFloat(v);
          return Number.isFinite(n) && n >= 1.2 && n <= 2.0 ? (Math.round(n * 10) / 10).toFixed(1) : null;
        })(),
        goalWeight: (function () {
          if (goals.length) return goals[0].weight;
          var g = p.goalWeight;
          if (g === '' || g == null) return null;
          var n = Number(String(g).trim().replace(',', '.'));
          return Number.isFinite(n) && n >= 30 && n <= 300 ? Math.round(n * 100) / 100 : null;
        })(),
        goals: goals
      },
      measurements: Array.isArray(data && data.measurements) ? data.measurements : []
    };
  }

  async function encryptPayload(key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(payloadToStore()));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
    return { iv: bytesToB64(iv), ciphertext: bytesToB64(new Uint8Array(cipher)) };
  }

  async function decryptPayload(ivB64, cipherB64, key) {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(ivB64) },
      key,
      b64ToBytes(cipherB64)
    );
    return parsePayload(JSON.parse(new TextDecoder().decode(plain)));
  }

  async function dbGet(username) {
    const { data, error } = await supabaseClient
      .from('weight_accounts')
      .select('username,salt,iv,ciphertext,updated_at')
      .eq('username', username)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function dbUpsert(row) {
    const { error } = await supabaseClient
      .from('weight_accounts')
      .upsert(row, { onConflict: 'username' });
    if (error) throw error;
  }

  async function checkDb() {
    try {
      const { error } = await supabaseClient.from('weight_accounts').select('username').limit(1);
      if (error) throw error;
      dbReady = true;
    } catch (e) {
      console.error(e);
      dbReady = false;
    }
    return dbReady;
  }

  async function persist() {
    if (!session || !dbReady) return;
    const enc = await encryptPayload(session.key);
    await dbUpsert({
      username: session.id,
      salt: session.saltB64,
      iv: enc.iv,
      ciphertext: enc.ciphertext,
      updated_at: new Date().toISOString()
    });
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      persist().catch(err => console.error('HZ save', err));
    }, 400);
  }

  async function saveSessionLocal() {
    if (!session) {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      return;
    }
    const keyJwk = await exportKey(session.key);
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          id: session.id,
          name: session.name,
          saltB64: session.saltB64,
          keyJwk
        })
      );
    } catch (e) {
      console.error(e);
    }
  }

  async function restoreSession() {
    let raw;
    try {
      raw = sessionStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return false;
    }
    if (!raw) return false;
    try {
      const obj = JSON.parse(raw);
      if (!obj || !obj.id || !obj.keyJwk || !obj.saltB64) return false;
      const key = await importKey(obj.keyJwk);
      const row = await dbGet(obj.id);
      if (!row) {
        sessionStorage.removeItem(STORAGE_KEY);
        return false;
      }
      const payload = await decryptPayload(row.iv, row.ciphertext, key);
      session = { id: obj.id, name: obj.name || obj.id, key, saltB64: obj.saltB64 };
      profile = payload.profile;
      if (!Array.isArray(profile.goals)) profile.goals = [];
      measurements = payload.measurements;
      emit();
      return true;
    } catch (e) {
      console.error('HZ restore', e);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch (err) {}
      return false;
    }
  }

  async function register(name, password) {
    if (!dbReady) throw new Error('Baza niegotowa');
    const id = norm(name);
    if (!name.trim()) throw new Error('Podaj nazwę');
    if (password.length < 8) throw new Error('Hasło min. 8 znaków');
    if (await dbGet(id)) throw new Error('Taka nazwa jest już zajęta');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, salt);
    const saltB64 = bytesToB64(salt);
    session = { id, name: name.trim(), key, saltB64 };
    profile = { birthDate: '', height: null, sex: null, activity: null, goalWeight: null, goals: [] };
    measurements = [];
    const enc = await encryptPayload(key);
    await dbUpsert({
      username: id,
      salt: saltB64,
      iv: enc.iv,
      ciphertext: enc.ciphertext,
      updated_at: new Date().toISOString()
    });
    await saveSessionLocal();
    emit();
    return getState();
  }

  async function login(name, password) {
    if (!dbReady) throw new Error('Baza niegotowa');
    const id = norm(name);
    if (!name.trim() || !password) throw new Error('Podaj nazwę i hasło');
    const row = await dbGet(id);
    if (!row) throw new Error('Nie znaleziono konta');
    const key = await deriveKey(password, b64ToBytes(row.salt));
    let payload;
    try {
      payload = await decryptPayload(row.iv, row.ciphertext, key);
    } catch (e) {
      throw new Error('Błędne hasło');
    }
    session = { id, name: name.trim(), key, saltB64: row.salt };
    profile = payload.profile;
    if (!Array.isArray(profile.goals)) profile.goals = [];
    measurements = payload.measurements;
    await saveSessionLocal();
    emit();
    return getState();
  }

  async function logout() {
    session = null;
    profile = { birthDate: '', height: null, sex: null, activity: null, goalWeight: null, goals: [] };
    measurements = [];
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    emit();
  }

  function setProfile(partial) {
    if (!session) throw new Error('Nie zalogowano');
    if (partial.birthDate !== undefined) profile.birthDate = partial.birthDate || '';
    if (partial.height !== undefined) {
      const h = partial.height === '' || partial.height == null ? null : Number(partial.height);
      profile.height = Number.isFinite(h) ? h : null;
    }
    if (partial.sex !== undefined) {
      profile.sex = partial.sex === 'male' || partial.sex === 'female' ? partial.sex : null;
    }
    if (partial.activity !== undefined || partial.pal !== undefined) {
      var raw = partial.activity !== undefined ? partial.activity : partial.pal;
      if (raw === '' || raw == null) profile.activity = null;
      else {
        var n = parseFloat(String(raw));
        profile.activity =
          Number.isFinite(n) && n >= 1.2 && n <= 2.0 ? (Math.round(n * 10) / 10).toFixed(1) : null;
      }
    }
    if (partial.goals !== undefined) {
      var list = Array.isArray(partial.goals) ? partial.goals : [];
      profile.goals = list
        .map(function (item, idx) {
          if (!item || typeof item !== 'object') return null;
          var n = Number(String(item.weight != null ? item.weight : '').toString().trim().replace(',', '.'));
          if (!Number.isFinite(n) || n < 30 || n > 300) return null;
          var id = item.id ? String(item.id) : 'g' + Date.now() + '_' + idx;
          var label =
            item.label != null && String(item.label).trim()
              ? String(item.label).trim().slice(0, 40)
              : 'Cel ' + (idx + 1);
          return { id: id, label: label, weight: Math.round(n * 100) / 100 };
        })
        .filter(Boolean);
      profile.goalWeight = profile.goals.length ? profile.goals[0].weight : null;
    }
    if (partial.goalWeight !== undefined && partial.goals === undefined) {
      if (partial.goalWeight === '' || partial.goalWeight == null) {
        profile.goalWeight = null;
      } else {
        var gw = Number(String(partial.goalWeight).trim().replace(',', '.'));
        profile.goalWeight =
          Number.isFinite(gw) && gw >= 30 && gw <= 300 ? Math.round(gw * 100) / 100 : null;
        if (profile.goalWeight != null) {
          if (!Array.isArray(profile.goals)) profile.goals = [];
          if (!profile.goals.length) {
            profile.goals = [{ id: 'legacy', label: 'Cel', weight: profile.goalWeight }];
          } else {
            profile.goals[0].weight = profile.goalWeight;
          }
        }
      }
    }
    scheduleSave();
    emit();
    return Object.assign({}, profile, {
      goals: Array.isArray(profile.goals) ? profile.goals.map(function (g) { return Object.assign({}, g); }) : []
    });
  }

  function setMeasurements(list) {
    if (!session) throw new Error('Nie zalogowano');
    measurements = Array.isArray(list) ? list.slice() : [];
    scheduleSave();
    emit();
  }

  function getLatestWeight() {
    if (!measurements.length) return null;
    const sorted = measurements.slice().sort((a, b) => {
      const ka = (a.date || '') + 'T' + (a.time || a.period || '');
      const kb = (b.date || '') + 'T' + (b.time || b.period || '');
      return ka.localeCompare(kb);
    });
    const last = sorted[sorted.length - 1];
    const w = Number(last.weight);
    return Number.isFinite(w) ? w : null;
  }

  function getAge() {
    if (!profile.birthDate) return null;
    const parts = String(profile.birthDate).split('-').map(Number);
    if (parts.length < 3 || parts.some(n => !Number.isFinite(n))) return null;
    const [y, m, d] = parts;
    const birth = new Date(y, m - 1, d);
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const md = now.getMonth() - birth.getMonth();
    if (md < 0 || (md === 0 && now.getDate() < birth.getDate())) age--;
    return age >= 0 && age < 130 ? age : null;
  }

  async function init() {
    if (!global.supabase) {
      console.warn('HZ: brak supabase-js');
      return getState();
    }
    supabaseClient = global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    await checkDb();
    await restoreSession();
    return getState();
  }

  global.HZ = {
    init,
    checkDb,
    register,
    login,
    logout,
    getState,
    onChange,
    setProfile,
    setMeasurements,
    getLatestWeight,
    getAge,
    get profile() {
      return Object.assign({}, profile, {
        goals: Array.isArray(profile.goals)
          ? profile.goals.map(function (g) { return Object.assign({}, g); })
          : []
      });
    },
    get measurements() {
      return measurements.slice();
    },
    get session() {
      return session ? { id: session.id, name: session.name } : null;
    },
    get dbReady() {
      return dbReady;
    },
    persistNow: persist
  };
})(typeof window !== 'undefined' ? window : globalThis);
