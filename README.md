# Tiddier

A tidying puzzle in bright cartoon 3D. A little room floats on a warm sky, its floor heaped with
chunky, outlined toys and things: books, socks, ducks, mugs, plants, toy cars and more. Put them
all away.

Play: https://chrisshawyeah.github.io/cubby-crew/ (the address keeps its old name, Cubby Crew, so links
and saved progress still work). The rooms page lists Chris's other games: Blockers and Swallower
(`MORE_GAMES` in `js/main.js`).

## How it plays

- **Tap a thing on top of a pile.** A thing is *free* when nothing rests on it. Things with
  something on them are shaded and only shake when tapped.
- **It goes into its cubby.** The shelf at the top holds three open cubbies, each for one kind
  ("Books 1/3"). A free thing goes into the leftmost open cubby of its kind that has room.
- **Or it waits in the basket.** When no open cubby wants it, it goes into the basket at the bottom
  (five or six slots).
- **A full cubby is carried off** and the next cubby in line slides into its place, taking every
  thing of its kind out of the basket (as many as it holds). The faded cubby at the end of the shelf
  shows which one is next. The same kind never has two cubbies on the shelf side by side.
- **Tidy the room**: fill every cubby. The bar under the room's name counts the things put away.
- **Out of room**: the basket is full and nothing free fits an open cubby. The card offers the
  helpers still left, or *Try again*, which deals the same room afresh.
- Drag the room sideways to turn it and see behind the piles. The two walls nearest you are left out
  so the room stays open whichever way it faces.

### Helpers

A few of each per room, no coins, no ads; the number on each button is how many are left.

| Helper | What it does |
|---|---|
| Lamp | Lights a pick from which the room can still be tidied (the planner below works it out from the board as it stands, with the helpers left). If it says to use +1 or the tongs, that button lights too. |
| Undo | Takes back the last pick, cubbies and basket included. |
| Tongs | The next tap may take any thing, even one with others on it; what rested on it drops down. Tap the tongs again to put them down. |
| +1 | One more basket slot, for the rest of the room. |

A room tidied with no helper at all earns a star on the room list.

### Rooms

Twelve rooms, opened one after another: Bedroom, Playroom, Kitchen, Bathroom, Study, Garage,
Laundry, Attic, Art studio, Greenhouse, Beach hut and Treehouse. The button at the top left shows
them all, with a tick for each tidied and a star for each tidied without helpers. Tapping the room's
name starts it again.

What the browser keeps (localStorage, `cubby-crew.*`, with a copy in memory when storage is
blocked): the rooms tidied and starred (`progress`), the room being played (`at`), the farthest room
opened (`reached`), the lessons already shown (`taught`), the sound setting (`sound`) and each room
left half-played (`game.7` for room 7: its picks, undos and lamps, replayed on the dealt room when it
comes back). A save from a room dealt differently since, or from older rules, is turned down with
"Room changed. Started again." (`levelPrint()` and `RULES` in `js/logic.js`).

`?level=7` at the end of the address opens room 7 once (and opens the rooms before it on the list).

A new version loads only between rooms (nothing picked yet, or the room just tidied), when the page
comes back into view (`checkForUpdate()` in `js/main.js`); the iPhone app in `ios-app/` asks for the
same check when it comes to the front.

## The rules in code

`js/logic.js` holds every rule and nothing else: no page, no 3D. The game, the tests and the test
players all play through it.

- `deal(spec)` deals a room from its line in `js/levels.js`: the cubbies (kinds and sizes), shuffled
  into a line; the things, one per place in a cubby, heaped into piles on a grid of half-cells, each
  resting on whatever it overlaps that was placed before it where their models meet (`meets` in
  `js/rest.js`; a corner the models do not reach holds nothing). `flip` decides how deep the things whose
  cubbies come first are buried (0: on top, easy; 1: at the bottom, hard) and `mess` how far the heap
  strays from that order.
- `start`, `pick`, `widen`, `canPick`, `stuck`, `won` play it.
- `solve` is the planner: a search that knows everything (the whole line of cubbies too), tries
  every free thing (those that fit first), the helpers when stuck, and remembers every board it has
  seen. Two shortcuts keep it fast and are both safe (the comment above it says why). It returns a
  winning line or proves there is none. `needs` finds the fewest helpers a room needs; `hint` is the
  lamp.
