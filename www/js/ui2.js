/* Version 3 screens: summon reveal, pets, raid tiers, tower, tavern, trade post, popups. */
(() => {
  const K = RS.ui.kit, { h, btn, icon, price, rar, act, toast, ask, close, render, fmt } = K;
  const $ = s => document.querySelector(s);
  const G = () => RS.game, D = () => RS.data, S = () => RS.app.save;
  const cur = k => k === 'gems' ? 'gem' : 'gold';

  /* full-screen overlay: tap to dismiss */
  let hideTimer;
  function overlay(cls, color, kids, ms) {
    const o = $('#reveal');
    o.className = cls; o.style.setProperty('--c', color); o.hidden = false;
    o.replaceChildren(h('div.beam'), h('div.core', null, ...kids));
    clearTimeout(hideTimer);
    o.onclick = () => { o.hidden = true; };
    if (ms) hideTimer = setTimeout(o.onclick, ms);
  }
  function reveal(results) {
    const R = D().RARITY, best = [...results].sort((a, b) => R[b.rarity].order - R[a.rarity].order)[0];
    RS.audio.sfx(R[best.rarity].order >= 2 ? 'fanfare' : 'click');
    overlay(`portal ${best.rarity === 'Divine' ? 'divine' : ''}`, R[best.rarity].color,
      [RS.sprites.el(RS.sprites.hero(best.id), 5), h('strong', null, `${best.rarity.toUpperCase()}!`), h('span', null, D().HEROES[best.id].name), h('small', null, 'Tap to continue')]);
  }
  function jackpot(r) {
    RS.audio.sfx('fanfare');
    overlay('portal divine', '#ffd23f', [h('strong', null, 'JACKPOT!'), h('span.row', null, price('gem', r.gems), price('gold', r.gold)), h('small', null, 'Tap to continue')]);
  }
  function offline(back) {
    overlay('portal', '#59dcff', [h('strong', null, back.minutes ? 'Welcome back' : 'Daily bonus'),
      back.minutes ? h('span', null, `Away ${Math.floor(back.minutes / 60)}h ${back.minutes % 60}m. Your squad earned:`) : null,
      back.minutes ? h('span.row', null, price('gold', back.gold), price('gem', back.gems), h('span', null, `${back.xp} XP`)) : null,
      back.daily ? h('span.row', null, h('span', null, 'Daily'), price('gem', back.daily)) : null,
      h('small', null, 'Tap to collect')].filter(Boolean));
  }
  function warning() {
    const w = $('#warning');
    w.classList.remove('show'); void w.offsetWidth; w.classList.add('show');
    RS.audio.sfx('warn');
  }
  RS.ui.fx = { reveal, jackpot, offline, warning };

  K.panels.summon = () => {
    const s = S(), C = D().COSTS, R = D().RARITY;
    const roll = n => () => act(() => {
      const res = G().summonHeroes(s, n);
      if (!res) return toast('Not enough gems or tickets.');
      K.state.results = res; reveal(res);
    });
    return ['Summon', [
      h('p', null, `Duplicates fuse into stars, then awakenings. Summon tickets: ${s.tickets} (used first).`),
      h('p.rates', null, ...Object.entries(R).reverse().map(([k, v]) => h('span', null, rar(k), ` ${v.rate}% `))),
      h('p', null, `Guaranteed within: Divine ${R.Divine.pity - s.pityDivine} · Secret ${R.Secret.pity - s.pitySecret} · Mythic ${R.Mythic.pity - s.pityMythic} pulls.`),
      h('div.row', null, btn(['Summon ×1 ', price('gem', C.summon1)], roll(1)), btn(['Summon ×10 ', price('gem', C.summon10)], roll(10), 'hot')),
      h('div.cards.reveal', null, ...(K.state.results || []).map((r, i) =>
        h('div.card', { style: `--rc:${R[r.rarity].color};animation-delay:${i * 60}ms` },
          RS.sprites.el(RS.sprites.hero(r.id), 2), h('span.cname', null, D().HEROES[r.id].name), rar(r.rarity), h('small', null, r.note))))
    ]];
  };

  const petText = (s, id) => {
    const p = D().PETS[id], v = Math.round(G().petBonus(s, id));
    if (p.role === 'buffer') return `Buffer · squad ${p.stat === 'spd' ? 'speed' : p.stat.toUpperCase()} +${v}%`;
    if (p.role === 'treasure') return `Treasure · gold and gems +${v}%`;
    return `Debuffer · ${p.stat === 'broken' ? 'armor break' : p.stat} every 6s`;
  };
  K.panels.pets = () => {
    const s = S();
    return ['Pets', [
      h('p', null, `Pet Eggs drop 15% of the time from Story, Raid and Farm. You have ${s.eggs}.`),
      h('div.row', null, btn('Hatch an egg', () => act(() => { const r = G().hatchEgg(s); if (r) toast(`${D().PETS[r.id].name} (${r.rarity}) ${r.note}`); }), 'hot', s.eggs < 1)),
      h('div.cards.wide', null, ...Object.entries(D().PETS).map(([id, p]) => {
        const own = s.pets[id];
        return h(`div.card${s.pet === id ? '.sel' : ''}${own ? '' : '.locked'}`, { style: `--rc:${D().RARITY[p.rarity].color}` },
          RS.sprites.el(RS.sprites.pet(id), 3), h('span.cname', null, p.name), rar(p.rarity), h('small', null, petText(s, id)),
          own ? h('div.row', null,
            btn(s.pet === id ? 'Active' : 'Use', () => act(() => { s.pet = id; }), s.pet === id ? 'on' : ''),
            btn([`Lv${own.level} `, price('gold', G().petCost(own.level))], () => act(() => { if (!G().levelUpPet(s, id)) toast('Not enough gold.'); }), '', own.level >= 50)) : h('small', null, 'Locked'));
      }))
    ]];
  };

  K.panels.raid = () => {
    const s = S();
    G().refreshRaid(s);
    const tier = K.state.tier || 'normal', r = D().RAIDS[tier], level = s.raid.levels[tier];
    return ['Raid Boss', [
      h('div.row.tabs', null, ...Object.entries(D().RAIDS).map(([k, v]) => btn(v.name, () => { K.state.tier = k; render(); }, k === tier ? 'on' : ''))),
      h('h3', { style: `color:${r.color}` }, `${r.boss} · Lv ${level}`),
      h('p', null, `HP ${fmt(G().raidBossHp(tier, level))}. 90 seconds. Deal 25% for gear: ${Object.keys(r.gear).join(', ')}.`),
      tier === 'absolute' ? h('p', null, 'Built for high-level Secret and Divine squads.') : null,
      h('p', null, `Squad power ${fmt(G().totalPower(s))} · Best damage ${fmt(s.raid.best)} · Tickets ${s.raid.tickets}/3 daily`),
      h('div.row', null, btn('Challenge', () => { close(); RS.app.startRaid(tier); }, 'hot', s.raid.tickets < 1))
    ]];
  };

  K.panels.tower = () => {
    const s = S(), max = D().TOWER_FLOORS, next = Math.min(max, s.tower + 1), r = G().towerReward(next);
    return ['Infinity Tower', [
      h('p', null, `Cleared ${s.tower}/${max} floors. Each floor pays once. Eggs every 5 floors, gear and tickets every 10.`),
      s.tower >= max ? h('h3', null, 'Tower conquered!') : h('h3', null, `Floor ${next}${next % 10 === 0 ? ' · BOSS' : ''}`),
      s.tower >= max ? null : h('div.row', null, price('gold', r.gold), price('gem', r.gems),
        h('span', null, [r.eggs && 'Pet Egg', r.tickets && `${r.tickets} ticket`, r.gear && `${r.gear} gear`, r.medals && `${r.medals} medals`].filter(Boolean).join(' · '))),
      s.tower >= max ? null : h('div.row', null, btn('Climb', () => { close(); RS.app.startTower(); }, 'hot'))
    ]];
  };

  K.panels.shop = () => {
    const s = S(), active = G().foodActive(s);
    const text = f => [...Object.entries(f.mods).map(([k, v]) => `${k.toUpperCase()} +${v}%`), f.gold && `Gold +${f.gold}%`, f.loot && `Gems and drops +${f.loot}%`].filter(Boolean).join(' · ');
    return ['Tavern', [
      h('p', null, `One meal at a time, for ${D().FOOD_TIME.minutes} minutes or ${D().FOOD_TIME.battles} battles, whichever ends first.`),
      h('p', null, active ? `Now: ${active.name} · ${s.food.battles} battles, ${Math.ceil((s.food.until - Date.now()) / 60000)} min left` : 'No meal active.'),
      h('div.cards.wide', null, ...Object.entries(D().FOODS).map(([id, f]) => h('div.card', null, h('h3', null, f.name), h('small', null, text(f)),
        btn(['Buy ', price('gold', f.cost)], () => act(() => toast(G().buyFood(s, id) ? `${f.name} served.` : 'Not enough gold.')), 'hot'))))
    ]];
  };

  K.panels.trade = () => {
    const s = S(), tab = K.state.tab || 'merchant';
    const tag = key => { const p = G().price(key); return h('span', null, price(cur(p.currency), p.value), h('small', null, ` ${p.value >= p.base ? '▲' : '▼'}${Math.round((p.value / p.base - 1) * 100)}%`)); };
    const bag = [...s.gear].sort((a, b) => D().RARITY[b.rarity].order - D().RARITY[a.rarity].order).filter(g => !G().ownerOf(s, g.id));
    const items = [['egg', 'Pet Egg', s.eggs], ['medal', 'Awakening Medal', s.medals]];
    const slip = (type, gid) => act(() => { const code = G().makeSlip(s, type, gid); if (code) K.state.code = code; });
    const merchant = [
      h('p', null, 'Prices change every hour. Buy low, sell high. Equipped gear is not listed.'),
      ...items.map(([key, name, n]) => h('div.row', null, h('b', null, `${name} ×${n}`), tag(key),
        btn('Sell', () => act(() => G().sellItem(s, key)), '', n < 1),
        btn(['Buy ', price('gem', G().buyPrice(key))], () => act(() => { if (!G().buyItem(s, key)) toast('Not enough gems.'); })))),
      ...bag.map(g => h('div.row', null, h('b', null, `${G().gearName(g)} +${g.plus}`), rar(g.rarity), tag(g.rarity),
        btn('Sell', () => ask(`Sell ${g.rarity} ${G().gearName(g)}?`, 'Sell', () => act(() => G().sellGear(s, g.id))))))
    ];
    const p2p = [
      h('p', null, 'Creating a code removes the item from your bag. Each code works once per account. You can redeem your own code to take it back.'),
      h('h4', null, 'Redeem a friend’s code'),
      h('div.row', null, h('input', { id: 'slipIn', placeholder: 'RS3-…', spellcheck: 'false' }), btn('Redeem', () => {
        try { const got = G().redeemSlip(s, $('#slipIn').value); act(() => toast(`Received ${got}.`)); } catch (e) { toast(e.message); }
      }, 'hot')),
      K.state.code ? h('div', null, h('textarea', { id: 'slipOut', rows: 3, readonly: true }, K.state.code),
        btn('Copy code', () => { $('#slipOut').select(); navigator.clipboard?.writeText(K.state.code).then(() => toast('Copied.'), () => toast('Select and copy the code.')); })) : null,
      h('h4', null, 'Create a code'),
      h('div.row', null, ...items.map(([key, name, n]) => btn(`${name} (${n})`, () => slip(key), '', n < 1))),
      h('div.row', null, ...bag.slice(0, 20).map(g => btn(`${g.rarity} ${G().gearName(g)} +${g.plus}`, () => ask(`Turn ${G().gearName(g)} into a trade code?`, 'Create', () => slip('gear', g.id)))))
    ];
    return ['Trade Post', [
      h('div.row.tabs', null, btn('Traveling Merchant', () => { K.state.tab = 'merchant'; render(); }, tab === 'merchant' ? 'on' : ''), btn('P2P Trade Code', () => { K.state.tab = 'p2p'; render(); }, tab === 'p2p' ? 'on' : '')),
      ...(tab === 'merchant' ? merchant : p2p)
    ]];
  };
})();
