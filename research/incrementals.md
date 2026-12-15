# Incremental games research

Compiled from four research agents (Dec 15, 2026). Each section says what was verified.

## Owner's notes (from playtesting the first slice)
- **Click-spam problem**: nothing stops you clicking non-stop while walking, so the best strategy is "always knit", which isn't fun.
- Good incrementals have **several distinct actions** (in Quadrillion Carrots: pull carrots *and* collect them), tools that improve each action, and **robots that take over each action in a chain** (pullers, collectors, boxers, carriers). The verbs change over the game.
- Doubts about "go round the world" as the goal. Knitting is good; the scarf having physics and moving you through the world is good. Open: what does knitting *give* you, what do you *do* with the scarf, and how do you progress?

## 1. Core loops and automation (agent 1)
Verified: case studies from named sources; Cookie Clicker / Clicker Heroes details mostly from memory. No GDC talk or postmortem found; the taxonomy is the agent's synthesis.

**Taxonomy**
- *Distinct actions*: parallel verbs on different parts of the loop (pull + carry; aim + spend).
- *Layered automation*: a bot takes over verb A, the next bot handles A's output (pull → collect → box → carry).
- *Resource chains*: one currency feeds another, often at a poor rate you later improve.
- *Unlock layers*: new tabs, enemies, resources at milestones.
- *Prestige*: voluntary reset for a permanent bonus.
- *Phase shifts*: the whole verb set is replaced (Universal Paperclips, A Dark Room).

**Cases**
- *Quadrillion Carrots*: pull by hand with ever-sillier tools (rake → vacuum → grenade launcher); overflow is boxed; robots pull, collect, and carry boxes to the sell point while you keep harvesting.
- *Universal Paperclips*: one button → machines → marketing/stocks → drones over Earth → space probes. Plateaus until you invest in breakthroughs.
- *A Dark Room*: only a fire at first; gathering, village, exploration unlock in turn ("deconstructed to-do lists").
- *Gnorp Apologue*: each unit simulated with a niche; upgrades change behaviour, not just a %; multiplier tied to what you choose to spend.
- *Nodebuster*: aim a reticule, spend on a skill tree, later a conversion tab and boss prestige; ~4 h median; active early, idle-friendly later.
- *Cookie Clicker / Clicker Heroes*: click → buildings/heroes, periodic active bonus, ascension prestige. No win condition.

**Principles we can steal**
- Start with one verb; the second appears as the first gets tedious.
- Automate verb by verb; each bot's output creates the next job.
- Shift the player from doer to manager.
- Give units individual behaviour so upgrades change how they act.
- Tie multipliers to choices, not "buy everything".
- Gate new systems behind milestones; poor-rate conversions as a later optimisation puzzle.
- Make prestige a visible phase change, not just a bigger number.
- Short games with a planned finale work (Nodebuster, Paperclips).

## 2. Short incrementals, pacing and endings (agent 2)
Verified lengths: Nodebuster ~3–4 h, A Dark Room ~4 h, Universal Paperclips ~6–9 h, Snail Facts ~10–15 min. Gnorp Apologue ~16–20 h (too long as a model). Comparisons of goal types are the agent's inference.

- **Most common complaint**: a grindy last stretch (Nodebuster's final 45 min, having to replay to afford the "end" button; Paperclips' dead middle). Also no visual feedback on upgrades.
- **Cost formula**: `cost = base × r^owned`, r ≈ 1.07 (AdVenture Capitalist) to 1.15 (Cookie Clicker), with production linear/polynomial so costs outrun it. ×2 milestones at owned-count thresholds; a different multiplier per generator so a different one dominates at each stage ([Pecorella, Math of Idle Games](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)).
- **Recommendations for 60–90 min**: one absurd concrete object to complete, shown as a picture that fills in; a new mechanic or joke every ~5–8 min; r ≈ 1.07–1.12; skip prestige; final purchase *cheaper* than the one before; visible feedback on every upgrade; short funny ending, then let them keep playing; simulate the income curve before tuning by hand.

## 3. Quadrillion Carrots in depth (agent 4)
TryMyGames / Own It Interactive, Steam, Dec 3 2026, 88% positive of ~1,085. Single-player on Steam. Learn from its structure only; don't copy content.

- **Loop**: pull carrots by hand → collect loose ones → sell at pipes → spend coins at the barn. Clearing a field (a fixed carrot count) gives a permanent bonus and the key to the next zone.
- **Tools**: pitchfork (patch), rake (gather), vacuum, grenade launcher, later air strike and boomerang.
- **Robot chain**: Plucker pulls and leaves carrots on the ground → Collector gathers and boxes → Hauler carries boxes to the sell pipe. Each has its own upgrades; they break and need repair; you carry them between fields; a Beacon calls them.
- **Second currency**: Carrot Souls from hunting Mandrakes and activating stones, for a few key unlocks.
- **Pacing**: manual → set up robots → move and fix them → just direct them; terrain and exploration matter more over time (jumping, maze, cave). No prestige; New Game+ after the end.
- **Ending**: drink the Forbidden Carrot Juice, become a giant carrot, the robots carry you to a sell pipe that leads to an underground rabbit community. Reviewers love it.
- **Complaints**: title overpromises; late game has nothing to spend on; the vacuum makes other tools redundant; New Game+ adds nothing.

