/* Static game data. Tune balance here. All characters are original. */
window.RS = window.RS || {};
RS.data = (() => {
  // rate = percent chance per pull (sums to 100). mult = stat multiplier.
  const RARITY = {
    Common:    { color: '#a9b4c2', mult: 0.80, rate: 30,     order: 0 },
    Epic:      { color: '#b678ff', mult: 1.00, rate: 64.998, order: 1 },
    Legendary: { color: '#ffc44d', mult: 1.25, rate: 4.89,   order: 2 },
    Mythic:    { color: '#ff4f6d', mult: 1.60, rate: 0.10,   order: 3, pity: 200 },
    Secret:    { color: '#5fffe0', mult: 2.10, rate: 0.01,   order: 4, pity: 1000 },
    Divine:    { color: '#fff1a8', mult: 3.20, rate: 0.002,  order: 5, pity: 2500 }
  };

  const ELEMENTS = {
    Fire:   { color: '#ff7a3d', beats: ['Nature'] },
    Nature: { color: '#6fe06a', beats: ['Water'] },
    Water:  { color: '#4db4ff', beats: ['Fire'] },
    Light:  { color: '#ffe66b', beats: ['Dark'] },
    Dark:   { color: '#b57bff', beats: ['Light'] }
  };
  const COUNTER = { advantage: 1.30, resisted: 0.80, lightDark: 1.35 };

  const ROLES = {
    DPS:     { crit: 18, desc: 'High ATK and crit. Goes straight for the boss.' },
    Tank:    { crit: 5,  desc: 'High HP and DEF. Moves to the front and draws attacks.' },
    Support: { crit: 8,  desc: 'Buffs the squad or weakens enemies.' },
    Healer:  { crit: 6,  desc: 'Attacks heal the lowest-HP ally. Ultimate heals everyone.' }
  };

  /* ult: dmg{to:'one'|'all'|'multi', x, hits, pierce} stun slow brk(armor break, seconds)
     burn poison (seconds) healAll healLow shield (x ATK) buff{atk,crit,spd,def, t}. fx = animation in ultfx.js */
  const hero = (name, title, rarity, role, element, [hp, atk, def, spd], ranged, look, ult, passive) =>
    ({ name, title, rarity, role, element, hp, atk, def, spd, ranged, look, ult, passive: passive || {} });
  const L = (skin, hair, style, coat, trim, weapon, extra) => ({ skin, hair, style, coat, trim, weapon, ...extra });

  const HEROES = {
    /* ---- Secret ---- */
    orin: hero('Orin', 'Star Sage', 'Secret', 'DPS', 'Light', [680, 92, 20, 1.05], true,
      L('#f2c9a5', '#6fe0d0', 'hat', '#1d2f6f', '#ffd84d', 'staff', { aura: '#ffe66b' }),
      { name: 'STARFALL VERDICT', desc: 'Meteors strike every enemy.', color: '#ffe66b', fx: 'starfall', dmg: { to: 'all', x: 5.4 } }),
    lumen: hero('Lumen', 'Lantern Empress', 'Secret', 'DPS', 'Light', [700, 90, 22, 1.05], true,
      L('#8d5a3b', '#1c1430', 'bun', '#0f6f66', '#ffcf5a', 'lantern', { aura: '#7dffd4' }),
      { name: 'THOUSAND LANTERNS', desc: 'Lanterns rise and burst across the whole field.', color: '#ffb84a', fx: 'lanterns', dmg: { to: 'all', x: 5.6 }, burn: 4 }),
    solenne: hero('Solenne', 'Glass Valkyrie', 'Secret', 'DPS', 'Light', [760, 94, 26, 1.00], false,
      L('#f6d8c4', '#ff8fc8', 'ponytail', '#e9e4ff', '#59dcff', 'spear', { wings: '#9fefff', aura: '#cfc4ff' }),
      { name: 'PRISM JUDGEMENT', desc: 'A prism lance pierces the lead enemy. Solenne cannot be stunned.', color: '#c9b8ff', fx: 'prism', dmg: { to: 'one', x: 14, pierce: true } }, { stunImmune: true }),
    nyx: hero('Nyx', 'Void Sniper', 'Secret', 'DPS', 'Dark', [660, 100, 18, 1.15], true,
      L('#d9c6e8', '#f4f1ff', 'twin', '#24123f', '#d36bff', 'gun', { aura: '#b57bff' }),
      { name: 'EVENT HORIZON', desc: 'A black hole crushes every enemy.', color: '#d36bff', fx: 'blackhole', dmg: { to: 'all', x: 5.8, pierce: true } }),

    /* ---- Mythic ---- */
    kael: hero('Kael', 'Night Blade', 'Mythic', 'DPS', 'Dark', [640, 88, 18, 1.00], false,
      L('#f2c29b', '#2b2350', 'spiky', '#3a2f7a', '#b9a6ff', 'katana'),
      { name: 'MOONLESS SKY', desc: 'A heavy moon slash on the front enemy.', color: '#9b7bff', fx: 'moonslash', dmg: { to: 'one', x: 9 } }),
    morrow: hero('Morrow', 'Grave Reaper', 'Mythic', 'DPS', 'Dark', [660, 86, 18, 1.10], false,
      L('#cfd8c8', '#5d6b58', 'hood', '#1b2a24', '#8dffb0', 'scythe'),
      { name: 'LAST HARVEST', desc: 'A wide reaping arc through all enemies.', color: '#8dffb0', fx: 'harvest', dmg: { to: 'all', x: 4.4 } }),
    sable: hero('Sable', 'Alley Panther', 'Mythic', 'DPS', 'Dark', [620, 82, 16, 0.80], false,
      L('#7a4a35', '#e8e8f0', 'mohawk', '#31313f', '#ff4f87', 'claws'),
      { name: 'NINE CUTS', desc: 'Nine rapid claw strikes. Very high crit rate.', color: '#ff4f87', fx: 'claws', dmg: { to: 'multi', x: 1.35, hits: 9 } }, { crit: 22 }),
    vael: hero('Vael', 'Hollow Oracle', 'Mythic', 'DPS', 'Dark', [650, 90, 18, 1.20], true,
      L('#b9a0d8', '#141021', 'crown', '#4b1b5c', '#ffb6f2', 'orb'),
      { name: 'SERPENT COMET', desc: 'A winding comet weaves through every enemy.', color: '#ff7ae0', fx: 'serpent', dmg: { to: 'all', x: 4.6 } }),
    ember: hero('Ember', 'Flame Knight', 'Mythic', 'Tank', 'Fire', [1200, 58, 38, 1.20], false,
      L('#f0bd96', '#ff5a2a', 'long', '#7a1f1f', '#ffb347', 'sword'),
      { name: 'PHOENIX RUSH', desc: 'A burning charge that sets all enemies alight.', color: '#ff7a2a', fx: 'phoenix', dmg: { to: 'all', x: 3.6 }, burn: 5 }),
    thorne: hero('Thorne', 'Gale Huntress', 'Mythic', 'DPS', 'Nature', [660, 86, 18, 0.95], false,
      L('#c98a62', '#8a3b1f', 'ponytail', '#2f6b3a', '#d8ff7a', 'glaive'),
      { name: 'CYCLONE BLOOM', desc: 'A petal cyclone shreds all enemies.', color: '#d8ff7a', fx: 'cyclone', dmg: { to: 'all', x: 4.5 } }),
    ignis: hero('Ignis', 'Siege Tinker', 'Mythic', 'DPS', 'Fire', [690, 88, 22, 1.20], true,
      L('#e8b48c', '#3a3a46', 'goggles', '#8a4b22', '#ffd23f', 'cannon'),
      { name: 'CARNIVAL BARRAGE', desc: 'Fireworks rockets rain on random enemies.', color: '#ffd23f', fx: 'fireworks', dmg: { to: 'multi', x: 1.7, hits: 8 } }),
    sol: hero('Sol', 'Sun Monk', 'Mythic', 'DPS', 'Light', [820, 84, 26, 1.05], false,
      L('#a86b45', '#2a1a12', 'bald', '#e39a1f', '#fff0b0', 'fist'),
      { name: 'NOON BELL', desc: 'A great bell drops and stuns all enemies.', color: '#ffc44d', fx: 'bell', dmg: { to: 'all', x: 3.8 }, stun: 2 }),

    /* ---- Legendary ---- */
    rin: hero('Rin', 'Balloon Witch', 'Legendary', 'DPS', 'Fire', [580, 80, 14, 1.10], true,
      L('#ffd7bd', '#d8344f', 'twin', '#8c1f45', '#ffb3c1', 'balloon'),
      { name: 'RED BALLOON', desc: 'Giant balloons pop and stun all enemies.', color: '#ff4d5e', fx: 'balloons', dmg: { to: 'all', x: 3.5 }, stun: 1.5 }),
    vex: hero('Vex', 'Thunder Ronin', 'Legendary', 'DPS', 'Fire', [620, 82, 18, 0.85], false,
      L('#eab98f', '#ffd93b', 'spiky', '#23262f', '#ffd93b', 'katana'),
      { name: 'THOUSAND VOLT STEP', desc: 'Seven dashes through the enemy line.', color: '#ffe34d', fx: 'voltstep', dmg: { to: 'multi', x: 1.5, hits: 7 } }),
    cinder: hero('Cinder', 'Forge Dancer', 'Legendary', 'DPS', 'Fire', [640, 78, 18, 0.90], false,
      L('#6e4330', '#ff9a2a', 'bun', '#b03a1a', '#ffe08a', 'hammer'),
      { name: 'ANVIL WALTZ', desc: 'Flaming hammer blows in quick rhythm.', color: '#ff9a2a', fx: 'anvil', dmg: { to: 'multi', x: 1.6, hits: 6 }, burn: 3 }),
    aria: hero('Aria', 'Frost Dancer', 'Legendary', 'Support', 'Water', [660, 66, 20, 1.00], true,
      L('#ffe0cc', '#9fe4ff', 'long', '#2e6fa8', '#e6fbff', 'fan'),
      { name: 'GLASS WINTER', desc: 'Chills all enemies and raises squad crit.', color: '#8fe9ff', fx: 'winter', dmg: { to: 'all', x: 2.4 }, slow: 4, buff: { crit: 25, atk: 0.15, t: 8 } }),
    nerin: hero('Nerin', 'Tide Oracle', 'Legendary', 'Healer', 'Water', [700, 62, 22, 1.20], true,
      L('#b8815f', '#2fd6c4', 'long', '#14496b', '#aef7ee', 'trident'),
      { name: 'UNDERTOW HYMN', desc: 'A tidal wave breaks armor and heals the squad, most of all the weakest.', color: '#4db4ff', fx: 'tidal', dmg: { to: 'all', x: 2.2 }, brk: 6, healAll: 3.2, healLow: 3 }),
    bram: hero('Bram', 'Iron Warden', 'Legendary', 'Tank', 'Nature', [1300, 50, 40, 1.35], false,
      L('#c98a62', '#4a3426', 'short', '#4f6b78', '#cfe3e8', 'shield'),
      { name: 'IRON BASTION', desc: 'A ground shockwave, then shields for the whole squad.', color: '#7fd1c4', fx: 'bastion', dmg: { to: 'all', x: 2.2 }, shield: 4 }),
    sylva: hero('Sylva', 'Vine Weaver', 'Legendary', 'Support', 'Nature', [650, 68, 20, 1.05], true,
      L('#d9a577', '#3f8a3f', 'hat', '#6a4a2a', '#b6f26a', 'book'),
      { name: 'BRIAR SNARE', desc: 'Roots slow all enemies and speed up the squad.', color: '#9be85a', fx: 'briar', dmg: { to: 'all', x: 2.2 }, slow: 6, buff: { spd: 0.3, t: 8 } }),
    halden: hero('Halden', 'Dawn Bulwark', 'Legendary', 'Tank', 'Light', [1250, 54, 38, 1.25], false,
      L('#f2c9a5', '#c9ccd8', 'helm', '#d8d2bc', '#ffd84d', 'mace'),
      { name: 'SANCTUARY GATE', desc: 'A golden gate shields the squad and hardens defense.', color: '#ffe08a', fx: 'gate', dmg: { to: 'one', x: 4 }, shield: 4.5, buff: { def: 0.4, t: 8 } }),

    /* ---- Epic ---- */
    mina: hero('Mina', 'Shrine Keeper', 'Epic', 'Healer', 'Water', [640, 58, 18, 1.15], true,
      L('#f7cfa8', '#f4e9c8', 'long', '#f0f0f5', '#d8344f', 'staff'),
      { name: 'DAWN CHOIR', desc: 'Heals the whole squad and raises defense.', color: '#7dff9b', fx: 'choir', healAll: 3.6, buff: { def: 0.3, t: 8 } }),
    pip: hero('Pip', 'Scrap Gunner', 'Epic', 'DPS', 'Nature', [560, 76, 14, 0.90], true,
      L('#e8b48c', '#c26a2a', 'cap', '#6b7a3a', '#e8b04a', 'gun'),
      { name: 'JUNK VOLLEY', desc: 'Six scrap shots at random enemies.', color: '#e8b04a', fx: 'scrap', dmg: { to: 'multi', x: 1.4, hits: 6 } }),
    toma: hero('Toma', 'Alley Brawler', 'Epic', 'DPS', 'Nature', [760, 70, 24, 0.95], false,
      L('#d99a70', '#1f1f27', 'short', '#c4542d', '#ffe2b8', 'fist'),
      { name: 'CURB CRUSHER', desc: 'One crushing punch.', color: '#ff9b4a', fx: 'crusher', dmg: { to: 'one', x: 7.5 } }),
    moll: hero('Moll', 'Hex Apothecary', 'Epic', 'Support', 'Dark', [620, 60, 18, 1.10], true,
      L('#c9e0b0', '#7b3f9e', 'hood', '#3a3050', '#aaff4d', 'flask'),
      { name: 'BITTER BREW', desc: 'A toxic cloud poisons all enemies and cracks armor.', color: '#aaff4d', fx: 'brew', dmg: { to: 'all', x: 1.8 }, poison: 6, brk: 5 })
  };

  /* ---- Update 3.0 heroes ---- */
  Object.assign(HEROES, {
    zenith: hero('Zenith', 'Sovereign of All', 'Divine', 'DPS', 'Light', [760, 108, 26, 0.95], true,
      L('#f6d8c4', '#ffffff', 'crown', '#f4f0ff', '#ffd23f', 'orb', { aura: '#fff1a8', wings: '#ffe9a0' }),
      { name: 'OMNIVERSE ERASURE', desc: 'Light consumes every enemy.', color: '#fff1a8', fx: 'erasure', dmg: { to: 'all', x: 8, pierce: true } },
      { text: 'Team ATK +45%, team crit +20%, ignores 50% DEF.', team: { atk: 45, crit: 20 }, self: { ignoreDef: 50 } }),
    abyssos: hero('Abyssos', 'Devouring Deep', 'Divine', 'DPS', 'Dark', [820, 112, 28, 1.00], false,
      L('#8f7fb8', '#0d0a18', 'spiky', '#0f0b1f', '#ff3d8b', 'scythe', { aura: '#a020f0', wings: '#3a145a' }),
      { name: 'BLACK HOLE SINGULARITY', desc: 'A singularity crushes all enemies.', color: '#c44dff', fx: 'singularity', dmg: { to: 'all', x: 7.5, pierce: true } },
      { text: 'Crit damage +50%, lifesteal 25%, executes enemies under 15% HP.', self: { critDmg: 50, lifesteal: 25, execute: 15 } }),
    chronos: hero('Chronos', 'Keeper of Hours', 'Divine', 'Support', 'Water', [860, 82, 30, 1.00], true,
      L('#cfe8ff', '#7fd8ff', 'long', '#1b3a6b', '#ffe08a', 'book', { aura: '#8fe9ff' }),
      { name: 'TEMPORAL COLLAPSE', desc: 'Time stops: all enemies freeze for 3s.', color: '#8fe9ff', fx: 'timestop', dmg: { to: 'all', x: 4 }, stun: 3 },
      { text: 'Team attack speed +35%, team mana gain +30%.', team: { spd: 35, mana: 30 } }),
    ignis_rex: hero('Ignis Rex', 'Ember Tyrant King', 'Divine', 'Tank', 'Fire', [1500, 72, 46, 1.15], false,
      L('#c96a3a', '#ff3b1a', 'helm', '#5a0f0f', '#ffb000', 'hammer', { aura: '#ff6a1a' }),
      { name: 'SUPERNOVA REBIRTH', desc: 'A supernova burns all enemies and restores the squad.', color: '#ff8a1a', fx: 'supernova', dmg: { to: 'all', x: 5 }, burn: 6, healAll: 2.5 },
      { text: 'Max HP +60%, revives once at 50% HP, burns attackers.', self: { hp: 60, revive: 50, thorns: 1 } }),
    raijin: hero('Raijin', 'Storm Drummer', 'Mythic', 'DPS', 'Light', [660, 92, 20, 0.90], false,
      L('#e8b48c', '#8fd3ff', 'mohawk', '#2a2f55', '#ffe34d', 'mace'),
      { name: 'MILLION VOLT JUDGMENT', desc: 'Lightning tears through all enemies.', color: '#ffe34d', fx: 'judgment', dmg: { to: 'all', x: 4.8 } },
      { text: 'ATK +25%. 25% chance of chain lightning on basic hits.', self: { atk: 25, chain: 25 } }),
    seraphina: hero('Seraphina', 'Halo Matron', 'Mythic', 'Healer', 'Light', [780, 68, 26, 1.10], true,
      L('#f7cfa8', '#ffd98a', 'long', '#fff6e8', '#7dd8ff', 'staff', { wings: '#ffffff' }),
      { name: "HEAVEN'S GRACE", desc: 'Full squad heal and shield.', color: '#aaffd0', fx: 'choir', healAll: 6, shield: 3 },
      { text: 'Heals the weakest ally every 3s. Team DEF +20%.', team: { def: 20 }, self: { mend: 1 } }),
    fenrir: hero('Fenrir', 'Eclipse Hound', 'Legendary', 'DPS', 'Dark', [660, 84, 18, 0.90], false,
      L('#b9a58c', '#4a4a68', 'spiky', '#24202f', '#ff8a4a', 'claws'),
      { name: 'ECLIPSE FANG', desc: 'A savage bite on the lead enemy.', color: '#ff8a4a', fx: 'eclipse', dmg: { to: 'one', x: 9 } },
      { text: 'Crit +20%, attack speed +15%.', self: { crit: 20, spd: 15 } }),
    sylvan: hero('Sylvan', 'Grove Speaker', 'Legendary', 'Support', 'Nature', [700, 66, 22, 1.05], true,
      L('#c98a62', '#7ac74f', 'bun', '#2f5a2f', '#f0e6a0', 'staff'),
      { name: 'EMERALD OVERGROWTH', desc: 'Vines strike and slow enemies, healing the squad.', color: '#6fe06a', fx: 'overgrowth', dmg: { to: 'all', x: 2.6 }, slow: 5, healAll: 2 },
      { text: 'Team Nature/Water damage +18% and HP regen.', team: { natureWater: 18, regen: 1 } }),
    ken: hero('Ken', 'Recruit', 'Common', 'DPS', 'Fire', [600, 78, 16, 1.00], false,
      L('#f2c29b', '#6a3b1f', 'short', '#b0442a', '#ffe2b8', 'sword'),
      { name: 'FLAME SLASH', desc: 'A burning cut.', color: '#ff7a3d', fx: 'flameslash', dmg: { to: 'one', x: 6 } }, { text: 'ATK +5%.', self: { atk: 5 } }),
    lya: hero('Lya', 'Scout', 'Common', 'DPS', 'Nature', [540, 74, 14, 0.90], true,
      L('#f7cfa8', '#c9772a', 'ponytail', '#3f7a3a', '#e8d27a', 'trident'),
      { name: 'RAPID ARROWS', desc: 'Five quick arrows.', color: '#9be85a', fx: 'scrap', dmg: { to: 'multi', x: 1.3, hits: 5 } }, { text: 'Attack speed +5%.', self: { spd: 5 } }),
    boris: hero('Boris', 'Guard', 'Common', 'Tank', 'Water', [1200, 46, 34, 1.30], false,
      L('#d99a70', '#3a3a46', 'helm', '#2e5a8a', '#cfe3e8', 'shield'),
      { name: 'SHIELD BASH', desc: 'A bash that briefly stuns.', color: '#4db4ff', fx: 'crusher', dmg: { to: 'one', x: 4 }, stun: 1 }, { text: 'Max HP +8%.', self: { hp: 8 } }),
    nia: hero('Nia', 'Acolyte', 'Common', 'Healer', 'Light', [620, 52, 18, 1.15], true,
      L('#e8b48c', '#ffe9a8', 'hood', '#e8e4d8', '#d9a53a', 'book'),
      { name: 'MINOR HEAL', desc: 'A small heal for the squad.', color: '#7dff9b', fx: 'choir', healAll: 2.6 }, { text: 'Healing power +5%.', self: { heal: 5 } })
  });
  /* The first 24 heroes: passive strength follows rarity. */
  const TIER = { Epic: 8, Legendary: 14, Mythic: 22, Secret: 32 };
  for (const h of Object.values(HEROES)) {
    if (h.passive.text) continue;
    const v = TIER[h.rarity], keep = h.passive;
    const [text, self, team] = h.role === 'DPS' ? [`ATK +${v}%.`, { atk: v }] : h.role === 'Tank' ? [`Max HP +${v}%.`, { hp: v }]
      : h.role === 'Healer' ? [`Healing power +${v}%.`, { heal: v }] : [`Team crit +${v / 2}%.`, {}, { crit: v / 2 }];
    h.passive = { ...keep, text: text + (keep.stunImmune ? ' Stun immune.' : ''), self: { ...self, crit: (self.crit || 0) + (keep.crit || 0) }, team };
  }
  const FILES = { ken: 'recruit_ken', lya: 'scout_lya', boris: 'guard_boris', nia: 'acolyte_nia' };

  const BONDS = [
    { name: 'Shinobi Rivals', need: ['orin', 'morrow'], mods: { atk: 30 }, text: 'Team ATK +30%' },
    { name: 'Pirate Captains', need: ['lumen', 'vael'], mods: { critDmg: 25, spd: 15 }, text: 'Crit damage +25%, attack speed +15%' },
    { name: 'Cosmic Avengers', need: ['thorne', 'sol', 'sylva'], mods: { skill: 30, def: 20 }, text: 'Skill damage +30%, DEF +20%' },
    { name: 'Justice Guardians', need: ['solenne', 'sable', 'nerin'], mods: { hp: 30, crit: 20 }, text: 'Max HP +30%, crit +20%' }
  ];
  const RESONANCE = { count: 3, bonus: 20 };

  /* Custom art and names. Each hero loads assets/heroes/<file>.png if it exists (file = hero id).
     To rename a hero or point it at another file, add a line here, for example:
       orin: { name: 'Orion', file: 'my_star_mage' },
     Keep the key (the hero id) unchanged, because saves refer to it. */
  const CUSTOM = {
  };
  for (const [id, h] of Object.entries(HEROES)) Object.assign(h, { file: FILES[id] || id }, CUSTOM[id]);

  // role: buffer (squad stat) | debuffer (periodic effect) | treasure (more gold and gems)
  const PETS = {
    mochi: { name: 'Mochi', rarity: 'Epic',      role: 'buffer',   stat: 'spd',  body: '#ff9fc0', accent: '#fff', kind: 'blob' },
    rex:   { name: 'Rex',   rarity: 'Legendary', role: 'buffer',   stat: 'atk',  body: '#6fc96a', accent: '#ffe34d', kind: 'cat' },
    astra: { name: 'Astra', rarity: 'Secret',    role: 'buffer',   stat: 'crit', body: '#b58cff', accent: '#fff3a0', kind: 'bird' },
    nimbus:{ name: 'Nimbus',rarity: 'Epic',      role: 'debuffer', stat: 'slow', body: '#bfe6ff', accent: '#4b83c4', kind: 'blob' },
    fang:  { name: 'Fang',  rarity: 'Legendary', role: 'debuffer', stat: 'broken', body: '#9aa4b8', accent: '#e8463c', kind: 'cat' },
    pyra:  { name: 'Pyra',  rarity: 'Mythic',    role: 'debuffer', stat: 'burn', body: '#ff6a2a', accent: '#ffe08a', kind: 'bird' },
    bolt:  { name: 'Bolt',  rarity: 'Epic',      role: 'treasure', stat: 'loot', body: '#ffd93b', accent: '#7a5200', kind: 'cat' },
    pearl: { name: 'Pearl', rarity: 'Mythic',    role: 'treasure', stat: 'loot', body: '#f4f0ff', accent: '#59dcff', kind: 'blob' }
  };
  const PET_RATES = { Epic: 55, Legendary: 32, Mythic: 10, Secret: 3 };
  const PET_POWER = { buffer: { Epic: 15, Legendary: 20, Mythic: 27, Secret: 32 }, treasure: { Epic: 20, Legendary: 28, Mythic: 40, Secret: 46 } };
  const EGG_CHANCE = 0.15;

  const SLOTS = { weapon: { name: 'Weapon', stat: 'atk', base: 14 }, armor: { name: 'Armor', stat: 'hp', base: 110 }, charm: { name: 'Charm', stat: 'def', base: 7 } };
  const GEAR_MULT = { Common: 0.6, Epic: 1, Legendary: 1.8, Mythic: 3.2, Secret: 5.5 };
  const GEAR_NAMES = { weapon: ['Twig Knife', 'Rusty Edge', 'Arc Blade', 'Sunsteel', 'Rift Cleaver'], armor: ['Cloth Shirt', 'Padded Vest', 'Hex Mail', 'Aegis Coat', 'Voidplate'], charm: ['String Band', 'Paper Ward', 'Jade Bell', 'Comet Ring', 'World Seed'] };
  const TRAITS = {
    Common: [{ atk: 3 }, { hp: 3 }], Epic: [{ crit: 8 }, { atk: 8 }], Legendary: [{ boss: 15 }, { atk: 15 }],
    Mythic: [{ lifesteal: 20 }, { skill: 25 }], Secret: [{ trueDmg: 35, mana: 20 }]
  };
  const TRAIT_NAMES = { atk: 'ATK', hp: 'HP', crit: 'Crit rate', boss: 'Boss damage', lifesteal: 'Lifesteal', skill: 'Skill damage', trueDmg: 'True damage', mana: 'Mana regen' };

  const FOODS = {
    rice:  { name: 'Rice Ball',           cost: 5000,   mods: { hp: 5, atk: 5 } },
    ramen: { name: 'Ramen Bowl',          cost: 25000,  mods: { hp: 15, atk: 15 }, gold: 10 },
    feast: { name: 'Royal Banquet Feast', cost: 100000, mods: { hp: 30, atk: 30, crit: 15 }, loot: 25 }
  };
  const FOOD_TIME = { minutes: 15, battles: 10 };

  const RAIDS = {
    normal:    { name: 'Normal',    boss: 'Abyss Colossus',  color: '#7dff9b', hp: 30000,   atk: 60,   def: 10,  gear: { Legendary: 70, Mythic: 28, Secret: 2 } },
    nightmare: { name: 'Nightmare', boss: 'Dread Colossus',  color: '#ff4d6d', hp: 450000,  atk: 280,  def: 70,  gear: { Legendary: 40, Mythic: 50, Secret: 10 } },
    absolute:  { name: 'ABSOLUTE',  boss: 'The Unmade One',  color: '#fff1a8', hp: 2500000, atk: 1300, def: 220, gear: { Mythic: 55, Secret: 45 } }
  };
  const TOWER_FLOORS = 50;

  // Trade Post base prices; the live price swings between 60% and 160% each hour.
  const PRICES = { Common: ['gold', 800], Epic: ['gold', 3000], Legendary: ['gems', 600], Mythic: ['gems', 3500], Secret: ['gems', 22000], egg: ['gems', 900], medal: ['gems', 1500] };

  const ENEMIES = {
    slime:  { element: 'Nature', hp: 260, atk: 24, def: 4,  spd: 1.6, color: '#5fd06a', dark: '#2a7a3a' },
    imp:    { element: 'Fire',   hp: 230, atk: 34, def: 4,  spd: 1.2, color: '#e8534a', dark: '#8c2430' },
    drone:  { element: 'Water',  hp: 210, atk: 30, def: 10, spd: 1.0, color: '#5f9fd4', dark: '#30566e', ranged: true },
    golem:  { element: 'Nature', hp: 520, atk: 40, def: 20, spd: 2.1, color: '#8a9a52', dark: '#56622e' },
    wraith: { element: 'Dark',   hp: 300, atk: 42, def: 8,  spd: 1.5, color: '#8a6ad8', dark: '#3d2a78', ranged: true },
    seraph: { element: 'Light',  hp: 280, atk: 40, def: 8,  spd: 1.4, color: '#f4e9a8', dark: '#b89a3a', ranged: true, sprite: 'wraith' }
  };

  const BOSSES = {
    brute:  { name: 'Hallway Brute',  sprite: 'golem',  base: 'golem',  element: 'Fire', color: '#c4664a', dark: '#7a3326' },
    tyrant: { name: 'Rift Tyrant',    sprite: 'tyrant', base: 'wraith', element: 'Dark', color: '#d0306a', dark: '#4a0f35' },
    abyss:  { name: 'Abyss Colossus', sprite: 'tyrant', base: 'wraith', element: 'Dark', color: '#3f6fd8', dark: '#121a48' }
  };

  const STAGES = [
    { name: 'Cracked Schoolyard', theme: 'city',   waves: [['slime','slime'], ['slime','imp','slime']] },
    { name: 'Neon Crossing',      theme: 'city',   waves: [['imp','slime'], ['imp','drone','imp']] },
    { name: 'Rooftop Signal',     theme: 'city',   waves: [['drone','drone'], ['imp','drone','drone']] },
    { name: 'Foxfire Path',       theme: 'shrine', waves: [['wraith','slime','slime'], ['imp','seraph','imp']] },
    { name: 'Broken Torii',       theme: 'shrine', waves: [['golem','imp'], ['slime','golem','wraith']] },
    { name: 'Moss Sanctum',       theme: 'shrine', waves: [['seraph','wraith','imp'], ['golem','wraith','drone']] },
    { name: 'Glass Dunes',        theme: 'desert', waves: [['golem','drone','drone'], ['golem','imp','golem']] },
    { name: 'Sunken Colossi',     theme: 'desert', waves: [['imp','imp','seraph','imp'], ['golem','golem','wraith']] },
    { name: 'Edge of Worlds',     theme: 'void',   waves: [['wraith','drone','seraph'], ['golem','wraith','golem','imp']], miniboss: 'brute' },
    { name: 'The Rupture',        theme: 'void',   waves: [['wraith','golem','seraph']], boss: 'tyrant' }
  ];

  const DIFFICULTIES = {
    normal:    { name: 'Normal',    scale: 1.0, reward: 1.0, color: '#7dff9b' },
    hard:      { name: 'Hard',      scale: 2.7, reward: 2.4, color: '#ffc44d' },
    nightmare: { name: 'Nightmare', scale: 6,   reward: 5.0, color: '#ff4d6d' }
  };

  const COSTS = { summon1: 50, summon10: 450, forge: 600 };
  const GEMS = { stage: 1500, bigStage: 3000, endlessWave: 500 };
  const STAGE_GOLD = 5000;
  const REDEEM = { code: 'kadittpixel', gems: 9999999999, gold: 999999999 };   // bigStage: 1-10, Hard, Nightmare

  return { BONDS, RESONANCE, PET_POWER, EGG_CHANCE, TRAITS, TRAIT_NAMES, FOODS, FOOD_TIME, RAIDS, TOWER_FLOORS, PRICES, STAGE_GOLD, REDEEM, RARITY, ELEMENTS, COUNTER, ROLES, HEROES, PETS, PET_RATES, SLOTS, GEAR_MULT, GEAR_NAMES, ENEMIES, BOSSES, STAGES, DIFFICULTIES, COSTS, GEMS };
})();
