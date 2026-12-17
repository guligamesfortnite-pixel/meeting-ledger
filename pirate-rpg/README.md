# Tides of Infamy

An original pirate action RPG for Roblox: sail five seas, master swords, fists, pistols and cursed fruits,
build a crew, battle at sea, and push your bounty from nothing into the billions while the Navy's admirals hunt you.

- **Play it in Studio:** `docs/SETUP_STUDIO.md` (click-by-click, no coding).
- **Ready-made place file:** `build/TidesOfInfamy.rbxl`.
- **Design:** `docs/DESIGN.md`
- **Robux items:** `docs/PRODUCTS.md`
- **What's tested / not tested:** `docs/TESTING.md`

## Controls
| | PC | Gamepad | Phone |
|---|---|---|---|
| Light combo | Left click (hold) | R2 | ATTACK |
| Heavy (guard break) | R | R1 | HEAVY |
| Block / parry | Hold F (tap just before a hit to parry) | Hold L2 | BLOCK |
| Dash | Q | B | DASH |
| Skills | Z X C V | X, Y, L1, D-pad up | Skill bar |
| Style | 1 Swordsman, 2 Brawler, 3 Gunner, 4 Fruit | D-pad left/right | Style button |
| Iron Will / Sixth Sight / Sovereign Will | T / Y / G | D-pad down / L3 / R3 | Will buttons |
| Ship: sails, steer | W/S, A/D at the wheel | Left stick | Thumbstick |
| Ship: fire cannons | B (side facing your camera) | D-pad down | FIRE |
| Menu | M | Select/View | MENU |

## Project layout
```
src/shared/Config   all balance numbers, items, islands, quests, products, asset-ID slots
src/shared/Logic    pure game rules (damage, bounty, rolls, receipts, saving, crews) - unit tested
src/shared/Anim     procedural animation poses
src/server          authoritative services (data, combat, NPCs, world, ships, crews, fruits, shop...)
src/client          input, HUD, menu, effects, animation, camera
tests               logic tests (run with Lune)
scripts/check.sh    lint + type-check + tests + build
```

## Building (for developers)
Tools: Rojo 7.4, selene, luau-lsp, Lune.
```bash
scripts/check.sh /path/to/tool/bin
```
