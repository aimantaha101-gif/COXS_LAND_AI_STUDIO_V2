# Contracts

The source of truth is `src/core/contracts.ts`. Changing it needs the project owner's approval.

| Contract | Implemented by |
| --- | --- |
| GameSystem, SaveSection | every package |
| EventBus, Command, EntityId, AssetStore, AudioApi, QualityProfile | 01 |
| PlayerState | 02 |
| WorldQuery, ChunkProvider, ChunkListener | 03 |
| ItemStack, Inventory, Interactable | 05 |
| Vitals, VitalValues | 06 |
| Damageable | 06, 08, 09 |
| Placeable | 07 |
| ClockAndWeather | 10 |

## Rules

1. TypeScript only. Import local files with their `.ts` or `.tsx` extension.
2. No `enum` or constructor parameter properties (tests run TypeScript directly in Node).
3. One handler per command type. Events may have many listeners.
4. Save data is JSON. Raise `version` when its shape changes and migrate in `load`.
   `load` must check the data and throw before changing anything.
5. Register systems before `game.start()`. Create new entities after it.
6. Never use `Math.random` for world generation; use `createRandom`.
