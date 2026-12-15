# Grandma's Scarf (working title)

> ⏸️ **Paused (owner, Dec 15):** no satisfying payment loop found yet. The yarn-bombing pay rate isn't satisfying, and neither are biscuits tossed at you or plates on windowsills. The last idea floated: unravel ugly jumpers into yarn balls you vacuum up. Meanwhile we're learning with `cookies/DESIGN.md`.

The current design only. Old versions live in git history; research lives in `research/incrementals.md`.
Every point is marked ✅ **decided** (by the owner) or 💡 **proposal** (not confirmed yet).

## 1. Pitch
💡 A humorous first-person 3D incremental. A grandma **yarn-bombs** her village: she covers lamp posts, benches, cars and eventually the church in knitting. Grannies she wakes up around the village join in.

## 2. Constraints
- ✅ Browser, on the owner's MacBook (M1 Pro). Free; donations maybe later.
- ✅ 100% in-house and free: no paid services or assets, everything generated in code.
- ✅ Can last 2–4 h or more, as long as the game **saves** and you can stop and resume. No prestige.
- ✅ Tone: funny, absurd but grounded.
- 💡 Something new every 5–8 min.

## 3. Core loop
- ✅ Knitting is the theme.
- ✅ **First person in 3D**, moving around a world with secrets. A short intro animation shows the grandma, since you don't see her afterwards.
- ✅ What you hold are **tools** you aim and use, not garments with passive bonuses.
- ✅ **No ammo, no reloading**: wool is unlimited.
- 💡 **The action is yarn bombing:** aim a tool and hold to cover things in knitting, like PowerWash Simulator in reverse.
  - Each object shows its % covered.
  - What limits you is how fast you cover, not how much wool you have.
- 💡 **Getting paid often, not only per object** (proposal for the owner's concern that a big object with weak tools would pay too rarely):
  - Every patch you knit (about 1 m²) makes a neighbour toss out a **biscuit**, which lands on the ground nearby. Even a huge object pays a steady trickle.
  - Loose biscuits must be **picked up and taken to grandma's biscuit tin** to count, like carrots taken to the pipe in Quadrillion Carrots.
  - Finishing an object at 100% pays a **bonus plate** of biscuits on top.
  - This also gives the grannies natural jobs: one picks up loose biscuits, another carries them to the tin.
  - Object size grows with your tools, so each object takes roughly the same time to finish.

## 4. Tools
💡 Proposal. Tools split by **job, not power** (the Quadrillion Carrots lesson).

**Surfaces.** Every object is made of parts tagged by type. Each tool covers its own type about 3× faster and the other types about 3× slower. Later objects mix types, so you switch tools.

| Surface | Examples | Best tool |
|---|---|---|
| Small and detailed | gnome, lamp-post top, bench legs, mailbox | Needles |
| Long or high | fences, railings, power lines, tree tops, tower | Crochet hook |
| Big and flat | walls, car bodies, roofs, the bus | Yarn gun |
| Huge | whole buildings | Knitting-machine backpack |

**Each tool, in unlock order.** Each has two normal upgrades and one *button* upgrade, which adds a new ability.

| Tool | Unlocked | How it works | Upgrades | Button upgrade |
|---|---|---|---|---|
| Knitting needles | Start, in grandma's basket | Hold to knit where you aim; short range, small spot | Faster knitting; longer reach | **Double needles**: knit two spots at once |
| Crochet hook | Zone 2 | Throws a line of yarn far; the line runs along whatever long thing it hits | Longer throw; the line runs further | **Chain**: the line jumps to the next object |
| Yarn gun | Zone 3 | Sprays a wide cone; fast on flat surfaces, wasteful on small things | Wider cone; more range | **Pompom grenade**: a throwable burst that covers a patch |
| Knitting-machine backpack | Zone 5 | Knits a huge sheet as you walk; walk a loop round a building and the sheet covers it | Wider sheet; faster walking | **Airdrop**: jump from somewhere high and drop a sheet on top |

## 5. Economy
💡 Proposal.
- ✅ **Biscuits** are the main currency: classic chocolate-chip cookies. They buy tools and every basic upgrade.
- ✅ **Lost buttons** are hidden around the village as secrets and **only** buy the special tool upgrades, never the basic ones. The owner isn't keen on a second currency, so they stay rare and optional.
- 💡 About 25 buttons in the world.
- **The haberdashery (mercería)** on the square sells tools and upgrades and is run by a shopkeeper character. A tool goes on sale when its zone opens.
- **Prices:** each level costs about 10% more than the last (`base × 1.10^level`). The final purchase is cheaper than the one before it.

## 6. World and zones
💡 Proposal. The village is split into zones of about 20–40 min each. Finishing a zone pays a biscuit bonus, opens the next zone and is a natural place to stop.

| Zone | What's there | New tool |
|---|---|---|
| 1 | Grandma's cottage, garden and street (you start inside the cottage) | Needles |
| 2 | The square | Crochet hook |
| 3 | The high street, with cars and shops | Yarn gun |
| 4 | The church and tower: the first big object that needs all your tools | None |
| 5 | The whole village | Backpack |

✅ Streets with varied buildings, not copies.

✅ Environmental storytelling, the way Rockstar games do it: without text, what's around a house tells you who lives there and what they like.

✅ Some buildings hold a small secret to find.

## 7. Grannies
- ✅ They already exist in the world, dozing somewhere in the village. You wake each one once; you don't buy "more grannies". Like the robots in Quadrillion Carrots, each takes over one step.
- ✅ Each has a name, a personality and her own look.
- ✅ Each has a short upgrade track of 2–3 levels, and every level changes how she works rather than adding a small %.
- 💡 You wake a granny by covering something of hers, such as the bench she dozes on.
- ❓ **Open:** what each one does.

The cast. Names are placeholders, to change freely.
- **Remedios.** Ex-PE teacher, whistle round her neck, tracksuit under the cardigan, wide-brimmed hat.
- **Doña Pura.** Very proper, pearl necklace, tall grey bun, tiny glasses on a chain; gossips nonstop.
- **Maruja.** Competitive speed-knitter, sports headband over her perm, has won "every county fair since 1974".
- **Chelo.** Rides a mobility scooter with a trailer and a horn, wears sunglasses, the youngest at 81. Found at the bus stop "waiting for a bus that stopped running in 2009".

Each one has a few comic lines for when she's woken, upgraded or idle.

## 8. Art direction
- ✅ Like **Zelda: Breath of the Wild / Tears of the Kingdom**. Still cel shading, but more painterly, with **thin outlines**.
- 💡 Features to aim for, from memory: soft two-tone shading, bright rim light, painterly skies with haze in the distance, grass that moves in the wind. These still need checking.
- ✅ Grannies must be told apart at a glance by silhouette, height, colour and props.
- ✅ The cottage is a real place: walking out of the door leads straight into the village.
- **Next step:** gather and show real BotW/TotK references before changing anything (rule 2).

## 9. Saving
💡 My defaults (rule 3), change freely:
- Autosave every 30–60 s and when the tab is hidden.
- Grannies do a little work while you're away, capped.

## 10. Still open
- What each granny does.
- The full list of tools.
- What's in each zone.
- ✅ Sheep only as decoration (wool is unlimited).
- How often you get paid: see the proposal in section 3.
- What gets in the way. Idea: cats that unravel your work until you shoo them.
- The ending.

## 11. Tech
- Three.js + Vite. All models are built in code from primitives.
- Game logic lives in pure modules (`src/sim/`, no Three.js), tested with node.
- World units are metres.
