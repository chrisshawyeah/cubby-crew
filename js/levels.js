// The levels, in order. Each line deals one room (deal() in js/logic.js says what every setting
// does); `seed` picks the deal, and `node tools/pick-seeds.mjs <level> --write` picks a seed that
// passes the level's checks (`node tools/tune.mjs <level> --set=...` tries settings over many seeds
// first). The checks (tools/players.mjs plays them; test/levels.test.mjs runs them):
//   needs    the fewest helpers the planner needs to win. Every level here is 0: each room is proven
//            tidy with no helper at all, so none is ever impossible.
//   reader   the share of plays a test player who reads the shelf (and only what the screen shows)
//            wins with no helpers, [least, most] ...
//   helped   ... and when it uses the level's helpers as a player would: the lamp when the basket
//            is nearly full, then +1 and the tongs when stuck.
// The curve: levels 1 and 2 teach and nearly always win; 3 to 5 bring the basket into play; from 6
// a room is one a player who reads the shelf seldom tidies without helpers but mostly does with
// them (6, 9, 11 and 12 most of all), with 7 and 10 a little kinder before the next step up.
// Level 12 is the first room announced as hard (`hard`, a badge on the page).
// The size (17 December 2026: every room at least three times what it was): floors of 9 by 9 cells
// on levels 1 and 2 and 11 by 10 from 3 (5 by 5 and 6 by 6 before); 36 things on level 1, rising
// level by level, never down, to 200 on level 12 (12 to 53 before), in 5 kinds at first, more on
// every level but one (5, 7, 10, 11, 12, 14, 15, 16, 17, 17, 18) and 20 at the end (no two kinds in
// a level share a main colour, and there are 20). Cubbies hold 3 things on levels 1 to 3, 3 or 4 on
// level 4, 4 on level 5 and about 5 from level 6 (5, or 4 or 5, or 5 or 6), so a level is 12 to 40
// cubbies; each kind has 2 or 3 of them (`per`; 4 for level 4's first kind, 1 for level 11's last).
// About half the things start with something resting on them on levels 1 to 5 (46% to 53%), three
// in five on 6 to 10 (59% to 63%) and seven in ten on 11 and 12 (73%, 72%) (a thing rests on
// another only where their models meet: deal() in js/logic.js).
// With 30 to 40 cubbies in a line, burying the first cubbies' things deep (a high `flip`, as the
// small rooms did) leaves the reader next to no wins; the big rooms are made hard by many kinds and
// taller heaps instead, with the first cubbies' things mostly near the top and little `mess`.
// Rooms are the 3D scenery (ROOMS in js/models.js, drawn by js/render.js); kinds are the things
// (KINDS in js/models.js). The room's furniture stands in the decorated margin outside the floor,
// so `keep` (cells kept clear for furniture on the floor, the first its corner) is empty.
export const LEVELS = [
  { name: 'Bedroom', room: 'bedroom', kinds: ['book', 'sock', 'teddy', 'ball', 'duck'], per: [3, 3, 2, 2, 2], size: 3, open: 3, basket: 6,
    grid: [9, 9], piles: 4, layers: 3, flip: 0, mess: 0.3, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.97, 1], helped: [0.97, 1], seed: 1 },
  { name: 'Playroom', room: 'playroom', kinds: ['duck', 'block', 'ball', 'train', 'robot', 'teddy', 'car'], per: [3, 3, 3, 3, 2, 2, 2], size: 3, open: 3, basket: 6,
    grid: [9, 9], piles: 9, layers: 3, flip: 0.2, mess: 0.4, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.9, 1], helped: [0.95, 1], seed: 25 },
  { name: 'Kitchen', room: 'kitchen', kinds: ['mug', 'teapot', 'donut', 'bottle', 'plant', 'apple', 'duck', 'book', 'piggy', 'cap'], per: 3, size: 3, open: 3, basket: 5,
    grid: [11, 10], piles: 30, layers: 3, flip: 0.2, mess: 0.2, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.75, 0.95], helped: [0.9, 1], seed: 37 },
  { name: 'Bathroom', room: 'bathroom', kinds: ['duck', 'bottle', 'seashell', 'plant', 'mug', 'cap', 'sock', 'book', 'ball', 'rocket', 'teddy'], per: [4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], size: [3, 4], open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 3, flip: 0, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.6, 0.85], helped: [0.85, 1], seed: 6 },
  { name: 'Study', room: 'study', kinds: ['book', 'crayon', 'headphones', 'clock', 'plant', 'apple', 'mug', 'robot', 'rocket', 'piggy', 'kite', 'trumpet'], per: [3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2], size: 4, open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 3, flip: 0.2, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.45, 0.75], helped: [0.8, 1], seed: 41 },
  { name: 'Garage', room: 'garage', kinds: ['car', 'ball', 'shoe', 'bottle', 'rocket', 'cap', 'robot', 'block', 'train', 'kite', 'teddy', 'duck', 'book', 'dinosaur'], per: [3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], size: 5, open: 3, basket: 5,
    grid: [11, 10], piles: 9, layers: 4, flip: 0.15, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.05, 0.3], helped: [0.6, 0.95], seed: 13 },
  { name: 'Laundry', room: 'laundry', kinds: ['sock', 'shoe', 'cap', 'teddy', 'bottle', 'book', 'dinosaur', 'duck', 'ball', 'headphones', 'piggy', 'seashell', 'plant', 'car', 'train'], per: [3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], size: [4, 5], open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 4, flip: 0, mess: 0, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.35, 0.65], helped: [0.75, 1], seed: 36 },
  { name: 'Attic', room: 'attic', kinds: ['clock', 'gift', 'book', 'teddy', 'rocket', 'kite', 'ball', 'drum', 'trumpet', 'train', 'robot', 'teapot', 'dinosaur', 'crayon', 'cap', 'block'], per: [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], size: 5, open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 4, flip: 0, mess: 0.05, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 1, slot: 1 }, needs: 0, reader: [0.2, 0.5], helped: [0.65, 1], seed: 26 },
  { name: 'Art studio', room: 'studio', kinds: ['crayon', 'mug', 'block', 'apple', 'piggy', 'trumpet', 'book', 'bottle', 'headphones', 'kite', 'teapot', 'seashell', 'robot', 'rocket', 'teddy', 'ball', 'sock'], per: 2, size: 5, open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 4, flip: 0.15, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.03, 0.25], helped: [0.5, 0.9], seed: 4 },
  { name: 'Greenhouse', room: 'greenhouse', kinds: ['plant', 'apple', 'bottle', 'duck', 'mug', 'clock', 'cap', 'ball', 'train', 'dinosaur', 'kite', 'teapot', 'seashell', 'book', 'rocket', 'piggy', 'teddy'], per: [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], size: 5, open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 5, flip: 0, mess: 0.05, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.15, 0.4], helped: [0.55, 0.95], seed: 6 },
  { name: 'Beach hut', room: 'beach', kinds: ['ball', 'duck', 'cap', 'shoe', 'bottle', 'donut', 'apple', 'rocket', 'seashell', 'kite', 'book', 'teddy', 'dinosaur', 'plant', 'train', 'trumpet', 'headphones', 'robot'], per: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1], size: [5, 6], open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 6, flip: 0, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.02, 0.2], helped: [0.45, 0.85], seed: 38 },
  { name: 'Treehouse', room: 'treehouse', kinds: ['rocket', 'car', 'teddy', 'crayon', 'headphones', 'book', 'ball', 'dinosaur', 'bottle', 'cap', 'sock', 'block', 'shoe', 'robot', 'kite', 'piggy', 'train', 'teapot', 'trumpet', 'seashell'], per: 2, size: 5, open: 3, basket: 5,
    grid: [11, 10], piles: 10, layers: 6, flip: 0, mess: 0.1, keep: [],
    helpers: { lamp: 3, undo: 3, tongs: 2, slot: 1 }, needs: 0, reader: [0.01, 0.15], helped: [0.4, 0.8], hard: true, seed: 22 },
];
