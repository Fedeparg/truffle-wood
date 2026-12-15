# Grandma's Scarf (working title)

Living design doc: holds the **current** thinking only. Past decisions go in `DECISIONS.md` if needed.

## Pitch
A humorous browser incremental. A grandma sets out to knit a scarf long enough to wrap around the Earth. At first it's a titanic task with two needles; by the end it's ridiculously easy.

## Constraints
- Runs in the browser, on the user's MacBook (M1 Pro). Free to play; donations maybe later.
- **100% in-house and free**: no paid services or paid assets. Everything generated in code.
- Length: about 1–1.5 hours to finish. Few, strong upgrades, each one changing how you play, not just "+X per second".
- Tone: funny, absurd but grounded (no giant grandma).
- Built in about 4 hours of work with agents.

## Core loop (current)
- **Click to knit.** Each click adds scarf length.
- **WASD to move the grandma.** The scarf is physical: it trails behind her, and she can only walk as far as the scarf she's knitted. Distance travelled = progress around the world.
- **Camera pulls out as you progress**: living room → street → town → country → planet with the scarf wrapped around it.
- **Sheep**: follow you as a flock; they supply wool (wool never runs out by design). Better wool (thicker or coloured) = more length per click.
- **Cats**: show up, grab the end of the scarf and start unravelling it. You have to walk over and shoo them. Their job is to make you move, not to punish.

## Upgrade layers (draft, to be refined)
1. **Tools**: thicker needles, double crochet, electric knitting machine.
2. **Helpers**: grandma friends who knit sections and sew them onto the one scarf.
3. **Late game**: something absurd but not too much (TBD).

## Aesthetic
Simple 3D, low poly but reasonably detailed. Approach TBD (see research).

## Open questions
- How to do the 3D for free in the browser (engine, procedural models).
- Exact upgrade list and pacing curve for 1–1.5 h.
- What counts as "winning", and what the ending looks like.