- `Game` keeps the boards for undo, counts the helpers used, and saves and restores a game as its
  list of picks.

## Proving the levels

`tools/players.mjs` holds two test players that see only what the screen shows:

- the *reader* puts in a thing that fits when there is one; otherwise it baskets a thing whose cubby
  is next in line, or (more often than not) one of a kind already waiting, or any free thing;
- the *random* player taps any free thing it can;
- the reader *helped* uses the lamp as the basket nears full, then +1 and the tongs when stuck.

Each level's line in `js/levels.js` says what it must measure: `needs` (the fewest helpers the
planner needs: 0 for every room, so each is proven tidy with no helper at all), and two bands for
the reader, without helpers (`reader`) and with them (`helped`). The curve: rooms 1 and 2 teach
(the reader always wins), 3 to 5 bring the basket into play (94% down to 56%), and from 6 a reader
seldom tidies a room without helpers (1% to 48%) but mostly does with them (55% to 98%), with 7, 8
and 10 kinder steps between the hard ones (6, 9, 11, 12).

    npm test                                # every rule, and every level against its line
    node tools/difficulty.mjs               # every level's measures (or: node tools/difficulty.mjs 7)
    node tools/pick-seeds.mjs 7 --write     # pick a seed for level 7 that passes its line, and save it
    node tools/pick-seeds.mjs 7 --list      # every passing seed up to 400, picks none
    node tools/pick-seeds.mjs 7 --set='{"basket":4}'   # try other settings without editing the file

## Add a level

1. Add a line to `LEVELS` in `js/levels.js` (copy the one closest to what you want). Pick its
   `room` from `ROOMS` and its `kinds` from `KINDS` in `js/models.js`: no two kinds in a room may
   share a main colour (the tests check). `keep` lists the cells by the back walls kept clear for
   the room's furniture.
2. Set its bands (`reader`, `helped`) where it should sit on the curve, and `seed: 1`.
3. `node tools/pick-seeds.mjs <its number> --write` finds a seed that passes, or prints the nearest
   miss; then loosen or tighten `flip`, `mess`, `basket`, `layers` or the cubby sizes and try again.
4. `npm test`.

A new kind of thing: an entry in `KINDS` in `js/models.js` whose `parts()` lists its rounded parts
(`js/toon.js` builds them, outlined and toon-shaded), with its name, height and its cubby's colour. A new room: an entry in `ROOMS` (floor, walls, trim and furniture) and, for
new furniture, a case in `furniture()`.

## Change it

No build step and nothing to install. Every file is plain JavaScript the browser loads as is.

| To change | Edit |
|---|---|
| The rules, the planner, the lamp, undo and saves | `js/logic.js` |
| The levels and their curve | `js/levels.js`, then `tools/pick-seeds.mjs` |
| The things, rooms and furniture | `js/models.js` |
| The 3D room: camera, light, shading of covered things, turning, tapping | `js/render.js`; the camera's framing (and the 44 px check) in `js/view.js` |
| The shelf, basket, helpers, cards, lessons, room list and what is kept | `js/main.js` |
| The look of the page | `css/game.css` |
| Sounds (all made in code) and the flying pictures, puffs and confetti | `js/audio.js`, `js/fx.js` (both from Crumble Crew) |

To try a change on your own computer, serve the folder and open it (the page loads modules, so
opening `index.html` straight from the disk does not work):

    npx serve .

A push to `main` runs the tests and puts the game live at the link above, with the commit stamped
into the page (`<meta name="build">`).

`verify/journeys.ts` holds three journeys for the video-verify engine, played on the live page with
real clicks where each thing shows (`window.cubby.stage.pointOf`): tidy the bedroom, run out of room
in the treehouse and get out with the helpers, and come back to a half-tidied kitchen after a reload.

## Where it comes from

An original game in the room-tidying sorting genre. It shares the genre's idea (tap clutter into
category bins, with a holding tray that must not overflow) and nothing else: its name, art, rooms,
levels, rules details, helpers and look are its own, built on Blockers' stack (three.js, sounds and
effects, the test-player approach). Its cartoon look (2026-12-02) is drawn in code: rounded parts,
three-tone toon shading and a warm brown outline, with no pictures made or taken from anywhere.
