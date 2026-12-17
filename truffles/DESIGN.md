# Truffle Wood: design (draft, Dec 15)

Status: 💡 draft from the owner and Ana's voice pitch. Confirm before building.
Cookie Planet (`cookies/`) is paused; its loop and code are the starting point.

## 1. Pitch ✅ (owner)
First-person 3D incremental in the browser: you **collect truffles** in an **autumn forest**, helped by **truffle pigs** (the workers that replace the robots).

## 2. Look ✅ (owner), details 💡
- Autumn: trees with **real-looking leaves** (not blobs or cones), leaves **falling as cute particles**.
- A **lovely sunset**: warm colours, golden light, "pleasing to the eye".
- ✅ (owner) Style target: **Zelda BotW cel shading or A Short Hike**. Must run in the browser but look high-end ("like Unreal").
- ✅ Free models from outside are welcome (CC0 / free licence).
- References gathered: `research/truffles-look.md`.
- 💡 Ground: leaf litter, moss, mushrooms, fallen logs; oak and hazel trees (that is where truffles grow).

## 2b. Pigs ✅ (owner)
- Super cute. One kind: pink pig with a small brown patch over one eye (original design, inspired by the cartoon pigs the owner likes; not a copy of any show's character).
- Another kind: Vietnamese pot-bellied mini pigs.

## 2b2. Pigs: feel ✅ (owner)
- Pigs have their own sound effects (oinks, sniffs, snuffles).
- You can **pet** them and they're nice to you.
- 💡 Later, separate feature: pick a pig up and throw it (e.g. off a ravine).

## 2d. World variety ✅ (owner)
- Not all dense forest: some areas with **clearings** for variety.
- Truffles grow under trees, in the shade (owner's hunch, matches real truffles: on oak/hazel roots). 💡 So clearings hold fewer or no truffles; they're for the view, a path, the selling spot or a pig pen.
- **God rays**: sunbeams through the leaves. A must-have visual.

## 2e. Sound ✅ (owner)
- Very soft footstep sound.
- Original soundtrack, composed in-house: chill, autumn sunset, countryside. Mood reference: the calm village themes of Zelda BotW (original music, not a copy).

## 2c. Truffles ✅ (owner)
- They are what you see most, so they need a good model; designed in-house (no free model expected).
- Small variation in shape and size, but all the same kind (like the carrots in Quadrillion Carrots).
- The world is **full of truffles**. You start by hand (it's an incremental).
- Reference (real truffles): roughly round, lumpy tuber, 3–8 cm; black/Burgundy ones are dark brown-black and covered in small pyramid-shaped warts; inside is marbled with pale veins. White truffles are smoother and pale ochre.

## 3. Is autumn right for truffles? ✅ yes
- White truffle (Alba): September to December.
- Burgundy truffle: September to December.
- Black Périgord truffle: winter, December to March. Could be a later zone or season.

## 4. Core loop 💡 (taken from Cookie Planet, to be confirmed)
✅ (owner) You start alone, digging by hand. ✅ Truffles are **plentiful and visible**, not hidden: searching isn't fun.
✅ (owner) **Special truffles** appear at random with a very low chance and are worth a bit more; one upgrade raises that chance.
💡 Pig role (open): (a) the workers that dig for you; (b) they also sniff out **rare hidden truffles** (white, black) that you can't see, worth far more.
1. Truffle mounds poke out around tree roots everywhere; you dig them up by hand.
2. Carry them in your basket, sell them (e.g. at a village market stall or a truffle buyer's cart) for coins.
3. Coins buy upgrades: bigger basket, faster digging, a better nose (shows truffles farther away), and pigs.
4. Pigs wander, sniff out truffles, dig them and bring them back. 💡 Twist: a pig tries to eat the truffle if you're not near, like real truffle pigs.
5. New zones open with a key item (as in Cookie Planet).

## 5. Open questions (taste, for the owner)
- What the pigs are for (see section 4).
- Where you sell them.
- Are pigs bought, or found and tamed in the forest?

## 6. Feedback on the first truffle test (owner, Dec 15)
- Truffle reads as "a turd the size of Mordor": too big and too low-res (blotchy). Needs finer, crisper detail and a smaller scale.
- Ground leaves: keep them, but they should react a little when you walk (a light breeze kicks them up). Flat particles, but with a bit of volume (curled).
- ✅ **Grass on the ground** even in autumn: the plain brown ground "ruins everything". The colours are otherwise fine.
- ✅ Leaves translucent when the sun is behind them (subsurface scattering / translucency).
- ✅ The sun must be visible in the sky.
- Owner asks: is there a real engine for browser games, so we don't build everything from scratch? (see answer in chat; decision pending)

## 7. Tech decisions (Dec 15)
- ✅ Engine: stay on **Three.js** (owner left it to me). Reasons: our toon pipeline and code are already here; what was missing were effects, now added via libraries.
- ✅ `postprocessing` (pmndrs, Zlib): god rays, bloom, vignette, ACES tone mapping.
- ✅ `@dgreenheck/ez-tree` (MIT): real branching oak trees with wind sway; we add autumn tints and sun translucency.
- Grass: 170k instanced blades with wind sway and translucency; cleared around each truffle so they stay visible.
- Truffles: clustered under trees on dirt patches (owner: they were hidden and too spread out).
- Pigs: procedural, `truffles/pig.js`, preview at `/truffles/pig.html`.

## 8. Playtest feedback round 2 (owner + external tester, Dec 15)
- ✅ Truffle sense is no longer unlimited: F = a **sniff pulse** (ring spreads from you, truffles inside glow a few seconds, then cooldown). Levels: radius 9→21 m, glow 3→5 s, cooldown 19→7 s.
- ✅ Grass much shorter (same density) so truffles show.
- ✅ Footsteps sound by ground: grass swish, crunchy leaf litter under trees, muffled dirt on the new path. More ground types later.
- ✅ Boundary is a visible bush hedge (was an invisible wall). Tree trunks block you. Jump with Space.
- ❌ Tried: dense "truffle beds" (packed soil patches you clear for a bonus). Owner rejected: looks like rabbit droppings, too obviously game-y. Reverted.
- Open: owner wants more volume and the satisfaction of clearing an area / visible progress, but in a natural-looking way.

## 9. Progress you can see (owner, Dec 15)
- ✅ Forest remembers you: each picked truffle leaves a small hole (until it regrows). After 15 truffles under a tree, mushrooms sprout there; after 45, wildflowers. Permanent, saved. (Owner: "depends how it's done": judge in play.)
- ✅ The cart grows with lifetime earnings: cart → cart with crates (40, +10% price) → market stall with bunting and lanterns (150, +25%) → truffle stall with striped awning (500, +50%).
- ✅ (owner, assumed from Quadrillion Carrots) **Zones with keys**: finishing a zone earns an item that opens the next zone. Next step: zone 2 behind a gate in the hedge. 💡 Key idea: the zone-1 key is bought at the truffle stall tier or earned at N truffles harvested in zone 1.
- ✅ (owner) **Picked truffles never come back**: gone for good, their hole stays. Truffle placement is seeded so picks persist across saves. (Makes each zone finite, which suits zones + keys.)

## 10. Engine: Babylon.js ✅ (owner, Dec 15)
- Owner compared both and chose **Babylon** (richer look). `truffles/babylon.html` is now the game; the Three.js version (`truffles/index.html`) is frozen and will be dropped.
- Owner measured ~30 FPS in their Chrome: performance pass in progress (target 60 on a retina laptop).
- ✅ (owner) Player-facing graphics settings menu: presets Low/Medium/High/Ultra/Auto plus individual toggles, saved.

## 11. Upgrades: many small, separate ones ✅ (owner)
- "Only one button for truffle sense" felt thin: every property is its own upgrade with levels, for a stronger sense of progression. Grouped like tools in the shop:
  - Hands: Steady hands (hold), Quick fingers (pick speed), Long arms (reach), Scoop (pick several at once).
  - Basket: Bigger basket (capacity, 15 levels).
  - Boots: Comfy boots (walk speed).
  - Nose: Truffle sense (unlock F sniff), Wide sniff (radius), Lingering scent (glow time), Fresh nose (cooldown), Keen nose (special truffle chance).
- Shop shows current → next value for each.

## 12. Pigs in the game ✅ (owner): must go in next
- Ported to Babylon (`truffles/pig-bjs.js`, preview `pig-bjs.html`).
- ✅ (owner) Pigs already stand in **predefined spots** on the map. Hired pigs are **autonomous** and can be petted. They have **pig sounds**: oink, snort while sniffing, contented grunt, happy double-oink when petted, a squeal on finding a truffle, and a snore when asleep. These are synthesized procedurally in `pig-sound.js`. 💡 Later idea (owner, not now): picking pigs up.
- ✅ (Ana) A pig that digs up a **white truffle** gets excited: a happy hop, a squeal followed by a happy oink, a sparkle burst, and a toast. White truffles are worth more (12 vs 1). Pigs can be found **asleep** at their spots.
- ✅ (owner, later change) **Pigs are hired with coins**, not truffles. Paying in truffles forced you to carry 40+ of them and couldn't use crate truffles. You still find them in the world and hire them there.
- ~~(owner) **Pigs are found, not bought from a menu.**~~ The payment part is superseded; finding them still applies. You meet a pig in the forest (asleep under a tree, snuffling around) and **hire it by paying truffles from your basket**, not coins. Pigs are truffle pigs, so truffles are their wage. This keeps you in the manual-picking loop: to hire you must go pick.
- Defaults (mine, to judge in play):
  - ✅ (owner) **Pigs are rare: 5–8 in the whole game.** (owner) **Zone 1 has no pigs**: you do it all by hand. The first pigs are in zone 2 (pink, 10 truffles; potbelly, 40), and later zones add 1–2 each. Dev flag `?pigs` spawns test pigs in zone 1.
  - ✅ (owner) **Pig upgrades are the heart of the mid-game**, and every pig gets its own. Planned: nose (action radius), digging speed, walking speed, carry amount, crate size, a white-truffle nose, and "Follow me" (herding).
  - ~~Carries to the cart and auto-sells~~. Replaced by the owner's rules below.
- ✅ (owner) **Every animation has a reason.**
  - Wild pigs are found asleep. They wake up surprised when you come near, then stay awake watching you until you hire them.
  - (owner) A pig sleeps **only** when there are no truffles in its radius, for example when the zone is finished and the next one is locked. Walking away does not make it sleep.
  - Hired pigs walk when going somewhere, sniff while searching or digging, are happy when petted, and are surprised then happy when they find a white truffle.
- ✅ (owner) **Action radius.** Each pig works inside a radius around its home spot (10 m to start; a pig-nose upgrade will raise it). It can't smell truffles outside it. When nothing is left, it goes home and sleeps.
  - Truffles go into a crate at the pig's home. You collect them into your basket (E) and sell them yourself. This keeps you in the loop.
  - 💡 Later: a "Follow me" upgrade lets you herd pigs to another spot or zone, like a shepherd.
  - Pigs can be petted (happy animation and a snort).
  - The Pigs tab in the shop shows your pigs and their stats. Pig upgrades (speed, carry, nose) come later.
- 🔧 Dev: a `?preset=mid` URL that loads a mid-game save, so the owner can test pigs without replaying from zero.

## 13. Big idea under consideration (owner): multiplayer, you ARE a truffle pig
- Players are truffle pigs looking for truffles and hiring other truffle pigs. Premise change, owner decides.
- ✅ (owner) **Peer-to-peer with session codes, no central server** (the game is free): the host gets a short code, friends type it to join. Trystero fits this exactly (public relays only introduce the peers; game data goes direct).
- Research done (`research/truffles-multiplayer.md`): feasible for free. Trystero P2P (no server) with one player hosting; fallback a tiny relay on the owner's PC via Cloudflare Tunnel. Co-op, shared coins. Built in after the single-player loop is fun.

## 14. Shop redesign ✅ (owner, Dec 15)
- The old list overflowed the screen. It now has tabs (**You · Pigs · Stall**), each holding grouped rows. Every group and every upgrade gets its own cute icon, and each row shows level pips and a cost. Hovering a row opens a side panel with:
  - a big icon;
  - the stat as current → next value, which is the only step the player sees;
  - a bar chart of every level;
  - a Buy button.
- The Stall tab shows tiers, progress to the next tier, and lifetime stats.
- References: Cookie Clicker's icon store with a hover tooltip of stats; the shop tabs in Melvor Idle and Stardew Valley; A Short Hike's warm, chunky UI.
- In progress, in parallel: icon polish (`shop-icons.js`) and an economy balance pass (`sim.js` → `BALANCE.md`).

## 15. HUD & polish notes (owner, Dec 15)
- ✅ HUD uses icons instead of words: a coin stack (with one coin leaning on it) for money, and the basket for carried truffles. No translation needed.
- ✅ Fonts: Fraunces (soft, wonky) for the title, Fredoka for headings and numbers, Nunito for body text. All OFL, via @fontsource.
- 🔧 Dev only: the controls help line at the bottom and the FPS counter (top-right, next to ⚙). Remove both in the final build.
- ⚠️ The Low graphics preset loses the charm. Cut invisible costs first, never the identity (sky, god rays, colours, outlines).

## 16. Soundtrack & audio settings (owner, Dec 15)
- ✅ Basic original soundtrack for the game: autumn sunset, chill, in the spirit of a BotW village theme (no copied melodies). Composed in code (`music.js`, Tone.js): soft FM electric piano, plucked guitar, upright bass, breathy flute, reverb. 2–3 minutes with generative variation so it loops without tiring, plus a quiet nature ambience layer (wind, distant birds).
- ✅ The settings menu gets an Audio section with Master, Music and Sound effects sliders, saved.

## 17. Pig roles and crates as objects ✅ (owner, Dec 15)
- **Pink pigs dig.**
  - When hired, they appear wearing **two little wicker panniers, one on each side** (owner: pigs can't look up, so no back basket and no tossing). They pick each truffle up in their mouth and turn to drop it into a side pannier.
  - (owner) When the basket is full, it becomes a crate **right where the pig is standing**, with no trip home. The pig then keeps digging.
  - **Basket size = crate size**: one variable.
- **Black pot-bellied pigs haul.**
  - They take full crates to the cart, where the crates sell automatically as one batch.
  - Upgrades: crates carried at once, walking speed, fetch radius.
- **A crate is its own object.**
  - You can pick one up (one at a time, walking a bit slower) and sell it at the cart as a batch.
  - Crates are saved.
- Replaces the earlier "crate at home, collect with E" flow and my truffle-pile proposal.

## 18. Selling posts (owner, Dec 15)
- ✅ (owner) You shouldn't always have to walk back to the one cart. Each zone has **specific selling spots that you unlock by paying coins**. Once one is unlocked, you can sell there.
- Defaults (mine):
  - Zone 1 has the starting cart plus one locked buyer's stand deeper in the grove, costing 150.
  - Hauler pigs deliver to the nearest unlocked post.
  - The stall tier bonus stays global, based on lifetime earnings.
  - Posts are defined as data, one list per zone.

## 19. Movement and secrets (owner, Dec 15)
- (owner) The player gets movement upgrades, because the plan includes hidden spots and areas you need to jump and move around to reach. They hide secrets, such as buried chests that give coins directly.
- Movement upgrades in the Boots group, marked `explore` so the economy bot ignores them:
  - **Springy soles:** jump height 0.85 m → 1.6 m.
  - **Hop again:** double jump.
  - **Trotting:** hold Shift to run, ×1.3 → ×1.6.
- Next (to design): secret spots per zone, a ledge/rock parkour route, and buried chests found by digging or sniffing.

## 20. Digging truffles out + the truffle machete ✅ (owner, Dec 15)
- (owner) Picking a truffle shouldn't be instant. Truffles are buried and you have to dig them out (hold), like pulling the cookies out before. This gets faster with Hands upgrades and with tools.
- (owner) Tool: the **truffle machete** (real tool: a narrow spade for digging without damaging the truffle). It digs faster, and an area upgrade lets you dig out several at once.
- 💡 My proposal:
  - **Dig-out.** Hold click on a truffle and a ring fills on it. Base time by hand is ~1.2 s. Releasing keeps the progress. When it's done, the truffle pops out with a small jump.
  - **Hands:**
    - Quick fingers reduces dig time.
    - Steady hands keeps going to the next truffle while you hold.
    - Long arms stays as it is.
  - **New group, Tools: Truffle machete.**
    - Buy once for ~60 coins: dig time ×0.5.
    - *Sharper blade:* digs faster per level.
    - *Wide blade:* area, digs out every truffle within 0.6 → 2 m at once. It replaces Scoop, which did the same job.
  - **Balance:** rebalance with the bot afterwards, keeping the zone 1 duration.
- (owner) Pink pigs get dig upgrades too, so they dig out more truffles per unit of time: Strong trotters (faster digging) plus a new **Double dig** (1 → 3 truffles per dig).
- Built (Dec 15):
  - Dirt discs fixed with a height order: ground 0, path 0.006, dirt 0.009, hole 0.011, mound 0.015, plus `zOffsetUnits`.
  - Selling posts: the cart plus the grove stand at (8.3, −24.5) for 150 coins. The stand's striped awning goes up when opened.
  - Sprint: FOV 60 → 64° and a faster head-bob. The double jump makes a dust-ring puff.
- (owner, revision) **Digging is taps, not a timer, and there's no ring.**
  - A truffle needs several taps (6 at the start). You click each tap by hand, which is tedious on purpose.
  - **Steady hands:** holding the click taps automatically.
  - **Strong hands:** fewer taps per truffle (6 → 5 → 4 → 3 → 2). It can be fractional; overkill is lost.
  - **Quick fingers:** faster automatic taps.
  - **Machete:** doubles the power of each tap. Sharper blade adds more.
  - **The feedback is the truffle itself:** each tap rises it out of the dirt a bit, wobbles it, throws dirt and makes a dig sound. On the last tap it pops out.
  - (owner) Hands must not be too good, or nobody uses the machete. Strong hands stops at 6 → 4 taps; the machete brings it to 2, and Sharper blade to 1.
- Built (Dec 15):
  - Each tap lifts the truffle out of the dirt, up to 1.1× its size, with a wobble, a dirt clod and a scratch sound whose pitch rises.
  - Partial digs are saved in `G.digHP`.
  - The machete is held low on the right of the view and bobs on each chop.
  - The wide blade digs out everything within radius; Scoop is removed.
- (owner) **Truffle physics:** a dug truffle pops out with a real arc, bounce, roll and spin before it settles, whether you dig it or a pig does. It uses a tiny in-house integrator, not a physics engine.
- (owner) **Digging and picking up are separate actions.**
  - Tapping or holding only digs the truffle loose; it pops out onto the ground.
  - Picking up each loose truffle is its own individual click. Holding never picks up.
  - With the wide blade, several truffles come loose and you still click each one.
  - In the bot, a pickup costs 0.35 s per truffle and zone 1 takes ~19 min. Pacing cap is 20 min.
  - (owner) **Scoop** (Hands) returns as a pick-up upgrade: one click picks up every loose truffle within 0.7 → 2.5 m. With Scoop you can dig several out and gather them together.

## 21. Ground look, panniers, loose truffles: built (Dec 15)
- **Ground:** 5 noise layers (moss, dry olive, ochre bare patches, blue-green damp areas, reddish leaf litter) plus fine mottling, darker under tree canopies. Grass blades take the tint of the ground below them, as in BotW. The Low preset drops the mid-frequency detail.
  - References: Ghibli/Kazuo Oga forest floors, the BotW grass tint, Filip Ruman's noise-multiply tutorial.
- **Path:** 1.4× wider, with lighter worn ruts, darker damp edges, pebbles, and a soft fade into the grass with no hard border.
- **Pigs:** ±6% fine grain applied before the toon ramp.
- **Panniers:** two rounded wicker panniers with a rim and two-tone weave, on a leather strap with a brass buckle.
  - References: Basque donkey panniers ("asto otarrea") and Moroccan market baskets.
  - Sequence (~0.95 s): grab, twist sideways, drop, wiggle, alternating sides.
- **Loose truffles:** in-house physics with restitution 0.35, rolling friction and spin, pushed out of tree trunks. Saved in `G.loose`.
  - Flow: dig → the truffle lands loose → a separate click picks it up. Scoop picks up the nearby ones too.
  - Pigs also fetch unowned loose truffles within their radius.
- (owner) **Handling speed** is a separate pig upgrade from walking speed: Nimble snout for diggers (grab and place) and Quick loader for haulers (crate load/unload), ×1 → ×2.2. There is a pig animation showcase page with a speed slider.
- Built: shared `pig-anims.js` (used by the game and the showcase `pig-anim.html`). Base handling times: grab 0.28 s, place 0.4 s, wiggle 0.22 s, lift 0.75 s, unload 0.75 s, each ÷ handling. The hauler now lifts the crate onto its back and tips it off beside the cart.

## 22. Chests and collectibles (owner, Dec 15)
- ✅ (owner) **Chests.** There is an opening animation, and the coins go straight to you with a visible floating "+N" showing what was inside.
- ✅ (owner) **Collectibles are fantasy-coloured truffles** (not black, which is the normal one). I have creative freedom here.
  - (owner) **8 coloured truffles for the WHOLE map**, not per zone. There are only a few, and they're well hidden across all zones of the big map. The album is global. The set:
    - **Ruby:** glossy red with gold flecks.
    - **Moonstone:** pale blue that glows softly in shade.
    - **Amethyst swirl:** purple marbled with lilac.
    - **Rainbow:** soft pastel bands all around.
    - **Mossy:** green with a tiny sprout on top.
    - **Ember:** dark orange with warm glowing cracks.
    - **Starry:** navy with white star specks that twinkle.
    - **Honey:** translucent amber with a bubble inside.
  - **Where they are:** each is hidden in a nook (under roots, on a ledge, in a bush). You find it with sniff and dig it out with taps.
  - **Where they go:** they go to a **Truffle album** in the Stall tab, never into the basket. Each one found shows its own little pop and its name.
  - (owner) **No reward: purely collectible.** They are placed once the big map exists.
- My defaults for zone 1:
  - **3 chests,** each with a reason to look:
    1. On top of a big rock ledge reached by jumping across smaller rocks. You need Springy soles, and the double jump makes it easier. Contains 60 coins.
    2. Behind a fallen log in a far corner, past bushes. Contains 40 coins.
    3. **Buried:** only a slight mound and a sparkle show while sniffing (F). You dig it out with taps (HP 20), then open it. Contains 100 coins.
  - **Opening:** E near the chest. The lid creaks open with a golden glow, coins burst out in an arc, "+N" floats up with the coin icon, and you hear a chime. An opened chest stays open and is saved.
  - **Collectibles: 8 carved wooden pig figurines** per zone, placed by seed in hidden nooks (under roots, behind trees, on ledges). Click one to collect it.
    - A small HUD toast shows "Figurine 3/8".
    - The Stall tab shows the collection.
    - Each one adds +2% to the sell price, so the full set gives +16%.

## 23. Level design: one connected map ✅ (owner, Dec 15; green light to build, change later if needed)
- (owner) The world is **one big connected map**, not separate levels.
- (owner) It must not look like an infinite world: **natural barriers** close it in and separate the zones.
- (owner) **Size: 500 m × 500 m.** 240 m was "enano" and 1 km too much. Design the map first; the tech (streaming, LOD) comes after, and a perf spike is running in parallel. Each zone is ~150–200 m. Today's 67 m circle is a corner of zone 1.
- 💡 My proposal: a valley closed in by cliffs and mountains on the far sides. Zones run in a loop around a central hill, each opened by a natural barrier:
  1. **Truffle Wood (zone 1)**, the current beech/oak grove. The cart and the starting area are here.
  2. **Riverside (zone 2)**: across a stream. The bridge is broken; you pay coins to repair it. That's a permanent world change, not an item. The first pigs are here.
  3. **Bramble Hollow (zone 3)**: how it unlocks is TBD. (owner) **No single-use items** (no shears, keys you use once, etc.).
  4. **Misty Pines (zone 4)** ✅ (owner likes that the zones feel different): up the hill on a cliff path, reached with jump upgrades. The rope ladder is dropped (single-use).
- **Edges:**
  - Steep rock cliffs, a lake shore, and a dense dark treeline with fog.
  - The edges stay visible from inside, so the space feels bounded but big.
- **Readable landmarks** for orientation: a big hollow tree, a windmill on the hill, a waterfall.
- **The current zone 1 map** stays the core of zone 1.
- **Secrets** (ledges, buried chests) are spread across all zones.
- Next steps: the perf spike sets the real size; then a top-down layout map (`truffles/map-plan.svg`) for the owner to review; then build.

## 24. Zone progress, completion bonus, world map (owner, Dec 15)
- ✅ **HUD zone chip:** truffles found / total in this zone, e.g. "Zone 1 120 / 406". Built.
- ✅ (owner) **Zone completion bonus.** Approved: finishing a zone gives a one-off coin chest at the zone's stand plus a permanent +10% sell price, with a little celebration (fanfare, confetti, toast).
- (owner) **World map** with fog of war. My defaults:
  - Press M to open a parchment-style map.
  - Shows where the player is (an arrow).
  - Unvisited areas stay hidden under fog; the fog clears in a ~40 m radius as you walk, and that is saved.
  - Discovered landmarks and posts get icons.
- Layout data lives in `truffles/world.js` (zones, edges, river, hill, landmarks, trails, secret spots, `zoneAt`).

## 25. Subzones and visual fidelity (owner, Dec 15)
- (owner) **Subzones.** Each of the 4 zones has smaller subzones, each with its own little upgrades and unlocks, so that every corner is fun.
  - My default: 3–4 subzones per zone. Each one has a single thing that opens it up: a buyer's stand to unlock, a shortcut to repair, a pig's spot, a secret ledge or chest.
  - Example for zone 1:
    - **The Grove:** today's map, with the cart and the grove stand.
    - **Mushroom Ring:** a fairy ring of big mushrooms; the truffles here are worth ×1.5.
    - **Old Orchard:** apple trees; you unlock a cider stand that sells for +20% there.
    - **Fern Dell:** a ferny dip with the ledge chest.
  - Each subzone shows its name as you enter. The map and the HUD count truffles per subzone too.
- (owner) **Less polygonal, still stylized:** "no quiero un estilo sencillo, pero a lo mejor no tan sencillo".
  - Rocks should look like real stones: rounded and noise-displaced, with moss on top.
  - Grass: curved, tapered blades in clumps, not flat triangles.
- Chests built (`truffles/chests.js`): ledge 60 coins (steps at 0.9 and 1.2 m, ledge at 1.55 m), log 40 coins, buried 100 coins (HP 20). Chest coins don't count toward stall earnings. The jump arc is now exact, so the jump height matches the shop at any frame rate.

## 26. Main menu and saves (owner, Dec 15)
- (owner) A **main menu**, **saves per player**, and **resume after leaving**. Focus on single player and good performance; multiplayer comes later. I decide the tech.
- My defaults:
  - **Main menu:** title over a slow fly-over of the forest, plus Continue, New game, Load, Settings (graphics and audio) and Credits. Continue resumes the last-played slot.
  - **Saves:** **3 named slots**, one per player (type a name), stored in localStorage under one key per slot. Each slot card shows the name, coins, zone, play time and last played date. You can delete a slot, which asks for confirmation.
  - **Autosave** every 10 s and on leaving the tab (`visibilitychange`/`pagehide`), so closing the browser loses nothing.
  - **Pause (Esc):** Resume, Settings, Save & quit to menu.
  - **Backup:** export a slot to a `.json` file and import it again, so progress survives clearing the browser and can move between computers. No server, still free.
  - Old saves migrate into slot 1.
- Built: main menu (fly-over, Continue/New/Load/Settings/Credits), 3 save slots, autosave, Esc pause, export/import JSON. Dev flag `?play` skips the menu. Rocks are noise-displaced boulders with moss and outlines; grass uses curved blades in Voronoi clumps with LOD (refs: Ghost of Tsushima GDC 2021 procedural grass).

## 27. Language selector and title (owner, Dec 15)
- (owner) Saves can be wiped freely during development.
- (owner) **Language selector** in Settings, so the language can be switched.
  - My default: English + Spanish to start. All UI text goes through `t('key')` with one dictionary file per language.
  - The default follows the browser language. The choice is saved with the settings.
- (owner) **The title "Truffle Wood" no longer fits**, because the game isn't just a forest any more. Renaming is parked until the end (owner). Options so far: Truffle Valley, Snout Valley, Truffle Hollow, Hogs & Hollows.
- (owner) The HUD zone chip shows the zone **name** (never "Zone 1") plus a simple fill bar under the numbers.
- (owner, valley feedback) **Most of the map should be truffle ground you can play on.** The connectors between zones should be small. Right now there is too much empty field.
  - Fix: spread truffles across every zone, per biome, with roughly the same density as the grove. Keep only narrow paths between zones.
- (owner, bugs) A tree spawns in the middle of the bridge. Grass and objects pop in late while moving; streaming needs to load ahead.
- (owner) **No invisible walls.** Edges must be geometrically unclimbable and look it: sheer cliffs, impassable treelines with logs and boulders, deep water. The player can't climb slopes steeper than ~45°. Grass covers the whole map, streamed within a max draw distance.
- (owner) Edges must hold against **maxed** movement upgrades: max jump, double jump and sprint can't get past them, and they must obviously look impassable. Jump-gated spots (ledge chest, cliff path) stay as designed.

## 28. Real 3D assets (owner, Dec 15)
- (owner) Describing every object in code is a problem. The **map** can stay procedural. **Objects need to be real 3D models**: they're reusable, editable, and give clean collisions.
- Pipeline (owner approved). **Models: start with existing free CC0 packs.** Custom Blender work only if needed later (the owner would install Blender then).
  - **Format:** `.glb` (glTF) files in `truffles/assets/`, loaded with `@babylonjs/loaders`. One asset library module (`assets.js`) loads, caches and instances them.
  - **Collisions:** each model carries simple collider meshes named `COL_*` (boxes or capsules), hidden at runtime. Gameplay uses those instead of hand-written radii.
  - **Step 1 (no loss):** bake today's procedural models (pigs, truffle, trees, rocks, chests, cart, crate, panniers) into `.glb` with a one-off script. The game then loads files, never builds geometry inline.
  - **Step 2:** replace them one by one with better models, from free CC0 packs (Quaternius, Kenney, Poly Pizza CC0) and/or made in Blender.
  - **Stays procedural:** terrain, grass and placement.
- This also splits `babylon.js` into modules (world, vegetation, player, pigs, chests, fx, gfx), so agents can work in parallel without colliding.

## 29. Valley integration (Dec 15)
- **Grove placement:** the grove sits in the valley under one `groveNode` at `valley.grove`. Its content keeps its old local coordinates, so saves still work.
- **Bridge:** costs 400 coins and is saved as `G.bridge`.
- **Explore and free camera:**
  - `?explore&play` gives a maxed throwaway save in slot 3.
  - V toggles the free camera: WASD, Space up, **C** down (Ctrl+W closes the tab), Shift ×3, scroll for speed.
- **Grass:** the valley uses the grove's clumped blades, streamed ahead of the player.
- **Fog:** 110 / 140 / 170 m by preset.
- **Truffles in every zone:** use the same save fields, keyed by zone (decided; saves can be wiped).
- **World edges are real geometry (owner: "it looks like you can climb a mountain but you can't").** Assumption: maxed movement is ~3.2 m (jump 1.6 + double jump 1.6) at ~12 m/s.
  - N/NE: 90 m sheer rock wall; E/S/W: 55 m wooded escarpment behind 4 dense trunk rows, fallen logs and boulder piles; SW: lake that drops to -8 m within 5 m. All walls are >= 48 deg from the foot up, so slope alone seals the map (flood fill, no polygon: 16 cells escape, 1.7 m high). A heightfield cannot overhang, so no overhang geometry.
  - `valley.blocked(x, z, fromY)` / `walkable` ignore altitude for the slope test on purpose: the game's old "ground above my feet" exception lets a bot hop up any slope (+9 m in the test). The polygon `valley.bounds` stays as a last safety net.
  - The zone 4 plateau face is 14 m sheer; the stepped cliff path (max slope 0.48) is the only way up. The river is a closed barrier (its channel runs on 40 m through the north cliff); the bridge is the only crossing.
  - `valley.colliders` / `collidersNear(x, z, r)`: circles for trunks, boulders, logs, windmill (valley world XZ).
  - Valley trees and boulders whose shadow would fall on the grove do not cast (`groveSun`), so the grove keeps its sunlit look.
  - Zones follow the river: it is the border of zones 1/2 and 1/3. The near bank is Truffle Wood, the bridge enters Riverside. Gaps between zones stay the wilds (0). Tested in `truffles/world.test.js`.
  - Streaming: near terrain tiles and tree LODs are prepared ahead of the player's motion in ~2.5 ms/frame slices; tree/rock shaders are compiled at load. Viewer helpers: `__escapeAll(rule)`, `__reach()`.
- (owner, after seeing the pack pig) **Style: cute, round, cartoon low-poly.** The Quaternius pig is rejected; keep our own round pig. No high-detail remodelling (too slow).
  - Pack models are used only where they fit the cute look (trees, rocks, props).
  - Our own code-built models (pigs, truffles) get baked to `.glb` instead of being replaced.
- **Truffles in every zone** (built):
  - Clusters of 28 on a 16.6 m grid (grove density), seeded per cell, with stable ids. Streamed within 52 m.
  - Saved per zone in `G.zones[id]`.
  - The Wilds (the land between zones) has truffles too (~8.5k).
  - Unlocks: Riverside after the bridge, Misty Pines once Jump is owned, Bramble Hollow closed (TBD).
  - Clearing a zone takes thousands of digs: balance pass pending.
- (owner) Large truffle counts are fine: digging gets much faster through pigs and tools, and the count may even fall short.
- (owner) **Selling posts look ugly and aren't interesting.** Use something more abstract, like a hole or chute (the reference was a carrot game whose sell point is pipe-like). Redesign pending; don't build cart or stall models for now.
- (owner) **Selling point = an old stone well** (a wishing well).
  - You throw truffles in; they fall with a splash or plop, and coins pop out of the well with the "+N" and the coin icon.
  - It replaces the cart and the grove stand. Every selling post is a well, and new wells are unlocked by paying, as before. Haulers drop their crates into the nearest well.
  - Model: a cute, round, low-poly stone well with a little wooden roof and a bucket, made in Blender. `COL_*` colliders.

## 30. Pig as a low-poly model (owner, Dec 16)
- (owner) Keep our cute pig and the low-poly style. The pig must keep **all current animations**: idle, walk, sniff, dig, happy, surprised, sleep, plus wake-up, grab/place and carry. It must stay just as **expressive in the face**.
- Plan (my defaults):
  - Model the pig in Blender as a `.glb` with **separate named parts** (root, body, head, snout, ears L/R, 4 legs, tail, eyes, pupils, lids). Pivots match today's code pig, so `animatePig` drives the model unchanged.
  - Two variants: pink digger and black potbelly hauler, with floppy or upright ears.
  - **Face:**
    - eyes as small meshes; pupils slide to look around, as today;
    - eyelid meshes for blink and sleep;
    - a texture-atlas decal for special expressions (happy ^^, surprised O, sleepy, hearts) and blush, swapped by UV offset like sprites.
  - Snout wiggle, ear flops and tail curl stay as part animations.
  - References first; the owner approves the look before it replaces the code pig. A `?pigmodel=glb` flag allows side-by-side comparison.

## 31. Map authored in Blender (owner approved, Dec 16)
- (owner, after playing) Problems seen:
  - the middle plain has no grass;
  - the ground is a flat solid colour;
  - the river water floats above the terrain in places, with bushes under the water;
  - LOD tiles flash blank for a frame;
  - distant mountains pop in, and you're suddenly in their shadow when you get close.
  - The owner asks to move the map to Blender: real polygons, editable, testable.
- **Cause:** our own design choices (the terrain is generated at runtime and streamed in from code), not limits of Babylon.js.
- **Plan:**
  1. A headless Blender script bakes the current generator once into a `.blend`:
     - terrain split into tiles (8×8 of 62.5 m), each with 2–3 LOD meshes;
     - river and lake as meshes that follow the terrain;
     - trees, rocks and landmarks as instances of the pack models;
     - vertex-colour or texture splat for grass, dirt and path;
     - a painted grass-density channel.
  2. From then on the map is edited by hand in Blender (sculpt, paint, move props). The generator is retired.
  3. **Export:**
     - terrain tiles as `.glb`, with LODs;
     - a placement JSON (model + transform);
     - a collision heightmap and colliders baked from the mesh.
  4. **Game side:**
     - `valley.js` becomes a loader with the **same API** (`heightAt`, `blocked`, `collidersNear`, `zoneAt`), so the gameplay code doesn't change.
     - All far LOD tiles are loaded up front, so mountains are always visible and cast shadows.
     - Only the grass and small detail stream in.
- **Built (Dec 16, prototype, behind `?pigmodel=glb`; code pig still the default):**
  - Blender script `assets-src/custom/pig/build_pig.py` (+ `pig.blend`) writes `assets/models/custom/Pig_Pink.glb` and `Pig_Potbelly.glb`: flat-shaded low-poly parts named like the code pig (root, body, head, snout, earL/R, legFL/FR/BL/BR, tail, eyeL/R with scl/pupil/arc/lid, browL/R, decalMouth/CheekL/CheekR/Fx).
  - `pig-glb.js` (own tiny glTF reader, sync, no loader) builds the same `metadata` as `makePig`, so `animatePig` and `pig-anims.js` run unchanged. `pig-face.js` does eyelids and the decal atlas (painted on a canvas, 4x3 cells, UVs rewritten per state). `makePig(scene, kind, { glb })` overrides the flag.
  - Face by state: idle/walk smile; sniff none; happy grin + blush + hearts; surprised "O" + "!" + wide pupils; sleep sleepy mouth + blush + bubble; blink = eyelid shell swinging down.
  - Assumptions: ears copy the code pig's rest rotation as quaternions; ink hull from averaged normals; the showcase has a test hook `__show.hold('<pose>')`. References in `research/pig-face.md`; comparison shots in `research/shots/pig-glb/`.
  - Open (owner taste): eye whites + facets vs the smoother code pig; approve before it becomes the default.
- (owner, Dec 16) **The round code pig stays.** The faceted low-poly GLB pig doesn't work for the pig ("the round one is cuter"). `?pigmodel=glb` remains only as an experiment. Low-poly is fine for the props, not for the pig.

## 32. Rewrite v2 (owner, Dec 17): a new game, my call
- (owner) Start again from scratch on branch `rewrite-v2`. Later the same day: "I don't want the same thing. Decide what to do with
  everything, transform it into whatever you want; just keep it an **incremental** with **truffle pigs**." Sections 1–31 are now
  history and inspiration, not binding.
- **Concept (mine): a truffle farm diorama.** A 3D toy-like plot seen from above at an angle (orbit/zoom), cute round pigs, toon look.
  - You start with a small clearing, one mature oak and your hands: click a ripe truffle spot to dig it, click the cart to sell.
  - **Pigs** (the round code pig) sniff ripe spots inside their nose radius, trot over, dig, and carry truffles back to the cart.
    Like real truffle pigs they **sometimes eat one** (appetite); muzzles reduce it. Petting a pig makes it happy (a short speed buff).
  - **Oaks** are planted, grow from sapling to mature, then ripen truffles around their roots (real truffle orchards: inoculated oaks).
  - **Land**: buy plots around the farm. New rings bring new trees and truffles (poplar by the stream → white truffles, hazel → burgundy).
  - **Automation path**: hand digging → pigs; selling at the cart by click → a hired seller; then upgrades multiply.
  - **Golden truffles** (built): every 70–130 s a golden truffle pops up somewhere for 13 s. Clicking it gives a random prize:
    a rush (all spots ripe + ripening ×4 for 20 s), lucky coins (about a minute of income, min 30) or a pig party (all pigs happy 30 s).
  - **Truffle Fair** prestige (built): once the season has earned 20k, you can go to the Fair. Ribbons = floor(sqrt(season earned / 2000)),
    each +10% to every sale price, forever. The farm resets; ribbons, fair count and lifetime earnings stay.
    Bot: season 1 ≈ 50 min, then about 39 and 30.
  - **Offline / background progress** (built): on load the sim catches up the time away (capped at 8 h); a background tab catches up
    the wall-clock gap when it comes back.
- **Why this shape:** everything is clickable, so I can play it myself in the Browser pane; it runs fast; the simulation is pure and
  can be fast-forwarded by a bot for balance. First-person 3D and the 500 m map ate most of the old effort.
- **Stack:** Babylon.js + Vite, plain ES modules, folder `wood/` (`/wood/` on the dev server). `truffles/` stays as reference.
  - `wood/core/`: pure simulation (`node --test`) and a scripted bot. `wood/view/`: rendering, input, UI. `window.game` debug API.
  - Toon look: one vertex-colour toon ramp + ink hulls (`view/toon.js`), round blob models, the round pig reused.
- Saves use the key prefix `truffle-v2` (`truffle-v2:farm`).
- **Assumption (owner can veto):** v2 builds its props (trees, cart, signs, truffles) in code as lumpy toon blobs instead of .glb files.
  It is faster to iterate in the prototype; they can be swapped for .glb models later.
- **Biome looks** (real truffle places): meadow = green grass with flowers (oak, black truffle); stream = lush green with reeds and
  cattails (Alba-style white truffle in damp poplar valleys); hills = dry ochre grass, limestone rocks and lavender (Burgundy/Provence
  truffles on dry chalky slopes). Wild land is the same palette, darker.
- Render note: the blob geometry is wound inside-out; trees and bushes keep it (it gives their inner ink seams, the look we like).
  Models sunk in the ground (rocks, dig mounds) use `build(..., { solid: true })`, otherwise they look hollow.
- Saves from an older version are migrated (missing fields filled from defaults); an unreadable save is copied to
  `truffle-v2:farm:backup-<time>` before starting fresh, so progress is never silently lost.
- Land is bought only by clicking the sign on a plot (a stray click on grass must never spend coins).

## 33. Owner feedback on v2 (Dec 17): "me encanta" — mobile, menu, saves, more life
- (owner) Likes it a lot. Asks for: **playable on mobile**; a **main menu**; a bit **more variety / dynamism in the graphics**;
  **saving** that just works ("cookies or whatever"); **toasts last longer** (no time to read them). Pig names are fine (hover card).
  Full creative freedom otherwise.
- My decisions:
  - Saves stay in localStorage (autosave every 5 s and on leaving), now with a visible "saved" tick and, in the menu,
    **export / import a save code** (to move a farm between devices or keep a backup). No accounts or servers (free, in-house).
  - Main menu: title over the live farm (camera slowly circling), Continue / New farm (with confirm), Settings (mute, volume,
    music, pigs, effects as separate sliders; a quick 🔊/🔇 button always on screen),
    Save code. Esc or the ☰ button opens it in game.
  - Mobile: tap to dig/sell/pet, one-finger drag pans, two-finger pinch zooms and twists to orbit; the shop is a bottom sheet you can
    collapse; bigger hit areas for touch.
  - Toasts: about 7 s, longer for long text, tap to dismiss, at most 4 on screen.
  - More life: a few small butterflies, drifting cloud shadows, falling leaves, a gentle gusty wind on trees and grass, a slow
    light cycle (never dark). Cheap (thin instances / particles), no gameplay effect.
- (owner, later) Too many / too big butterflies → 7, half size. Birds removed. Trees should move "very slightly" with the wind.
  The stream looked like still water → toon water shader that flows (streaks running downstream, bank foam, glints), stones in
  the stream with foam wakes and splash droplets (refs: Wind Waker / A Short Hike stylised water).
  Didn't know how to turn the camera → Q/E keys and ⟲ ⟳ buttons (45° steps), a one-time controls toast, controls in Settings;
  the camera eases back to its normal angle after the title screen.
- (owner, Dec 17) **Language selector**, in Settings (not in the way). My pick: English, Español, Français, Italiano, Deutsch,
  Português (truffle countries + big audiences). Default from the browser language; saved in `truffle-v2:lang`; changing it reloads.
  Strings live in `wood/view/i18n.js`, keyed by the English text (English needs no table). Pig names stay as they are.
- (owner) Couldn't turn the camera with a Mac mouse → own drag handler: right-drag, middle-drag or Shift/Alt/Ctrl/Cmd + drag turns;
  plain drag pans; Q/E and ⟲ ⟳ also turn.
- (owner) Stream was buried under the hills and cut off by the ground lower down → the water now has a height profile
  (`F.waterY`: an upper pool in the hills, a waterfall at `FALL_Z`, the meadow channel) and the terrain carves its channel from
  the water level, so ground can never cover it. Waterfall: parabolic sheet with fast white ribbons, foam pool and spray at the foot.

### Graphics on Windows / Android (Dec 17)
- Players' screenshot showed hard-edged black (and one green) squares: a NaN/Inf pixel smeared by the bloom blur (D3D/ANGLE and some Android GPUs). Fix: the toon and pig shaders replace any non-finite or out-of-range colour with a flat earth tone, normals are nudged before normalize, the water's atan(0,0) is guarded. Camera near plane 0.3 → 1 (less z-fighting of the ink hull on 16-bit depth).
- Performance: Settings → Graphics (Auto / High / Low). Low = resolution 1×, no MSAA (FXAA only), no bloom, 1024 shadow map. Auto starts Low on phones and drops to Low if a device can't hold 40 fps over ~5 s. preserveDrawingBuffer removed (a per-frame copy on mobile).
