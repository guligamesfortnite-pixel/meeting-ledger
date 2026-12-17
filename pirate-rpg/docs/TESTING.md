# What has been checked, and what hasn't

## Checked automatically (outside Studio)
`scripts/check.sh` runs all of these and they pass:
- **selene** lint on all source and tests: 0 errors, 0 warnings.
- **luau-lsp** type check of every script against the Roblox API definitions: 0 errors.
  (Pure logic modules are `--!strict`; services and controllers are `--!nonstrict`.)
- **44 logic tests** (Lune) for the rules that matter most:
  damage formulas and defense, block/parry/guard-break math, level/XP/stat points, mastery,
  bounty gains, PvP bounty transfer and anti-farm, hunter tiers, Sovereign Will odds and pity
  (including a 200,000-roll simulation), save-data defaults/repair/migration, session locks,
  receipt handling (never double-grants, never loses a purchase when saving fails), rate limiting,
  crew rules and name validation, fair spawn rules, number formatting.
- **Rojo build** of the full place file.
- Cross-reference scripts confirmed every call between server services and between client controllers
  names a function that exists, every client request/action has a server handler, and every server effect
  kind has a client handler.

## Not testable here (needs Studio / a live server)
These are written carefully but have never actually run, so expect some tuning on first play:
- **Ship physics**: hull buoyancy/steering forces, players standing on moving decks, ramming,
  sinking animation. Speeds and turn rates may need adjusting in `Config/Ships.lua`.
- **Procedural animations**: poses are applied by Motor6D transforms on top of the default Roblox
  animations; angles may look off on some avatars (R15 vs R6) and may need tweaking in `Anim/Poses.lua`.
- **Feel**: hit-stop, camera shake, knockback strength, dash distance, NPC difficulty, drop rates and prices.
- **DataStores** (saving, crew storage, leaderboard): only work in a published game with API access on.
  In Studio without it, the game runs in "memory only" mode and says so in the menu.
- **PolicyService** (hiding paid rolls in restricted regions) only answers properly on live servers.
- **Developer Products / ProcessReceipt** with real Robux: needs real product IDs (see `PRODUCTS.md`).
- **Text filtering** of crew names (TextService) only works on live servers; in Studio names pass unfiltered.
- **Phone layout** on very small screens, and gamepad menu navigation.
- **Performance** with many players, NPCs and ships at once.

## Suggested first play-test checklist
1. Play solo: walk around Driftwood, open the menu (M), take a quest, fight the Deckhand Brutes.
2. Try every style (1–3), heavy, block, parry, dash, and the Z skill.
3. Launch the Rowboat from the dock, sit at the wheel, sail, fire cannons (B).
4. In Studio, buy a fruit with Robux from the Fruits tab (free in Studio), eat it, try its skills, jump in the sea.
5. Roll for Sovereign Will in the Willpower tab and check the odds text.
6. Start a 2-player local server: make a crew (you'll need level 15 — temporarily lower `Crews.CreateLevel`
   in `Config/Crews.lua` for testing), invite the other player, challenge another crew.
