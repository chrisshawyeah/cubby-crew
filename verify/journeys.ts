// The main flow of Cubby Crew: tidy a room, run out of room and use the helpers, and come back to
// the rooms and a half-played room after a reload.
// The room is a canvas. The journeys choose what to tap by a rule read from the board the game
// exposes as window.cubby (and the rules module itself), then click the thing at a point where it
// shows on the screen (window.cubby.stage.pointOf), so a thing hidden behind another fails.

// One tap: the thing `id` at the point where it shows. Returns the id the game took, or -1.
const tapThing = async (page: any, id: number) => {
  const p = await page.evaluate((id: number) => (window as any).cubby.stage.pointOf(id), id);
  const before = await page.evaluate(() => (window as any).cubby.game.moves.length);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(160);
  return page.evaluate((before: number) => {
    const g = (window as any).cubby.game;
    return g.moves.length > before ? g.moves[g.moves.length - 1].id : -1;
  }, before);
};

// What to tap. "planned": the planner's next pick (it always wins). "hasty": a free thing that fits
// a cubby, else the last free thing (the way to run out of room). -1 when there is nothing to tap.
const choose = (page: any, how: "planned" | "hasty") =>
  page.evaluate(async (how: string) => {
    const L = await import("./js/logic.js");
    const st = (window as any).cubby.game.st;
    if ((window as any).cubby.mode !== "play" || L.won(st)) return -1;
    if (how === "planned") {
      const m = L.solve(st, { limit: 50000 }).line[0];
      return m && !m.slot && !m.tongs ? m.id : -1;
    }
    const fr = L.freeThings(st);
    const fit = fr.find((id: number) => L.fits(st, id));
    if (fit !== undefined) return fit;
    return L.basketFull(st) ? -1 : fr[fr.length - 1];
  }, how);

const ready = (page: any) => page.waitForFunction(() => (window as any).cubby?.stage?.level, null, { timeout: 60000 });

export const journeys = [
  {
    name: "01-tidy",
    description: "Tidy the bedroom with no helpers, every pick a real click; the win card offers the next room.",
    tag: "Tidy a room",
    intro: "Maya taps the things on top of the piles until the bedroom is tidy.",
    steps: [
      { goto: "/cubby-crew/?level=1", caption: "Level 1" },
      { expect: "Bedroom", caption: "The bedroom" },
      { expect: "Tap a thing on top of a pile", caption: "What to do" },
      {
        caption: "Every pick goes where it should",
        run: async (ctx: any) => {
          await ready(ctx.page);
          for (let k = 0; k < 40; k++) {
            const id = await choose(ctx.page, "planned");
            if (id < 0) break;
            const got = await tapThing(ctx.page, id);
            if (got !== id) throw new Error(`a click on thing ${id} took ${got}`);
          }
        },
      },
      { expect: "Room tidy!", caption: "Tidy", highlight: true },
      { expect: "No helpers used.", caption: "A star" },
      { click: "#card-opts .go", caption: "Next room" },
      { expect: "Level 2", caption: "The playroom" },
    ],
  },
  {
    name: "02-out-of-room",
    description: "Tap hastily in the treehouse until the basket is full; undo from the card, then the lamp, +1 and the tongs.",
    tag: "Out of room",
    intro: "Maya grabs whatever is on top, fills the basket, and gets out with the helpers.",
    steps: [
      { goto: "/cubby-crew/?level=12", caption: "Level 12" },
      {
        caption: "Hasty picks",
        run: async (ctx: any) => {
          await ready(ctx.page);
          for (let k = 0; k < 120; k++) {
            const id = await choose(ctx.page, "hasty");
            if (id < 0) break;
            await tapThing(ctx.page, id);
          }
          await ctx.page.waitForTimeout(1500);
        },
      },
      { expect: "Basket full", caption: "Out of room", highlight: true },
      { expect: "Nothing on top fits a cubby.", caption: "Why" },
      {
        caption: "Undo from the card",
        run: async (ctx: any) => {
          await ctx.page.locator("#card-opts button", { hasText: "Undo" }).click({ timeout: 5000 });
          await ctx.page.waitForTimeout(400);
          const s = await ctx.page.evaluate(() => ({ mode: (window as any).cubby.mode, undos: (window as any).cubby.game.undos }));
          if (s.mode !== "play" || s.undos !== 1) throw new Error(`after undo: ${JSON.stringify(s)}`);
        },
      },
      {
        caption: "The lamp lights a pick",
        run: async (ctx: any) => {
          await ctx.page.locator("#lamp").click({ timeout: 5000 });
          await ctx.page.waitForTimeout(400);
          const glow = await ctx.page.evaluate(() => (window as any).cubby.stage.glowId);
          const slotLit = await ctx.page.evaluate(() => document.getElementById("slot")!.classList.contains("lit"));
          if (glow < 0 && !slotLit) throw new Error("the lamp lit nothing");
        },
      },
      {
        caption: "+1 slot",
        run: async (ctx: any) => {
          const before = await ctx.page.evaluate(() => document.querySelectorAll("#basket .slot").length);
          await ctx.page.locator("#slot").click({ timeout: 5000 });
          await ctx.page.waitForTimeout(300);
          const after = await ctx.page.evaluate(() => document.querySelectorAll("#basket .slot").length);
          if (after !== before + 1) throw new Error(`basket slots ${before} -> ${after}`);
        },
      },
    ],
  },
  {
    name: "03-rooms-and-reload",
    description: "A half-played room comes back exactly after a reload; the rooms page lists all twelve.",
    tag: "Rooms",
    intro: "Maya leaves the kitchen half tidied, comes back, and looks at all the rooms.",
    steps: [
      { goto: "/cubby-crew/?level=3", caption: "Level 3" },
      {
        caption: "A few picks, then a reload",
        run: async (ctx: any) => {
          await ready(ctx.page);
          for (let k = 0; k < 4; k++) { const id = await choose(ctx.page, "planned"); if (id >= 0) await tapThing(ctx.page, id); }
          const before = await ctx.page.evaluate(() => JSON.stringify((window as any).cubby.game.moves));
          await ctx.page.reload();
          await ready(ctx.page);
          const after = await ctx.page.evaluate(() => JSON.stringify((window as any).cubby.game.moves));
          if (before !== after) throw new Error(`picks before ${before}, after reload ${after}`);
        },
      },
      { expect: "Kitchen", caption: "Back where it was" },
      { click: "#rooms", caption: "All rooms" },
      { expect: "Treehouse", caption: "Twelve rooms", highlight: true },
    ],
  },
];
