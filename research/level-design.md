# Level design for a small (500 m) open cozy map (researched Dec 16)
Tags: [source] = read in the source; [inference] = design reasoning. The GDC talks for A Short Hike, Tunic and Firewatch are paywalled, so for those only secondary summaries were used.

## Summary
- **Guidance through layered visibility (BotW's triangle rule):**
  - one big landmark visible from everywhere;
  - mid-size shapes that hide the next reward;
  - small clutter for pacing;
  - a worn path as the spine;
  - "gravity" from points of interest.
- **Zones separated by visible, tempting obstacles:** a broken bridge, a cliff with a ledge, brambles. Seeing across a gate is a hint, not a wall.
- **Hub and spokes:** one sell well per zone, on its main path. The wild middle is the hub.
- **Readability:**
  - about 60% open ground and 40% dense;
  - each zone has its own palette and landmark;
  - props in clusters of 3–5 with lots of empty space between them.

## Guidance
- **BotW triangles:** at three scales, landmark, occluder and pacing. Chains of interest (a hill leads to a bridge, which reveals a tower). Gravity: points of interest at different visibility levels and in different directions. Heat maps showed this spread players out better than towers in a line. [source: CEDEC 2017, translated by M. Walker]
- **Terrain gravity:** players drift downhill, so wells and the main path go low, and rewards and gates go high. [source: Game Developer, "Gravity to go Forward"]
- **A Short Hike:** marked trails as the default route, one visible summit goal, natural barriers. [source: 80.lv postmortem]
- **Tunic:** the explorable area grows gradually, and shortcuts loop back. [source: Game Developer]
- **Lynch's elements:** paths, edges, districts, nodes, landmarks. [source: Wellesley study]
- **Breadcrumbs:** a lantern or marker stone every ~30 m. [inference]
- **Eye-draw:** the brightest, warmest, most contrasting thing on screen. Saturated accents only on things that matter. [inference]
- **Sightlines:** from each well, the next goal is visible but not reachable. [inference]

## Gates (one upgrade each)
| Gate | Reads as | Opens with |
|---|---|---|
| Broken bridge | "I can see the other side" | Bridge repair |
| Cliff with a ledge | "Too high" | Jump |
| Brambles | "Too thorny" | Machete or shears |
| Locked gate | Explicit | Payment |

- Show what's behind each gate.
- Put a sign at its foot.
- Opening it unlocks a shortcut back to the hub.
- The boundary is the terrain itself; no invisible walls.

Stardew does this too: the Quarry has a bridge, and the Secret Woods has a log you cut with an axe. [source: Stardew wiki]

**Zone identity:** each zone has its own palette, plant, landmark and sound, so a screenshot without the UI tells you where you are.

## Hub and spokes
- One well per zone, near its entrance or on the way to its landmark.
- No dig spot more than ~60–80 m from a well. [inference]
- Shop only in the hub. The well itself is a landmark, with a lantern or flag.

## Composition
- 2–3 clearings of 20–40 m per zone.
- Clusters of 3, 5 or 7 (big, medium, small).
- Landmarks on the thirds.
- Per zone, 3 base tones plus 1 accent; low-contrast ground.
- Zones 100–150 m across; landmarks 20–40 m tall. [inference]

## Layout recipe
| Zone | Where | Landmark | Palette and plants | Well | Gate |
|---|---|---|---|---|---|
| Start Meadow | S | Big old oak with a lantern, or the windmill | Warm green, yellow flowers | Next to the oak | none |
| Riverside | E, across the river | Water wheel | Teal, cream, willows, reeds | Far end of the bridge | Broken bridge |
| Wild Middle (hub) | Centre | Hill with a stone circle or ruined tower, visible from every zone | Mixed, muted, rocks | Hub well + shop | Just a long path |
| Misty Pines | NW plateau | Pale spire in the fog | Cool blue-grey, dark pines | By the stone circle | Cliff (jump) |
| Bramble Hollow | W, low basin | Giant hollow stump or mushroom ring | Deep purple-green, thorns, mushrooms | Inside the hollow | Brambles (tool) |

**Path network:**
- A wide, light spine: Meadow → bridge → Riverside → hub → spokes.
- Spurs to each well and landmark.
- Narrow trails with breadcrumbs.
- Every path ends at something.

**Next step:** build a greybox first (terrain, river, cliff, 5 landmark blocks and the spine). Walk it, check sightlines, and only then dress it.

## Sources
- https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399
- https://www.gamedeveloper.com/design/breath-of-the-wild-open-world-analysis-gravity-to-go-forward
- https://80.lv/articles/gdc-a-short-hike-postmortem
- https://www.gamedeveloper.com/design/designing-content-for-no-one-an-interview-with-the-team-behind-tunic
- https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html
- https://stardewvalleywiki.com/The_Quarry
- https://stardewvalleywiki.com/secret_Woods
- https://www.pcgamer.com/uk/why-less-is-more-when-it-comes-to-firewatchs-beautiful-trees/
