# COX'S LAND — Master Project Context

- **Project Name:** COX'S LAND
- **Target Repository:** `aimantaha101-gif/COXS_LAND_AI_STUDIO`
- **Genre & Setting:** Realistic, high-detail mobile battle royale inspired by PUBG Mobile and Free Fire, set in Cox's Bazar, Bangladesh.
- **Snapshot Date:** 2026-12-29 (End of Part 3/3 — Remaining Development, Final QA & Master Backup)
- **Target Device Class:** Mid/low-end Android phones (3–5 GB RAM budget) via Capacitor + WebGL, plus desktop/mobile web browsers.
- **Recommended Git Branch:** `integration/complete-project-integration-2026-12-29` (NEVER merge directly into `main`, force-push, or delete backup branches).
- **Mandatory Permanent Standard:** `AGENTS.md` — Global Ultra-Detail Standard (mirrored verbatim in `MASTER_GLOBAL_ULTRA_DETAIL_STANDARD.md`).

---

## 1. Core Vision & World Identity
COX'S LAND models a cohesive, deterministic Cox's Bazar coastal island (`EXPANDED_ISLAND_RADIUS = 380` meters) combining:
- **Coastal Beachfront & Ocean:** Gerstner 4-wave ocean swells, synchronized wet-sand swash shoreline, coastal palm and Jhau (Casuarina) tree belts.
- **Town Districts & Landmarks:** Dolphin Mor roundabout, category-accurate Bangladeshi roads (`highway`, `urban`, `secondary`, `rural`, `access`) with PBR asphalt/dirt textures, markings, zebra crossings, curbs, drainage, speed breakers, signage, central and east bridges with guardrails, and airport structures with a parked plane and crash wreck.
- **Mountains & Sitakunda Waterfall:** Sitakunda Mountain and Khagrachhari Mountain built from multi-scale FBM relief with summit dome observatories (explicitly non-temple), flat Sitakunda Army Camp plateau (`14.0m`), and multi-stage Sitakunda waterfall (summit spring basin, tributaries, upper/lower cascades, middle rock shelf pool, main plunge pool, continuous outflow stream routed cleanly around the Army Camp plateau, and unobstructed overlook terrace).
- **Tropical Jungle & Native Flora:** Continuous FBM forest density gradient (`forestDensityAt`), 10 tree archetypes (coconut palms, Jhau/Casuarina, Mango/*Aam* & Jackfruit/*Kathal* with anchored fruits, banyan, etc.), 54-entry ground flora catalog (`maxHeight <= 1.38m`), leaf litter, hanging vines, exposed roots, fallen branches, and stone-throw fruit interaction (`FruitInteractionSystem`).
- **Dynamic Monsoon & Atmosphere:** Deterministic 7-stage match-tied weather sequence (`clear → cloudy → lightRain → heavyRain → thunderstorm → postRainDamp → drying`) with differential surface drying (`roadWetness`, `groundWetness`, `forestWetness`, `puddleLevel`), GLSL Rayleigh/Mie scattering sky dome, dynamic sun/shadow length & direction tied to `MatchClock`, rain streaks, impact ripples, mud/water/wet-sand foot splashes, thunder synced to lightning flash peaks, and post-rain canopy drips.
- **Tactical Combat & Survival:** Versioned `v1` Combat Event Schema (`Item 01`), unified pure-TS combat resolver with real range falloff and cover LOS, unified Army Camp guards, player HP/armor/defeat/respawn with starvation/dehydration drain, humanoid hit-reaction & death poses, pooled mobile-safe combat VFX (tracers & impact puffs), and live shaded-relief minimap + interactive full map.

---

## 2. Key Architectural Decisions & Non-Negotiables
1. **Strict Layer Purity:** Pure TypeScript only inside `src/core/` and `src/systems/` (zero React, DOM, or Three.js dependencies). Three.js is strictly isolated inside `src/engine/render/`.
2. **Single Source of Truth:** Geometry, collision, physics, AI navigation, cover, concealment, and maps query the exact same `terrainHeightAt(x, z)`, `worldStructures.ts`, and `mapCoordinates.ts` registries.
3. **Never Relocate Key Landmarks:** Do not move Sitakunda Mountain, Khagrachhari Mountain, the Sitakunda Army Camp plateau, or the Sitakunda waterfall without explicit owner instruction.
4. **Provisional Placements Must Stay Flagged:** `RS-A*`, `LI-A*`, and `BR-A*` in `mapCoordinates.ts` have `approved: false` and must remain clearly flagged until owner approval.
5. **No Temples / Religious Landmarks on Summits:** Summit domes remain explicitly non-temple observatories; confirm with owner before adding any temples or mosques.
6. **Future Lightning Strike Spec:** Section 3 of `AGENTS.md` documents Lightning Strike Danger Zones as **FUTURE SPEC ONLY — DO NOT IMPLEMENT** until explicitly requested by the owner.
7. **Honesty Standard:** Never claim Git commits/pushes, remote branch verification, live browser visual QA, physical Android device benchmarks, drivable vehicle physics, or functional server-authoritative multiplayer occurred unless actually executed and verified.

---

## 3. Current Environment Reality (Git / GitHub Limitation)
Inside the AI Studio container where Part 1–3 were executed:
- **No `.git` directory** exists.
- **No `gh` CLI** or GitHub credentials exist.
- Therefore, **no local Git commit, branch checkout, remote merge, or GitHub push occurred here**, and remote branches (`feature/detailed-humanoid-hands-feet`, `feature/body-hit-reaction`, `feature/combat-architecture-foundation`, `feature/combat-integration-2026-12-29`) remain **unverified remotely**.
- Export this snapshot via the AI Studio inline GitHub button into `integration/complete-project-integration-2026-12-29` and perform a 3-way diff before merging with any remote branch.

---

## 4. Document Index (12 Files in `COXS_LAND_MASTER_BACKUP/`)
1. `MASTER_PROJECT_CONTEXT.md` — This file
2. `MASTER_DEVELOPMENT_STATUS.md` — Honest feature-by-feature completion matrix
3. `MASTER_BRANCH_AND_COMMIT_MAP.md` — Referenced remote branches, conflict zones & safe merge order
4. `MASTER_FILE_LOCATION_INDEX.md` — Complete file-to-system directory & wiring map
5. `MASTER_TECHNICAL_ARCHITECTURE.md` — Layer boundaries, data flows, save schema & bundle layout
6. `MASTER_PENDING_TASKS.md` — Prioritized P0–P3 backlog with concrete next actions
7. `MASTER_TEST_AND_QA_REPORT.md` — Exact automated test, typecheck, build & honest QA gaps
8. `MASTER_AI_HANDOFF_INSTRUCTIONS.md` — Step-by-step continuation prompt for any future AI account
9. `MASTER_GLOBAL_ULTRA_DETAIL_STANDARD.md` — Verbatim permanent standard & future lightning spec
10. `MASTER_SESSION_HANDOFF.md` — Compact Part 3 completion summary & immediate next steps
11. `README.md` — Quick guide to reading, restoring & verifying this backup
12. `COXS_LAND_COMPLETE_MASTER_BACKUP.md` — Consolidated single-file master archive
