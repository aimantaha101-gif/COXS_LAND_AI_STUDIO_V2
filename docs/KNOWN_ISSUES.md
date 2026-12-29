# Known issues

1. **Blocker:** no `android/` folder or APK yet.
2. Visual rendering, touch multi-pointer feel, audio, and IndexedDB storage have not been manually verified on a physical Android phone.
3. The GitHub Actions workflow has never run.
4. Performance limits on a 3 GB low-end Android device are unmeasured.
5. The back button saves and exits; a pause menu comes in Package 11.
6. The game saves when it goes to the background; a forced kill loses progress since then.
7. `package.json` was adjusted from Node `>=24` to run in this Node 22 environment and `vite.config.ts` was configured for port 3000; `npm run verify` reports these two intentional changes against the original Package 01 manifest.
