# Getting Tides of Infamy into Roblox Studio (no coding needed)

You need: a Windows PC or a Mac, and a free Roblox account.

## 1. Install Roblox Studio
1. Open your web browser and go to **https://create.roblox.com**.
2. Click **Log In** (top right) and sign in with your Roblox account (or click **Sign Up** to make one).
3. Click **Start Creating** (or **Download Studio**). A file called `RobloxStudioInstaller` downloads.
4. Open that file (double-click it in your Downloads folder).
   - **Mac:** if asked, drag Roblox Studio into Applications, then open it from Applications.
5. Wait for the install to finish. Studio opens by itself. Sign in again if it asks.

## 2. Download the game file
1. Go to **https://github.com/guligamesfortnite-pixel/meeting-ledger** and sign in to GitHub.
2. Click the branch button near the top left (it says **main** or similar) and pick **claude/happy-newton-mtgbj2**.
3. Click the folder **pirate-rpg**, then **build**, then **TidesOfInfamy.rbxl**.
4. Click the **Download raw file** button (the downward arrow icon on the right, above the file).
   The file `TidesOfInfamy.rbxl` is now in your Downloads folder.

## 3. Open it in Studio
1. In Roblox Studio, click **File** (top left) → **Open from File…**
   (on the start screen you can also click **Open** at the bottom left).
2. Pick `TidesOfInfamy.rbxl` from Downloads and click **Open**.
3. The place opens. The world is empty in the editor — that's normal: islands, ships and NPCs are built by the
   scripts when the game runs.

## 4. Test it
1. Click the **Test** tab at the top, then the big **Play** button (or press **F5**).
2. Wait a few seconds while the islands build. You spawn in Driftwood Harbor.
3. Press **M** to open the menu. Stand on the dock and use **Ships → Launch selected ship**, then sit at the wheel.
4. To stop, click **Stop** (red square) or press **Shift+F5**.
5. To test PvP or crews: **Test** tab → set **Clients and Servers** to **Local Server** with **2 Players** → **Start**.
   Two game windows open; you can invite one player into the other's crew.

In Studio, Robux items are granted free so you can try them, and nothing is charged.

## 5. Publish to Roblox
1. **File** → **Publish to Roblox As…**
2. Click **Create new experience**, type a name (for example *Tides of Infamy*), pick a genre, click **Create**.

## 6. Turn on saving (important)
Saving only works after the game is published and this setting is on:
1. **Home** tab → **Game Settings**.
2. Click **Security** on the left.
3. Turn on **Enable Studio Access to API Services**. Click **Save**.

Without this, the game still runs in Studio but shows "progress is not saved" in the menu's Profile tab.

## 7. Recommended settings
In **Game Settings**:
- **Avatar** → **Avatar Type**: **R15** (R6 also works). Click **Save**.
- **Permissions** → **Playability**: **Private** while you test, **Public** when you're ready.

## 8. Make the Robux items buyable (optional, later)
See `docs/PRODUCTS.md`. Until you do this, Robux items say "Coming soon" in the live game.

## 9. Play on your phone
After publishing and making the game public (or adding yourself as a tester), open the Roblox app on your phone,
go to **Create**/**Profile → Creations**, and play it. The on-screen buttons appear automatically on touch screens.

## Changing the game later (for someone who codes)
The source is in `pirate-rpg/src`. Install **Rojo** (https://rojo.space), run `rojo serve` in `pirate-rpg`, and
connect with the Rojo Studio plugin; or run `rojo build -o build/TidesOfInfamy.rbxl` to rebuild the file.
Balance numbers (damage, prices, XP, drop rates) are all in `src/shared/Config/`.
