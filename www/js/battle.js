/* Real-time auto battle. step() is pure simulation, draw() only renders,
   so balance can be tested without a screen. */
window.RS = window.RS || {};
RS.battle = (() => {
  const H = 180, GROUND = 156;
  let W = 360, ctx = null, hooks = {};
  let st = null;
  const bgCache = new Map();
  const rand = (a, b) => a + Math.random() * (b - a);
  const alive = list => list.filter(u => u.hp > 0);
  const D = () => RS.data;

  /* res = backing pixels per game pixel. Higher values keep custom art sharp. */
  function setCanvas(canvas, width, res = 1) {
    W = width; canvas.width = W * res; canvas.height = H * res;
    ctx = canvas.getContext('2d'); ctx.setTransform(res, 0, 0, res, 0, 0); ctx.imageSmoothingEnabled = false;
    bgCache.clear();
    if (st) layout();
  }
  function layout() {
    const front = Math.round(W * 0.40);
    st.allies.forEach((u, i) => { u.x = front - i * 34; u.y = GROUND - (i % 2 ? 9 : 0); });
    const gap = Math.min(34, (W * 0.38) / Math.max(1, st.enemies.length - 1));
    st.enemies.forEach((u, i) => {
      u.x = u.boss ? Math.round(W * 0.74) : Math.round(W * 0.60 + i * gap);
      u.y = GROUND - (u.boss ? 0 : (i % 2 ? 9 : 0));
    });
  }

  const status = () => ({ stun: 0, slow: 0, broken: 0, burn: 0, poison: 0, burnDmg: 0, poisonDmg: 0, tick: 0.5, anim: 0, flash: 0, shield: 0 });
  function makeAlly(save, id) {
    const s = RS.game.heroStats(save, id), def = D().HEROES[id];
    return { side: 'ally', id, role: def.role, element: def.element, hp: s.hp, maxHp: s.hp, atk: s.atk, def: s.def, spd: s.spd, crit: s.crit, manaMult: s.manaMult, mods: s.mods, tickT: 1, mendT: 3,
      ranged: def.ranged, stunImmune: !!def.passive.stunImmune, cd: rand(0.2, 0.9), mana: 0, buffs: {}, wantUlt: false, casting: false, ...status() };
  }
  function makeEnemy(kind, hpMul, atkMul, defMul, boss) {
    const b = boss ? D().BOSSES[boss] : null;
    const base = D().ENEMIES[b ? b.base : kind];
    let hp = base.hp * hpMul, atk = base.atk * atkMul, spd = base.spd;
    if (boss === 'brute')  { hp *= 3; atk *= 1.15; spd = 1.8; }
    if (boss === 'tyrant') { hp *= 11; atk *= 1.35; spd = 1.6; }
    return { side: 'enemy', kind: b ? b.sprite : (base.sprite || kind), boss: boss || null, name: b?.name,
      element: b ? b.element : base.element, color: b ? b.color : base.color, dark: b ? b.dark : base.dark,
      hp: Math.round(hp), maxHp: Math.round(hp), atk, def: base.def * defMul, spd, ranged: !boss && !!base.ranged,
      cd: rand(0.8, 1.8), specialCd: 9, ...status() };
  }

  /* mode: 'story' {diff,index} | 'raid' {level} | 'endless' */
  function start(save, cfg) {
    // Ultimate charge carries over between story stages, so short fights still reach ultimates.
    const prev = st && st.save === save && st.mode === 'story' && cfg.mode === 'story' ? st.allies : [];
    // Tanks always take the front slot.
    const order = [...save.squad].sort((a, b) => (D().HEROES[b].role === 'Tank') - (D().HEROES[a].role === 'Tank'));
    st = { save, mode: cfg.mode, diff: cfg.diff || 'normal', index: cfg.index || 0, level: cfg.level || 1, tier: cfg.tier || 'normal', floor: cfg.floor || 1, elapsed: 0,
      allies: order.map(id => makeAlly(save, id)), enemies: [], wave: 0, waves: 1,
      phase: 'intro', t: 0, time: 0, clock: 90, damage: 0, fx: [], shake: 0, cast: null, petCd: 2.5 };
    for (const a of st.allies) a.mana = prev.find(p => p.id === a.id)?.mana ?? 45;
    st.theme = cfg.mode === 'story' ? D().STAGES[st.index].theme : cfg.mode === 'endless' ? 'city' : 'void';
    st.waves = cfg.mode === 'story' ? D().STAGES[st.index].waves.length + (D().STAGES[st.index].boss ? 1 : 0) : cfg.mode === 'endless' ? Infinity : 1;
    spawnWave();
  }

  function endlessEnemies(n) {
    const hpMul = Math.pow(1.09, n - 1), atkMul = Math.pow(1.06, n - 1), defMul = 1 + n * 0.03;
    const kinds = Object.keys(D().ENEMIES);
    if (n % 10 === 0) return [makeEnemy(null, hpMul, atkMul, defMul, n % 20 === 0 ? 'tyrant' : 'brute')];
    return Array.from({ length: Math.min(5, 2 + Math.floor(n / 4)) }, () => makeEnemy(kinds[Math.floor(Math.random() * kinds.length)], hpMul, atkMul, defMul));
  }
  function spawnWave() {
    if (st.mode === 'raid') {
      const hp = RS.game.raidBossHp(st.tier, st.level), tier = D().RAIDS[st.tier];
      const boss = makeEnemy(null, 1, 1, 1, 'abyss');
      Object.assign(boss, { hp, maxHp: hp, atk: tier.atk * Math.pow(1.2, st.level - 1), def: tier.def + st.level * 4, spd: 1.8, specialCd: 8, name: tier.boss });
      st.enemies = [boss];
    } else if (st.mode === 'tower') {
      const f = st.floor, hpMul = 1.5 * Math.pow(1.15, f - 1), atkMul = Math.pow(1.09, f - 1), defMul = 1 + f * 0.15;
      const kinds = Object.keys(D().ENEMIES);
      st.enemies = f % 10 === 0 ? [makeEnemy(null, hpMul, atkMul, defMul, 'tyrant')]
        : Array.from({ length: Math.min(5, 3 + Math.floor(f / 15)) }, (_, i) => makeEnemy(kinds[(f * 3 + i * 5) % kinds.length], hpMul, atkMul, defMul));
    } else if (st.mode === 'endless') {
      st.enemies = endlessEnemies(st.wave + 1);
      st.theme = ['city', 'shrine', 'desert', 'void'][Math.floor(st.wave / 10) % 4];
    } else {
      const s = D().STAGES[st.index], scale = D().DIFFICULTIES[st.diff].scale;
      const hpMul = Math.pow(1.27, st.index) * scale, atkMul = Math.pow(1.17, st.index) * Math.pow(scale, 0.85);
      const make = (kind, boss) => makeEnemy(kind, hpMul, atkMul, scale, boss);
      const list = st.wave < s.waves.length ? s.waves[st.wave].map(k => make(k)) : [make(null, s.boss)];
      if (s.miniboss && st.wave === s.waves.length - 1) list.splice(0, 1, make(null, s.miniboss));
      st.enemies = list;
    }
    st.phase = 'intro'; st.t = 0.7;
    layout();
    hooks.onWave?.(st.wave + 1, st.waves);
    if (st.enemies.some(e => e.boss)) hooks.onBoss?.();
  }

  /* ---------- combat ---------- */
  const height = u => u.side === 'ally' ? 40 : u.boss === 'tyrant' || u.boss === 'abyss' ? 84 : u.kind === 'golem' ? 44 : 32;
  const centre = u => ({ x: u.x, y: u.y - height(u) / 2 });
  const fx = o => { o.age = -(o.delay || 0); st.fx.push(o); };
  const label = (u, text, color, big, tag, tagColor) => fx({ type: 'text', x: u.x + rand(-7, 7), y: u.y - height(u) - rand(2, 10), text, color, big, tag, tagColor, life: 0.85 });
  const buff = (u, k) => u.buffs?.[k]?.t > 0 ? u.buffs[k].v : 0;

  function damage(target, dmg) {
    if (target.shield > 0) { const soak = Math.min(target.shield, dmg); target.shield -= soak; dmg -= soak; if (!dmg) return 0; }
    if (st.mode === 'raid' && target.side === 'enemy') st.damage += Math.min(dmg, target.hp);
    target.hp = Math.max(0, target.hp - dmg);
    if (target.hp <= 0 && target.mods?.revive && !target.revived) {
      target.revived = true; target.hp = Math.round(target.maxHp * target.mods.revive / 100);
      label(target, 'REBIRTH', '#ffd23f', true);
      fx({ type: 'ring', x: target.x, y: target.y - 20, color: '#ff8a1a', size: 46, life: 0.7 });
      return dmg;
    }
    if (target.hp <= 0) {
      hooks.onSfx?.('down');
      const c = centre(target);
      for (let i = 0; i < 14; i++) fx({ type: 'bit', x: c.x, y: c.y, vx: rand(-60, 60), vy: rand(-90, 10), color: target.color || '#cfd3ff', life: rand(0.4, 0.8) });
      target.mana = 0; target.wantUlt = false; target.casting = false; target.buffs = {};
    }
    return dmg;
  }

  function hit(src, target, mult, opt = {}) {
    if (!target || target.hp <= 0) return;
    const m = src.mods || {};
    const crit = Math.random() * 100 < (src.crit || 4) + buff(src, 'crit');
    const elem = RS.game.elementMult(src.element, target.element);
    const armor = target.def * (target.broken > 0 ? 0.4 : 1) * (1 + buff(target, 'def')) * (opt.pierce ? 0.2 : 1) * (1 - (m.ignoreDef || 0) / 100);
    const bonus = (1 + (m.elemDmg || 0) / 100) * (opt.skill ? 1 + (m.skill || 0) / 100 : 1) * (target.boss ? 1 + (m.boss || 0) / 100 : 1);
    let dmg = src.atk * (1 + buff(src, 'atk')) * mult * elem * (100 / (100 + armor * 1.5)) * rand(0.9, 1.1) * (crit ? 1.6 + (m.critDmg || 0) / 100 : 1) * bonus;
    dmg += src.atk * mult * (m.trueDmg || 0) / 100 * bonus;
    dmg = damage(target, Math.max(1, Math.round(dmg)));
    if (!dmg) { label(target, 'BLOCK', '#9fe8ff'); return; }
    target.flash = 0.12;
    if (m.lifesteal && src.hp > 0) src.hp = Math.min(src.maxHp, src.hp + Math.round(Math.min(dmg * m.lifesteal / 100, src.maxHp * 0.12)));
    if (m.execute && target.hp > 0 && target.hp < target.maxHp * m.execute / 100) { damage(target, target.hp + target.shield); label(target, 'EXECUTE', '#ff3d8b', true); }
    if (target.mods?.thorns && src.side === 'enemy') { src.burn = 3; src.burnDmg = target.atk * 0.4; }
    const tag = [elem > 1 ? 'WEAK!' : elem < 1 ? 'RESIST' : null, crit ? 'CRIT!' : null].filter(Boolean).join(' ');
    const color = src.element ? D().ELEMENTS[src.element].color : '#ffffff';
    label(target, String(dmg), target.side === 'ally' && !src.element ? '#ff8a8a' : color, crit || elem > 1, tag, elem > 1 ? '#ffffff' : crit ? '#ffe34d' : '#9a96b0');
    if (target.side === 'ally' && target.hp > 0) target.mana = Math.min(100, target.mana + 7 * target.manaMult);
  }

  const lowestAlly = () => alive(st.allies).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  function heal(u, amount, by) {
    const real = Math.min(u.maxHp - u.hp, Math.round(amount * (1 + (by?.mods?.heal || 0) / 100)));
    if (real <= 0) return;
    u.hp += real;
    label(u, `+${real}`, '#7dff9b');
  }

  function pickTarget(u, foes) {
    const list = alive(foes);
    if (u.side === 'ally') return (u.role === 'DPS' && list.find(e => e.boss)) || list[0];
    const tank = list.find(a => a.role === 'Tank');          // tanks draw aggro
    if (tank && Math.random() < 0.85) return tank;
    return Math.random() < 0.75 ? list[0] : list[Math.floor(Math.random() * list.length)];
  }

  function basicAttack(u, foes) {
    const target = pickTarget(u, foes);
    if (!target) return;
    u.anim = 0.25; u.lunge = u.ranged ? 0 : Math.max(0, Math.abs(target.x - u.x) - 30) * (u.side === 'ally' ? 1 : -1);
    const b = centre(target);
    if (u.ranged) {
      const a = centre(u);
      fx({ type: 'shot', x: a.x, y: a.y, tx: b.x, ty: b.y, color: u.side === 'ally' ? D().HEROES[u.id].look.trim : u.color, life: 0.18 });
    } else fx({ type: 'slash', x: b.x, y: b.y, color: '#ffffff', size: 10, life: 0.18 });
    hit(u, target, 1);
    hooks.onSfx?.('hit');
    if (u.side === 'ally') {
      if (u.mods.chain && Math.random() * 100 < u.mods.chain) for (const other of alive(foes).filter(e => e !== target).slice(0, 2)) {
        const c = centre(other); fx({ type: 'bolt', x: b.x, y: b.y, tx: c.x, ty: c.y, color: '#ffe34d', life: 0.2 }); hit(u, other, 0.6);
      }
      u.mana = Math.min(100, u.mana + 19 * u.manaMult);
      if (u.role === 'Healer') { const low = lowestAlly(); if (low) heal(low, u.atk * 0.6, u); }
    }
  }

  function beginUlt(u) {
    const ult = D().HEROES[u.id].ult;
    u.mana = 0; u.wantUlt = false; u.anim = 1.1; u.casting = true; u.lunge = 0;
    st.cast = { u, t: 1.2 * st.save.settings.speed };      // 1.2 real seconds at any speed
    st.shake = 0.15;
    hooks.onUlt?.(ult.name, ult.color, u.id);
  }

  function resolveUlt(u) {
    u.casting = false;
    const ult = D().HEROES[u.id].ult, foes = alive(st.enemies);
    const power = 1 + 0.04 * st.save.heroes[u.id].stars + 0.02 * st.save.heroes[u.id].awaken;
    st.shake = 0.45;
    hooks.onSfx?.('boom');
    fx({ type: 'flash', color: ult.color, life: 0.25 });
    for (const p of foes.map(centre)) for (let i = 0; i < 8; i++) fx({ type: 'bit', x: p.x, y: p.y, vx: rand(-110, 110), vy: rand(-120, 40), color: D().ELEMENTS[u.element].color, life: rand(0.3, 0.7) });
    RS.ultfx[ult.fx]({ add: fx, foes: foes.map(centre), allies: alive(st.allies).map(centre), me: centre(u), W, ground: GROUND, rand });

    const d = ult.dmg, opt = { pierce: d?.pierce, skill: true };
    if (d?.to === 'all') foes.forEach(t => hit(u, t, d.x * power, opt));
    if (d?.to === 'one') hit(u, pickTarget(u, st.enemies), d.x * power, opt);
    if (d?.to === 'multi') for (let i = 0; i < d.hits; i++) { const list = alive(st.enemies); if (list.length) hit(u, list[i % list.length], d.x * power, opt); }

    for (const t of alive(st.enemies)) {
      const soft = t.boss ? 0.5 : 1;                         // bosses shrug off half of crowd control
      if (ult.stun) t.stun = Math.max(t.stun, ult.stun * soft);
      if (ult.slow) t.slow = Math.max(t.slow, ult.slow * soft);
      if (ult.brk) { t.broken = ult.brk; label(t, 'ARMOR BREAK', '#ffb46a'); }
      if (ult.burn) { t.burn = ult.burn; t.burnDmg = u.atk * 0.22 * RS.game.elementMult(u.element, t.element); }
      if (ult.poison) { t.poison = ult.poison; t.poisonDmg = u.atk * 0.28 * RS.game.elementMult(u.element, t.element); }
    }
    for (const a of alive(st.allies)) {
      if (ult.healAll) heal(a, u.atk * ult.healAll * power, u);
      if (ult.shield) a.shield = Math.max(a.shield, Math.round(u.atk * ult.shield * power));
      if (ult.buff) for (const k of ['atk', 'crit', 'spd', 'def']) if (ult.buff[k]) a.buffs[k] = { v: ult.buff[k], t: ult.buff.t };
    }
    if (ult.healLow) { const low = lowestAlly(); if (low) heal(low, u.atk * ult.healLow * power, u); }
  }

  function requestUlt(id) {
    const u = st?.allies.find(a => a.id === id);
    if (u && u.hp > 0 && u.mana >= 100 && u.stun <= 0 && !u.casting) u.wantUlt = true;
  }

  function tickStatus(u, dt) {
    for (const k of ['stun', 'slow', 'broken']) u[k] = Math.max(0, u[k] - dt);
    for (const b of Object.values(u.buffs || {})) b.t -= dt;
    if (u.burn <= 0 && u.poison <= 0) return;
    u.tick -= dt;
    const due = u.tick <= 0;
    for (const [k, color] of [['burn', '#ff9a4a'], ['poison', '#aaff4d']]) {
      if (u[k] <= 0) continue;
      u[k] -= dt;
      if (due && u.hp > 0) { const n = Math.max(1, Math.round(u[`${k}Dmg`] / 2)); damage(u, n); label(u, String(n), color); }
    }
    if (due) u.tick = 0.5;
  }

  function ageFx(dt) {
    for (const f of st.fx) {
      f.age += dt;
      if (f.type === 'bit' && f.age > 0) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 220 * dt; }
    }
    st.fx = st.fx.filter(f => f.age < f.life);
    st.shake = Math.max(0, st.shake - dt);
    for (const u of [...st.allies, ...st.enemies]) { u.anim = Math.max(0, u.anim - dt); u.flash = Math.max(0, u.flash - dt); }
  }

  function end(win) {
    st.phase = 'over'; st.t = 2; st.cast = null;
    for (const a of st.allies) a.casting = false;
    hooks.onEnd?.({ mode: st.mode, win, seconds: st.elapsed, tier: st.tier, floor: st.floor, damage: st.damage, diff: st.diff, index: st.index, wave: st.wave + 1 });
  }

  /* Endless mode: pay out, patch the squad up, send the next wave. */
  function nextEndlessWave() {
    hooks.onWaveClear?.(st.wave + 1);
    st.wave++;
    for (const a of st.allies) {
      a.hp = Math.min(a.maxHp, a.hp > 0 ? a.hp + Math.round(a.maxHp * 0.3) : Math.round(a.maxHp * 0.3));
      a.stun = 0;
    }
    spawnWave();
  }

  function step(dt, auto) {
    if (!st) return;
    st.time += dt;
    if (st.cast) {                       // the fight holds its breath during an ultimate
      st.cast.t -= dt; st.shake = Math.max(0, st.shake - dt);
      if (st.cast.t <= 0) { const { u } = st.cast; st.cast = null; resolveUlt(u); }
      return;
    }
    ageFx(dt);
    if (st.phase === 'over') { if (st.t > 0) { st.t -= dt; if (st.t <= 0) hooks.onNext?.(); } return; }
    if (st.phase === 'intro') { st.t -= dt; if (st.t <= 0) st.phase = 'fight'; return; }
    st.elapsed += dt;

    if (st.mode === 'raid') {
      st.clock -= dt;
      if (st.clock <= 0) { st.clock = 0; end(st.enemies[0].hp <= 0); return; }
    }
    if (!alive(st.enemies).length) {
      if (st.mode === 'endless') nextEndlessWave();
      else if (st.wave + 1 < st.waves) { st.wave++; for (const a of st.allies) a.stun = 0; spawnWave(); }
      else end(true);
      return;
    }
    if (!alive(st.allies).length) { end(false); return; }

    for (const u of [...st.allies, ...st.enemies]) if (u.hp > 0) tickStatus(u, dt);

    for (const u of st.allies) {
      if (u.hp <= 0) continue;
      if (u.mods.regen && (u.tickT -= dt) <= 0) { u.tickT = 1; u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.01 * u.mods.regen)); }
      if (u.mods.mend && (u.mendT -= dt) <= 0) { u.mendT = 3; const low = lowestAlly(); if (low) heal(low, u.atk * 1.2, u); }
      if (u.stun > 0) continue;
      if (u.mana >= 100 && (auto || u.wantUlt)) { beginUlt(u); return; }
      u.cd -= dt * (1 + buff(u, 'spd'));
      if (u.cd <= 0) { u.cd = u.spd; basicAttack(u, st.enemies); }
    }
    for (const u of st.enemies) {
      if (u.hp <= 0 || u.stun > 0) continue;
      const pace = u.slow > 0 ? 0.55 : 1;
      if (u.boss && u.boss !== 'brute') {
        u.specialCd -= dt * pace;
        if (u.specialCd <= 0) {
          u.specialCd = u.boss === 'abyss' ? 8 : 10; u.anim = 0.5; st.shake = 0.4;
          fx({ type: 'flash', color: u.color, life: 0.3 });
          for (const a of alive(st.allies)) {
            hit(u, a, st.mode === 'raid' ? 1.2 + (90 - st.clock) / 60 : 0.9);
            if (a.hp <= 0) continue;
            if (a.stunImmune) label(a, 'IMMUNE', '#ffe66b'); else a.stun = 1;
          }
        }
      }
      u.cd -= dt * pace;
      if (u.cd <= 0) { u.cd = u.spd; basicAttack(u, st.allies); }
    }
    if (st.save.pet) {
      st.petCd -= dt;
      const t = alive(st.enemies)[0];
      const pet = D().PETS[st.save.pet];
      if (st.petCd <= 0 && t && pet.role === 'debuffer') {
        for (const e of alive(st.enemies)) {
          if (pet.stat === 'burn') { e.burn = 4; e.burnDmg = st.allies.reduce((n, a) => n + a.atk, 0) / 16; }
          else e[pet.stat] = 4;
          label(e, pet.stat === 'burn' ? 'BURN' : pet.stat === 'slow' ? 'SLOW' : 'ARMOR BREAK', pet.accent);
        }
      }
      if (st.petCd <= 0 && t) {
        st.petCd = 6;
        const atk = st.allies.reduce((n, a) => n + a.atk, 0) / st.allies.length;
        const last = st.allies[st.allies.length - 1], c = centre(t);
        fx({ type: 'shot', x: last.x - 22, y: GROUND - 34, tx: c.x, ty: c.y, color: D().PETS[st.save.pet].accent, life: 0.25 });
        hit({ atk, crit: 8 }, t, 0.7);
      }
    }
  }

  function refreshStats() {
    if (!st) return;
    for (const u of st.allies) {
      const s = RS.game.heroStats(st.save, u.id), ratio = u.hp / u.maxHp;
      Object.assign(u, { maxHp: s.hp, hp: Math.round(s.hp * ratio), atk: s.atk, def: s.def, spd: s.spd, crit: s.crit, manaMult: s.manaMult, mods: s.mods });
    }
  }

  /* ---------- rendering ---------- */
  function background(theme) {
    if (bgCache.has(theme)) return bgCache.get(theme);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    let seed = theme.length * 977;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const P = {
      city:   { sky: ['#171238', '#241a52', '#3a2468', '#60307a'], far: '#1c1440', near: '#120e2c', ground: '#2b2745', edge: '#5a5388', light: '#ffd84d' },
      shrine: { sky: ['#20163a', '#43204f', '#7a2f55', '#c4604f'], far: '#3a1c42', near: '#24122e', ground: '#33402f', edge: '#6f8a4a', light: '#ffb36b' },
      desert: { sky: ['#1e2f63', '#3d5a8c', '#8a86a0', '#e6b47c'], far: '#9a6a5a', near: '#6e4642', ground: '#b88a58', edge: '#e8c07e', light: '#fff0c0' },
      void:   { sky: ['#06040f', '#0d0820', '#190d35', '#2a1050'], far: '#1b0d38', near: '#10071f', ground: '#1d1436', edge: '#8a4cff', light: '#c9a0ff' }
    }[theme];
    P.sky.forEach((col, i) => r(0, i * 36, W, 40, col));
    for (let i = 0; i < 50; i++) r(rnd() * W, rnd() * 70, 1, 1, P.light);
    for (const [col, base, lo, hi] of [[P.far, 128, 30, 75], [P.near, GROUND - 14, 14, 44]]) {
      for (let x = -10; x < W; ) {
        const w = 14 + rnd() * 26, h = lo + rnd() * (hi - lo);
        if (theme === 'city') { r(x, base - h, w, h + 30, col); for (let y = base - h + 4; y < base - 4; y += 7) for (let wx = x + 3; wx < x + w - 3; wx += 6) if (rnd() < 0.22) r(wx, y, 2, 3, P.light); }
        else if (theme === 'shrine') { r(x + w / 2 - 2, base - h / 2, 4, h, col); for (let k = 0; k < 4; k++) r(x + k * 3, base - h + k * 6, w - k * 6 + 8, 9, col); }
        else if (theme === 'desert') { for (let k = 0; k < h; k += 4) r(x + (h - k) * -0.4, base - h + k, w * 0.4 + (k * 0.8), 34, col); }
        else { r(x, base - h - rnd() * 20, w * 0.6, h * 0.35, col); r(x + 3, base - h * 0.4, w * 0.3, 4, col); }
        x += w + (theme === 'void' ? 18 : 3);
      }
    }
    if (theme === 'shrine') { const x = W * 0.5; r(x - 34, 70, 68, 6, '#b8323f'); r(x - 28, 82, 56, 4, '#b8323f'); r(x - 24, 74, 6, 66, '#b8323f'); r(x + 18, 74, 6, 66, '#b8323f'); }
    if (theme === 'void') { for (let y = 8; y < 110; y += 3) { const x = W * 0.62 + Math.sin(y / 9) * 10 + rnd() * 6; r(x, y, 3 + rnd() * 5, 3, '#ff5fd0'); r(x + 2, y, 2, 3, '#fff'); } }
    r(0, GROUND - 16, W, H - GROUND + 16, P.ground); r(0, GROUND - 16, W, 2, P.edge);
    for (let i = 0; i < W / 3; i++) r(rnd() * W, GROUND - 10 + rnd() * 32, 2 + rnd() * 5, 1, rnd() < 0.5 ? P.edge : P.near);
    bgCache.set(theme, c);
    return c;
  }

  const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (x, y, rad, c) => { for (let j = -rad; j < rad; j += 2) { const half = Math.sqrt(Math.max(0, rad * rad - j * j)); rect(x - half, y + j, half * 2, 2, c); } };
  const circle = (x, y, rad, c, s = 3, squash = 1) => { for (let t = 0; t < 6.28; t += 3 / Math.max(6, rad)) rect(x + Math.cos(t) * rad, y + Math.sin(t) * rad * squash, s, s, c); };
  const line = (x1, y1, x2, y2, c, w = 2) => { const n = Math.max(1, Math.hypot(x2 - x1, y2 - y1) / 2); for (let i = 0; i <= n; i++) rect(x1 + (x2 - x1) * i / n - w / 2, y1 + (y2 - y1) * i / n - w / 2, w, w, c); };
  function bar(x, y, w, ratio, color) { rect(x - 1, y - 1, w + 2, 4, '#0b0816'); rect(x, y, w * Math.max(0, Math.min(1, ratio)), 2, color); }
  const gem = (x, y, element) => { const c = D().ELEMENTS[element].color; rect(x - 1, y - 2, 3, 6, '#0b0816'); rect(x - 2, y - 1, 5, 4, '#0b0816'); rect(x, y - 1, 1, 4, c); rect(x - 1, y, 3, 2, c); };

  function drawUnit(u, i) {
    if (u.hp <= 0) return;
    const ally = u.side === 'ally';
    const idle = Math.floor(st.time * 2.5 + i * 0.7) % 2;
    const attacking = u.anim > 0.05;
    const sprite = ally ? RS.sprites.hero(u.id, attacking ? 2 : idle) : RS.sprites.enemy(u.kind, attacking ? 2 : idle, u.color, u.dark);
    const scale = u.boss === 'tyrant' || u.boss === 'abyss' ? 2.5 : u.boss ? 2.4 : 2;
    let w = sprite.width * scale, h = sprite.height * scale;
    if (sprite.custom) { const k = Math.min(52 / sprite.height, 60 / sprite.width); w = sprite.width * k; h = sprite.height * k; }
    let x = u.x, y = u.y;
    if (sprite.custom) { y -= idle; if (attacking && u.ranged) x += 3; }   // one picture, so animate by moving it
    if (attacking && !u.casting && u.lunge) x += u.lunge * Math.sin(Math.PI * Math.max(0, 1 - u.anim / 0.25));
    if (st.phase === 'intro' && !ally) x += st.t / 0.7 * 90;
    rect(x - w * 0.22, u.y - 2, w * 0.44, 3, 'rgba(0,0,0,.35)');
    const aura = ally && D().HEROES[u.id].look.aura;
    if (aura) {
      for (let k = 0; k < 7; k++) { const t = (st.time * 0.9 + k / 7) % 1; ctx.globalAlpha = 0.8 * (1 - t); rect(x - 14 + ((k * 11) % 28), y - 6 - t * 44, 2, 4, aura); }
      ctx.globalAlpha = 0.25; disc(x, y - 22, 20 + Math.sin(st.time * 4) * 2, aura); ctx.globalAlpha = 1;
    }
    if (u.casting) { ctx.globalAlpha = 0.5 + 0.3 * Math.sin(st.time * 30); rect(x - 14, y - h - 6, 28, h + 6, D().HEROES[u.id].ult.color); ctx.globalAlpha = 1; }
    const left = Math.round(x - w / 2), top = Math.round(y - h + scale);
    ctx.imageSmoothingEnabled = !!sprite.custom;
    ctx.drawImage(sprite, left, top, w, h);
    if (u.flash > 0) { ctx.globalAlpha = 0.6; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sprite, left, top, w, h); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    ctx.imageSmoothingEnabled = false;
    if (u.stun > 0) for (let k = 0; k < 3; k++) rect(x + Math.cos(st.time * 8 + k * 2.1) * 10, y - height(u) - 3 + Math.sin(st.time * 8 + k * 2.1) * 3, 3, 3, '#ffe34d');
    if (u.slow > 0) { ctx.globalAlpha = 0.6; circle(x, y - 3, w * 0.25, '#8fe9ff', 2, 0.3); ctx.globalAlpha = 1; }
    if (u.burn > 0) for (let k = 0; k < 4; k++) rect(x - 8 + k * 5, y - 8 - ((st.time * 30 + k * 9) % 18), 2, 3, k % 2 ? '#ffd23f' : '#ff6a2a');
    if (u.poison > 0) for (let k = 0; k < 3; k++) rect(x - 7 + k * 6, y - 12 - ((st.time * 16 + k * 7) % 16), 3, 3, '#aaff4d');
    if (u.shield > 0) { ctx.strokeStyle = '#7fd1c4'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x - 13) + 0.5, Math.round(y - 46) + 0.5, 26, 46); }
    if (u.boss) return;                  // boss HP is drawn as a wide bar
    const by = y - height(u) - (ally ? 14 : 8);
    bar(x - 11, by, 22, u.hp / u.maxHp, ally ? '#5ee06a' : '#ff5568');
    if (ally) bar(x - 11, by + 4, 22, u.mana / 100, u.mana >= 100 ? '#fff3a0' : '#4db4ff');
    gem(x - 16, by, u.element);
    if (ally) { const up = Object.values(u.buffs).some(b => b.t > 0); if (up) { rect(x + 14, by, 3, 3, '#ffe34d'); rect(x + 15, by - 2, 1, 2, '#ffe34d'); } }
  }

  const SHAPES = {
    bit: f => rect(f.x, f.y, 2, 2, f.color),
    shot: (f, k) => { const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k; rect(x - 3, y - 1, 6, 3, f.color); rect(x, y, 3, 1, '#fff'); },
    slash: (f, k) => { const n = f.size; for (let i = -n / 2; i < Math.min(n / 2, n * k - n / 2); i += 2) { rect(f.x + i, f.y - i * 0.7, 3, 3, f.color); rect(f.x + i + 1, f.y - i * 0.7 + 1, 1, 1, '#fff'); } },
    ring: (f, k) => { ctx.globalAlpha = 1 - k; circle(f.x, f.y, f.size * k, f.color); },
    flash: (f, k) => { ctx.globalAlpha = 0.35 * (1 - k); rect(0, 0, W, H, f.color); },
    balloon: (f, k) => {
      const rad = k < 0.75 ? f.size * (k / 0.75) : f.size * (1 + (k - 0.75) * 3);
      if (k >= 0.75) ctx.globalAlpha = (1 - k) * 4;
      disc(f.x, f.y - 10, rad, f.color);
      rect(f.x - rad * 0.45, f.y - 10 - rad * 0.5, rad * 0.22, rad * 0.3, '#ffd0d6'); rect(f.x, f.y - 10 + rad, 1, 12, '#fff');
    },
    fall: (f, k) => { const x = f.x + (1 - k) * f.dx, y = f.y - (1 - k) * 120; for (let i = 4; i >= 0; i--) rect(x + i * f.dx / 14, y - i * 9, f.size - i, f.size - i, i ? f.color : '#fff'); },
    star: (f, k) => { const n = f.size * Math.min(1, k * 2); ctx.globalAlpha = 1 - k * k; line(f.x - n, f.y, f.x + n, f.y, f.color); line(f.x, f.y - n, f.x, f.y + n, f.color); line(f.x - n / 2, f.y - n / 2, f.x + n / 2, f.y + n / 2, f.color); line(f.x - n / 2, f.y + n / 2, f.x + n / 2, f.y - n / 2, f.color); },
    lantern: (f, k) => { const y = f.y - f.rise * k, x = f.x + Math.sin(k * 6 + f.x) * 4; ctx.globalAlpha = Math.min(1, (1 - k) * 3); rect(x - 3, y - 5, 7, 9, '#ff9a3a'); rect(x - 1, y - 3, 3, 5, '#fff0a0'); rect(x - 2, y - 6, 5, 1, '#8a3b1f'); rect(x - 2, y + 4, 5, 1, '#8a3b1f'); },
    beam: (f, k) => { const g = Math.min(1, k * 3); ctx.globalAlpha = Math.min(1, (1 - k) * 2); line(f.x, f.y, f.x + (f.tx - f.x) * g, f.y + (f.ty - f.y) * g, f.color, f.w); },
    hole: (f, k) => { const rad = f.size * Math.sin(Math.PI * Math.min(1, k)); circle(f.x, f.y, rad * 1.25, f.color, 3, 0.4); disc(f.x, f.y, rad * 0.7, '#05020c'); circle(f.x, f.y, rad * 0.75, '#fff', 2); },
    pull: (f, k) => rect(f.x + (f.tx - f.x) * k * k, f.y + (f.ty - f.y) * k * k, 3, 3, f.color),
    crescent: (f, k) => { const end = -2.2 + Math.min(1, k * 2.2) * 4.2; ctx.globalAlpha = Math.min(1, (1 - k) * 2.5); for (let t = -2.2; t < end; t += 0.08) { const w = 2 + Math.sin((t + 2.2) / 4.2 * Math.PI) * 8; rect(f.x + Math.cos(t) * f.size, f.y + Math.sin(t) * f.size, w, w, f.color); } },
    sweep: (f, k) => { const x = f.x + (f.tx - f.x) * k; for (let t = -1.3; t < 1.3; t += 0.08) { const w = 2 + Math.cos(t) * 6; rect(x + Math.cos(t) * 14, f.y + Math.sin(t) * f.size, w, 3, f.color); ctx.globalAlpha = 0.4; rect(x + Math.cos(t) * 14 - 14, f.y + Math.sin(t) * f.size, w, 3, f.color); ctx.globalAlpha = 1; } },
    wisp: (f, k) => { ctx.globalAlpha = 1 - k; const y = f.y - k * 36; disc(f.x, y, 5, f.color); rect(f.x - 3, y - 1, 2, 2, '#223'); rect(f.x + 2, y - 1, 2, 2, '#223'); rect(f.x - 1, y + 5, 3, 6, f.color); },
    scratch: (f, k) => { for (let i = -1; i <= 1; i++) line(f.x - 9 + i * 6, f.y - 9, f.x - 9 + i * 6 + 16 * Math.min(1, k * 2), f.y - 9 + 18 * Math.min(1, k * 2), f.color, 2); },
    serpent: (f, k) => { const x = f.x + (f.tx - f.x) * k, y = f.y + Math.sin(k * 14) * 22; disc(x, y, Math.max(2, f.size / 2), f.color); },
    bird: (f, k) => { const x = f.x + (f.tx - f.x) * k, y = f.y - Math.sin(k * 3.14) * 14, flap = Math.sin(k * 24) * 8; for (let i = 0; i < 5; i++) { rect(x - 8 - i * 6, y - i * 3 - flap * i / 4, 9, 5, i % 2 ? '#ffd23f' : f.color); rect(x - 8 - i * 6, y + i * 3 + flap * i / 4, 9, 5, i % 2 ? '#ffd23f' : f.color); } disc(x, y, 9, f.color); rect(x + 7, y - 2, 8, 4, '#ffe08a'); rect(x + 2, y - 4, 3, 3, '#fff'); },
    flame: (f, k) => { const y = f.y - k * 22, s = 6 * (1 - k) + 1; rect(f.x - s / 2, y - s, s, s * 1.6, k < 0.4 ? '#ffd23f' : '#ff5a2a'); },
    tornado: (f, k) => { const grow = Math.min(1, k * 3); ctx.globalAlpha = Math.min(1, (1 - k) * 3); for (let j = 0; j < f.size * grow; j += 6) { const rad = 4 + j * 0.3; const t = k * 30 + j; circle(f.x + Math.sin(t / 5) * 3, f.y - j, rad, f.color, 1, 0.25); rect(f.x + Math.cos(t) * rad, f.y - j + Math.sin(t) * rad * 0.25, 4, 3, f.alt); } },
    missile: (f, k) => { const at = t => [f.x + (f.tx - f.x) * t, f.y + (f.ty - f.y) * t - Math.sin(t * 3.14) * f.arc]; for (let i = 3; i >= 0; i--) { const [x, y] = at(Math.max(0, k - i * 0.07)); rect(x - 2, y - 2, 4, 4, i ? f.color : '#fff'); } },
    bell: (f, k) => { const drop = Math.min(1, k * 2.8), y = f.y - 90 * (1 - drop * drop); if (k > 0.7) ctx.globalAlpha = (1 - k) * 3.3; rect(f.x - 3, y - 50, 7, 6, f.color); for (let j = 0; j < 40; j += 2) { const half = 9 + Math.pow(j / 40, 3) * 16 + (j > 6 ? 4 : j / 2); rect(f.x - half, y - 44 + j, half * 2, 2, f.color); rect(f.x - half + 3, y - 44 + j, 3, 2, '#fff0b0'); } rect(f.x - 28, y - 4, 56, 4, '#a86a00'); },
    bolt: f => { let x = f.x, y = f.y; for (let i = 1; i <= 5; i++) { const nx = f.x + (f.tx - f.x) * i / 5 + (i < 5 ? rand(-9, 9) : 0), ny = f.y + (f.ty - f.y) * i / 5 + (i < 5 ? rand(-9, 9) : 0); line(x, y, nx, ny, f.color, 3); line(x, y, nx, ny, '#fff', 1); x = nx; y = ny; } },
    hammer: (f, k) => { const a = -2.2 + Math.min(1, k * 1.4) * 2.2, x = f.x - 18 + Math.cos(a) * 18, y = f.y + Math.sin(a) * 26; line(f.x - 18, f.y, x, y, '#8a5a32', 3); rect(x - 6, y - 8, 12, 16, '#9aa4b8'); rect(x - 6, y - 8, 12, 3, '#ff9a2a'); },
    snow: (f, k) => { rect(f.x - k * 30, f.y + k * 90, 2, 2, '#e6fbff'); },
    crystal: (f, k) => { const h = 34 * Math.min(1, k * 4); ctx.globalAlpha = Math.min(0.85, (1 - k) * 3); for (const [dx, m] of [[-9, 0.6], [0, 1], [9, 0.75]]) for (let j = 0; j < h * m; j += 2) { const half = 5 * (1 - j / (h * m)); rect(f.x + dx - half, f.y - j, half * 2 + 1, 2, j % 8 ? f.color : '#fff'); } },
    arrow: (f, k) => { const y = f.y - k * 24; ctx.globalAlpha = 1 - k; for (let j = 0; j < 5; j++) rect(f.x - j, y + j, j * 2 + 1, 1, f.color); rect(f.x - 1, y + 5, 3, 6, f.color); },
    wave: (f, k) => { const x = f.x + (f.tx - f.x) * k; for (let i = 0; i < 50; i += 3) { const h = f.size * Math.sin(Math.PI * i / 50) * Math.min(1, (1 - k) * 3); rect(x - 50 + i, f.y - h, 3, h, f.color); rect(x - 50 + i, f.y - h, 3, 3, '#e6fbff'); } },
    quake: (f, k) => { const front = f.x + (f.tx - f.x) * k; for (let x = f.x; x < front; x += 11) { const age = (front - x) / 60; if (age < 1) { const h = 22 * Math.sin(Math.PI * age); rect(x, f.y - h, 7, h, f.color); rect(x, f.y - h, 7, 2, '#fff0d0'); } } },
    hex: (f, k) => { ctx.globalAlpha = Math.min(0.9, (1 - k) * 2.5); const n = 24 * Math.min(1, k * 4); for (let i = 0; i < 6; i++) line(f.x + Math.cos(i * 1.047) * n, f.y + Math.sin(i * 1.047) * n, f.x + Math.cos((i + 1) * 1.047) * n, f.y + Math.sin((i + 1) * 1.047) * n, f.color, 2); },
    vine: (f, k) => { const h = f.size * Math.min(1, k * 2.5); ctx.globalAlpha = Math.min(1, (1 - k) * 3); for (let j = 0; j < h; j += 3) { const x = f.x + Math.sin(j / 6 + f.x) * 4; rect(x, f.y - j, 4, 4, f.color); if (j % 12 === 6) rect(x + 4, f.y - j, 3, 2, f.alt); } },
    gate: (f, k) => { const h = 72 * Math.min(1, k * 3); ctx.globalAlpha = Math.min(0.85, (1 - k) * 2.5); for (const dx of [-66, 58]) { rect(f.x + dx, f.y - h, 8, h, f.color); rect(f.x + dx + 2, f.y - h, 2, h, '#fff'); } for (let t = 3.14; t < 6.28; t += 0.05) rect(f.x + Math.cos(t) * 66, f.y - h + Math.sin(t) * 18, 5, 5, f.color); },
    pillar: (f, k) => { const w = f.size * Math.sin(Math.PI * k) * 2; ctx.globalAlpha = 0.6; rect(f.x - w / 2, 0, w, f.y, f.color); ctx.globalAlpha = 0.9; rect(f.x - w / 6, 0, w / 3, f.y, '#fff'); },
    note: (f, k) => { const x = f.x + Math.sin(k * 8) * 4, y = f.y - k * 30; ctx.globalAlpha = 1 - k; rect(x, y, 3, 3, f.color); rect(x + 2, y - 7, 1, 8, f.color); rect(x + 3, y - 7, 3, 2, f.color); },
    fist: (f, k) => { const x = f.x - 60 * (1 - Math.min(1, k * 3)); if (k > 0.6) ctx.globalAlpha = (1 - k) * 2.5; rect(x - 16, f.y - 12, 22, 24, f.color); for (let i = 0; i < 4; i++) rect(x + 6, f.y - 12 + i * 6, 6, 5, '#ffe2b8'); rect(x - 34, f.y - 6, 18, 12, '#d99a70'); },
    cloud: (f, k) => { ctx.globalAlpha = 0.75 * (1 - k); disc(f.x + k * 6, f.y - k * 12, f.size * (0.5 + k), f.color); },
    text: (f, k) => {
      const y = Math.round(f.y - k * 14), x = Math.round(f.x);
      ctx.textAlign = 'center';
      const put = (text, size, color, dy) => { ctx.font = `700 ${size}px Silkscreen, monospace`; ctx.fillStyle = '#0b0816'; ctx.fillText(text, x + 1, y + dy + 1); ctx.fillStyle = color; ctx.fillText(text, x, y + dy); };
      put(f.text, f.big ? 11 : 8, f.color, 0);
      if (f.tag) put(f.tag, 8, f.tagColor, f.big ? -10 : -8);
    }
  };

  function draw() {
    if (!st || !ctx) return;
    ctx.save();
    ctx.drawImage(background(st.theme), 0, 0);
    if (st.shake > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-2, 2)));
    if (st.cast) { ctx.globalAlpha = 0.55; rect(-4, -4, W + 8, H + 8, '#05030c'); ctx.globalAlpha = 1; }
    st.enemies.forEach(drawUnit);
    st.allies.forEach(drawUnit);
    if (st.save.pet) {
      const last = st.allies[st.allies.length - 1];
      const sp = RS.sprites.pet(st.save.pet, Math.floor(st.time * 3) % 2);
      ctx.drawImage(sp, Math.max(1, Math.round(last.x - 38)), Math.round(GROUND - 52 + Math.sin(st.time * 3) * 3), sp.width * 1.5, sp.height * 1.5);
    }
    const boss = st.enemies.find(e => e.boss && e.hp > 0);
    if (boss) {
      const w = Math.min(190, W * 0.5), x = W - w - 10;
      ctx.font = '700 8px Silkscreen, monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(boss.name, x + w, 44);
      rect(x - 2, 48, w + 4, 9, '#0b0816'); rect(x, 50, w * boss.hp / boss.maxHp, 5, '#ff3d6e');
      gem(x - 8, 51, boss.element);
    }
    for (const f of st.fx) {
      if (f.age < 0) continue;            // waiting on its delay
      SHAPES[f.type](f, Math.min(1, f.age / f.life));
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  return { setCanvas, start, step, draw, requestUlt, refreshStats, setHooks: h => { hooks = h; }, get state() { return st; } };
})();
