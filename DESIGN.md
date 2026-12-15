# Grandma's Scarf (working title)

Living design doc: holds the **current** thinking only. Research lives in `research/incrementals.md`.

## Pitch
A humorous browser incremental. A grandma knits an ever-longer scarf and slowly builds a **granny industry**: a team of grannies who each take over one step of the work. The scarf is physical: it trails behind her and is used to wrap things up to keep them warm.

## Constraints
- Browser, on the owner's MacBook (M1 Pro). Free; donations maybe later.
- **100% in-house and free**: no paid services or assets, everything generated in code.
- Length can grow past 60–90 min (owner, Dec 15) as long as the game **saves** and you can stop and resume between sessions. Something new every 5–8 min. No prestige.
- Tone: funny, absurd but grounded (no giant grandma).
- Built fast, iterating with agents.

## v3 direction: yarn-bombing in first person (Dec 15, voice call)
The owner played v2. The top-down shear → knit → wrap loop has no spark, and the look "has no soul".

**Decided by the owner:**
- Knitting stays the theme. The grannies stay, with names and personalities, each doing one step like the robots in Quadrillion Carrots.
- **First person in 3D**, moving around a world with secrets. A short intro animation shows the grandma, since you don't see her afterwards.
- **What you hold are tools**: things you aim and use. Not garments that give passive bonuses.
- **No ammo, no reloading**: wool is unlimited. Having to stop to refill a resource isn't fun in an incremental. Sheep can stay as a secret or an upgrade, never a chore.
- Length can go past 60–90 min as long as the game saves and you can stop and resume.

**Proposal under discussion (not confirmed):**
- **Core action: yarn bombing.** You aim a tool at the village and hold to cover things in knitting, like PowerWash Simulator in reverse: lamp posts, benches, cars, trees, the church.
  - Each object shows its % covered. At 100% the neighbours pay you in biscuits.
  - The limit on progress is how fast you cover, not how much wool you have.
- **Tools split by job, not power** (the Quadrillion Carrots lesson):
  - Knitting needles: precise and short range, for edges and details.
  - Crochet hook: throws a line of yarn far, for high places.
  - Yarn gun: sprays wide areas but is bad at edges.
  - Late game: an industrial knitting machine on your back.
  - Each tool upgrades on its own axes, and some upgrades add a new verb to a tool.
- **Grannies**: each takes over one step while you open up new zones.
  - Example: one finishes objects you've started.
  - You wake a granny by covering something of hers, such as the bench she dozes on.
- **Progress:** the village is split into zones (streets, the square, the church). Finishing a zone opens the next one and is a natural stopping point. Secrets are hidden around the world.

### Tools and economy (proposal, Dec 15; the owner asked to define these before the grannies)
**Economy**
- **Biscuits** (main currency): the neighbours pay when an object reaches 100% covered. Bigger objects pay more. Spent at the shop on new tools and upgrades.
  - Cost grows about 10% per level: `base × 1.10^level`.
- **Lost buttons** (rare currency, like Carrot Souls): hidden around the village as secrets, about 25 in all. They buy the upgrades that add a new verb to a tool, so exploring pays off.
- **Zones:** finishing a zone pays a biscuit bonus, opens the next zone and puts a new tool on sale.

**Where you get tools:** at the village haberdashery (mercería) on the square, run by a shopkeeper character. A tool appears there when its zone opens. The first one, the needles, is in grandma's knitting basket at home.

**Surfaces, so no tool makes another useless.** Every object is made of parts tagged by type. Each tool covers its own type about 3× faster and other types about 3× slower. Later objects mix several types, so you switch tools.

| Surface | Examples | Best tool |
|---|---|---|
| Small and detailed | gnome, lamp-post top, bench legs, mailbox | Needles |
| Long or high | fences, railings, power lines, tree tops, tower | Crochet hook |
| Big and flat | walls, car bodies, roofs, the bus | Yarn gun |
| Huge | whole buildings | Knitting-machine backpack |

