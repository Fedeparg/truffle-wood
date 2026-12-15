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