## 4. Movement-based incrementals (agent 3)
Few true incrementals make movement the core. **No verified incremental uses a trail or rope as its core: the space looks open.**

- *Forager*: "the idle game you don't want to let sit idle"; item upgrades beat stat bonuses ("a pickaxe that makes rocks explode" beats "+10% mining") ([Game Developer](https://www.gamedeveloper.com/design/when-grinding-is-fun-i-forager-i-s-compelling-approach-to-idle-game-design)).
- *Vampire Survivors / Ball x Pit*: your only input is positioning; the game drifts into idle.
- *Hole.io*: your size gates what you can swallow.
- *Quadrillion Carrots*: carrots that flee and re-bury, carrots that explode and scatter your inventory: risk that makes movement matter.
- **Risks**: walking becomes pointless once automation arrives (fix: automation takes the chore, you get a new spatial job); flat stat upgrades are dull (fix: upgrades change behaviour).

**Ideas for the scarf (agent's own)**: lasso/loop capture (walk a closed loop, what's inside gets wrapped); wool sweep (the dragged scarf picks things up); tripwire (cats, grandkids trip on it); knit-to-automate (sections become helpers); scarf as a tool (pull, bridge, fish things in); self-tangle risk like Snake; zoom-out finale.

---

## Synthesis: what this means for Grandma's Scarf
1. **Click-spam comes from having one verb.** Every successful game here has 2–4 distinct actions in a chain. Ours could be: **shear** (walk to wandering sheep) → **spin** (wool into yarn balls) → **knit** (yarn into scarf, *consumes* yarn, so you can't just spam) → **use the scarf**. Walking matters because the inputs are out in the world.
2. **Automate verb by verb, as a chain of grannies**: a shearer granny, a spinner granny, a knitter granny, a granny who carries yarn to the others. Each one's output is the next one's job. The player moves from doing to managing.
3. **The scarf must DO something** (the open space nobody has filled). Strongest candidate: **wrap things to keep them warm**. Walk a loop around an object; if the scarf goes all the way round, it's wrapped and pays out. Bigger objects need longer scarves, which gives progress and scale for free (cat → armchair → car → house → church tower …). This is the "clear a field" milestone.
4. **Tools that change behaviour, not +%**: each needle/hook/machine does something different, and none makes the others redundant.
5. **Pacing**: r ≈ 1.07–1.12, a new mechanic or joke every 5–8 min, no prestige, the last purchase cheap, a gag ending that pays off the premise, then keep playing.
6. **Risk that makes movement matter**: cats pulling the scarf (already in), sheep that wander off, tangles.

---

## 5. First-person 3D tool incrementals (agent, Dec 15, after the v2 reset)
V = verified from a source, I = inferred.

- **Quadrillion Carrots is still the only well-reviewed model.** Actual playtimes are 7–43 h per Steam reviews, longer than we assumed (V). Others are early access or unreleased with no reviews: Dwarven Outpost: Incremental, Dig Deeper (pickaxes with distinct effects: explode, zap, magnet), Lumberjacked, Veinward. No mowing, vacuuming or power-washing incrementals found; PowerWash Simulator is only a feel reference.
- **QC minute to minute (V):** hand-pull carrots and toss them into a pipe. The first area takes about an hour. Early upgrades are pull strength, harvest speed, inventory and move speed. At about 2 h robots do most of the work and a field takes about 20 min. Fountains give temporary buffs.
- **Why it feels good (V, thin):** screens full of carrots, music, clean UI, exploding carrots that launch patches skyward. **Complaint:** slow first hour, prices, boring upgrades.
- **Secrets (V):** hidden chests, broken robots to repair, caves, a maze, mandrakes with lore, a barn of collectibles, a joke ending.
- **Tools split by role, not power (V, [guide](https://quadrillioncarrots-guide.wiki/guides/quadrillion-carrots-pitchfork-vs-vacuum)):** the pitchfork digs an aimed rectangle but leaves carrots on the ground; the vacuum clears a circle and picks up but can't dig until an upgrade. You need both. Each tool upgrades on its own axes (fork: width, length, toss; vacuum: radius, pickup count). Some upgrades add a verb to a tool (Turbo Motor lets the vacuum dig; Harvest Wave). Terrain such as tunnels and mazes favours one tool over another.
- **Saving (I):** no QC source. Autosave every 30–60 s and when the tab is hidden; offline progress small, capped, done by the grannies; natural stopping point at each cleared area (~20 min).

**Knitting loop ideas (agent's own):**
1. **Snip and sweep:** scissors snip a sheep (area tool), a yarn vacuum winds up loose strands (cleanup tool), and you sell or deliver at a spool. The agent's pick: it copies QC's proven split.
2. A sheep-shearing yard whose tools escalate from scissors to electric shears to a sheep tornado.
3. A yarn-ball launcher aimed at a giant scarf frame.
4. Unravel a thread for chain reactions, then re-knit it.
5. Needles as a melee tool on a stitch grid, later a loom.
6. Hunting moths and cats to protect your stock.
7. The scarf as progress bar and map: each metre opens a room.

Agent's recommended next step: prototype one room with snip, vacuum and spool, and check that both tools are still useful after 20 min before adding grannies.
