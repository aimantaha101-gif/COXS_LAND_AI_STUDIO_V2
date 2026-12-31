# COX'S LAND — Character Engineering Package

**Purpose:** Give Gemini Helium and human contributors a shared, testable specification for building the survivor character system.

## Project facts and guardrails

- Repository: `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`
- Work from the current V2 project and its existing architecture. Never copy old V1 code into V2.
- The repository already has a procedural Three.js survivor implementation and male/female selection integration. Inspect the actual current files before proposing changes; do not assume this document describes the exact current implementation.
- The procedural implementation is not equivalent to a production skinned GLB character with a complete humanoid skeleton and authored animation clips. Treat these as distinct implementation levels.
- Preserve working gameplay, save compatibility, camera behavior, player transform, input, and existing settings.
- Do not overwrite `main`, force-push, delete assets, or commit generated/binary assets without explicit approval.
- Make changes on a feature branch, run the repository's actual checks, summarize changed files and test evidence, then open a PR. Do not claim device QA unless it was actually performed.

## Recommended development order

1. Audit current character renderer, controller, settings, assets, animation flow, tests, build scripts, and performance constraints.
2. Establish a baseline and write a short audit report. Do not edit code during the audit.
3. Improve one male survivor first, keeping the female option compatible.
4. Validate proportions, silhouette, materials, equipment attachment points, and clipping.
5. Implement/upgrade rig and movement animations only after selecting a suitable licensed asset or a clearly scoped procedural approach.
6. Add modular equipment (cap, backpack, clothing, shoes) using stable attachment sockets.
7. Integrate with gameplay and settings.
8. Add automated tests and a manual Android QA checklist.
9. Profile and optimize on representative low/mid-range Android hardware.

## Package contents

- [Architecture](./01_ARCHITECTURE.md)
- [Visual and asset specification](./02_VISUAL_ASSET_SPEC.md)
- [Rigging and animation specification](./03_RIGGING_ANIMATION.md)
- [Equipment and customization](./04_EQUIPMENT_CUSTOMIZATION.md)
- [Performance and validation](./05_PERFORMANCE_TESTING.md)
- [Gemini Helium master instructions](./GEMINI_HELIUM_MASTER_PROMPT.md)

## Definition of done

A feature is not done merely because code compiles. It must:
- preserve existing gameplay and settings compatibility;
- have a clear asset licence/provenance record;
- pass relevant typecheck, tests, and production build;
- have no new console errors or missing asset requests in tested flows;
- be reviewed in the actual game preview/device where possible;
- document what remains unverified.

## Asset and licensing policy

Use only assets whose licence permits the intended commercial game use and modification. Record source URL, creator, licence name, attribution requirements, download date, original filename, and modifications. Do not assume that "free download" means commercially reusable. Do not commit ripped game assets, unlicensed marketplace files, or assets with unclear provenance.


## Current code foundation handoff

Read `PHASE_2_CODE_FOUNDATION_HANDOFF.md` before adding or replacing character assets. It records the implemented render-layer APIs, forward-axis convention, procedural rig hierarchy, asset-loading contract, integration example, and remaining real-asset/QA work.
