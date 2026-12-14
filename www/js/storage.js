/* Offline multi-account storage on localStorage, with JSON export/import.
   Passwords are stored as salted hashes. This keeps local profiles apart; it is not
   real security, because anyone with the device can edit localStorage. */
window.RS = window.RS || {};
RS.storage = (() => {
  const KEY = 'rs.accounts.v1';
  const SESSION = 'rs.session.v1';
  let memory = {};                       // fallback when localStorage is unavailable
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch { memory[k] = v; return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { delete memory[k]; } }
  };

  const accounts = () => {
    try { return Object.assign(Object.create(null), JSON.parse(ls.get(KEY) || '{}')); }
    catch { return Object.create(null); }
  };
  const writeAll = a => ls.set(KEY, JSON.stringify(a));
  const idOf = name => String(name).trim().toLowerCase();

  function hash(password, salt) {
    let a = 0x811c9dc5, b = 0x1000193;
    const s = salt + '\u0000' + password;
    for (let round = 0; round < 2000; round++) {
      for (let i = 0; i < s.length; i++) {
        a = Math.imul(a ^ s.charCodeAt(i), 0x01000193) >>> 0;
        b = Math.imul(b ^ (a >>> 13), 0x5bd1e995) >>> 0;
      }
    }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  }

  function checkCredentials(name, pass) {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return 'Username needs 3–16 letters, numbers or _.';
    if (pass.length < 4 || pass.length > 64) return 'Password needs 4–64 characters.';
    return null;
  }

  function register(name, pass, save) {
    name = name.trim();
    const err = checkCredentials(name, pass);
    if (err) throw new Error(err);
    const all = accounts(), id = idOf(name);
    if (all[id]) throw new Error('That username already exists on this device.');
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    all[id] = { name, salt, hash: hash(pass, salt), save };
    writeAll(all);
    ls.set(SESSION, id);
    return all[id];
  }

  function login(name, pass) {
    const acc = accounts()[idOf(name)];
    if (!acc || acc.hash !== hash(pass, acc.salt)) throw new Error('Wrong username or password.');
    ls.set(SESSION, idOf(name));
    return acc;
  }

  const session = () => { const id = ls.get(SESSION); return id ? accounts()[id] || null : null; };
  const logout = () => ls.del(SESSION);
  const list = () => Object.values(accounts()).map(a => a.name);

  function persist(name, save) {
    const all = accounts(), id = idOf(name);
    if (!all[id]) return false;
    all[id].save = save;
    return writeAll(all);
  }

  function exportText(name) {
    const acc = accounts()[idOf(name)];
    return JSON.stringify({ game: 'rupture-squad', version: 1, exportedAt: new Date().toISOString(), account: acc }, null, 2);
  }

  const fileName = name => `rupture-squad-${idOf(name)}.json`;

  /* Returns 'shared' | 'downloaded'. Android WebView ignores <a download>, so the
     native build writes the file with Capacitor and opens the share sheet. */
  async function exportFile(name) {
    const text = exportText(name), file = fileName(name);
    const cap = window.Capacitor;
    if (cap?.isNativePlatform?.()) {
      const { Filesystem, Share } = cap.Plugins;
      const res = await Filesystem.writeFile({ path: file, data: text, directory: 'CACHE', encoding: 'utf8' });
      await Share.share({ title: file, url: res.uri });
      return 'shared';
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  function parseImport(text) {
    if (text.length > 1_000_000) throw new Error('That file is too large to be a save.');
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('That is not valid JSON.'); }
    const a = data?.account;
    if (data?.game !== 'rupture-squad' || !a || typeof a.name !== 'string' || typeof a.salt !== 'string' ||
        typeof a.hash !== 'string' || typeof a.save !== 'object' || !/^[A-Za-z0-9_]{3,16}$/.test(a.name)) {
      throw new Error('That file is not a Rupture Squad save.');
    }
    return { name: a.name, salt: a.salt, hash: a.hash, save: RS.game.sanitize(a.save) };
  }

  const exists = name => !!accounts()[idOf(name)];
  function applyImport(acc) {
    const all = accounts();
    all[idOf(acc.name)] = acc;
    writeAll(all);
    ls.set(SESSION, idOf(acc.name));
    return acc;
  }

  return { register, login, logout, session, list, persist, exportText, exportFile, parseImport, applyImport, exists };
})();
