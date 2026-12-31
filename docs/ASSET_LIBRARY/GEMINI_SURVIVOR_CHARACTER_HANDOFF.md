# Gemini handoff — Survivor character already integrated

## Repository source of truth

- Repository: https://github.com/aimantaha101-gif/COXS_LAND_AI_STUDIO_V2
- Branch: `main`
- Character integration PR #1: https://github.com/aimantaha101-gif/COXS_LAND_AI_STUDIO_V2/pull/1 (merged)
- Character implementation: `src/engine/render/highDetailSurvivor.ts`
- Active renderer hookup: `src/engine/render/renderer.ts`
- Startup/settings hookup: `src/app.ts`
- Character selector: `src/ui/SettingsPanel.tsx`
- Saved settings: `src/systems/settings/gameSettings.ts`

## What Gemini should do

The male/female survivor code is already merged into `main`. Do not recreate the characters, replace the renderer, or add a second player mesh. First sync the latest `main` branch and inspect the files listed above.

Use this prompt in Gemini after connecting/importing the repository:

> Work on the existing COX'S LAND repository `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`, branch `main`. The male/female survivor character feature is already implemented and merged. Do not regenerate or duplicate the character. Verify the existing integration in `src/engine/render/highDetailSurvivor.ts`, `src/engine/render/renderer.ts`, `src/app.ts`, `src/ui/SettingsPanel.tsx`, and `src/systems/settings/gameSettings.ts`. Preserve the current game architecture and player physics. Run `npm install`, `npm run typecheck`, `npm test`, and `npm run build`. Then launch the existing Vite app and verify Settings → Character can switch Male Survivor and Female Survivor, the selected character persists after reload, and the active player renderer changes without resetting player position or camera. Do not claim visual/device QA passed unless you actually run the game and inspect it. Do not overwrite or remove unrelated gameplay systems. If any issue is found, fix the smallest relevant change, rerun all checks, and commit/push to a separate feature branch with a clear report.

## If Gemini cannot connect to GitHub

Download the repository ZIP from the `main` branch using the GitHub Code → Download ZIP menu, then import/upload that project into the coding environment Gemini supports. Make sure the downloaded ZIP is from `main`, not the old feature branch.

## Important limitation

The integrated characters are procedural Three.js mesh assemblies, not external GLB/mocap rigs. Automated typecheck, tests and production build passed on the final feature-branch code before merge. Actual appearance, animation quality and performance still need a real game run on the target Android device.
