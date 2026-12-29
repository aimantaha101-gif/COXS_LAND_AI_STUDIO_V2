# Audio Asset Manifest & Direction List (2026-12-28)

## Strict Direction Rules
- Use **each audio file ONLY** for the exact gameplay action written beside it.
- Do **not** substitute another sound for a different action or for any missing sound.
- **`Loop: Yes`** = continuous loop while the action/ambience is active.
- **`Loop: No`** = play once (one-shot).
- **Binary file status**: **2 / 37 `.wav` files are present** in `public/audio/`: original COXS LAND-generated pistol-fire and pistol-reload cues. The other 35 entries remain `awaiting file` / `missing`; the two generated cues have not been validated on a physical Android device.

---

## Official Audio Direction List — 37 Files

### Movement (20 files)
| # | File | Archive | Target Path | Registry Event | Loop | Exact Action | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `walking_normal_01.wav` | `Part_3.zip` | `public/audio/player/walking_normal_01.wav` | `player.walk` | **Yes** | Normal walking footsteps | awaiting file |
| 2 | `walking_normal_02.wav` | `Part_4.zip` | `public/audio/player/walking_normal_02.wav` | `player.walk` | **Yes** | Normal walking footsteps (variation 2) | awaiting file |
| 3 | `walking_grass_01.wav` | `Part_2.zip` | `public/audio/footsteps/walking_grass_01.wav` | `footstep.grass` | **Yes** | Walking on grass | awaiting file |
| 4 | `walking_dry_sand_01.wav` | `Part_4.zip` | `public/audio/footsteps/walking_dry_sand_01.wav` | `footstep.drySand` | **Yes** | Walking on dry sand | awaiting file |
| 5 | `walking_wet_sand_01.wav` | `Part_4.zip` | `public/audio/footsteps/walking_wet_sand_01.wav` | `footstep.wetSand` | **Yes** | Walking on wet sand | awaiting file |
| 6 | `walking_mud_01.wav` | `Part_2.zip` | `public/audio/footsteps/walking_mud_01.wav` | `footstep.mud` | **Yes** | Walking in mud | awaiting file |
| 7 | `walking_gravel_01.wav` | `Part_4.zip` | `public/audio/footsteps/walking_gravel_01.wav` | `footstep.gravel` | **Yes** | Walking on gravel / small stones | awaiting file |
| 8 | `running_normal_01.wav` | `Part_3.zip` | `public/audio/player/running_normal_01.wav` | `player.run` | **Yes** | Normal running footsteps | awaiting file |
| 9 | `running_normal_02.wav` | `Part_1.zip` | `public/audio/player/running_normal_02.wav` | `player.run` | **Yes** | Normal running footsteps (variation 2) | awaiting file |
| 10 | `running_grass_01.wav` | `Part_3.zip` | `public/audio/footsteps/running_grass_01.wav` | `footstep.grass` *(running only)* | **Yes** | Running on grass (do not reuse for walking) | awaiting file |
| 11 | `crouch_walking_01.wav` | `Part_1.zip` | `public/audio/player/crouch_walking_01.wav` | `player.crouch` | **Yes** | Crouch walking, slow and quiet | awaiting file |
| 12 | `crouch_walking_02.wav` | `Part_1.zip` | `public/audio/player/crouch_walking_02.wav` | `player.crouch` | **Yes** | Crouch walking (variation 2) | awaiting file |
| 13 | `prone_crawling_01.wav` | `Part_3.zip` | `public/audio/player/prone_crawling_01.wav` | `player.prone` | **Yes** | Prone crawling on the ground | awaiting file |
| 14 | `prone_crawling_02.wav` | `Part_1.zip` | `public/audio/player/prone_crawling_02.wav` | `player.prone` | **Yes** | Prone crawling (variation 2) | awaiting file |
| 15 | `prone_body_movement_01.wav` | `Part_1.zip` | `public/audio/player/prone_body_movement_01.wav` | `player.bodyMove` *(prone shift only)* | **No** | Prone body movement / shifting while lying | awaiting file |
| 16 | `sitting_movement_01.wav` | `Part_3.zip` | `public/audio/player/sitting_movement_01.wav` | `player.bodyMove` *(sit only)* | **No** | Sitting movement | awaiting file |
| 17 | `lying_down_01.wav` | `Part_2.zip` | `public/audio/player/lying_down_01.wav` | `player.bodyMove` *(lie down only)* | **No** | Lying down | awaiting file |
| 18 | `standing_up_01.wav` | `Part_2.zip` | `public/audio/player/standing_up_01.wav` | `player.standUp` | **No** | Standing up | awaiting file |
| 19 | `jump_takeoff_01.wav` | `Part_4.zip` | `public/audio/player/jump_takeoff_01.wav` | `player.jump` | **No** | Jump takeoff | awaiting file |
| 20 | `landing_01.wav` | `Part_2.zip` | `public/audio/player/landing_01.wav` | `player.land` | **No** | Landing on the ground | awaiting file |

