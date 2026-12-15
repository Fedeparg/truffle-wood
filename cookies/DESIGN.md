# Cookie Planet (working title): learning prototype

**Why it exists (owner, Dec 15):** grandma's game is paused because we couldn't find a payment loop that feels satisfying. Instead we build an incremental whose economy we already know works, the Quadrillion Carrots structure, and learn from it what's fun before going back to grandma.

**Rule:** we take the *structure* (pull → collect → carry → sell, robots per step, fields that open up). The name, world, art, characters, tools and jokes are our own. We copy no content from that game.

Marks: ✅ decided by the owner · 💡 my default (rule 3), change freely.

## The loop
- ✅ A chocolate planet covered in **cookies**. ✅ Every cookie is a **physics object**.
- 💡 Cookies sit half-sunk in the dough ground. **Click to pull one out**, and it pops loose with physics.
- ✅ Pick up loose cookies **by hand** at first, into your **pocket**, which has limited room.
- ✅ Carry them to an **oven**. Ovens are scattered around the planet. ✅ Dropping cookies in pays **coins** at once.
- ✅ **Different cookie types, each worth a different amount.**

| Cookie | Coins | Where |
|---|---|---|
| Butter | 1 | field 1 |
| Chocolate chip | 3 | field 1, rarer |
| Double chocolate | 8 | field 2 |
| Sandwich cookie | 20 | field 3 |
| Golden cookie | 100 | rare, hidden |

💡 These coin values are placeholders.

## Upgrades (coins)
- ✅ Grab **more than one cookie at a time**.
- ✅ A **bigger pocket**.
- 💡 Pull faster.
- 💡 Walk faster.
- 💡 Ovens pay more.
- 💡 Later, tools that split by job:
  - a **spatula** that pops out a whole patch but leaves the cookies loose;
  - a **cookie vacuum** that sucks up loose ones but can't pull buried ones.

## Robots
✅ Robots collect cookies. 💡 There is one kind per step, each bought and upgraded with coins:
- **Popper**: pulls buried cookies out.
- **Picker**: gathers loose cookies into a jar.
- **Carrier**: takes full jars to the nearest oven.

## World
- ✅ A **closed map with a clear edge**: a ring of chocolate mountains.
- ✅ Zones open one by one. **Finishing a zone gives you an item**, and that item is what lets you into the next zone.
- 💡 Each key item is also useful in play, not just a key.

💡 Proposed zones:

| # | Zone | Cookies | Barrier into it | Item that opens it (won in the previous zone) |
|---|---|---|---|---|
| 1 | Butter Meadow (start, with the first oven) | butter, chocolate chip | – | – |
| 2 | Chip Hills | double chocolate | a river of milk | **Wafer plank**: a bridge you can also lay over other gaps |
| 3 | Caramel Canyon | sandwich | a wall of hard caramel | **Kitchen blowtorch**: melts caramel, and in zone 3 frees cookies stuck in caramel |
| 4 | Frosting Peaks | golden | high cliffs | **Marshmallow boots**: big bouncy jumps, which also reach hidden cookies everywhere |

- 💡 Finishing a zone means pulling a set number of cookies there, shown on a counter at the zone gate.
- 💡 The ending is open. A gag at the top of the peaks.

## Look
- ✅ Vegetation is made of sweets: **cotton-candy trees** with pale pink puffs on pretzel trunks, lollipop flowers and liquorice grass. More kinds to come.
- 💡 The ground is milk-chocolate dough with sprinkles, and the mountains are dark chocolate with frosting caps.
✅ The cel shading we agreed for grandma: Breath of the Wild style, thin outlines. First person.

## Tech
- 💡 It lives in this repo as a second page, `/cookies/`. It reuses the look code and shares nothing else with grandma's game.
- 💡 Physics library **Rapier** (`@dimforge/rapier3d-compat`): free (Apache-2.0) and fast with hundreds of bodies. Not installed yet: waiting for the owner's OK.
- 💡 Physics stays affordable because cookies that stop moving go to sleep, and big piles are capped.
- 💡 Autosave to localStorage every 30 s and when the tab is hidden.

## First playable (built Dec 15)
It's at http://localhost:5173 (the root address now redirects to `/cookies/`; grandma's game is at `/grandma/`).
- The Picker robot both picks cookies up and bakes them; the Carrier step is merged into it for now.
- Right-click throws a cookie, and anything that lands in the oven mouth gets baked.

Original scope:
1. One field of butter and chocolate-chip cookies.
2. One oven.
3. Pulling, picking up and the pocket.
4. Coins and three upgrades: multi-grab, pocket size and pull speed.
5. One robot, the Picker.

No zones, secrets or other robots yet.
