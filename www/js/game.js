/* Progression rules: save shape, stats, rewards, gacha, gear, pets. No DOM here. */
window.RS = window.RS || {};
RS.game = (() => {
  const D = () => RS.data;
  const STARTERS = ['bram', 'toma', 'moll', 'mina'];   // tank, DPS, support, healer
  const OLD_RARITY = { R: 'Epic', SR: 'Legendary', SSR: 'Mythic', UR: 'Secret' };   // saves from version 1
  const MAX_STARS = 5, MAX_AWAKEN = 10;
  const DIFFS = ['normal', 'hard', 'nightmare'];
  const GEAR_CAP = 60;
  const today = () => new Date().toLocaleDateString('en-CA');
  const clampInt = (v, lo, hi, dflt = lo) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.floor(+v))) : dflt;

  const newHero = () => ({ level: 1, stars: 0, fuse: 0, awaken: 0, gear: { weapon: null, armor: null, charm: null } });

  function newSave() {
    const heroes = {};
    for (const id of STARTERS) heroes[id] = newHero();
    return {
      level: 1, xp: 0, gold: 1500, gems: 1000,
      heroes, squad: [...STARTERS],
      pets: {}, pet: null,
      gear: [], nextGearId: 1,
      cleared: { normal: 0, hard: 0, nightmare: 0 },
      stage: { diff: 'normal', index: 0 },
      raid: { level: 1, tickets: 3, day: today(), best: 0 },
      pityMythic: 0, pitySecret: 0, daily: '',
      endless: { best: 0 }, farming: false,
      settings: { speed: 1, auto: true },
      lastSeen: Date.now()
    };
  }

  /* Rebuild a save from trusted defaults so a hand-edited import cannot break the game. */
  function sanitize(raw) {
    const s = newSave(), r = raw && typeof raw === 'object' ? raw : {};
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    s.level = clampInt(r.level, 1, 999, 1);
    s.xp = clampInt(r.xp, 0, 1e9, 0);
    s.gold = clampInt(r.gold, 0, 1e12, s.gold);
    s.gems = clampInt(r.gems, 0, 1e9, s.gems);
    s.nextGearId = 1;
    const ids = new Map();
    for (const g of Array.isArray(r.gear) ? r.gear.slice(0, GEAR_CAP) : []) {
      const rarity = g && (OLD_RARITY[g.rarity] || g.rarity);
      if (!g || !own(D().SLOTS, g.slot) || !own(D().GEAR_MULT, rarity)) continue;
      const item = { id: s.nextGearId++, slot: g.slot, rarity, plus: clampInt(g.plus, 0, 15, 0) };
      ids.set(g.id, item.id);
      s.gear.push(item);
    }
    const used = new Set();
    for (const id of Object.keys(D().HEROES)) {
      const h = r.heroes && own(r.heroes, id) ? r.heroes[id] : null;
      if (!h && !STARTERS.includes(id)) continue;
      const gear = { weapon: null, armor: null, charm: null };
      for (const slot of Object.keys(gear)) {
        const gid = ids.get(h?.gear?.[slot]);
        if (gid && !used.has(gid) && s.gear.find(g => g.id === gid).slot === slot) { gear[slot] = gid; used.add(gid); }
      }
      s.heroes[id] = { level: clampInt(h?.level, 1, 200, 1), stars: clampInt(h?.stars, 0, MAX_STARS, 0),
        fuse: clampInt(h?.fuse, 0, 99, 0), awaken: clampInt(h?.awaken, 0, MAX_AWAKEN, 0), gear };
    }
    const squad = [...new Set(Array.isArray(r.squad) ? r.squad : [])].filter(id => own(s.heroes, id)).slice(0, 4);
    for (const id of STARTERS) if (squad.length < 4 && !squad.includes(id)) squad.push(id);
    s.squad = squad;
    for (const id of Object.keys(D().PETS)) {
      const p = r.pets && own(r.pets, id) ? r.pets[id] : null;
      if (p) s.pets[id] = { level: clampInt(p.level, 1, 50, 1) };
    }
    s.pet = own(s.pets, r.pet) ? r.pet : null;
    for (const d of DIFFS) s.cleared[d] = clampInt(r.cleared?.[d], 0, D().STAGES.length, 0);
    const diff = DIFFS.includes(r.stage?.diff) && isUnlocked(s, r.stage.diff, 0) ? r.stage.diff : 'normal';
    s.stage = { diff, index: clampInt(r.stage?.index, 0, Math.min(s.cleared[diff], D().STAGES.length - 1), 0) };
    s.raid = { level: clampInt(r.raid?.level, 1, 999, 1), tickets: clampInt(r.raid?.tickets, 0, 3, 3),
      day: typeof r.raid?.day === 'string' ? r.raid.day : today(), best: clampInt(r.raid?.best, 0, 1e12, 0) };
    s.pityMythic = clampInt(r.pityMythic, 0, 199, 0);
    s.pitySecret = clampInt(r.pitySecret, 0, 999, 0);
    s.endless = { best: clampInt(r.endless?.best, 0, 1e6, 0) };
    s.farming = r.farming === true;
    s.daily = typeof r.daily === 'string' ? r.daily : '';
    s.settings = { speed: r.settings?.speed === 2 ? 2 : 1, auto: r.settings?.auto !== false };
    s.lastSeen = clampInt(r.lastSeen, 0, Date.now(), Date.now());
    return s;
  }

  /* ---------- stats ---------- */
  const xpNeed = level => Math.round(80 * Math.pow(level, 1.35));
  const heroCap = s => Math.min(200, 10 + s.level * 3);
  const levelCost = level => Math.round(60 * Math.pow(level, 1.4));
  const gearValue = g => Math.round(D().SLOTS[g.slot].base * D().GEAR_MULT[g.rarity] * (1 + 0.12 * g.plus));
  const gearName = g => D().GEAR_NAMES[g.slot][D().RARITY[g.rarity].order];
  const enhanceCost = g => Math.round(150 * D().GEAR_MULT[g.rarity] * (g.plus + 1));
  const petBonus = (s, id) => D().PETS[id].base + (s.pets[id].level - 1) * D().PETS[id].base * 0.08;
  const petCost = level => 200 * level;
  const activeBonus = (s, stat) => s.pet && D().PETS[s.pet].stat === stat ? petBonus(s, s.pet) : 0;

  function heroStats(s, id) {
    const def = D().HEROES[id], h = s.heroes[id];
    const growth = (1 + 0.09 * (h.level - 1)) * (1 + 0.15 * h.stars + 0.05 * h.awaken) * D().RARITY[def.rarity].mult;
    const out = { hp: def.hp * growth, atk: def.atk * growth, def: def.def * growth, spd: def.spd };
    for (const gid of Object.values(h.gear)) {
      const g = gid && s.gear.find(x => x.id === gid);
      if (g) out[D().SLOTS[g.slot].stat] += gearValue(g);
    }
    out.hp = Math.round(out.hp * (1 + activeBonus(s, 'hp') / 100));
    out.atk = Math.round(out.atk * (1 + activeBonus(s, 'atk') / 100));
    out.def = Math.round(out.def);
    out.crit = D().ROLES[def.role].crit + (def.passive.crit || 0) + activeBonus(s, 'crit');
    out.mana = 1 + activeBonus(s, 'mana') / 100;
    return out;
  }
  const heroPower = (s, id) => { const t = heroStats(s, id); return Math.round(t.hp / 5 + t.atk * 4 / t.spd + t.def * 3); };
  const totalPower = s => s.squad.reduce((n, id) => n + heroPower(s, id), 0);
  /* Damage multiplier for an attacking element against a defending one. */
  function elementMult(att, def) {
    if (!att || !def) return 1;
    const E = D().ELEMENTS, C = D().COUNTER;
    if (E[att].beats.includes(def)) return att === 'Light' || att === 'Dark' ? C.lightDark : C.advantage;
    if (E[def].beats.includes(att)) return C.resisted;
    return 1;
  }

  /* ---------- rewards ---------- */
  function addXp(s, xp) {
    s.xp += Math.round(xp);
    let ups = 0;
    while (s.xp >= xpNeed(s.level) && s.level < 999) { s.xp -= xpNeed(s.level); s.level++; ups++; s.gems += 50; }
    return ups;
  }
  const goldGain = (s, gold) => Math.round(gold * (1 + activeBonus(s, 'gold') / 100));

  function rollRarity(weights) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let n = Math.random() * total;
    for (const [k, w] of Object.entries(weights)) { n -= w; if (n < 0) return k; }
    return Object.keys(weights)[0];
  }
  function addGear(s, rarity) {
    const slot = Object.keys(D().SLOTS)[Math.floor(Math.random() * 3)];
    const item = { id: s.nextGearId++, slot, rarity, plus: 0 };
    s.gear.push(item);
    if (s.gear.length > GEAR_CAP) {
      const equipped = new Set(Object.values(s.heroes).flatMap(h => Object.values(h.gear)));
      const worst = s.gear.filter(g => !equipped.has(g.id)).sort((a, b) => gearValue(a) / D().SLOTS[a.slot].base - gearValue(b) / D().SLOTS[b.slot].base)[0];
      if (worst) sellGear(s, worst.id);
    }
    return item;
  }

  const stageRewards = (diff, index) => {
    const m = D().DIFFICULTIES[diff].reward;
    return { gold: Math.round((90 + index * 35) * m), xp: Math.round((30 + index * 9) * m) };
  };
  function isUnlocked(s, diff, index) {
    const last = D().STAGES.length;
    if (diff === 'hard' && s.cleared.normal < last) return false;
    if (diff === 'nightmare' && s.cleared.hard < last) return false;   // Nightmare follows Hard
    return index <= s.cleared[diff];
  }

  function winStage(s) {
    const { diff, index } = s.stage;
    const base = stageRewards(diff, index);
    const res = { gold: goldGain(s, base.gold), xp: base.xp, gems: 0, gear: null, first: false, unlocked: null };
    res.gems = index === 9 || diff !== 'normal' ? D().GEMS.bigStage : D().GEMS.stage;   // every clear, repeats too
    if (index >= s.cleared[diff]) {
      s.cleared[diff] = index + 1;
      res.first = true;
      if (index === 9) res.unlocked = diff === 'normal' ? 'Chapter 1 Hard' : diff === 'hard' ? 'Chapter 1 Nightmare' : null;
    }
    if (Math.random() < (res.first ? 1 : 0.18)) {
      const weights = diff === 'normal' ? { Epic: 75, Legendary: 22, Mythic: 3 } : diff === 'hard' ? { Epic: 35, Legendary: 50, Mythic: 14, Secret: 1 } : { Legendary: 45, Mythic: 45, Secret: 10 };
      res.gear = addGear(s, rollRarity(weights));
    }
    s.gold += res.gold; s.gems += res.gems;
    res.levels = addXp(s, res.xp);
    return res;
  }

  /* ---------- raid ---------- */
  const raidBossHp = level => Math.round(30000 * Math.pow(1.5, level - 1));
  function refreshRaid(s) { if (s.raid.day !== today()) { s.raid.day = today(); s.raid.tickets = 3; } }
  function finishRaid(s, damage) {
    const lvl = s.raid.level, ratio = Math.min(1, damage / raidBossHp(lvl)), killed = ratio >= 1;
    const res = { damage: Math.round(damage), killed, gold: goldGain(s, (300 + 1700 * ratio) * (1 + lvl * 0.3)),
      gems: Math.round(20 + 80 * ratio + (killed ? 100 : 0)), xp: Math.round(40 + 160 * ratio), gear: null };
    if (ratio >= 0.25) res.gear = addGear(s, rollRarity(killed ? { Legendary: 30, Mythic: 55, Secret: 15 } : { Epic: 40, Legendary: 48, Mythic: 12 }));
    s.raid.best = Math.max(s.raid.best, res.damage);
    if (killed) s.raid.level++;
    s.gold += res.gold; s.gems += res.gems;
    res.levels = addXp(s, res.xp);
    return res;
  }

  /* ---------- endless farm ---------- */
  function endlessWave(s, wave) {
    const res = { gems: D().GEMS.endlessWave, gold: goldGain(s, 40 + wave * 6), xp: 8 + wave };
    s.gems += res.gems; s.gold += res.gold;
    s.endless.best = Math.max(s.endless.best, wave);
    res.levels = addXp(s, res.xp);
    return res;
  }

  /* ---------- gacha ---------- */
  function pullRarity(s) {
    s.pityMythic++; s.pitySecret++;
    const R = D().RARITY;
    const roll = Math.random() * 100;
    let rarity = roll < R.Secret.rate ? 'Secret'
      : roll < R.Secret.rate + R.Mythic.rate ? 'Mythic'
      : roll < R.Secret.rate + R.Mythic.rate + R.Legendary.rate ? 'Legendary' : 'Epic';
    if (s.pitySecret >= R.Secret.pity) rarity = 'Secret';
    else if (s.pityMythic >= R.Mythic.pity && R[rarity].order < R.Mythic.order) rarity = 'Mythic';
    if (rarity === 'Secret') s.pitySecret = 0;
    if (R[rarity].order >= R.Mythic.order) s.pityMythic = 0;
    return rarity;
  }
  /* Duplicates fuse automatically: star n needs n copies, then every 5 copies is an awakening. */
  const fuseNeed = h => h.stars < MAX_STARS ? h.stars + 1 : 5;
  function fuse(s, id) {
    const h = s.heroes[id];
    if (h.stars >= MAX_STARS && h.awaken >= MAX_AWAKEN) {
      const gold = Math.round(500 * D().RARITY[D().HEROES[id].rarity].mult);
      s.gold += gold; return `+${gold}g`;
    }
    h.fuse++;
    if (h.fuse < fuseNeed(h)) return `Fuse ${h.fuse}/${fuseNeed(h)}`;
    h.fuse = 0;
    if (h.stars < MAX_STARS) { h.stars++; return `\u2605${h.stars}`; }
    h.awaken++; return `Awaken ${h.awaken}`;
  }
  function summonHeroes(s, count) {
    const cost = count === 10 ? D().COSTS.summon10 : D().COSTS.summon1;
    if (s.gems < cost) return null;
    s.gems -= cost;
    const results = [];
    for (let i = 0; i < count; i++) {
      const rarity = pullRarity(s);
      const pool = Object.keys(D().HEROES).filter(id => D().HEROES[id].rarity === rarity);
      const id = pool[Math.floor(Math.random() * pool.length)];
      let note = 'NEW';
      if (s.heroes[id]) note = fuse(s, id);
      else s.heroes[id] = newHero();
      results.push({ id, rarity, note });
    }
    return results;
  }
  function unlockHero(s, id) { if (D().HEROES[id] && !s.heroes[id]) { s.heroes[id] = newHero(); return true; } return false; }

  function summonPet(s) {
    if (s.gems < D().COSTS.pet) return null;
    s.gems -= D().COSTS.pet;
    const rarity = rollRarity(D().PET_RATES);
    const pool = Object.keys(D().PETS).filter(id => D().PETS[id].rarity === rarity);
    const id = pool[Math.floor(Math.random() * pool.length)];
    let note;
    if (!s.pets[id]) { s.pets[id] = { level: 1 }; note = 'NEW'; s.pet = s.pet || id; }
    else if (s.pets[id].level < 50) { s.pets[id].level++; note = `Lv ${s.pets[id].level}`; }
    else { s.gold += 1000; note = '+1000g'; }
    return { id, rarity, note };
  }
  function levelUpHero(s, id, times = 1) {
    let done = 0;
    const h = s.heroes[id];
    while (done < times && h.level < heroCap(s) && s.gold >= levelCost(h.level)) { s.gold -= levelCost(h.level); h.level++; done++; }
    return done;
  }
  function levelUpPet(s, id) {
    const p = s.pets[id];
    if (p.level >= 50 || s.gold < petCost(p.level)) return false;
    s.gold -= petCost(p.level); p.level++; return true;
  }
  function setSquadSlot(s, slot, id) {
    const other = s.squad.indexOf(id);
    if (other >= 0) s.squad[other] = s.squad[slot];
    s.squad[slot] = id;
  }
  const ownerOf = (s, gid) => Object.keys(s.heroes).find(id => Object.values(s.heroes[id].gear).includes(gid)) || null;
  function equip(s, heroId, gid) {
    const g = s.gear.find(x => x.id === gid);
    const owner = ownerOf(s, gid);
    if (owner) s.heroes[owner].gear[g.slot] = null;
    s.heroes[heroId].gear[g.slot] = gid;
  }
  function equipBest(s) {
    for (const id of Object.keys(s.heroes)) s.heroes[id].gear = { weapon: null, armor: null, charm: null };
    for (const slot of Object.keys(D().SLOTS)) {
      const best = s.gear.filter(g => g.slot === slot).sort((a, b) => gearValue(b) - gearValue(a));
      s.squad.forEach((id, i) => { if (best[i]) s.heroes[id].gear[slot] = best[i].id; });
    }
  }
  function enhance(s, gid) {
    const g = s.gear.find(x => x.id === gid);
    if (!g || g.plus >= 15 || s.gold < enhanceCost(g)) return false;
    s.gold -= enhanceCost(g); g.plus++; return true;
  }
  function sellGear(s, gid) {
    const i = s.gear.findIndex(x => x.id === gid);
    if (i < 0) return 0;
    const g = s.gear[i], value = Math.round(80 * D().GEAR_MULT[g.rarity] * (1 + g.plus));
    const owner = ownerOf(s, gid);
    if (owner) s.heroes[owner].gear[g.slot] = null;
    s.gear.splice(i, 1); s.gold += value; return value;
  }
  function forge(s) {
    if (s.gold < D().COSTS.forge) return null;
    s.gold -= D().COSTS.forge;
    return addGear(s, rollRarity({ Epic: 68, Legendary: 26, Mythic: 5.5, Secret: 0.5 }));
  }

  /* Daily gems and offline ("idle") gold, claimed once when the player signs in. */
  function welcomeBack(s) {
    refreshRaid(s);
    const res = { gold: 0, minutes: 0, gems: 0 };
    const minutes = Math.min(480, Math.max(0, Math.floor((Date.now() - s.lastSeen) / 60000)));
    const progress = s.cleared.normal + s.cleared.hard * 2 + s.cleared.nightmare * 4;
    if (minutes >= 1 && progress > 0) {
      res.minutes = minutes;
      res.gold = goldGain(s, minutes * (6 + progress * 3));
      s.gold += res.gold;
    }
    if (s.daily !== today()) { s.daily = today(); res.gems = 100; s.gems += 100; }
    s.lastSeen = Date.now();
    return res;
  }

  return { newSave, sanitize, xpNeed, heroCap, levelCost, gearValue, gearName, enhanceCost, petBonus, petCost, heroStats,
    heroPower, totalPower, stageRewards, isUnlocked, winStage, raidBossHp, refreshRaid, finishRaid, summonHeroes, summonPet,
    levelUpHero, levelUpPet, endlessWave, pullRarity, fuseNeed, unlockHero, elementMult, setSquadSlot, ownerOf, equip, equipBest, enhance, sellGear, forge, welcomeBack, GEAR_CAP };
})();
