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

## Goal and scale (proposal, not yet confirmed)
- **One scarf around the equator**: 40,075 km at 1:1 scale ("no refunds"). Covering the whole planet is an optional silly extra afterwards.
- **Two numbers**: *scarf length* is progress, never spent, and is also the walking leash (she can walk ~60% of it). *Stitches* are the currency for upgrades, so buying never shortens the scarf.
- Early: 1 click = 1 stitch = 5 cm. Each upgrade multiplies output ~3–10× for ~8–15× the previous cost, about one purchase every 3–6 min.
- The final zone runs at a fixed rate, so the ending arrives on time instead of becoming a grind.

| Min | Zone (length) | Main action |
|---|---|---|
| 0–6 | Living room (0–20 m) | Click, first steps, first sheep |
| 6–18 | Street (20 m–2 km) | Walk with the flock, first cats |
| 18–35 | Town (2–200 km) | Helper grannies knit while you shoo |
| 35–55 | Country (200–5,000 km) | Delegate, cat hotspots |
| 55–80 | Planet (5,000–40,075 km) | Camera pulls out, wrap, finish |

## Upgrades (draft)
Knitting creates metres, walking spends them, so the two branches need each other.

**Tools**: Bigger Needles (stitch ×4) · Crochet Hook (hold to knit while walking) · Cable Stitch (every 10th click is double) · Knitting Machine (passive stitches, clicking still ×2).

**Getting around (speed)**: house slippers → walker with tennis balls → mobility scooter → pensioners' coach-trip bus (removes the leash, ×4 speed).

**Helpers**: Granny Circle (grannies knit sections that are sewn on) · Tea Break (active ability, all grannies ×3 for 20 s) · Wool tiers (better sheep, better multiplier) · Cat Bell (arrow to the nearest cat, slows it).

**Late game**: Cat Bed Outpost (cats nap 60 s) · Ball of Yarn rolling downhill (the scarf runs ahead, you chase it) · Satellite Spool (passive from orbit, triggers the finale).

## Cats and sheep (rules)
- **Sheep**: a following flock (starts at 2, max 12, hats and colours). Wool never runs out; sheep only raise the stitch multiplier. Stragglers wander back.
- **Cats**: one appears every max(40 s, 120 s − zone×15 s) at the scarf's tail and unravels it. Losses are capped at the last 8% of length, so it never wipes progress. Walk over and click to shoo; it stays away 90 s and you get +5 s of auto-knit. Later zones bring 2–3 at once.

## Ending
The scarf meets itself on the far side; the camera shows the planet in a cosy knot. "Done. It was a bit too long, honestly." Then: "Now she can only knit the matching hat." Credits in stitches, sheep cameo.

## Scale model (architecture)
Length spans 5 cm to 40,075 km, so one world space can't hold it literally.
- **Zone-relative units**: each zone has its own metres-per-world-unit. The camera pull-out at a zone change *is* the rescale.
- The sim keeps the true length in metres, separate from world positions (pure modules, no THREE).
- The scarf is drawn as a bounded, resampled polyline of the current zone's stretch.
- Cats spawn on the visible stretch, not the true tail.

## Aesthetic and tech
Simple 3D, low poly but reasonably detailed, all built in code from primitives.
- Three.js + Vite (npm, project-local). Flat or toon shading, a fixed 8–12 colour palette, hemisphere + one shadowed directional light, fog, blob shadows.
- Scarf: verlet rope for the live tail, rendered as a striped ribbon.
- Planet view later: single scene, detail toggled by camera distance.
- Checked in the app's Browser pane with screenshots; Playwright only if needed later.

## Open questions
- How to do the 3D for free in the browser (engine, procedural models).
- Confirm: one scarf around the equator as the goal.
- Tune the numbers with a dev speed multiplier once it's playable.
