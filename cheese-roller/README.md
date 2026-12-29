# Cheese Roller

A little mouse balances on a rolling wheel of cheese, under the real sky over Israel.

## Play

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install to play alone.

```bash
cd cheese-roller && npm start
```

The game opens in your browser (or go to http://localhost:5173).

- **Space**, touch or mouse: hold to charge, let go to jump. Hold longer to jump higher and farther.
- **Tap again in the air**: the mouse does a trick (backflip, handstand, super mouse and more).
- **Left and right arrows** (or A and D, or a swipe): steer on the mountain roads.
- **1-6**: try a sky (sunny, sunset, night, cloudy, rain, storm). **0** returns to the live sky.
- **M**: sound on or off.
- The longer you roll, the faster the cheese gets.

## Worlds

Milestones wait at 250, 550, 900 and 1300 metres, then every 450. Each one throws you through a portal into another world. A ramp picks the next world for you. A swing lets you choose: the mouse rocks while cards of all the other worlds are up, mountains included, and nothing else happens until you pick one (arrow keys and Space, a click or a tap) or press Surprise me. The second milestone is always a swing. In races the swings don't ask. The start screen shows a random world, and the run begins there; the others follow in a random order: The Boardwalk, Snowy Peaks, Candy Land, Crystal Cave, Cheese Moon, The Sunken City, Dragonfire Peak, Clockwork City, Neon Nights, The Golden Sands, Whispering Woods, Thunder Isles, Dino Valley, Haunted Hollow and The Toy Box.

The last ten are the busiest. Each has its own sky and floor, small moving islands, creatures or machines, and one giant artifact, such as a trident, a pyramid that comes apart or a talking tree. Colours and boardwalks are in `src/realms.js`, the islands there and in `src/isles.js`, the big things in `src/wonders.js` and `src/marvels.js`.

### The two mountains

The first or second portal opens on a mountain instead, the other mountain comes two portals later, and after that every third portal is one. There the camera swings behind the mouse, who rolls up **Mouse King Mountain** or down **Yeti Run** on a winding road with three lanes: steer around rocks, boulders, snowmen and penguins, jump over logs, fences and gaps, and fly off the glowing jump pads. A cave at the end leads back to the boardwalks. Races have no mountains. The rules are in `src/road.js`, the scenery in `src/mountain.js`.

The ground is random too: gaps, heights, traps, stairs and stepping stones are new every run, and so are the hills. Only the daily challenge gives everyone the same course and the same order of worlds.

- **Ramp**: just roll up it.
- **Swing**: jump off the end of the boardwalk to land on it. The second milestone is always a swing; later ones sometimes are.

Names, colours and scenery are in `src/lands.js`; the ramps, swings and flights are in `src/logic.js`.

## Tricks and cheese fever

Cheese, landed tricks and close calls fill the bar under the score. When it is full, **cheese fever** starts: for eight seconds the mouse leaves a rainbow and a magnet pulls in all the cheese. Tricks never change how high or far a jump goes, so every course stays fair.

Confetti, comic words, fireworks, wind and the rainbow are in `src/juice.js`; the meter and the tricks are in `src/main.js` and `src/character.js`. If the device asks for reduced motion, camera moves and wind are toned down.

## The Cats' Kingdom

Some milestones have no ramp and no swing, only a plate with a huge golden cheese and a sign that says FREE CHEESE. It is a trap: a giant paw grabs the mouse and takes it to the courtyard of the cats.

- **Shoot melted cheese** by clicking or tapping a cat. Hold to keep shooting. The space bar goes for the nearest cat.
- **Dodge** with the arrow keys or a swipe. There are three lanes. **Hop** over yarn and claws with the up arrow, W or a swipe up; a big paw reaches you in the air too. Yarn balls come rolling, and a red paw print shows where a big paw is about to land.
- You have **three hearts**, and get one back after each wave. Two waves of cats come first, then the Cat King.
- Beat the king and the portal to the next world opens. Each cat gives cheese.
- **Every cheese skin melts in its own way**: chili burns, blue cheese jumps from cat to cat, camembert splashes wide, and so on.

The **Cats' Kingdom** button on the start screen starts a run right in front of the trap. That skips the way there, so such a run never counts for the best score or the leaderboard, but its cheese is yours to spend. If you beat the king, the run goes on.

The first visit is easy; each later one in the same run is harder. It never happens in a race. The rules are in `src/den.js`, the drawing in `src/kingdom.js`. `node tools/den-test.mjs` lets robot players of different skill fight with every cheese.

## Story

The **Story** button opens a book of twenty-five pages. Three are open from the start; the rest turn up the first time you reach a world, catch a swing, touch a bubble, get a sweater, or meet a trap or fork. Find them all to open the last one. The words and pictures are in `src/lore.js`; the full story is in `LORE.md`.

## Powers

Roll or jump into a bubble to get its power for a few seconds.

- Round green bubbles help: **Magnet** (pulls in cheese), **Speed**, **Double jump** (press again in the air).
- Spiky purple bubbles cause trouble: **Slow**, **No cheese**, **Dizzy**, **Lights out**, **Seeing triple**.

Names and times are in `src/powers.js`.

## Races

**Race** puts two players on the same new course. First over the finish line (about 500 metres) wins, and a fall only costs a few seconds.

- **Find a rival** pairs you with whoever else is waiting. If nobody is, race Grandma Brie, the computer rival.
- **Invite a friend** gives you a link and a four letter code.

## Accounts and leaderboard

An account is a name and a password, no email. It carries cheese, skins and story pages between devices and puts scores on the leaderboard (best run, today's challenge, race wins). Races are open to guests, but only races between two accounts count as wins. A lost password can't be recovered.

These parts run on Netlify: `netlify/functions/api.mjs` (accounts and scores), `netlify/server/index.mjs` (live races) and `netlify/database/migrations` (the tables). To try them on your own computer, run `npm install` once with Node.js 22.12 or newer; `npm start` then runs them with a throwaway database.

If you change the course rules in `src/logic.js`, run `node tools/make-rival.mjs` so Grandma Brie learns the new courses.

To hide a rude name, add the word to `RUDE` in `netlify/lib/players.mjs`.

## Daily challenge

One course a day, the same for everyone, changing at midnight in Israel. It always starts on The Boardwalk, and so do races. Beat the goal score for a one-time cheese bonus, and copy your score to send to friends. A link ending in `#daily` opens it directly.

## Item shop

Cheese you collect is saved and buys skins, from the start screen or after a run. Tap anything to try it on.

- **Cheeses** leave a trail that shows how they really smell, from hazelnuts (Swiss) to old gym socks (Limburger).
- **Sweaters** are mostly for Christmas, and some come with a hat, antlers or lights.

To add or reprice an item, edit the lists in `src/skins.js` (cheeses) and `src/sweaters.js`.

## Notes

- Weather comes from [Open-Meteo](https://open-meteo.com) every 10 minutes. Without it, the sky follows the real time in Israel and stays clear.
- Every model, texture and sound is made in code. Three.js is included in `vendor/`.
- `npm test` lets a robot player finish 25 long random courses and the next 30 daily challenges, to prove every gap can be cleared. It also tests accounts, scores and races, which needs `npm install`.
