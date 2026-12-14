/* Optional custom hero art: assets/heroes/<file>.png replaces the code-drawn sprite.
   A missing or unreadable file simply keeps the built-in sprite. */
window.RS = window.RS || {};
RS.art = (() => {
  const WHITE = 240;          // a background pixel has R, G and B all above this
  const MAX_SIDE = 1024, MAX_HEIGHT = 256;
  const loaded = new Map();
  let notify = () => {}, pending = null;

  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* Flood fill from the four corners, so white areas enclosed by the character survive. */
  function removeBackground(g, w, h) {
    const image = g.getImageData(0, 0, w, h), px = image.data;
    const seen = new Uint8Array(w * h), stack = [];
    const visit = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x]) return;
      seen[y * w + x] = 1;
      const i = (y * w + x) * 4;
      const clear = px[i + 3] === 0;
      if (!clear && !(px[i] > WHITE && px[i + 1] > WHITE && px[i + 2] > WHITE)) return;
      px[i + 3] = 0;
      stack.push(x, y);
    };
    visit(0, 0); visit(w - 1, 0); visit(0, h - 1); visit(w - 1, h - 1);
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1);
    }
    g.putImageData(image, 0, 0);
    return px;
  }

  /* Remove the background, crop the empty margin and limit the size. */
  function process(img) {
    const fit = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * fit)), h = Math.max(1, Math.round(img.naturalHeight * fit));
    const full = canvasOf(w, h), g = full.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const px = removeBackground(g, w, h);
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] < 8) continue;
      if (x < left) left = x; if (x > right) right = x;
      if (y < top) top = y; if (y > bottom) bottom = y;
    }
    if (right < 0) return null;                       // nothing left: keep the built-in sprite
    const cw = right - left + 1, ch = bottom - top + 1, scale = Math.min(1, MAX_HEIGHT / ch);
    const out = canvasOf(Math.max(1, Math.round(cw * scale)), Math.max(1, Math.round(ch * scale)));
    out.getContext('2d').drawImage(full, left, top, cw, ch, 0, 0, out.width, out.height);
    out.custom = true;
    return out;
  }

  function load(id, src) {
    const img = new Image();
    img.onload = () => {
      try {
        const sprite = process(img);
        if (sprite) { loaded.set(id, sprite); clearTimeout(pending); pending = setTimeout(notify, 50); }
      } catch (e) {
        // Pages opened from file:// may not read image pixels. Use a local server or the APK.
        console.warn(`Custom art for ${id} could not be processed:`, e.message);
      }
    };
    img.src = src;                                    // no onerror needed: the fallback stays in place
  }

  /* The single-file build sets RS.embeddedArt; otherwise files are loaded from assets/. */
  function loadAll() {
    for (const [id, hero] of Object.entries(RS.data.HEROES)) {
      if (!RS.embeddedArt) load(id, `assets/heroes/${hero.file}.png`);
      else if (RS.embeddedArt[hero.file]) load(id, RS.embeddedArt[hero.file]);
    }
  }

  return { get: id => loaded.get(id), loadAll, onChange: fn => { notify = fn; } };
})();
