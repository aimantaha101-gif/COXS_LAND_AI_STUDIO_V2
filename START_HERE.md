# COX'S LAND: start here

A 3D survival game for Android: React, TypeScript, Three.js, Vite, Capacitor.
Read `PROJECT_STATUS.md` next.

## Prompt for a new Claude account

Turn on code execution and package installs (network settings), attach the latest Master ZIP, and paste:

> Unpack the ZIP. Read START_HERE.md, PROJECT_STATUS.md, docs/CONTRACTS.md and docs/KNOWN_ISSUES.md.
> Run `node scripts/verify-manifest.mjs`. Report the project status and anything missing.
> Do not change or create code until I approve.

## Run it (needs Node 24 and internet)

```
npm install
npm test
npm run dev        # open the printed address
npm run build      # full type-check and web build
```

Commit `package-lock.json` after the first successful install.

## Android APK, on a computer

Needs Android Studio 2026.1.4 or newer. The phone needs Android 8 or newer.

```
npm run build
npx cap add android     # first time only; commit the android/ folder
npx cap sync android
npx cap open android    # build and run from Android Studio
```

## Android APK, without a computer (untested)

Upload the project to a GitHub repository, open **Actions → Android debug APK → Run workflow**,
then download the artifact. It holds the APK and `package-lock.json`.
The hidden `.github` folder must be uploaded too.
The cloud build creates `android/` each time until that folder is committed.

## Google AI Studio (web only)

Import the GitHub repository as a **web app**, on a separate branch. Tell it:

> Follow docs/CONTRACTS.md and docs/INTEGRATION.md. Do not restructure folders, change the stack,
> edit android/, or add a server or API key. List every file you change.

## Backup after every package

```
npm run backup -- P02 1     # writes ../COXS_LAND_MASTER_P02_v1.zip
```

Unpack it into an empty folder and run `node scripts/verify-manifest.mjs`.
Keep one copy on your device, one in cloud storage, and the code on GitHub.
Signing keys and passwords are never included: back them up separately.
