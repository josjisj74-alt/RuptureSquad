# Rupture Squad

Offline 2D pixel-art idle squad battler. Plain HTML, CSS and JavaScript, landscape, no online server.

## Play in a browser
Open `dist/rupture-squad.html`, or `www/index.html`. No install needed.

## Build the APK on GitHub (no Android Studio)
1. Create a repository and push the **contents** of this folder, so that `.github/` sits at the top level:
   ```bash
   git init && git add . && git commit -m "Rupture Squad"
   git branch -M main
   git remote add origin https://github.com/YOUR_NAME/rupture-squad.git
   git push -u origin main
   ```
   If you upload through the website instead, check that `.github/workflows/build-apk.yml` arrived; hidden folders are easy to miss.
2. Open the **Actions** tab. "Build Android APK" runs on every push, or choose **Run workflow**.
3. When it is green, open the run and download **rupture-squad-debug-apk** under Artifacts. Unzip it and install `app-debug.apk` (allow installs from unknown sources).

**Before installing a newer build, export your save.** Each GitHub run signs with a new debug key, so Android asks you to uninstall the old app first, which erases saves.
To avoid this, make one key and store it as a repository secret named `DEBUG_KEYSTORE_BASE64`:
```bash
keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
base64 -w0 debug.keystore     # copy the output into the secret
```

## Build the Android APK (Capacitor 9)
You need Node.js 24 or newer and Android Studio with its Android SDK. The app runs on Android 8.0 (API 26) and up.

```bash
npm install
npm run android:add      # creates android/ and locks landscape (run once)
npm run android:open     # opens Android Studio
```

In Android Studio wait for Gradle to finish, then choose **Build > Build App Bundle(s) / APK(s) > Build APK(s)**.
The debug APK is at `android/app/build/outputs/apk/debug/app-debug.apk`.

After editing anything in `www/`, run `npm run android:sync` and build again.
Change `appId` in `capacitor.config.json` before `android:add` if you plan to publish.

### Cordova instead
Create a Cordova project, replace its `www/` and `config.xml` with these, then
`cordova platform add android && cordova build android`.
Export uses Capacitor plugins, so under Cordova use **Settings > Show save text** to back up.

## Files
| File | Contents |
|---|---|
| `www/js/data.js` | Heroes, elements, roles, gacha rates, pets, gear, enemies, stages, difficulty, prices. Tune balance here |
| `www/js/game.js` | Save format, stats, rewards, gacha, gear, pets, idle earnings |
| `www/js/battle.js` | Combat simulation and canvas rendering |
| `www/js/sprites.js` | Procedural pixel art |
| `www/js/art.js` | Custom PNG loading and background removal |
| `www/js/ultfx.js` | The 24 ultimate animations |
| `www/js/storage.js` | Local accounts, export and import |
| `www/js/ui.js` | Menus, HUD, popups |
| `www/js/main.js` | Boot, sign-in, game loop |
| `tools/` | Single-file build, landscape patch |

Run `npm run build:single` to regenerate the one-file version.

## How it plays
- 24 original heroes: 4 Secret, 8 Mythic, 8 Legendary, 4 Epic. A Tank always takes the front slot.
- Fire beats Nature beats Water beats Fire (+30%, or -20% the other way). Light and Dark deal +35% to each other.
- Summon: Secret 0.01% (guaranteed at 1,000), Mythic 0.10% (guaranteed at 200), Legendary 4.89%, Epic 95%.
- Story pays 1,500 gems per clear, or 3,000 on stage 1-10 and on Hard and Nightmare. Repeat clears pay too.
- Farm: endless waves, 500 gems each, while the game is open on screen.
- AUTO on: ultimates fire by themselves and you advance after each win. AUTO off: tap a glowing hero card.
- Developer panel: open Settings and tap the "Settings" header 5 times.
- Saves from version 1 load: old heroes keep level and stars, and old gear converts to the new rarities.

## Your own hero art
Put PNG files in `www/assets/heroes/`, named after the hero ID in lowercase:

`orin.png`, `lumen.png`, `solenne.png`, `nyx.png`, `kael.png`, `morrow.png`, `sable.png`, `vael.png`, `ember.png`, `thorne.png`, `ignis.png`, `sol.png`, `rin.png`, `vex.png`, `cinder.png`, `aria.png`, `nerin.png`, `bram.png`, `sylva.png`, `halden.png`, `mina.png`, `pip.png`, `toma.png`, `moll.png`

- A white or near-white background (R, G and B above 240) is made transparent, starting from the four corners.
  White inside an outline stays. White that touches the background with no outline is removed too.
  Already transparent PNGs work as they are.
- Draw the character facing right. Empty margins are cropped. Heroes are small on screen, so bold shapes read best.
- Missing files fall back to the built-in sprite.
- To test on a computer, run `npm start`, or `npm run build:single` and open the file in `dist/`.
  Opening `www/index.html` directly cannot process images, because browsers block reading them from `file://`.
- Names and file names can be changed in the `CUSTOM` table in `www/js/data.js`.
- Use art you made or have permission to use, especially in a public repository or a shared APK.

## Limits
Accounts live in the device's localStorage. Passwords are stored as salted hashes to keep profiles apart,
but this is not strong security, and uninstalling the app erases saves. Export a backup first.
A save file can be edited by hand and the developer panel is open to anyone who finds it, so there is no cheat protection.

Fonts: VT323 and Silkscreen (SIL Open Font License, see `licenses/`).
