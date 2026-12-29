# Local Audio Folder (`public/audio/`)

Place `.wav` files directly inside these local subdirectories (Vite copies `public/audio/` into `dist/audio/`, which Capacitor packages into the Android APK via `webDir: 'dist'`). Two original generated pistol WAV effects are now included: `combat/pistol_gunfire_01.wav` and `combat/weapon_reload_01.wav`.

- `public/audio/player/` — movement, posture, jump, land (14 expected `.wav` files)
- `public/audio/footsteps/` — grass, dry sand, wet sand, mud, gravel (6 expected `.wav` files)
- `public/audio/water/` — calm river, strong current, small stream, water over stones (4 expected `.wav` files)
- `public/audio/combat/` — rifle single/burst, pistol, shotgun, reload, empty click, knife swing (7 expected `.wav` files)
- `public/audio/explosions/` — outdoor explosion (1 expected `.wav` file)
- `public/audio/vehicles/` — jeep, car, truck, motorcycle, bicycle (5 expected `.wav` files)
- `public/audio/environment/` — reserved for future ambient/music loops

**Do not place `.zip` archives here.** Mark an entry `status: 'present'` only after its corresponding WAV exists in the repository; update `docs/AUDIO_ASSET_MANIFEST.md` at the same time.
