/* Inlines www/ into one offline HTML file: dist/rupture-squad.html */
const fs = require('fs'), path = require('path');
const www = path.join(__dirname, '..', 'www');
const read = p => fs.readFileSync(path.join(www, p), 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="(.+?)">/g, (_, p) => `<style>\n${read(p)}\n</style>`)
  .replace(/<script src="(.+?)"><\/script>/g, (_, p) => `<script>\n${read(p)}\n</script>`);
// Custom hero art is embedded as data URIs, so the one-file build can process it too.
const artDir = path.join(www, 'assets', 'heroes');
const art = {};
for (const f of fs.existsSync(artDir) ? fs.readdirSync(artDir) : []) {
  if (f.endsWith('.png')) art[f.slice(0, -4)] = 'data:image/png;base64,' + fs.readFileSync(path.join(artDir, f)).toString('base64');
}
const page = html.replace('<script>', () => `<script>window.RS = window.RS || {}; RS.embeddedArt = ${JSON.stringify(art)};</script>\n<script>`);
const out = path.join(__dirname, '..', 'dist');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'rupture-squad.html'), page);
console.log('dist/rupture-squad.html', Math.round(page.length / 1024) + ' KB,', Object.keys(art).length, 'custom images');
