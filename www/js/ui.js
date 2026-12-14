/* DOM screens and panels. Game rules live in game.js; this file only displays and calls them. */
window.RS = window.RS || {};
RS.ui = (() => {
  const $ = s => document.querySelector(s);
  const G = () => RS.game, D = () => RS.data, S = () => RS.app.save;
  const fmt = n => n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : String(Math.round(n));

  /* Tiny element builder: h('button.btn', {onclick}, 'text', child) */
  function h(spec, props, ...kids) {
    const [tag, ...cls] = spec.split('.');
    const el = document.createElement(tag || 'div');
    if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat().filter(k => k != null && k !== false));
    return el;
  }
  const btn = (label, onclick, cls = '', disabled = false) => h(`button.btn${cls ? '.' + cls : ''}`, { onclick, disabled, type: 'button' }, label);
  const icon = (name, scale = 2) => RS.sprites.el(RS.sprites.icon(name), scale, 'ico');
  const price = (name, n) => h('span.price', null, icon(name, 1.4), fmt(n));
  const stars = n => h('span.stars', null, '★'.repeat(n) + '☆'.repeat(5 - n));
  const rar = r => h('b.rar', { style: `color:${D().RARITY[r].color}` }, r);

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- modal ---------- */
  let current = null, state = {};
  function open(name, extra = {}) {
    if (current !== name) state = {};
    current = name; Object.assign(state, extra);
    $('#modal').hidden = false;
    render();
    $('#modalBody').scrollTop = 0;
  }
  function close() { current = null; $('#modal').hidden = true; $('#modalBody').replaceChildren(); }
  function render() {
    if (!current) return;
    const body = $('#modalBody'), top = body.scrollTop;
    const [title, content] = PANELS[current]();
    $('#modalTitle').textContent = title;
    body.replaceChildren(...[content].flat().filter(Boolean));
    body.scrollTop = top;
  }
  /* Run a game action, then save and redraw everything that may have changed. */
  function act(fn) { fn(); RS.app.persist(); RS.battle.refreshStats(); render(); refreshHud(); }

  function ask(text, yes, onYes) {
    const box = $('#confirm');
    box.hidden = false;
    box.replaceChildren(h('div.dialog', null, h('p', null, text), h('div.row', null,
      btn(yes, () => { box.hidden = true; onYes(); }, 'hot'), btn('Cancel', () => { box.hidden = true; }))));
  }

  /* ---------- panels ---------- */
  const elem = e => h('span.elem', { style: `--e:${D().ELEMENTS[e].color}` }, e);
  const byRarity = (a, b) => D().RARITY[D().HEROES[b].rarity].order - D().RARITY[D().HEROES[a].rarity].order;
  const heroCard = (id, onclick, selected) => {
    const def = D().HEROES[id], own = S().heroes[id];
    return h(`button.card${selected ? '.sel' : ''}${own ? '' : '.locked'}`, { onclick, type: 'button', style: `--rc:${D().RARITY[def.rarity].color}` },
      RS.sprites.el(RS.sprites.hero(id), 2), h('span.cname', null, def.name), rar(def.rarity),
      elem(def.element), h('small', null, own ? `${def.role} · Lv ${own.level}` : def.role), own ? stars(own.stars) : null);
  };
  const elementChart = () => h('div.chart', null,
    h('p', null, elem('Fire'), ' beats ', elem('Nature'), ' beats ', elem('Water'), ' beats ', elem('Fire')),
    h('p', null, 'Winning element: +30% damage (WEAK!). The other way round: −20% (RESIST).'),
    h('p', null, elem('Light'), ' and ', elem('Dark'), ' deal +35% damage to each other.'));

  function heroesPanel() {
    const s = S();
    const sel = state.hero && s.heroes[state.hero] ? state.hero : s.squad[0];
    const def = D().HEROES[sel], own = s.heroes[sel], st = G().heroStats(s, sel);
    const ids = Object.keys(D().HEROES).sort((a, b) => !!s.heroes[b] - !!s.heroes[a] || byRarity(a, b));
    const capped = own.level >= G().heroCap(s);
    const growth = own.stars < 5 ? `Next star: ${own.fuse}/${G().fuseNeed(own)} duplicates` : own.awaken < 10 ? `Awakening ${own.awaken} · ${own.fuse}/5 duplicates` : 'Fully awakened';
    const detail = h('section.detail', null,
      h('div.portrait', null, RS.sprites.el(RS.sprites.hero(sel), 4)),
      h('h3', null, def.name, ' ', rar(def.rarity)), h('small', null, `${def.title} · Lv ${own.level}/${G().heroCap(s)}`), stars(own.stars), h('small', null, growth),
      h('p', null, elem(def.element), ` ${def.role}`), h('small', null, D().ROLES[def.role].desc),
      h('dl', null, ...[['HP', st.hp], ['ATK', st.atk], ['DEF', st.def], ['Crit', `${Math.round(st.crit)}%`], ['Power', G().heroPower(s, sel)]].flatMap(([k, v]) => [h('dt', null, k), h('dd', null, typeof v === 'string' ? v : fmt(v))])),
      h('p.ult', { style: `--c:${def.ult.color}` }, h('b', null, def.ult.name), def.ult.desc),
      h('div.row', null,
        btn([capped ? 'Level cap' : 'Level up ', capped ? null : price('gold', G().levelCost(own.level))], () => act(() => { if (!G().levelUpHero(s, sel)) toast('Not enough gold.'); }), 'hot', capped),
        btn('+10', () => act(() => { if (!G().levelUpHero(s, sel, 10)) toast('Not enough gold.'); }), '', capped)),
      capped ? h('small', null, 'Raise your account level to lift the cap.') : null,
      h('h4', null, 'Gear'),
      h('div.gearslots', null, ...Object.keys(D().SLOTS).map(slot => {
        const g = s.gear.find(x => x.id === own.gear[slot]);
        return h('button.slot', { type: 'button', onclick: () => open('gear', { item: g?.id, filter: slot, hero: sel }), style: g ? `--rc:${D().RARITY[g.rarity].color}` : '' },
          icon(slot, 2), h('small', null, g ? `+${g.plus}` : 'Empty'));
      })),
      h('h4', null, 'Place in squad'),
      h('div.row', null, ...[0, 1, 2, 3].map(i => btn(String(i + 1), () => { act(() => G().setSquadSlot(s, i, sel)); RS.app.restartIdle(); }, s.squad[i] === sel ? 'on' : ''))));
    const list = h('section.grow', null,
      h('div.row', null, h('button.btn', { type: 'button', title: 'Fire beats Nature, Nature beats Water, Water beats Fire. Light and Dark counter each other.', onclick: () => { state.chart = !state.chart; render(); } }, 'ⓘ Element chart')),
      state.chart ? elementChart() : null,
      h('h4', null, 'Squad (a Tank always moves to the front)'),
      h('div.cards', null, ...s.squad.map(id => heroCard(id, () => { state.hero = id; render(); }, id === sel))),
      h('h4', null, `Roster ${Object.keys(s.heroes).length}/${ids.length}`),
      h('div.cards', null, ...ids.map(id => heroCard(id, () => { if (!s.heroes[id]) return toast('Summon this hero to unlock.'); state.hero = id; render(); }, id === sel))));
    return ['Heroes', h('div.split', null, detail, list)];
  }

  function summonPanel() {
    const s = S(), C = D().COSTS, R = D().RARITY;
    const roll = n => () => act(() => {
      const res = G().summonHeroes(s, n);
      if (!res) return toast('Not enough gems. Clear stages or farm endless waves.');
      state.results = res;
    });
    return ['Summon', [
      h('p', null, 'Duplicates fuse automatically into stars (up to 5), then awakenings.'),
      h('p.rates', null, ...Object.entries(R).reverse().map(([k, v]) => h('span', null, rar(k), ` ${v.rate.toFixed(2)}% `))),
      h('p', null, `Secret guaranteed within ${R.Secret.pity - s.pitySecret} pulls. Mythic or better within ${R.Mythic.pity - s.pityMythic}.`),
      h('div.row', null, btn(['Summon ×1 ', price('gem', C.summon1)], roll(1)), btn(['Summon ×10 ', price('gem', C.summon10)], roll(10), 'hot')),
      h('div.cards.reveal', null, ...(state.results || []).map((r, i) =>
        h('div.card', { style: `--rc:${R[r.rarity].color};animation-delay:${i * 60}ms` },
          RS.sprites.el(RS.sprites.hero(r.id), 2), h('span.cname', null, D().HEROES[r.id].name), rar(r.rarity), h('small', null, r.note))))
    ]];
  }

  function gearPanel() {
    const s = S();
    const filter = state.filter || 'all';
    const list = s.gear.filter(g => filter === 'all' || g.slot === filter).sort((a, b) => D().RARITY[b.rarity].order - D().RARITY[a.rarity].order || b.plus - a.plus);
    const g = s.gear.find(x => x.id === state.item);
    const owner = g && G().ownerOf(s, g.id);
    const detail = h('section.detail', null, g ? [
      h('div.portrait', null, icon(g.slot, 5)),
      h('h3', null, G().gearName(g), ' ', rar(g.rarity)),
      h('p', null, `+${G().gearValue(g)} ${D().SLOTS[g.slot].stat.toUpperCase()} · enhanced ${g.plus}/15`),
      h('small', null, owner ? `Worn by ${D().HEROES[owner].name}` : 'Not equipped'),
      h('div.row', null, btn(g.plus >= 15 ? 'Max' : ['Enhance ', price('gold', G().enhanceCost(g))], () => act(() => { if (!G().enhance(s, g.id)) toast('Not enough gold.'); }), 'hot', g.plus >= 15)),
      h('h4', null, 'Equip to'),
      h('div.row', null, ...s.squad.map(id => btn(D().HEROES[id].name, () => act(() => G().equip(s, id, g.id)), owner === id ? 'on' : ''))),
      btn('Sell', () => ask(`Sell ${G().gearName(g)} +${g.plus}?`, 'Sell', () => act(() => { toast(`Sold for ${G().sellGear(s, g.id)} gold.`); state.item = null; })), 'quiet')
    ] : h('p', null, 'Pick an item to enhance, equip or sell. New gear drops from stages and raids.'));
    const main = h('section.grow', null,
      h('div.row', null,
        btn(['Forge ', price('gold', D().COSTS.forge)], () => act(() => { const it = G().forge(s); if (!it) return toast('Not enough gold.'); state.item = it.id; state.filter = 'all'; toast(`Forged ${it.rarity} ${G().gearName(it)}.`); }), 'hot'),
        btn('Equip best', () => act(() => { G().equipBest(s); toast('Best gear equipped on your squad.'); }))),
      h('div.row.tabs', null, ...['all', 'weapon', 'armor', 'charm'].map(k => btn(k === 'all' ? 'All' : D().SLOTS[k].name, () => { state.filter = k; render(); }, filter === k ? 'on' : ''))),
      h('small', null, `Bag ${s.gear.length}/${G().GEAR_CAP}. A full bag sells the weakest spare item.`),
      h('div.cards.small', null, ...list.map(it => h(`button.card${it.id === state.item ? '.sel' : ''}`, { type: 'button', style: `--rc:${D().RARITY[it.rarity].color}`, onclick: () => { state.item = it.id; render(); } },
        icon(it.slot, 3), rar(it.rarity), h('small', null, `+${it.plus}${G().ownerOf(s, it.id) ? ' · E' : ''}`)))),
      list.length ? null : h('p', null, 'No gear yet. Forge one or clear a stage.'));
    return ['Gear', h('div.split', null, detail, main)];
  }

  function petsPanel() {
    const s = S();
    return ['Pets', [
      h('p', null, 'One pet follows the squad. It adds its bonus and attacks every few seconds.'),
      h('div.row', null, btn(['Summon pet ', price('gem', D().COSTS.pet)], () => act(() => {
        const r = G().summonPet(s);
        toast(r ? `${D().PETS[r.id].name} (${r.rarity}) ${r.note}` : 'Not enough gems.');
      }), 'hot')),
      h('div.cards.wide', null, ...Object.entries(D().PETS).map(([id, p]) => {
        const own = s.pets[id];
        return h(`div.card${s.pet === id ? '.sel' : ''}${own ? '' : '.locked'}`, { style: `--rc:${D().RARITY[p.rarity].color}` },
          RS.sprites.el(RS.sprites.pet(id), 3), h('span.cname', null, p.name), rar(p.rarity),
          h('small', null, own ? `Lv ${own.level} · ${p.desc} +${Math.round(G().petBonus(s, id))}%` : `${p.desc} +${p.base}%`),
          own ? h('div.row', null,
            btn(s.pet === id ? 'Active' : 'Use', () => act(() => { s.pet = id; }), s.pet === id ? 'on' : ''),
            btn(['Lv ', price('gold', G().petCost(own.level))], () => act(() => { if (!G().levelUpPet(s, id)) toast('Not enough gold.'); }), '', own.level >= 50)) : h('small', null, 'Locked'));
      }))
    ]];
  }

  function storyPanel() {
    const s = S(), diff = state.diff || s.stage.diff;
    const d = D().DIFFICULTIES[diff];
    return ['Chapter 1: Multiverse Rupture', [
      h('div.row.tabs', null, ...Object.entries(D().DIFFICULTIES).map(([k, v]) => {
        const open = G().isUnlocked(s, k, 0);
        return btn(open ? v.name : `${v.name} (locked)`, () => { if (!open) return toast(`Clear 1-10 on ${k === 'hard' ? 'Normal' : 'Hard'} first.`); state.diff = k; render(); }, diff === k ? 'on' : '');
      })),
      h('div.stages', null, ...D().STAGES.map((stage, i) => {
        const openS = G().isUnlocked(s, diff, i), r = G().stageRewards(diff, i);
        return h(`button.stage${s.stage.diff === diff && s.stage.index === i ? '.sel' : ''}${i === 9 ? '.boss' : ''}`,
          { type: 'button', disabled: !openS, onclick: () => { RS.app.pickStage(diff, i); close(); }, style: `--c:${d.color}` },
          h('b', null, `1-${i + 1}${i === 9 ? ' BOSS' : ''}`), h('span', null, stage.name),
          h('small', null, i < s.cleared[diff] ? 'Cleared' : openS ? 'Ready' : 'Locked'),
          h('small', null, price('gold', r.gold), ` ${r.xp} XP`),
          h('small', null, price('gem', i === 9 || diff !== 'normal' ? D().GEMS.bigStage : D().GEMS.stage)));
      }))
    ]];
  }

  function raidPanel() {
    const s = S();
    G().refreshRaid(s);
    return ['Raid Boss', [
      h('div.raid', null,
        h('div.portrait', null, RS.sprites.el(RS.sprites.enemy('tyrant', 0, D().BOSSES.abyss.color, D().BOSSES.abyss.dark), 4)),
        h('div', null,
          h('h3', null, `Abyss Colossus · Lv ${s.raid.level}`),
          h('p', null, `HP ${fmt(G().raidBossHp(s.raid.level))}. You have 90 seconds. Deal at least 25% to earn gear. Defeating it unlocks the next level.`),
          h('p', null, `Best damage ${fmt(s.raid.best)} · Tickets ${s.raid.tickets}/3, refilled daily`),
          btn('Challenge', () => { if (s.raid.tickets < 1) return; close(); RS.app.startRaid(); }, 'hot', s.raid.tickets < 1)))
    ]];
  }

  function farmPanel() {
    const s = S();
    return ['Endless Farm', [
      h('p', null, `Every wave you defeat pays ${fmt(D().GEMS.endlessWave)} gems, plus gold and XP. Waves keep getting stronger, with a boss every 10th.`),
      h('p', null, 'The squad recovers 30% HP between waves. After a defeat the run restarts at wave 1. It runs while the game is open on screen.'),
      h('p', null, `Best wave ${s.endless.best}`),
      h('div.row', null, s.farming
        ? btn('Stop farming', () => { close(); RS.app.stopFarm(); })
        : btn('Start farming', () => { close(); RS.app.startFarm(); }, 'hot'))
    ]];
  }

  function devSection() {
    const s = S();
    const give = (key, n) => act(() => { s[key] += n; toast(`Added ${fmt(n)} ${key}.`); });
    const locked = Object.keys(D().HEROES).filter(id => !s.heroes[id]).sort(byRarity);
    const pick = h('select', { id: 'devHero', 'aria-label': 'Hero to unlock' }, ...locked.map(id => h('option', { value: id }, `${D().HEROES[id].name} (${D().HEROES[id].rarity})`)));
    return h('section.dev', null,
      h('h4', null, 'Developer panel (testing only)'),
      h('div.row', null, btn('+100K gems', () => give('gems', 100000)), btn('+1M gold', () => give('gold', 1000000))),
      locked.length ? h('div.row', null, pick,
        btn('Unlock hero', () => act(() => { G().unlockHero(s, pick.value); toast('Hero unlocked.'); })),
        btn('Unlock all', () => act(() => { locked.forEach(id => G().unlockHero(s, id)); toast('All heroes unlocked.'); }))) : h('small', null, 'All heroes unlocked.'));
  }

  function settingsPanel() {
    const box = h('textarea', { id: 'saveText', rows: 5, placeholder: 'Save data JSON', spellcheck: 'false' });
    return ['Settings', [
      h('p', null, 'Signed in as ', h('b', null, RS.app.user), '. Progress saves on this device.'),
      h('h4', null, 'Back up'),
      h('div.row', null,
        btn('Export save (.json)', async () => {
          RS.app.persist();
          if (window.self !== window.top) {   // embedded preview: the frame blocks downloads
            box.value = RS.storage.exportText(RS.app.user); box.select();
            return toast('This preview blocks downloads. Copy the save text below.');
          }
          try { const how = await RS.storage.exportFile(RS.app.user); toast(how === 'shared' ? 'Save shared.' : 'Download started.'); }
          catch { toast('Export failed. Use “Show save text” instead.'); }
        }, 'hot'),
        btn('Import save (.json)', () => RS.app.pickImportFile())),
      h('p', null, 'If your device blocks file downloads, copy the save as text and paste it here later.'),
      h('div.row', null,
        btn('Show save text', () => { RS.app.persist(); box.value = RS.storage.exportText(RS.app.user); box.select(); navigator.clipboard?.writeText(box.value).then(() => toast('Copied.'), () => {}); }),
        btn('Import from text', () => RS.app.importText(box.value))),
      box,
      h('h4', null, 'Account'),
      btn('Log out', () => RS.app.logout(), 'quiet'),
      RS.app.dev ? devSection() : null
    ]];
  }

  const PANELS = { heroes: heroesPanel, summon: summonPanel, gear: gearPanel, pets: petsPanel, story: storyPanel, farm: farmPanel, raid: raidPanel, settings: settingsPanel };

  function result(title, res) {
    state = {};
    current = 'result';
    PANELS.result = () => [title, [
      res.damage != null ? h('p', null, `Damage dealt: ${fmt(res.damage)}${res.killed ? '. Boss defeated!' : ''}`) : null,
      h('div.row.loot', null, price('gold', res.gold), price('gem', res.gems), h('span', null, `${res.xp} XP`)),
      res.gear ? h('p', null, 'Found ', rar(res.gear.rarity), ` ${G().gearName(res.gear)}`) : null,
      res.levels ? h('p', null, `Account level up! Now Lv ${S().level}.`) : null,
      h('div.row', null, btn('Continue', close, 'hot'))
    ]];
    $('#modal').hidden = false; render();
  }

  /* Five taps on the Settings header reveal the developer panel. */
  let taps = [];
  function headerTap() {
    if (current !== 'settings' || RS.app.dev) return;
    const now = Date.now();
    taps = [...taps.filter(t => now - t < 3000), now];
    if (taps.length >= 5) { RS.app.dev = true; taps = []; render(); toast('Developer panel unlocked.'); }
  }

  /* ---------- HUD ---------- */
  function refreshHud() {
    const s = S(); if (!s) return;
    $('#lvl').textContent = s.level;
    $('#xpfill').style.width = `${Math.min(100, s.xp / G().xpNeed(s.level) * 100)}%`;
    $('#power').textContent = fmt(G().totalPower(s));
    $('#gems').textContent = fmt(s.gems);
    $('#gold').textContent = fmt(s.gold);
    $('#speed').textContent = `${s.settings.speed}×`;
    $('#auto').classList.toggle('on', s.settings.auto);
    $('#auto').setAttribute('aria-pressed', s.settings.auto);
  }

  let squadKey = '';
  function refreshSquad() {
    const b = RS.battle.state; if (!b) return;
    const bar = $('#squadbar'), key = b.allies.map(a => a.id).join();
    if (key !== squadKey) {
      squadKey = key;
      bar.replaceChildren(...b.allies.map(a => h('button.ulti', { type: 'button', onclick: () => RS.battle.requestUlt(a.id), 'aria-label': `${D().HEROES[a.id].name}: ${D().HEROES[a.id].ult.name}`, style: `--c:${D().HEROES[a.id].ult.color};--e:${D().ELEMENTS[a.element].color}` },
        h('span.dot'),
        RS.sprites.el(RS.sprites.hero(a.id), 1.5), h('span.meter', null, h('i.hp'), h('i.mp')), h('small', null, D().HEROES[a.id].name))));
    }
    b.allies.forEach((a, i) => {
      const el = bar.children[i];
      el.querySelector('.hp').style.width = `${a.hp / a.maxHp * 100}%`;
      el.querySelector('.mp').style.width = `${a.mana}%`;
      el.classList.toggle('ready', a.mana >= 100 && a.hp > 0);
      el.classList.toggle('down', a.hp <= 0);
    });
    $('#raidHud').hidden = b.mode === 'story';
    if (b.mode === 'raid') $('#raidInfo').textContent = `${Math.ceil(b.clock)}s · ${fmt(b.damage)} dmg`;
    if (b.mode === 'endless') $('#raidInfo').textContent = `+${fmt(b.wave * D().GEMS.endlessWave)} gems this run`;
    $('#leaveRaid').textContent = b.mode === 'endless' ? 'Stop' : 'Leave';
  }

  /* Redraw everything that shows a hero picture. */
  function artChanged() { squadKey = ''; refreshSquad(); if (current && current !== 'result') render(); }

  let popTimer;
  function ultPopup(name, color, heroId) {
    const p = $('#popup');
    p.style.setProperty('--c', color);
    p.replaceChildren(h('small', null, D().HEROES[heroId].name), h('strong', null, name));
    p.classList.remove('show'); void p.offsetWidth; p.classList.add('show');
    clearTimeout(popTimer); popTimer = setTimeout(() => p.classList.remove('show'), 1100 / S().settings.speed);
  }
  function banner(text, sub, cls) {
    const b = $('#banner');
    b.className = `show ${cls || ''}`;
    b.replaceChildren(h('strong', null, text), h('span', null, sub || ''));
  }
  const hideBanner = () => { $('#banner').className = ''; $('#popup').classList.remove('show'); };

  return { h, artChanged, headerTap, open, close, render, toast, ask, result, refreshHud, refreshSquad, ultPopup, banner, hideBanner, fmt, icon,
    get current() { return current; } };
})();
