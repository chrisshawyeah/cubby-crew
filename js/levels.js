// The levels, in order. Each line deals one room (deal() in js/logic.js says what every setting
// does); `seed` picks the deal, and `node tools/pick-seeds.mjs <level> --write` picks a seed that
// passes the level's checks. The checks (tools/players.mjs plays them; test/levels.test.mjs runs them):
//   needs    the fewest helpers the planner needs to win. Every level here is 0: each room is proven
//            tidy with no helper at all, so none is ever impossible.
//   reader   the share of plays a test player who reads the shelf (and only what the screen shows)
//            wins with no helpers, [least, most] ...
//   helped   ... and when it uses the level's helpers as a player would: the lamp when the basket
//            is nearly full, then +1 and the tongs when stuck.
// The curve: levels 1 and 2 teach and nearly always win; 3 to 5 bring the basket into play; from 6
// a room is one a player who reads the shelf seldom tidies without helpers but mostly does with
// them (6, 9, 11 and 12 most of all), with 7 and 10 a little kinder before the next step up.
// Rooms are the 3D scenery (ROOMS in js/models.js, drawn by js/render.js); kinds are the things
// (KINDS in js/models.js). `keep` holds the room's furniture: the first cell is its corner.
export const LEVELS = [
  { name: 'Bedroom', room: 'bedroom', kinds: ['book', 'sock', 'teddy', 'ball'], per: 3, size: 3, open: 3, basket: 6,
    grid: [9, 9], piles: 9, layers: 2, flip: 0, mess: 0.3, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.97, 1], helped: [0.97, 1], seed: 1 },
  { name: 'Playroom', room: 'playroom', kinds: ['duck', 'block', 'ball', 'car', 'teddy'], per: [6, 3, 3, 3, 3], size: 3, open: 3, basket: 6,
    grid: [9, 9], piles: 9, layers: 3, flip: 0.2, mess: 0.4, keep: [[0, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.9, 1], helped: [0.95, 1], seed: 1 },
  { name: 'Kitchen', room: 'kitchen', kinds: ['mug', 'apple', 'donut', 'bottle', 'plant'], per: 6, size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 3, flip: 0.4, mess: 0.5, keep: [[0, 0], [1, 0], [2, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.75, 0.95], helped: [0.9, 1], seed: 12 },
  { name: 'Bathroom', room: 'bathroom', kinds: ['duck', 'bottle', 'sock', 'plant', 'mug'], per: 6, size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 3, flip: 0.5, mess: 0.5, keep: [[0, 0], [0, 1]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.6, 0.85], helped: [0.85, 1], seed: 1 },
  { name: 'Study', room: 'study', kinds: ['book', 'crayon', 'mug', 'clock', 'plant'], per: [9, 6, 6, 6, 3], size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 3, flip: 0.6, mess: 0.45, keep: [[0, 0], [1, 0], [0, 1]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.45, 0.75], helped: [0.8, 1], seed: 4 },
  { name: 'Garage', room: 'garage', kinds: ['car', 'ball', 'shoe', 'bottle', 'rocket', 'cap'], per: 6, size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 4, flip: 0.8, mess: 0.3, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.05, 0.3], helped: [0.6, 0.95], seed: 22 },
  { name: 'Laundry', room: 'laundry', kinds: ['sock', 'shoe', 'cap', 'teddy', 'bottle', 'book'], per: 6, size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 3, flip: 0.6, mess: 0.5, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.35, 0.65], helped: [0.75, 1], seed: 7 },
  { name: 'Attic', room: 'attic', kinds: ['clock', 'gift', 'book', 'teddy', 'rocket', 'block'], per: 6, size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 4, flip: 0.7, mess: 0.4, keep: [[0, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.2, 0.5], helped: [0.65, 1], seed: 13 },
  { name: 'Art studio', room: 'studio', kinds: ['crayon', 'mug', 'block', 'apple', 'clock', 'cap', 'book'], per: 6, size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 3, flip: 0.85, mess: 0.3, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.03, 0.25], helped: [0.5, 0.9], seed: 275 },
  { name: 'Greenhouse', room: 'greenhouse', kinds: ['plant', 'apple', 'bottle', 'duck', 'mug', 'clock'], per: [9, 6, 6, 6, 6, 6], size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 4, flip: 0.7, mess: 0.4, keep: [[0, 0], [0, 1]],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.15, 0.4], helped: [0.55, 0.95], seed: 5 },
  { name: 'Beach hut', room: 'beach', kinds: ['ball', 'duck', 'cap', 'shoe', 'bottle', 'donut', 'apple'], per: 6, size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 4, flip: 0.85, mess: 0.3, keep: [[0, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.02, 0.2], helped: [0.45, 0.85], seed: 16 },
  { name: 'Treehouse', room: 'treehouse', kinds: ['rocket', 'car', 'teddy', 'crayon', 'gift', 'book', 'ball', 'block'], per: 6, size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 12, layers: 4, flip: 0.85, mess: 0.3, keep: [[0, 0], [1, 0]],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.01, 0.15], helped: [0.4, 0.8], seed: 14 },
];