**The tools, in unlock order**
1. **Knitting needles** (start, zone 1: grandma's garden and street)
   - Use: hold to knit where you aim. Short range, small spot.
   - Upgrades: faster knitting; longer reach; *(button)* **double needles**, which knit two spots at once.
2. **Crochet hook** (zone 2: the square)
   - Use: throws a line of yarn to a far point. The line runs along whatever long thing it hits.
   - Upgrades: longer throw; the line runs further on its own; *(button)* **chain**, where the line jumps to the next nearby object.
3. **Yarn gun** (zone 3: the high street with its cars and shops)
   - Use: sprays a wide cone of knitting. Very fast on flat surfaces, wasteful on small things.
   - Upgrades: wider cone; more range; *(button)* **pompom grenade**, a throwable burst that covers a patch.
4. **Knitting-machine backpack** (zone 5, late: the whole village)
   - Use: as you walk it knits a huge sheet behind you. Walk a loop round a building and the sheet drapes over it (this brings back v2's wrapping, in a bigger form).
   - Upgrades: wider sheet; faster walking while it runs; *(button)* **airdrop**, which drops a sheet from above when you jump off something high.
5. Zone 4 (the church and tower) adds no new tool. It is the first big **combo** object, where you need hook, gun and needles together.

**Rough pacing (2–4 h):** zones of about 20–40 min each. Something new every 5–8 min: a tool, an upgrade with a new verb, a granny, a secret or a gag object.

**Assumptions (decided by me per rule 3, change freely):**
- Saving: autosave every 30–60 s and when the tab is hidden.
- Offline progress: grannies do a little work while you're away, capped.

**Open, to define next:**
- What each granny's step is, now that there's no wool supply chain.
- The full list of tools.
- The zones and what's in them.
- What gets in the way: cats unravelling your work?
- The ending.

## Core loop (v2, superseded by v3; kept for reference)
Three hand actions in a chain, so knitting can't be spammed:
1. **Shear**: sheep graze in a meadow next to the cottage (3 at the start, placed, not spawned). Walk up and **hold** the action ~2 s to shear one. She's left bald (comic), and her wool regrows in ~25 s (owner: waiting on sheep is bad). Gives 1 wool.
2. ~~Spin~~ **dropped by the owner**: sheared wool is ready to knit straight away (1 fleece = 2 m of yarn). The spinning wheel stays as decoration and as Doña Pura's job.
3. **Knit**: click to knit. Each click turns 10 cm of yarn into scarf (20 clicks per ball). **No yarn, no knitting**: you have to go back to the meadow.
4. **Wrap**: walk a closed loop around an object with the scarf. If the scarf goes all the way round, the object is wrapped and "kept warm", and pays **biscuits** (the currency). Bigger objects need longer scarves and pay more: garden gnome → armchair → shed → car → cottage → church tower …

**Biscuits** buy upgrades and hire grannies ("they work for biscuits").

## The granny industry (automation chain)
The grannies **already exist in the world**, spread around the village (dozing on a bench, at bingo, in a rocking chair…), so finding them is part of exploring. You **activate** each one once with biscuits; you don't buy "more grannies". After that, each granny has her **own upgrade track** with only 2–3 levels, and every level is a big, noticeable jump (×2 or a behaviour change, e.g. the shepherd shears two sheep at once), never small % steps: the game is only 60–90 min. Prefer upgrades that change how she works (e.g. a **sheepdog** for the shepherd granny that rounds the sheep up) over "+X% speed".

Exactly **one granny per action**, each a character with a name, a personality and her own look (names are placeholders, to change freely):
- **Shepherd: Remedios.** Ex-PE teacher, whistle round her neck, tracksuit under the cardigan, wide-brimmed hat. Treats the sheep like a school team. Found asleep on the bench by the meadow.
- **Spinner: Doña Pura.** Very proper, pearl necklace, perfect grey bun, tiny glasses on a chain. Gossips nonstop while she spins. Found at bingo in the village hall.
- **Knitter: Maruja.** Speed-knitter, competitive, sports headband over her perm, has won "every county fair since 1974". Found in her rocking chair on the porch.
- **Porter: Chelo.** Rides a mobility scooter with a trailer and a horn, sunglasses, the youngest at 81. Found at the bus stop "waiting for a bus that stopped running in 2009".
Each one has a couple of comic lines when woken, when upgraded and when idle (a speech bubble).

Each granny takes over one verb; her output is the next one's job (like pull → collect → box → carry):
- **Shepherd granny**: shears sheep and leaves wool in a basket.
- **Spinner granny**: spins basket wool into yarn balls.
- **Knitter granny**: knits yarn balls into scarf on her own.
- **Porter granny** (later): carries balls and wool between stations.
Each kind has its own small upgrades (speed, capacity). Joke idea: grannies go on strike without biscuits.

### Rethink pending (owner, after first playable)
Going back home to spin and knit breaks the loop. Direction: early on you plan trips (meadow → spin → knit), but as you unlock grannies **production comes to you**: they bring wool to you wherever you are, and even knit along with you, so the team travels with grandma instead of each granny sitting at a fixed station. To design after playtesting the basic build. (Stopgap in the build: a hand spindle lets you spin anywhere at half speed; yarn and knitting are already usable anywhere.)

## Tools (each changes behaviour, none makes the others redundant)
- Electric shears (shear faster, several sheep in a row).
- Pedal spinning wheel (spin while you hold, faster).
- Chunky needles (more cm per click).
- More sheep (bought, not spawned).

## Cats
A cat arrives every so often, sits on the scarf and unravels it until you walk over and shoo it. Small helps only: a **saucer of milk** that distracts cats for a while, a **bell** that shows where they come from. (Earlier "max 8% loss" rule dropped: owner found it arbitrary. Loss rule to be tuned in play.)

## Camera and controls (to test)
- WASD + mouse look, **jump** (Space), so things can be hidden around the map (collectibles).
- Default camera: close third person over the shoulder, so the trailing scarf is visible. **First-person toggle** (C) to try how it feels; the owner is considering first person.
- Click = knit; hold E = shear / spin / interact.

## Goal and ending: open
- "Wrap the whole world" is in doubt: moving around a whole planet in first/third person isn't practical.
- Current candidate: wrap ever-bigger things in the valley, with a gag finale. To decide after playing v2.

## Art direction v3 (owner, Dec 15): towards Zelda Breath of the Wild / Tears of the Kingdom
Replaces the chunky look below now that the game is first person. Still cel shading, but more painterly and artistic, with **thinner outlines** than the current fat ink hull.
- Features to aim for (from memory, to verify with references): soft 2-tone shading with gentle gradients, bright rim light, painterly skies and distance haze, stylised wind-swept grass, outlines thin or only on characters.
- Per rule 2, before changing anything we gather and show real BotW/TotK references.
- The owner notes it's also cheaper to render (less important in the browser).

## Art direction v2 (superseded; approved sketch: `src/sketch/`)
- **Cel shading** (3-band toon ramp) + **dark ink outlines** (inverted hull), so it reads like a drawing, not solid 3D.
- **Round, soft shapes**, not hard low poly: smooth spheres and blobs, enough segments that silhouettes look round.
- **Miniature-diorama blur** (tilt-shift) on, **no pixel look**.
- Warm, soft palette; inspired by cosy hiking games but our own.
- **Grannies must be instantly distinguishable from the gameplay camera** (far and above): different silhouettes, body shapes, heights, colours and props, not small details.
- **Continuity:** the game can start inside the cottage, so the cottage must be a real place with an interior (living room, armchair, spinning wheel, fireplace…) in the same style, and walking out the door leads straight into the valley.

## Later: the village (owner, not now)
- A small village with **streets** and **varied buildings**: different shapes and types of houses and buildings, not copies.
- **Environmental storytelling** (the way Rockstar games do it): without text or animation, what you see around a house tells you who lives there, their hobbies and what they like (a bird-watcher's binoculars and feeders, a hoarder's yard, a retired sailor's anchor and rope…).
- Some buildings hold a **small secret** to find (ties in with jumping and exploring).

## Scale and tech
- Three.js + Vite. Toon shading, fixed palette, all models from primitives. Aim for **more detail** than v1 (faces, clothing folds, wool tufts, props).
- World: a small valley map (cottage, meadow, village bits). World units = metres. The scarf is drawn as a bounded polyline laid along her path.
- Logic in pure modules (`src/sim/`, no THREE) with node tests.
- Pacing: costs `base × r^owned`, r ≈ 1.07–1.12; ×2 milestones; final purchase cheaper than the one before.
