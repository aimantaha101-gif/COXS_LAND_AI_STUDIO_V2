# Survivor Character Integration — Manual QA Checklist

Run this checklist on the feature branch build before merging PR #1 into main.

## Before testing
- Use the latest commit from `feature/survivor-character-integration`.
- Run `npm install`, `npm run typecheck`, `npm test`, and `npm run build`.
- Start the game with `npm run dev` and open the local Vite URL.
- Test on desktop first, then on the target Android device/browser.

## Character selection
- [ ] Open Settings → Character.
- [ ] Confirm Male Survivor and Female Survivor options are visible.
- [ ] Select Male; close settings and confirm the live player is male.
- [ ] Select Female; confirm the live player swaps without resetting player position or camera.
- [ ] Reload the game; confirm the selected sex persists.
- [ ] Test older/empty saved settings; default should be Male.

## Visual inspection
- [ ] Character is upright and feet meet the ground (no floating or sinking).
- [ ] Head, face, hair, torso, arms, hands, legs and boots render without missing geometry.
- [ ] Tactical vest, pouches, backpack, radio and rifle are visible and not badly clipping.
- [ ] No severe flicker, z-fighting, inverted normals or unexpected transparent parts.
- [ ] Male and female silhouettes are visibly distinct and proportionate.
- [ ] Suit/visor appearance settings still update both characters correctly.

## Movement and combat
- [ ] Idle pose is stable.
- [ ] Walk and run poses animate without limbs detaching or severe intersections.
- [ ] Jump, fall and land poses switch correctly.
- [ ] Swim and climb poses switch correctly when those states are entered.
- [ ] Aim pose and muzzle flash appear only when firing/aiming as intended.
- [ ] Camera follows the character and does not jump when changing sex.
- [ ] No console errors while changing character or moving.

## Mobile performance
- [ ] Test on a 3–5 GB RAM Android device.
- [ ] Check for frame drops, overheating, memory spikes or WebGL context loss.
- [ ] Confirm touch controls remain usable and the character remains visible.
- [ ] Repeat a short play session after switching male ↔ female several times.

## Report back
Send:
1. Device model and browser.
2. Whether Male and Female both appeared.
3. Any broken pose, clipping, floating/sinking or weapon issue.
4. A screenshot or 10–20 second screen recording if anything looks wrong.
5. Whether the selected character remained after a reload.

Do not merge PR #1 until automated CI is green and the critical visual/gameplay checks above pass.