### Water (4 files)
| # | File | Archive | Target Path | Registry Event | Loop | Exact Action | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 21 | `river_flow_calm_01.wav` | `Part_3.zip` | `public/audio/water/river_flow_calm_01.wav` | `water.riverFlow` | **Yes** | Calm river flow ambience | awaiting file |
| 22 | `river_current_strong_01.wav` | `Part_4.zip` | `public/audio/water/river_current_strong_01.wav` | `water.strongCurrent` | **Yes** | Strong river current | awaiting file |
| 23 | `stream_flow_small_01.wav` | `Part_2.zip` | `public/audio/water/stream_flow_small_01.wav` | `water.smallStream` | **Yes** | Small stream flow | awaiting file |
| 24 | `water_flow_over_stones_01.wav` | `Part_4.zip` | `public/audio/water/water_flow_over_stones_01.wav` | `water.overStones` | **Yes** | Water flowing over stones | awaiting file |

### Combat (7 files)
| # | File | Archive | Target Path | Registry Event | Loop | Exact Action | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 25 | `rifle_single_shot_01.wav` | `Part_1.zip` | `public/audio/combat/rifle_single_shot_01.wav` | `combat.rifleFire` | **No** | Rifle single shot | awaiting file |
| 26 | `rifle_burst_fire_01.wav` | `Part_1.zip` | `public/audio/combat/rifle_burst_fire_01.wav` | `combat.rifleBurst` | **No** | Rifle burst fire | awaiting file |
| 27 | `pistol_gunfire_01.wav` | `COXS LAND generated` | `public/audio/combat/pistol_gunfire_01.wav` | `combat.pistolFire` | **No** | Original synthesized pistol gunfire cue | present |
| 28 | `shotgun_gunfire_01.wav` | `Part_3.zip` | `public/audio/combat/shotgun_gunfire_01.wav` | `combat.shotgunFire` | **No** | Shotgun gunfire | awaiting file |
| 29 | `weapon_reload_01.wav` | `COXS LAND generated` | `public/audio/combat/weapon_reload_01.wav` | `combat.reload` | **No** | Original synthesized magazine/slide reload cue | present |
| 30 | `weapon_empty_click_01.wav` | `Part_3.zip` | `public/audio/combat/weapon_empty_click_01.wav` | `combat.emptyClick` | **No** | Weapon empty click (no ammo) | awaiting file |
| 31 | `knife_swing_01.wav` | `Part_2.zip` | `public/audio/combat/knife_swing_01.wav` | `combat.knifeSwing` | **No** | Knife swing through air (no hit) | awaiting file |

### Explosions (1 file)
| # | File | Archive | Target Path | Registry Event | Loop | Exact Action | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 32 | `outdoor_explosion_01.wav` | `Part_2.zip` | `public/audio/explosions/outdoor_explosion_01.wav` | `explosion.default` | **No** | Outdoor explosion | awaiting file |

### Vehicles (5 files)
| # | File | Archive | Target Path | Registry Event | Loop | Exact Action | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 33 | `jeep_engine_01.wav` | `Part_1.zip` | `public/audio/vehicles/jeep_engine_01.wav` | `vehicle.jeep` | **Yes** | Jeep engine | awaiting file |
| 34 | `private_car_engine_01.wav` | `Part_2.zip` | `public/audio/vehicles/private_car_engine_01.wav` | `vehicle.car` | **Yes** | Private car engine | awaiting file |
| 35 | `heavy_truck_engine_01.wav` | `Part_2.zip` | `public/audio/vehicles/heavy_truck_engine_01.wav` | `vehicle.truck` | **Yes** | Heavy truck engine | awaiting file |
| 36 | `motorcycle_engine_01.wav` | `Part_3.zip` | `public/audio/vehicles/motorcycle_engine_01.wav` | `vehicle.motorcycle` | **Yes** | Motorcycle engine | awaiting file |
| 37 | `bicycle_movement_01.wav` | `Part_1.zip` | `public/audio/vehicles/bicycle_movement_01.wav` | `vehicle.bicycle` | **Yes** | Bicycle movement on dirt path | awaiting file |

---

## Missing Sounds (9 files — DO NOT substitute with another sound)
- `Water/ocean_waves_01.wav` (`water.oceanWaves`)
- `Water/beach_waves_small_01.wav` (`water.beachWaves`)
- `Water/swimming_slow_01.wav` (`water.swim` — slow)
- `Water/swimming_fast_01.wav` (`water.swim` — fast)
- `Water/swimming_underwater_01.wav` (`water.underwater`)
- `Water/entering_water_01.wav` (`water.enter`)
- `Water/exiting_water_01.wav` (`water.exit`)
- `Combat/punch_impact_01.wav` (`combat.punch`)
- `Explosions/grenade_throw_01.wav` (`combat.grenadeThrow`)

## Other Registry Events Without Listed Files (13 events)
- **Footsteps**: `footstep.road`, `footstep.rock`, `footstep.water`
- **Environment**: `env.jungleAmbience`, `env.birdsInsects`, `env.dayNight`, `env.rainStorm`, `env.campfire`
- **Music & UI**: `music.menu`, `music.match`, `music.victory`, `music.defeat`, `interact.loot`
