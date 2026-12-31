# Survivor Character Integration — Manual QA Checklist

The survivor-character feature is merged into `main`. Use the latest `main` build for these manual checks.

## Automated verification

The final feature-branch push and pull-request CI runs completed successfully:
- `npm install`
- `npm run typecheck`
- `npm test`
- `npm run build`

## Character selection

- [ ] Open Settings → Character.
- [ ] Confirm Male Survivor and Female Survivor options are visible.
- [ ] Select Male and confirm the live player is male.
- [ ] Select Female and confirm the live player swaps without resetting player position or camera.
- [ ] Reload the game and confirm the selected sex persists.
- [ ] Confirm old/empty saved settings default to Male.

## Visual inspection

- [ ] Character is upright and feet meet the ground (no floating or sinking).
- [ ] Head, face, hair, torso, arms, hands, legs and boots render without missing geometry.
- [ ] Tactical vest, pouches, backpack, radio and rifle are visible and not badly clipping.
- [ ] No severe flicker, z-fighting, inverted normals or unexpected transparent parts.
- [ ] Male and female silhouettes are visibly distinct and proportionate.
- [ ] Suit/visor appearance settings update both characters correctly.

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

If anything fails, record:
1. Device model and browser.
2. Whether Male and Female both appeared.
3. Any broken pose, clipping, floating/sinking or weapon issue.
4. A screenshot or 10–20 second screen recording.
5. Whether the selected character remained after reload.

Automated CI is green, but these device-level visual and gameplay checks still need to be performed on the target Android device.
