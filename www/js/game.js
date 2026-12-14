/* Progression rules: save shape, stats, rewards, gacha, gear, pets, shop, trade. No DOM here. */
window.RS = window.RS || {};
RS.game = (() => {
  const D = () => RS.data;
  const STARTERS = ['boris', 'ken', 'lya', 'nia'];
  const OLD_RARITY = { R: 'Epic', SR: 'Legendary', SSR: 'Mythic', UR: 'Secret' };   // saves from version 1
  const DIFFS = ['normal', 'hard', 'nightmare'];
  const GEAR_CAP = 60, MAX_STARS = 5, MAX_AWAKEN = 10;
  const today = () => new Date().toLocaleDateString('en-CA');
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const int = (v, lo, hi, dflt = lo) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.floor(+v))) : dflt;
  const chance = p => Math.random() < p;
  const newHero = () => ({ level: 1, stars: 0, fuse: 0, awaken: 0, gear: { weapon: null, armor: null, charm: null } });

  function newSave() {
    const heroes = {};
    for (const id of STARTERS) heroes[id] = newHero();
    return {
      level: 1, xp: 0, gold: 1500, gems: 1000, stones: 0, medals: 0, tickets: 0, eggs: 0,
      heroes, squad: [...STARTERS], pets: {}, pet: null, gear: [], nextGearId: 1,
      cleared: { normal: 0, hard: 0, nightmare: 0 }, stage: { diff: 'normal', index: 0 },
      raid: { levels: { normal: 1, nightmare: 1, absolute: 1 }, tickets: 3, day: today(), best: 0 },
      tower: 0, food: null, redeemed: false, claimed: [],
      pityMythic: 0, pitySecret: 0, pityDivine: 0, daily: '', endless: { best: 0 }, farming: false,
      settings: { speed: 1, auto: true, volume: 60, mute: false, autoDismantle: false },
      lastSeen: Date.now()
    };
  }

  /* Rebuild a save from trusted defaults so a hand-edited or older save cannot break the game. */
  function sanitize(raw) {
    const s = newSave(), r = raw && typeof raw === 'object' ? raw : {};
    s.level = int(r.level, 1, 999, 1);
    s.xp = int(r.xp, 0, 1e9);
    s.gold = int(r.gold, 0, 1e12, s.gold);
    s.gems = int(r.gems, 0, 1e12, s.gems);
    for (const k of ['stones', 'medals', 'tickets', 'eggs']) s[k] = int(r[k], 0, 1e9);
    const ids = new Map();
    for (const g of Array.isArray(r.gear) ? r.gear.slice(0, GEAR_CAP) : []) {
      const rarity = g && (OLD_RARITY[g.rarity] || g.rarity);
      if (!g || !own(D().SLOTS, g.slot) || !own(D().GEAR_MULT, rarity)) continue;
      const item = { id: s.nextGearId++, slot: g.slot, rarity, plus: int(g.plus, 0, 15), trait: int(g.trait, 0, D().TRAITS[rarity].length - 1) };
      ids.set(g.id, item.id);
      s.gear.push(item);
    }
    const used = new Set();
    for (const id of Object.keys(D().HEROES)) {
      const h = own(r.heroes, id) ? r.heroes[id] : null;
      if (!h && !STARTERS.includes(id)) continue;
      const gear = { weapon: null, armor: null, charm: null };
      for (const slot of Object.keys(gear)) {
        const gid = ids.get(h?.gear?.[slot]);
        if (gid && !used.has(gid) && s.gear.find(g => g.id === gid).slot === slot) { gear[slot] = gid; used.add(gid); }
      }
      s.heroes[id] = { level: int(h?.level, 1, 200, 1), stars: int(h?.stars, 0, MAX_STARS), fuse: int(h?.fuse, 0, 99), awaken: int(h?.awaken, 0, MAX_AWAKEN), gear };
    }
    const squad = [...new Set(Array.isArray(r.squad) ? r.squad : [])].filter(id => own(s.heroes, id)).slice(0, 4);
    for (const id of STARTERS) if (squad.length < 4 && !squad.includes(id)) squad.push(id);
    s.squad = squad;
    for (const id of Object.keys(D().PETS)) if (own(r.pets, id)) s.pets[id] = { level: int(r.pets[id]?.level, 1, 50, 1) };
    s.pet = own(s.pets, r.pet) ? r.pet : null;
    for (const d of DIFFS) s.cleared[d] = int(r.cleared?.[d], 0, D().STAGES.length);
    const diff = DIFFS.includes(r.stage?.diff) && isUnlocked(s, r.stage.diff, 0) ? r.stage.diff : 'normal';
    s.stage = { diff, index: int(r.stage?.index, 0, Math.min(s.cleared[diff], D().STAGES.length - 1)) };
    for (const t of Object.keys(s.raid.levels)) s.raid.levels[t] = int(r.raid?.levels?.[t] ?? (t === 'normal' ? r.raid?.level : 1), 1, 999, 1);
    s.raid.tickets = int(r.raid?.tickets, 0, 3, 3);
    s.raid.day = typeof r.raid?.day === 'string' ? r.raid.day : today();
    s.raid.best = int(r.raid?.best, 0, 1e13);
    s.tower = int(r.tower, 0, D().TOWER_FLOORS);
    s.food = own(D().FOODS, r.food?.id) ? { id: r.food.id, until: int(r.food.until, 0, Date.now() + D().FOOD_TIME.minutes * 60000), battles: int(r.food.battles, 0, D().FOOD_TIME.battles) } : null;
    s.redeemed = r.redeemed === true;
    s.claimed = (Array.isArray(r.claimed) ? r.claimed : []).filter(x => typeof x === 'string').slice(-300);
    s.pityMythic = int(r.pityMythic, 0, 199);
    s.pitySecret = int(r.pitySecret, 0, 999);
    s.pityDivine = int(r.pityDivine, 0, 2499);
    s.daily = typeof r.daily === 'string' ? r.daily : '';
    s.endless = { best: int(r.endless?.best, 0, 1e6) };
    s.farming = r.farming === true;
    const o = r.settings || {};
    s.settings = { speed: o.speed === 2 ? 2 : 1, auto: o.auto !== false, volume: int(o.volume, 0, 100, 60), mute: o.mute === true, autoDismantle: o.autoDismantle === true };
    s.lastSeen = int(r.lastSeen, 0, Date.now(), Date.now());
    return s;
  }

  /* ---------- bonuses and stats ---------- */
  const xpNeed = level => Math.round(80 * Math.pow(level, 1.35));
  const heroCap = s => Math.min(200, 10 + s.level * 3);
  const levelCost = level => Math.round(60 * Math.pow(level, 1.4));
  const gearValue = g => Math.round(D().SLOTS[g.slot].base * D().GEAR_MULT[g.rarity] * (1 + 0.12 * g.plus));
  const gearName = g => D().GEAR_NAMES[g.slot][D().RARITY[g.rarity].order];
  const traitText = g => Object.entries(D().TRAITS[g.rarity][g.trait]).map(([k, v]) => `${D().TRAIT_NAMES[k]} +${v}%`).join(', ');
  const enhanceCost = g => Math.round(150 * D().GEAR_MULT[g.rarity] * (g.plus + 1));
  const stoneCost = g => g.plus + 1;
  const petCost = level => 200 * level;
  const petBonus = (s, id) => {
    const p = D().PETS[id], table = D().PET_POWER[p.role];
    return table ? Math.min(p.role === 'buffer' ? 35 : 50, table[p.rarity] + ((s.pets[id]?.level || 1) - 1) * 0.2) : 0;
  };
  const foodActive = s => s.food && s.food.battles > 0 && Date.now() < s.food.until ? D().FOODS[s.food.id] : null;
  const isDivine = id => D().HEROES[id].rarity === 'Divine';

  /* Bonds and resonance ignore Divine heroes: they neither count nor receive them. */
  function bondsFor(squad) {
    const team = squad.filter(id => !isDivine(id));
    const counts = {};
    for (const id of team) counts[D().HEROES[id].element] = (counts[D().HEROES[id].element] || 0) + 1;
    return { active: D().BONDS.filter(b => b.need.every(id => team.includes(id))), resonance: Object.keys(counts).find(e => counts[e] >= D().RESONANCE.count) || null };
  }
  function mods(s, id) {
    const m = {};
    const add = o => { for (const [k, v] of Object.entries(o || {})) m[k] = (m[k] || 0) + v; };
    const def = D().HEROES[id], inSquad = s.squad.includes(id);
    add(def.passive.self);
    for (const mate of inSquad ? s.squad : [id]) add(D().HEROES[mate].passive.team);
    if (inSquad && !isDivine(id)) {
      const b = bondsFor(s.squad);
      b.active.forEach(x => add(x.mods));
      if (b.resonance === def.element) add({ elemDmg: D().RESONANCE.bonus });
    }
    if (m.natureWater && (def.element === 'Nature' || def.element === 'Water')) add({ elemDmg: m.natureWater });
    for (const gid of Object.values(s.heroes[id]?.gear || {})) {
      const g = gid && s.gear.find(x => x.id === gid);
      if (g) add(D().TRAITS[g.rarity][g.trait]);
    }
    if (s.pet && D().PETS[s.pet].role === 'buffer') add({ [D().PETS[s.pet].stat]: petBonus(s, s.pet) });
    add(foodActive(s)?.mods);
    return m;
  }

  function heroStats(s, id) {
    const def = D().HEROES[id], h = s.heroes[id], m = mods(s, id);
    const growth = (1 + 0.09 * (h.level - 1)) * (1 + 0.15 * h.stars + 0.05 * h.awaken) * D().RARITY[def.rarity].mult;
    const out = { hp: def.hp * growth, atk: def.atk * growth, def: def.def * growth };
    for (const gid of Object.values(h.gear)) {
      const g = gid && s.gear.find(x => x.id === gid);
      if (g) out[D().SLOTS[g.slot].stat] += gearValue(g);
    }
    const up = (v, k) => Math.round(v * (1 + (m[k] || 0) / 100));
    return { hp: up(out.hp, 'hp'), atk: up(out.atk, 'atk'), def: up(out.def, 'def'), spd: def.spd / (1 + (m.spd || 0) / 100),
      crit: D().ROLES[def.role].crit + (m.crit || 0), manaMult: 1 + (m.mana || 0) / 100, mods: m };
  }
  const heroPower = (s, id) => { const t = heroStats(s, id); return Math.round(t.hp / 5 + t.atk * 4 / t.spd + t.def * 3); };
  const totalPower = s => s.squad.reduce((n, id) => n + heroPower(s, id), 0);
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
  const treasure = s => s.pet && D().PETS[s.pet].role === 'treasure' ? petBonus(s, s.pet) : 0;
  const lootMult = s => 1 + (treasure(s) + (foodActive(s)?.loot || 0)) / 100;
  const goldGain = (s, gold) => Math.round(gold * (1 + (treasure(s) + (foodActive(s)?.gold || 0)) / 100));
  const gemGain = (s, gems) => Math.round(gems * lootMult(s));
  function useFood(s) { if (s.food) { s.food.battles--; if (!foodActive(s)) s.food = null; } }
  function rollEgg(s) { if (!chance(D().EGG_CHANCE)) return 0; s.eggs++; return 1; }

  function rollRarity(weights) {
    let n = Math.random() * Object.values(weights).reduce((a, b) => a + b, 0);
    for (const [k, w] of Object.entries(weights)) { n -= w; if (n < 0) return k; }
    return Object.keys(weights)[0];
  }
  function makeGear(rarity, slot) {
    const slots = Object.keys(D().SLOTS);
    return { slot: slot || slots[Math.floor(Math.random() * 3)], rarity, plus: 0, trait: Math.floor(Math.random() * D().TRAITS[rarity].length) };
  }
  const dismantleValue = g => ({ gold: Math.round(200 * D().GEAR_MULT[g.rarity] * (1 + g.plus)), stones: D().RARITY[g.rarity].order + 1 + g.plus });
  /* Puts an item in the bag. keep = skip auto-dismantle (trade codes, forging by hand). */
  function addGear(s, item, keep) {
    if (!keep && s.settings.autoDismantle && D().RARITY[item.rarity].order <= 1) {
      const v = dismantleValue(item); s.gold += v.gold; s.stones += v.stones;
      return { ...item, dismantled: true };
    }
    const g = { ...item, id: s.nextGearId++ };
    s.gear.push(g);
    if (s.gear.length > GEAR_CAP) {
      const equipped = new Set(Object.values(s.heroes).flatMap(h => Object.values(h.gear)));
      const worst = s.gear.filter(x => !equipped.has(x.id) && x !== g).sort((a, b) => D().GEAR_MULT[a.rarity] * (1 + a.plus) - D().GEAR_MULT[b.rarity] * (1 + b.plus))[0];
      if (worst) dismantle(s, worst.id);
    }
    return g;
  }
  const drop = (s, weights) => addGear(s, makeGear(rollRarity(weights)));

  const stageRewards = (diff, index) => {
    const m = D().DIFFICULTIES[diff].reward;
    return { gold: Math.round(D().STAGE_GOLD * m), xp: Math.round((30 + index * 9) * m), gems: index === 9 || diff !== 'normal' ? D().GEMS.bigStage : D().GEMS.stage };
  };
  function isUnlocked(s, diff, index) {
    const last = D().STAGES.length;
    if (diff === 'hard' && s.cleared.normal < last) return false;
    if (diff === 'nightmare' && s.cleared.hard < last) return false;
    return index <= s.cleared[diff];
  }
  const speedBonus = sec => sec < 10 ? 1.5 : sec < 20 ? 1.25 : 1;

  function winStage(s, seconds = 99) {
    const { diff, index } = s.stage, base = stageRewards(diff, index), speed = speedBonus(seconds);
    const res = { gold: goldGain(s, base.gold * speed), gems: gemGain(s, base.gems * speed), xp: base.xp, speed, gear: null, first: false, unlocked: null };
    if (index >= s.cleared[diff]) {
      s.cleared[diff] = index + 1; res.first = true;
      if (index === 9) res.unlocked = diff === 'normal' ? 'Chapter 1 Hard' : diff === 'hard' ? 'Chapter 1 Nightmare' : null;
    }
    if (res.first || chance(0.3 * lootMult(s))) res.gear = drop(s, diff === 'normal' ? { Common: 55, Epic: 35, Legendary: 9, Mythic: 1 } : diff === 'hard' ? { Epic: 45, Legendary: 45, Mythic: 10 } : { Legendary: 60, Mythic: 40 });
    res.egg = rollEgg(s);
    s.gold += res.gold; s.gems += res.gems;
    res.levels = addXp(s, res.xp);
    useFood(s);
    return res;
  }

  /* ---------- raid ---------- */
  const raidBossHp = (tier, level) => Math.round(D().RAIDS[tier].hp * Math.pow(1.35, level - 1));
  function refreshRaid(s) { if (s.raid.day !== today()) { s.raid.day = today(); s.raid.tickets = 3; } }
  function finishRaid(s, tier, damage) {
    const lvl = s.raid.levels[tier], t = { normal: 1, nightmare: 4, absolute: 15 }[tier];
    const ratio = Math.min(1, damage / raidBossHp(tier, lvl)), killed = ratio >= 1;
    const res = { damage: Math.round(damage), killed, gold: goldGain(s, (2000 + 8000 * ratio) * t), gems: gemGain(s, (300 + 700 * ratio) * t), xp: Math.round((40 + 160 * ratio) * t), gear: null, medals: killed ? Math.ceil(t / 4) : 0 };
    if (ratio >= 0.25) res.gear = drop(s, D().RAIDS[tier].gear);
    res.egg = rollEgg(s);
    s.raid.best = Math.max(s.raid.best, res.damage);
    if (killed) s.raid.levels[tier]++;
    s.gold += res.gold; s.gems += res.gems; s.medals += res.medals;
    res.levels = addXp(s, res.xp);
    useFood(s);
    return res;
  }

  /* ---------- tower: every floor pays once ---------- */
  function towerReward(floor) {
    return { gold: 2000 * floor, gems: 200 + 20 * floor, eggs: floor % 5 === 0 ? 1 : 0, tickets: floor % 10 === 0 ? 5 : floor % 5 === 0 ? 1 : 0,
      medals: floor % 10 === 0 ? 2 : 0, gear: floor % 10 === 0 ? (floor >= 40 ? 'Secret' : 'Mythic') : null };
  }
  function finishTower(s, floor, win) {
    useFood(s);
    if (!win || floor !== s.tower + 1) return null;
    s.tower = floor;
    const r = towerReward(floor);
    for (const k of ['gold', 'gems', 'eggs', 'tickets', 'medals']) s[k] += r[k];
    return { ...r, egg: r.eggs, xp: 50 * floor, gear: r.gear ? addGear(s, makeGear(r.gear), true) : null, levels: addXp(s, 50 * floor) };
  }

  /* ---------- endless farm ---------- */
  function endlessWave(s, wave) {
    const res = { gems: gemGain(s, D().GEMS.endlessWave), gold: goldGain(s, 500 + wave * 60), xp: 8 + wave };
    s.gems += res.gems; s.gold += res.gold;
    s.endless.best = Math.max(s.endless.best, wave);
    res.egg = rollEgg(s);
    res.levels = addXp(s, res.xp);
    useFood(s);
    return res;
  }

  /* ---------- gacha ---------- */
  const PITY = { Divine: 'pityDivine', Secret: 'pitySecret', Mythic: 'pityMythic' };
  function pullRarity(s) {
    const R = D().RARITY;
    for (const k of Object.values(PITY)) s[k]++;
    let roll = Math.random() * 100, rarity = 'Common';
    for (const k of ['Divine', 'Secret', 'Mythic', 'Legendary', 'Epic']) { if (roll < R[k].rate) { rarity = k; break; } roll -= R[k].rate; }
    for (const [k, counter] of Object.entries(PITY)) if (s[counter] >= R[k].pity && R[rarity].order < R[k].order) { rarity = k; break; }
    for (const [k, counter] of Object.entries(PITY)) if (R[rarity].order >= R[k].order) s[counter] = 0;
    return rarity;
  }
  const fuseNeed = h => h.stars < MAX_STARS ? h.stars + 1 : 5;
  function fuse(s, id) {
    const h = s.heroes[id];
    if (h.stars >= MAX_STARS && h.awaken >= MAX_AWAKEN) { s.medals++; return '+1 medal'; }
    h.fuse++;
    if (h.fuse < fuseNeed(h)) return `Fuse ${h.fuse}/${fuseNeed(h)}`;
    h.fuse = 0;
    if (h.stars < MAX_STARS) { h.stars++; return `★${h.stars}`; }
    h.awaken++; return `Awaken ${h.awaken}`;
  }
  function summonHeroes(s, count) {
    const useTickets = s.tickets >= count;
    const cost = count === 10 ? D().COSTS.summon10 : D().COSTS.summon1;
    if (useTickets) s.tickets -= count; else if (s.gems >= cost) s.gems -= cost; else return null;
    return Array.from({ length: count }, () => {
      const rarity = pullRarity(s);
      const pool = Object.keys(D().HEROES).filter(id => D().HEROES[id].rarity === rarity);
      const id = pool[Math.floor(Math.random() * pool.length)];
      let note = 'NEW';
      if (s.heroes[id]) note = fuse(s, id); else s.heroes[id] = newHero();
      return { id, rarity, note };
    });
  }
  function awakenWithMedal(s, id) { const h = s.heroes[id]; if (s.medals < 1 || h.awaken >= MAX_AWAKEN) return false; s.medals--; h.awaken++; return true; }
  function unlockHero(s, id) { if (D().HEROES[id] && !s.heroes[id]) { s.heroes[id] = newHero(); return true; } return false; }

  /* ---------- pets ---------- */
  function hatchEgg(s) {
    if (s.eggs < 1) return null;
    s.eggs--;
    const rarity = rollRarity(D().PET_RATES);
    const pool = Object.keys(D().PETS).filter(id => D().PETS[id].rarity === rarity);
    const id = pool[Math.floor(Math.random() * pool.length)];
    let note;
    if (!s.pets[id]) { s.pets[id] = { level: 1 }; note = 'NEW'; s.pet = s.pet || id; }
    else if (s.pets[id].level < 50) { s.pets[id].level++; note = `Lv ${s.pets[id].level}`; }
    else { s.gold += 10000; note = '+10000g'; }
    return { id, rarity, note };
  }
  function levelUpPet(s, id) {
    const p = s.pets[id];
    if (p.level >= 50 || s.gold < petCost(p.level)) return false;
    s.gold -= petCost(p.level); p.level++; return true;
  }

  /* ---------- heroes and gear ---------- */
  function levelUpHero(s, id, times = 1) {
    let done = 0;
    const h = s.heroes[id];
    while (done < times && h.level < heroCap(s) && s.gold >= levelCost(h.level)) { s.gold -= levelCost(h.level); h.level++; done++; }
    return done;
  }
  function setSquadSlot(s, slot, id) {
    const other = s.squad.indexOf(id);
    if (other >= 0) s.squad[other] = s.squad[slot];
    s.squad[slot] = id;
  }
  const ownerOf = (s, gid) => Object.keys(s.heroes).find(id => Object.values(s.heroes[id].gear).includes(gid)) || null;
  function equip(s, heroId, gid) {
    const g = s.gear.find(x => x.id === gid), owner = ownerOf(s, gid);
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
  function enhance(s, gid, withStones) {
    const g = s.gear.find(x => x.id === gid);
    if (!g || g.plus >= 15) return false;
    const [key, cost] = withStones ? ['stones', stoneCost(g)] : ['gold', enhanceCost(g)];
    if (s[key] < cost) return false;
    s[key] -= cost; g.plus++; return true;
  }
  function removeGear(s, gid) {
    const i = s.gear.findIndex(x => x.id === gid);
    if (i < 0) return null;
    const owner = ownerOf(s, gid), g = s.gear[i];
    if (owner) s.heroes[owner].gear[g.slot] = null;
    s.gear.splice(i, 1);
    return g;
  }
  function dismantle(s, gid) { const g = removeGear(s, gid); if (!g) return null; const v = dismantleValue(g); s.gold += v.gold; s.stones += v.stones; return v; }
  function forge(s) {
    if (s.gold < D().COSTS.forge) return null;
    s.gold -= D().COSTS.forge;
    return addGear(s, makeGear(rollRarity({ Common: 45, Epic: 38, Legendary: 14, Mythic: 2.7, Secret: 0.3 })), true);
  }

  /* ---------- tavern ---------- */
  function buyFood(s, id) {
    const f = D().FOODS[id];
    if (s.gold < f.cost) return false;
    s.gold -= f.cost;
    s.food = { id, until: Date.now() + D().FOOD_TIME.minutes * 60000, battles: D().FOOD_TIME.battles };
    return true;
  }

  /* ---------- trade post ---------- */
  function hash32(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }
  const hourNow = () => Math.floor(Date.now() / 3600000);
  function price(key, hour = hourNow()) {
    const [currency, base] = D().PRICES[key];
    return { currency, value: Math.round(base * (0.6 + (hash32(`${key}:${hour}`) % 1000) / 1000)), base };
  }
  const buyPrice = key => Math.round(price(key).value * 1.1);
  function sellGear(s, gid) {
    const g = removeGear(s, gid);
    if (!g) return null;
    const p = price(g.rarity), value = Math.round(p.value * (1 + g.plus * 0.1));
    s[p.currency] += value; return { ...p, value };
  }
  function sellItem(s, key) {           // key: 'egg' | 'medal'
    const field = `${key}s`;
    if (s[field] < 1) return null;
    const p = price(key); s[field]--; s[p.currency] += p.value; return p;
  }
  function buyItem(s, key) {
    const cost = buyPrice(key);
    if (s.gems < cost) return false;
    s.gems -= cost; s[`${key}s`]++; return true;
  }

  /* Trade slips are scrambled and checksummed, which stops casual editing. It is not real
     encryption: the key ships inside the game, and offline play cannot prevent copied saves. */
  const KEY = 'rupture-squad-trade-v3';
  const scramble = bytes => bytes.map((b, i) => b ^ (hash32(`${KEY}:${i}`) & 255));
  function encodeSlip(payload) {
    const body = btoa(String.fromCharCode(...scramble([...JSON.stringify(payload)].map(c => c.charCodeAt(0)))));
    return `RS3-${body}-${hash32(KEY + body).toString(36)}`;
  }
  function makeSlip(s, type, gid) {
    let item;
    if (type === 'gear') { const g = removeGear(s, gid); if (!g) return null; item = { t: 'gear', s: g.slot, r: g.rarity, p: g.plus, x: g.trait }; }
    else { if (s[`${type}s`] < 1) return null; s[`${type}s`]--; item = { t: type }; }
    return encodeSlip({ ...item, n: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) });
  }
  function redeemSlip(s, code) {
    const m = /^RS3-([A-Za-z0-9+/=]+)-([a-z0-9]+)$/.exec(String(code).trim());
    if (!m || hash32(KEY + m[1]).toString(36) !== m[2]) throw new Error('That trade code is not valid.');
    let p;
    try { p = JSON.parse(String.fromCharCode(...scramble([...atob(m[1])].map(c => c.charCodeAt(0))))); } catch { throw new Error('That trade code is damaged.'); }
    if (typeof p.n !== 'string' || s.claimed.includes(p.n)) throw new Error('This code was already used on this account.');
    let got;
    if (p.t === 'egg' || p.t === 'medal') { s[`${p.t}s`]++; got = p.t === 'egg' ? 'a Pet Egg' : 'an Awakening Medal'; }
    else if (p.t === 'gear' && own(D().SLOTS, p.s) && own(D().GEAR_MULT, p.r)) {
      const g = addGear(s, { slot: p.s, rarity: p.r, plus: int(p.p, 0, 15), trait: int(p.x, 0, D().TRAITS[p.r].length - 1) }, true);
      got = `${g.rarity} ${gearName(g)}`;
    } else throw new Error('That trade code is not valid.');
    s.claimed.push(p.n);
    return got;
  }

  function redeemCode(s, code) {
    if (String(code).trim().toLowerCase() !== D().REDEEM.code) throw new Error('Unknown code.');
    if (s.redeemed) throw new Error('This account already used that code.');
    s.redeemed = true; s.gems += D().REDEEM.gems; s.gold += D().REDEEM.gold;
    return D().REDEEM;
  }

  /* Offline rewards from the time the game was closed (up to 8 hours), plus a daily bonus. */
  function welcomeBack(s) {
    refreshRaid(s);
    const res = { gold: 0, gems: 0, xp: 0, daily: 0, minutes: 0 };
    const minutes = Math.min(480, Math.max(0, Math.floor((Date.now() - s.lastSeen) / 60000)));
    const progress = s.cleared.normal + s.cleared.hard * 2 + s.cleared.nightmare * 4 + s.tower;
    if (minutes >= 1) {
      res.minutes = minutes;
      res.gold = goldGain(s, minutes * (100 + progress * 40));
      res.gems = gemGain(s, minutes * (5 + progress));
      res.xp = minutes * (2 + Math.floor(progress / 4));
      s.gold += res.gold; s.gems += res.gems; addXp(s, res.xp);
    }
    if (s.daily !== today()) { s.daily = today(); res.daily = 100; s.gems += 100; }
    s.lastSeen = Date.now();
    return res;
  }

  return { newSave, sanitize, xpNeed, heroCap, levelCost, gearValue, gearName, traitText, enhanceCost, stoneCost, dismantleValue, petCost, petBonus,
    foodActive, bondsFor, mods, heroStats, heroPower, totalPower, elementMult, stageRewards, speedBonus, isUnlocked, winStage, raidBossHp, refreshRaid,
    finishRaid, towerReward, finishTower, endlessWave, pullRarity, fuseNeed, summonHeroes, awakenWithMedal, unlockHero, hatchEgg, levelUpPet, levelUpHero,
    setSquadSlot, ownerOf, equip, equipBest, enhance, dismantle, forge, buyFood, price, buyPrice, sellGear, sellItem, buyItem, makeSlip, redeemSlip,
    redeemCode, welcomeBack, GEAR_CAP };
})();
