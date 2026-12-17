# Setting up Robux items (Developer Products)

Every Robux item is listed in **one file**: `src/shared/Config/Products.lua`. Each entry has `id = 0` until you
create the real product on Roblox. While `id` is 0:
- in Studio, the item is granted for free so you can test it;
- in the live game it shows **Coming soon** and can't be bought.

## Create a product
1. Publish the game first (see `SETUP_STUDIO.md`).
2. Go to **https://create.roblox.com/dashboard/creations**, click your game.
3. Left menu: **Monetization** → **Developer Products** → **Create a Developer Product**.
4. Name it like the item (for example *Gilded Leviathan Hull*), add a description and an icon if you like,
   set the price in Robux (suggested prices are the `robux` numbers in `Products.lua`), and click **Create**.
5. In the list, click the **⋯** next to your product → **Copy Asset ID**.

## Put the ID in the game
1. Open `src/shared/Config/Products.lua` (in Studio: **ReplicatedStorage → Shared → Config → Products**, double-click).
2. Find the matching line, e.g. `Hull_Gilded = { id = 0, robux = 449, ... }`.
3. Replace `0` with the ID you copied: `Hull_Gilded = { id = 1234567890, robux = 449, ... }`.
4. Update `robux = ...` to match the price you set (it's only used for display).
5. Publish again (**File → Publish to Roblox**).

Repeat for each item you want to sell. You don't have to sell all of them.

## Items
| Key | What it is |
|---|---|
| `Hull_*`, `Sails_*`, `Fig_*`, `Flag_*`, `Wake_*`, `Cannon_*` | Ship cosmetics (main shop line) |
| `Outfit_*`, `Hair_*`, `Coat_*`, `Weapon_*`, `Aura_*`, `Emote_*` | Character cosmetics |
| `Fruit_*` | A specific cursed fruit, chosen by the buyer (not random) |
| `Roll_1`, `Roll_5` | Sovereign Will rolls (paid random item) |

## Rules this game follows
- Cosmetics give **no combat power**.
- Basic ships are bought with in-game Doubloons only.
- **Sovereign Will rolls are a paid random item.** The exact odds and the pity guarantee are shown before every
  roll and before buying rolls. The game checks `PolicyService` and **hides and refuses paid rolls** for players in
  places where paid random items aren't allowed.
- Purchases are recorded by receipt ID in the player's save before Roblox is told the purchase is complete, so a
  purchase is never granted twice and never lost (if saving fails, Roblox retries later).
- Don't promise real-world value or trading for any item.
