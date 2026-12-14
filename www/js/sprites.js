/* Procedural pixel art. Every sprite is drawn cell by cell on a tiny canvas,
   outlined, cached, then scaled up with smoothing off. No image files. */
window.RS = window.RS || {};
RS.sprites = (() => {
  const cache = new Map();
  const OUTLINE = '#120d1f';

  function make(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const r = (x, y, rw, rh, color) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); };
    paint(r);
    outline(c);
    return c;
  }
  function outline(c) {
    const g = c.getContext('2d'), { width: w, height: h } = c;
    const px = g.getImageData(0, 0, w, h).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 0;
    g.fillStyle = OUTLINE;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
    }
  }
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16);
    const c = v => Math.max(0, Math.min(255, Math.round(v * f)));
    return `rgb(${c(n >> 16)},${c(n >> 8 & 255)},${c(n & 255)})`;
  };

  /* Heroes: 28x26 canvas, facing right. frame 0/1 = idle, 2 = attack */
  function paintHero(r, look, frame) {
    const { skin, hair, style, coat, trim, weapon, wings } = look;
    const b = frame === 1 ? 1 : 0, lean = frame === 2 ? 2 : 0;
    if (wings) { r(1 + lean, 9 + b, 8, 2, wings); r(2 + lean, 11 + b, 7, 2, wings); r(4 + lean, 13 + b, 5, 2, wings); r(0 + lean, 7 + b, 4, 2, wings); }
    // legs and boots
    r(9, 20, 3, 4, shade(coat, 0.6)); r(14, 20, 3, 4, shade(coat, 0.6));
    r(8, 23, 4, 2, '#2c2438'); r(14 + lean, 23, 4, 2, '#2c2438');
    // back arm, torso, belt
    r(7 + lean, 14 + b, 2, 5, shade(coat, 0.7));
    r(9 + lean, 13 + b, 8, 7 - b, coat);
    r(9 + lean, 13 + b, 2, 7 - b, shade(coat, 0.75));
    r(13 + lean, 13 + b, 1, 5, trim); r(9 + lean, 18, 8, 1, trim);
    // head
    r(8 + lean, 5 + b, 10, 8, skin);
    r(8 + lean, 11 + b, 2, 2, shade(skin, 0.8));
    r(13 + lean, 8 + b, 1, 2, OUTLINE); r(16 + lean, 8 + b, 1, 2, OUTLINE);
    r(15 + lean, 11 + b, 2, 1, shade(skin, 0.65));
    const x = 8 + lean, y = 5 + b;
    if (style === 'spiky') { r(x, y - 1, 10, 3, hair); r(x - 1, y, 3, 6, hair); r(x + 1, y - 3, 2, 2, hair); r(x + 4, y - 4, 2, 3, hair); r(x + 7, y - 3, 2, 2, hair); r(x + 8, y + 2, 2, 1, hair); }
    if (style === 'long')  { r(x, y - 1, 10, 3, hair); r(x - 2, y, 4, 11, hair); r(x + 9, y + 1, 1, 4, hair); r(x + 2, y - 2, 6, 1, hair); }
    if (style === 'twin')  { r(x, y - 1, 10, 3, hair); r(x - 1, y, 2, 4, hair); r(x - 4, y + 2, 3, 8, hair); r(x + 10, y + 2, 2, 7, hair); r(x - 1, y + 1, 1, 2, trim); }
    if (style === 'short') { r(x, y - 1, 10, 3, hair); r(x - 1, y, 2, 5, hair); }
    if (style === 'bald')  { r(x + 1, y - 1, 8, 1, skin); r(x, y + 1, 10, 1, trim); r(x - 2, y + 2, 2, 1, trim); }
    if (style === 'cap')   { r(x, y - 2, 10, 4, coat); r(x + 7, y + 1, 5, 1, shade(coat, 0.7)); r(x - 1, y + 1, 3, 4, hair); }
    if (style === 'hat')   { r(x - 3, y + 1, 16, 2, coat); r(x, y - 2, 10, 3, coat); r(x + 2, y - 4, 5, 2, coat); r(x, y, 10, 1, trim); r(x - 1, y + 3, 2, 5, hair); }
    if (style === 'ponytail') { r(x, y - 1, 10, 3, hair); r(x - 1, y, 2, 5, hair); r(x - 4, y + 1, 4, 2, trim); r(x - 5, y + 3, 3, 8, hair); }
    if (style === 'bun')    { r(x, y - 1, 10, 3, hair); r(x - 1, y, 2, 6, hair); r(x + 1, y - 4, 5, 3, hair); r(x, y - 3, 8, 1, trim); }
    if (style === 'hood')   { r(x - 2, y - 2, 12, 3, coat); r(x - 2, y, 3, 10, coat); r(x + 9, y + 1, 1, 5, coat); r(x + 1, y + 1, 7, 1, hair); }
    if (style === 'mohawk') { r(x + 2, y - 4, 6, 4, hair); r(x + 1, y - 2, 8, 2, hair); r(x + 3, y - 5, 3, 1, hair); }
    if (style === 'crown')  { r(x, y - 1, 10, 3, hair); r(x - 2, y, 3, 9, hair); r(x + 1, y - 3, 8, 2, trim); r(x + 1, y - 5, 1, 2, trim); r(x + 4, y - 5, 2, 2, trim); r(x + 8, y - 5, 1, 2, trim); }
    if (style === 'goggles'){ r(x, y - 2, 10, 4, hair); r(x - 1, y, 2, 5, hair); r(x, y + 1, 10, 1, '#4a2e18'); r(x + 4, y, 3, 3, trim); r(x + 8, y, 2, 3, trim); }
    if (style === 'helm')   { r(x, y - 2, 10, 4, hair); r(x - 1, y, 3, 8, hair); r(x + 3, y - 4, 4, 2, trim); r(x + 4, y - 5, 2, 1, trim); r(x + 2, y + 2, 8, 1, shade(hair, 0.6)); }
    // front arm and weapon
    const hx = frame === 2 ? 21 : 17, hy = (frame === 2 ? 14 : 16) + b;
    r(14 + lean, 14 + b, frame === 2 ? hx - 14 - lean : 3, 3, coat);
    r(hx, hy, 2, 2, skin);
    if (weapon === 'katana' || weapon === 'sword') {
      const blade = weapon === 'sword' ? trim : '#e8eef8', t = weapon === 'sword' ? 2 : 1;
      if (frame === 2) { r(hx + 2, hy, 5, t, blade); r(hx + 1, hy - 1, 1, 4, '#c9a24a'); }
      else for (let i = 0; i < 8; i++) r(hx + 1 + (i >> 1), hy - 1 - i, t, 2, blade);
    }
    if (weapon === 'staff')   { r(hx + 2, hy - 8, 1, 14, '#8a5a32'); r(hx + 1, hy - 11, 3, 3, trim); }
    if (weapon === 'gun')     { r(hx + 1, hy - 1, 6, 2, '#59607a'); r(hx + 1, hy + 1, 2, 2, '#3a3f55'); if (frame === 2) r(hx + 7, hy - 2, 1, 4, '#ffe34d'); }
    if (weapon === 'fan')     { r(hx + 1, hy - 4, 4, 2, trim); r(hx + 1, hy - 2, 3, 2, shade(coat, 1.4)); r(hx + 1, hy, 2, 2, trim); }
    if (weapon === 'balloon') { r(hx + 2, hy - 6, 1, 6, '#e6e6f0'); r(hx + 1, hy - 12, 4, 6, '#ff4d5e'); r(hx, hy - 11, 6, 4, '#ff4d5e'); r(hx + 1, hy - 11, 1, 2, '#ffc2c8'); }
    if (weapon === 'shield')  { r(hx, hy - 5, 5, 10, trim); r(hx + 1, hy - 4, 3, 8, shade(coat, 1.2)); r(hx + 2, hy - 2, 1, 4, '#ffd84d'); }
    if (weapon === 'lantern') { r(hx + 2, hy - 6, 1, 6, '#8a5a32'); r(hx + 1, hy - 1 - 5, 5, 1, trim); r(hx + 1, hy - 5, 5, 6, '#ff9a3a'); r(hx + 2, hy - 4, 3, 4, '#fff0a0'); r(hx + 2, hy + 1, 3, 1, trim); }
    if (weapon === 'spear')   { r(hx + 2, hy - 9, 1, 16, trim); r(hx + 1, hy - 12, 3, 3, '#ffffff'); r(hx + 2, hy - 14, 1, 2, '#ffffff'); }
    if (weapon === 'scythe')  { r(hx + 2, hy - 10, 1, 16, '#6a5040'); r(hx - 3, hy - 11, 6, 2, trim); r(hx - 5, hy - 9, 3, 2, trim); }
    if (weapon === 'claws')   { for (let i = 0; i < 3; i++) r(hx + 2, hy - 2 + i * 2, frame === 2 ? 5 : 3, 1, trim); }
    if (weapon === 'orb')     { r(hx + 2, hy - 6, 4, 4, trim); r(hx + 3, hy - 7, 2, 6, trim); r(hx + 3, hy - 5, 1, 1, '#fff'); }
    if (weapon === 'glaive')  { r(hx + 2, hy - 8, 1, 14, '#8a5a32'); r(hx + 1, hy - 12, 2, 4, '#e8eef8'); r(hx + 3, hy - 11, 1, 3, '#e8eef8'); r(hx + 1, hy + 6, 3, 2, trim); }
    if (weapon === 'cannon')  { r(hx - 1, hy - 3, 9, 5, '#59607a'); r(hx + 6, hy - 4, 2, 7, trim); r(hx, hy + 2, 3, 2, '#3a3f55'); }
    if (weapon === 'hammer')  { r(hx + 2, hy - 7, 1, 10, '#8a5a32'); r(hx - 1, hy - 11, 7, 4, '#9aa4b8'); r(hx - 1, hy - 11, 1, 4, trim); r(hx + 5, hy - 11, 1, 4, trim); }
    if (weapon === 'trident') { r(hx + 2, hy - 8, 1, 15, trim); r(hx, hy - 9, 5, 1, trim); r(hx, hy - 12, 1, 3, trim); r(hx + 2, hy - 13, 1, 4, trim); r(hx + 4, hy - 12, 1, 3, trim); }
    if (weapon === 'book')    { r(hx + 1, hy - 3, 6, 5, shade(coat, 1.5)); r(hx + 2, hy - 2, 4, 3, '#f4f0d8'); r(hx + 4, hy - 2, 1, 3, '#8a5a32'); r(hx + 3, hy - 5, 2, 1, trim); }
    if (weapon === 'mace')    { r(hx + 2, hy - 5, 1, 9, '#8a5a32'); r(hx, hy - 10, 5, 5, trim); r(hx + 2, hy - 11, 1, 7, trim); r(hx - 1, hy - 8, 7, 1, trim); }
    if (weapon === 'flask')   { r(hx + 2, hy - 5, 2, 2, '#e6e6f0'); r(hx + 1, hy - 3, 4, 4, trim); r(hx + 2, hy - 2, 1, 1, '#fff'); }
    if (weapon === 'fist')    { r(hx, hy - 1, 4, 4, trim); r(hx + 1, hy, 2, 2, shade(trim, 0.8)); }
  }

  /* Enemies face left. */
  const ENEMY = {
    slime: [20, 16, (r, c, d, f) => { const s = f % 2; r(3, 6 + s, 14, 9 - s, c); r(5, 4 + s, 10, 2, c); r(2, 10, 16, 4, c); r(2, 13, 16, 2, d); r(5, 6 + s, 3, 2, shade(c, 1.5)); r(6, 9 + s, 2, 3, OUTLINE); r(11, 9 + s, 2, 3, OUTLINE); }],
    imp: [22, 22, (r, c, d, f) => { const b = f % 2; r(6, 5 + b, 10, 8, c); r(5, 2 + b, 2, 4, d); r(15, 2 + b, 2, 4, d); r(8, 8 + b, 2, 2, '#ffe34d'); r(12, 8 + b, 2, 2, '#ffe34d'); r(8, 11 + b, 6, 1, OUTLINE); r(8, 13, 7, 5, d); r(16, 10 + b * 2, 4, 3, d); r(8, 18, 2, 3, c); r(13, 18, 2, 3, c); r(f === 2 ? 1 : 4, 13 + b, f === 2 ? 7 : 4, 2, c); }],
    drone: [22, 20, (r, c, d, f) => { const b = f % 2; r(5, 6 + b, 12, 8, c); r(7, 4 + b, 8, 2, d); r(6, 9 + b, 6, 3, OUTLINE); r(f === 2 ? 6 : 8, 10 + b, 2, 1, '#ff4d5e'); r(1, 5 + b * 2, 4, 2, d); r(17, 5 + b * 2, 4, 2, d); r(8, 14 + b, 2, 3, d); r(13, 14 + b, 2, 3, d); r(10, 1 + b, 2, 3, '#ff4d5e'); }],
    golem: [28, 26, (r, c, d, f) => { const b = f % 2, a = f === 2 ? -3 : 0; r(8, 6 + b, 14, 13, c); r(10, 2 + b, 10, 6, c); r(11, 4 + b, 3, 2, '#ffe34d'); r(16, 4 + b, 3, 2, '#ffe34d'); r(3 + a, 9 + b, 5, 11, d); r(21, 9 + b, 5, 11, d); r(2 + a, 18 + b, 7, 5, c); r(9, 19, 4, 6, d); r(17, 19, 4, 6, d); r(12, 10 + b, 2, 6, d); r(14, 12 + b, 4, 2, d); }],
    wraith: [22, 24, (r, c, d, f) => { const b = f % 2; r(6, 3 + b, 10, 4, c); r(4, 7 + b, 14, 9, c); r(5, 16 + b, 3, 4, c); r(10, 16 + b, 3, 6, c); r(15, 16 + b, 2, 3, c); r(6, 7 + b, 9, 6, d); r(7, 9 + b, 2, 2, '#8ff7ff'); r(11, 9 + b, 2, 2, '#8ff7ff'); r(f === 2 ? 0 : 2, 13 + b, 3, 2, c); }],
    tyrant: [44, 40, (r, c, d, f) => { const b = f % 2, a = f === 2 ? -5 : 0;
      r(2, 12 + b, 9, 4, d); r(33, 12 + b, 9, 4, d); r(0, 6 + b, 4, 9, d); r(40, 6 + b, 4, 9, d);
      r(12, 14 + b, 20, 18, c); r(14, 6 + b, 16, 10, c); r(10, 1 + b, 4, 8, '#e8e0f0'); r(30, 1 + b, 4, 8, '#e8e0f0'); r(13, 6 + b, 3, 4, '#e8e0f0'); r(28, 6 + b, 3, 4, '#e8e0f0');
      r(17, 10 + b, 4, 2, '#ffe34d'); r(23, 10 + b, 4, 2, '#ffe34d'); r(18, 13 + b, 8, 2, OUTLINE); r(19, 13 + b, 1, 2, '#fff'); r(24, 13 + b, 1, 2, '#fff');
      r(19, 19 + b, 6, 6, '#ffe34d'); r(21, 21 + b, 2, 2, '#fff'); r(12, 26 + b, 20, 3, d);
      r(7 + a, 17 + b, 6, 13, d); r(31, 17 + b, 6, 13, d); r(5 + a, 28 + b, 9, 7, c); r(30, 28 + b, 9, 7, c); r(14, 32, 6, 7, d); r(24, 32, 6, 7, d); }]
  };

  function paintPet(r, p, f) {
    const b = f % 2, c = p.body, a = p.accent;
    if (p.kind === 'blob') { r(2, 4 + b, 10, 7 - b, c); r(4, 2 + b, 6, 2, c); r(5, 6 + b, 1, 2, OUTLINE); r(9, 6 + b, 1, 2, OUTLINE); r(3, 4 + b, 2, 1, a); r(6, 9, 3, 1, a); }
    if (p.kind === 'cat')  { r(3, 4 + b, 9, 6, c); r(3, 1 + b, 2, 3, c); r(10, 1 + b, 2, 3, c); r(6, 6 + b, 1, 2, a); r(10, 6 + b, 1, 2, a); r(0, 5 - b, 2, 5, c); r(4, 10 + b, 2, 2, c); r(9, 10 + b, 2, 2, c); }
    if (p.kind === 'bird') { r(4, 3 + b, 7, 7, c); r(1, 3 + b * 3, 3, 3, a); r(11, 3 + b * 3, 3, 3, a); r(8, 5 + b, 1, 2, OUTLINE); r(11, 7 + b, 2, 1, '#ffb02e'); r(5, 1 + b, 2, 2, a); r(3, 9 + b, 2, 2, a); }
  }

  function get(key, w, h, paint) {
    if (!cache.has(key)) cache.set(key, make(w, h, paint));
    return cache.get(key);
  }
  const hero = (id, frame = 0) => RS.art?.get(id) || get(`h:${id}:${frame}`, 30, 28, r => paintHero((x, y, w, h, c) => r(x, y + 2, w, h, c), RS.data.HEROES[id].look, frame));
  const pet = (id, frame = 0) => get(`p:${id}:${frame}`, 15, 14, r => paintPet(r, RS.data.PETS[id], frame));
  function enemy(kind, frame = 0, color, dark) {
    const [w, h, paint] = ENEMY[kind];
    const d = RS.data.ENEMIES[kind] || {};
    const c = color || d.color, k = dark || d.dark;
    return get(`e:${kind}:${frame}:${c}`, w, h, r => paint(r, c, k, frame));
  }

  const ICONS = {
    gold: r => { r(3, 1, 6, 10, '#ffc93c'); r(1, 3, 10, 6, '#ffc93c'); r(5, 3, 2, 6, '#a86a00'); r(3, 2, 2, 1, '#fff2b0'); },
    gem: r => { r(3, 2, 6, 2, '#8ff0ff'); r(1, 4, 10, 2, '#38c6f4'); r(3, 6, 6, 2, '#2793d8'); r(5, 8, 2, 2, '#1c66b0'); r(3, 3, 2, 1, '#fff'); },
    weapon: r => { for (let i = 0; i < 7; i++) r(8 - i, 1 + i, 2, 2, '#e8eef8'); r(1, 7, 4, 2, '#c9a24a'); r(3, 8, 2, 3, '#8a5a32'); },
    armor: r => { r(2, 2, 8, 8, '#7f93b8'); r(1, 2, 2, 4, '#aab9d6'); r(9, 2, 2, 4, '#aab9d6'); r(5, 2, 2, 3, '#2c2438'); r(4, 7, 4, 1, '#ffd84d'); },
    charm: r => { r(5, 1, 2, 3, '#c9a24a'); r(3, 4, 6, 6, '#d36bff'); r(4, 5, 2, 2, '#f3d1ff'); }
  };
  const icon = name => get(`i:${name}`, 12, 12, ICONS[name]);

  /* <canvas> element copy of a sprite, for use in menus */
  function el(src, scale = 3, cls = '') {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    // Custom art has any size, so fit it into roughly the box a built-in hero would use.
    const k = src.custom ? Math.min(26 * scale / src.height, 30 * scale / src.width) : scale;
    c.style.width = `${Math.round(src.width * k)}px`;
    c.className = `${src.custom ? 'art' : 'px'} ${cls}`;
    return c;
  }

  return { hero, enemy, pet, icon, el, shade };
})();
