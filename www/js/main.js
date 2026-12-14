/* Boot, sign-in, game loop and the glue between battle, rules and UI. */
window.RS = window.RS || {};
RS.app = (() => {
  const $ = s => document.querySelector(s);
  const app = { user: null, save: null };
  let last = 0, acc = 0, sinceSave = 0, sinceHud = 0, holdPower = 0;

  app.persist = () => {
    if (!app.user) return;
    app.save.lastSeen = Date.now();
    if (!RS.storage.persist(app.user, app.save)) RS.ui.toast('Could not save. Export a backup from Settings.');
  };

  /* ---------- battle flow ---------- */
  const mode = () => RS.battle.state?.mode;
  let wakeLock = null;
  async function keepAwake(on) {        // stops the screen sleeping while farming, where supported
    try {
      if (on && !wakeLock) { wakeLock = await navigator.wakeLock?.request('screen'); wakeLock?.addEventListener('release', () => { wakeLock = null; }); }
      else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch { wakeLock = null; }
  }
  /* The background battle: endless farm if it is switched on, otherwise the chosen story stage. */
  function startIdle() {
    const s = app.save;
    RS.ui.hideBanner();
    if (s.farming) RS.battle.start(s, { mode: 'endless' });
    else RS.battle.start(s, { mode: 'story', ...s.stage });
    keepAwake(s.farming);
    RS.ui.refreshSquad();
  }
  app.restartIdle = () => { if (mode() !== 'raid') startIdle(); };
  app.pickStage = (diff, index) => {
    if (mode() === 'raid') return RS.ui.toast('Finish or leave the raid first.');
    app.save.stage = { diff, index }; app.save.farming = false; holdPower = 0; app.persist(); startIdle();
  };
  app.startFarm = () => {
    if (mode() === 'raid') return RS.ui.toast('Finish or leave the raid first.');
    app.save.farming = true; app.persist(); startIdle();
  };
  app.stopFarm = () => { app.save.farming = false; app.persist(); app.restartIdle(); };
  app.startRaid = (tier = 'normal') => {
    const s = app.save;
    RS.game.refreshRaid(s);
    if (s.raid.tickets < 1 || mode() === 'raid') return;
    s.raid.tickets--; app.persist();
    RS.ui.hideBanner();
    RS.battle.start(s, { mode: 'raid', tier, level: s.raid.levels[tier] });
    $('#stageLabel').textContent = `RAID ${RS.data.RAIDS[tier].name} · Lv ${s.raid.levels[tier]}`;
    RS.ui.refreshSquad();
  };
  app.startTower = () => {
    if (mode() === 'raid') return RS.ui.toast('Finish or leave the raid first.');
    const s = app.save;
    if (s.tower >= RS.data.TOWER_FLOORS) return;
    RS.ui.hideBanner();
    RS.battle.start(s, { mode: 'tower', floor: s.tower + 1 });
    $('#stageLabel').textContent = `TOWER · Floor ${s.tower + 1}`;
    RS.ui.refreshSquad();
  };
  app.redeem = code => {
    try { const r = RS.game.redeemCode(app.save, code); app.persist(); RS.ui.close(); RS.ui.refreshHud(); RS.ui.fx.jackpot(r); }
    catch (e) { RS.ui.toast(e.message); }
  };

  RS.battle.setHooks({
    onWave(n, total) {
      const b = app.save.stage;
      RS.audio.music('lobby');
      $('#stageLabel').textContent = total === Infinity ? `ENDLESS · Wave ${n}` : `1-${b.index + 1} ${RS.data.DIFFICULTIES[b.diff].name} · Wave ${n}/${total}`;
    },
    onBoss() { RS.audio.music('boss'); RS.ui.fx.warning(); },
    onSfx: name => RS.audio.sfx(name),
    onWaveClear(n) {
      const res = RS.game.endlessWave(app.save, n);
      RS.ui.toast(`Wave ${n} cleared · +${res.gems} gems${res.egg ? ' · Pet Egg!' : ''}`);
      app.persist(); RS.ui.refreshHud();
    },
    onUlt: (name, color, hero) => RS.ui.ultPopup(name, color, hero),
    onEnd(r) {
      const s = app.save, G = RS.game;
      RS.audio.sfx(r.win ? 'win' : 'lose');
      if (r.mode === 'raid') {
        const res = G.finishRaid(s, r.tier, r.damage);
        RS.ui.result(res.killed ? 'Victory' : 'Defeat', res);
      } else if (r.mode === 'tower') {
        const res = G.finishTower(s, r.floor, r.win);
        if (res) RS.ui.result(`Victory · Floor ${r.floor}`, res);
        else RS.ui.banner('DEFEAT', `Floor ${r.floor} holds. Grow stronger and try again.`, 'lose');
      } else if (r.mode === 'endless') {
        RS.ui.banner('DEFEAT', `Run over at wave ${r.wave}. Best ${s.endless.best}.`, 'lose');
      } else if (r.win) {
        const res = G.winStage(s, r.seconds);
        const extra = [res.speed > 1 ? `SPEED +${Math.round((res.speed - 1) * 100)}%` : null, `+${RS.ui.fmt(res.gold)} gold`, `+${RS.ui.fmt(res.gems)} gems`, res.gear ? `${res.gear.rarity} gear` : null, res.egg ? 'Pet Egg' : null].filter(Boolean).join(' · ');
        RS.ui.banner('VICTORY', res.unlocked ? `${res.unlocked} unlocked · ${extra}` : extra, 'win');
        const held = holdPower && G.totalPower(s) <= holdPower * 1.05;
        if (s.settings.auto && !held && s.stage.index < 9 && G.isUnlocked(s, s.stage.diff, s.stage.index + 1)) s.stage.index++;
      } else {
        const back = s.stage.index > 0;
        RS.ui.banner('DEFEAT', back ? 'Dropping back one stage to train. Upgrade heroes and gear.' : 'Level up heroes or summon new ones.', 'lose');
        holdPower = G.totalPower(s);
        if (back) s.stage.index--;
      }
      app.persist(); RS.ui.refreshHud();
    },
    onNext: () => startIdle()
  });

  /* ---------- loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (!app.user) return;
    acc += dt * app.save.settings.speed;
    for (; acc >= 1 / 60; acc -= 1 / 60) RS.battle.step(1 / 60, app.save.settings.auto);
    RS.battle.draw();
    if ((sinceHud += dt) > 0.1) { sinceHud = 0; RS.ui.refreshSquad(); }
    if ((sinceSave += dt) > 5) { sinceSave = 0; app.persist(); }
  }

  function resize() {
    const box = $('#arena').getBoundingClientRect();
    if (!box.width || !box.height) return;
    const res = Math.min(4, Math.max(1, Math.ceil(box.height * (window.devicePixelRatio || 1) / 180)));
    RS.battle.setCanvas($('#stage'), Math.round(Math.min(640, Math.max(320, 180 * box.width / box.height))), res);
  }

  /* ---------- accounts ---------- */
  function enter(account) {
    app.user = account.name;
    app.save = RS.game.sanitize(account.save);
    holdPower = 0;
    $('#auth').hidden = true; $('#game').hidden = false;
    $('#password').value = ''; $('#authError').textContent = '';
    const back = RS.game.welcomeBack(app.save);
    app.persist();
    resize(); startIdle(); RS.ui.refreshHud();
    RS.audio.apply(app.save.settings);
    if (back.minutes || back.daily) RS.ui.fx.offline(back);
  }
  app.logout = () => {
    app.persist(); RS.storage.logout(); app.user = app.save = null; app.dev = false; keepAwake(false);
    RS.ui.close(); RS.ui.hideBanner();
    $('#game').hidden = true; $('#auth').hidden = false;
    showAccounts();
  };
  function showAccounts() {
    const names = RS.storage.list();
    $('#accounts').replaceChildren(...names.map(n => RS.ui.h('button.chip', { type: 'button', onclick: () => { $('#username').value = n; $('#password').focus(); } }, n)));
  }
  function submit(register) {
    const name = $('#username').value.trim(), pass = $('#password').value;
    try { enter(register ? RS.storage.register(name, pass, RS.game.newSave()) : RS.storage.login(name, pass)); }
    catch (e) { $('#authError').textContent = e.message; }
  }

  app.importText = text => {
    let incoming;
    try { incoming = RS.storage.parseImport(text); }
    catch (e) { return RS.ui.toast(e.message); }
    const load = () => {
      app.persist(); app.user = null;           // stop autosave from overwriting the import
      RS.ui.close();
      enter(RS.storage.applyImport(incoming));
      RS.ui.toast(`Loaded save for ${incoming.name}.`);
    };
    if (RS.storage.exists(incoming.name)) RS.ui.ask(`Replace the save for “${incoming.name}” on this device?`, 'Replace', load);
    else load();
  };
  app.pickImportFile = () => $('#importFile').click();

  const drawTitleArt = () => $('#authArt').replaceChildren(...['bram', 'kael', 'rin', 'lumen', 'solenne', 'nyx'].map(id => RS.sprites.el(RS.sprites.hero(id), 3)));

  function boot() {
    document.addEventListener('pointerdown', e => { RS.audio.unlock(); if (e.target.closest('button')) RS.audio.sfx('click'); });
    document.addEventListener('visibilitychange', () => RS.audio.pause(document.hidden));
    $('#authForm').addEventListener('submit', e => { e.preventDefault(); submit(false); });
    $('#registerBtn').addEventListener('click', () => submit(true));
    $('#authImport').addEventListener('click', app.pickImportFile);
    $('#importFile').addEventListener('change', async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (file) app.importText(await file.text());
    });
    document.querySelectorAll('[data-panel]').forEach(b => b.addEventListener('click', () => RS.ui.open(b.dataset.panel)));
    $('#closeModal').addEventListener('click', RS.ui.close);
    $('#speed').addEventListener('click', () => { app.save.settings.speed = app.save.settings.speed === 1 ? 2 : 1; app.persist(); RS.ui.refreshHud(); });
    $('#auto').addEventListener('click', () => {
      app.save.settings.auto = !app.save.settings.auto; holdPower = 0; app.persist(); RS.ui.refreshHud();
      RS.ui.toast(app.save.settings.auto ? 'Auto on: ultimates fire and stages advance.' : 'Auto off: tap a hero to use an ultimate. The stage repeats.');
    });
    $('#leaveRaid').addEventListener('click', () => mode() === 'endless' ? app.stopFarm() : RS.ui.ask('Leave the raid? The ticket is used.', 'Leave', startIdle));
    $('#modalTitle').addEventListener('click', RS.ui.headerTap);
    $('#rotateSkip').addEventListener('click', () => document.body.classList.add('portrait-ok'));
    for (const [id, name] of [['gemIcon', 'gem'], ['goldIcon', 'gold']]) $(`#${id}`).replaceChildren(RS.ui.icon(name, 1.5));
    drawTitleArt();
    RS.art.onChange(() => { drawTitleArt(); if (app.user) RS.ui.artChanged(); });
    RS.art.loadAll();

    new ResizeObserver(resize).observe($('#arena'));
    document.addEventListener('visibilitychange', () => { if (document.hidden) app.persist(); else { last = performance.now(); if (app.user) { keepAwake(app.save.farming); const back = RS.game.welcomeBack(app.save); if (back.minutes) RS.ui.fx.offline(back); app.persist(); RS.ui.refreshHud(); } } });
    addEventListener('pagehide', app.persist);
    window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
      if (!$('#confirm').hidden) $('#confirm').hidden = true;
      else if (RS.ui.current) RS.ui.close();
      else { app.persist(); window.Capacitor.Plugins.App.exitApp(); }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') { $('#confirm').hidden = true; RS.ui.close(); } });

    showAccounts();
    const session = RS.storage.session();
    if (session) enter(session);
    requestAnimationFrame(frame);
  }
  app.boot = boot;
  return app;
})();
RS.app.boot();
