# Art direction: one coherent round, cute autumn valley (researched Dec 16)

## Diagnosis
There are four shape languages mixed together:
- the grove trees are ez-tree leaf cards, textured, with bark normal maps (`game/vegetation.js`);
- the valley uses Quaternius Ultimate Nature: faceted, angular, about 2,900 triangles per tree;
- Kenney Fantasy Town: smooth gradients, cone pines;
- our own round pig, well and truffles.

## Recommendation
**Make our own family of round trees:** a parametric Blender script baked to GLB, used everywhere. Drop the ez-tree trees and the Quaternius trees.
- **Scope:**
  - oak, birch, round pine and bush, each in 3 autumn tints and 2–3 variants;
  - a stump and a log;
  - rounded boulders.
  - About 400 triangles per tree.
- **Fallback if that stalls for about a day:** KayKit Forest (CC0, gradient atlas) as the *only* pack, never mixed.
- **Keep:** Kenney props (fences, banners, signposts, windmill). Kenney's `tree-high-round` is OK only as a temporary stand-in.

## Style rules (proposed, not taken from sources)
1. **Shapes:** spheres, capsules, ellipsoids and rounded boxes only. No sharp cones, no flat leaf cards. Canopies are 3–5 overlapping blobs.
2. **Detail density:**
   - about 150–400 triangles per m² of silhouette;
   - tree 300–800, bush 100–200, rock 60–150, prop 200–600;
   - hero objects at most 2× that.
3. **Colour:** no textures on objects; vertex colour or one shared gradient. Remove the brightness boost (BOOST) in `valley/instances.js`.
4. **Outline:** the same ink outline on everything, about 1.5 cm on small props and up to 4 cm on trees.
5. **Shading:** one toon ramp with 3–4 bands, and the same fog for everything.
6. **Silhouettes:** wide oak, tall birch, pine as stacked round tiers, bush as one blob. They must survive the squint test (blur the screenshot and they still read apart).
7. **Palette:**
   - autumn foliage: orange #E8873A, amber #F2B84B, rust #C8502F, green #8FA04A;
   - olive ground and tan paths;
   - lavender-grey stone, teal water;
   - accent colours only for gameplay.
   - A script checks every GLB against the palette.

## Readability
- **Three value tiers:**
  - the ground is calm, mid-value;
  - obstacles are darker and cooler, with an outline;
  - interactables are the lightest or most saturated.
- **Interactables:**
  - they lean cool against the warm world: wells in pale stone with teal water, gates with a coloured banner;
  - they can stand out more with a pulse or a ring on the ground.
- **The ground never uses the foliage orange.** Right now the orange leaf litter blends into the orange trees.
- **Test:** desaturate and blur a screenshot; path, obstacles and interactables must still separate.

## Ambient life (cheap)
- Falling leaves: 40–80 particles around the player.
- Birds: 3–6 silhouettes with flapping wings.
- Fireflies at dusk: about 30.
- Smaller touches: windmill smoke, butterflies, ripples on the water.

## Sources
- Tunic: https://www.gamedeveloper.com/road-to-igf-2023/how-tunic-weaves-wondrous-unknowable-worlds-inspired-by-inscrutable-nes-manuals
- Kirby: https://www.nintendo.com/ph/interview/arzg/03.html
- Sable: https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability
- KayKit Forest: https://kaylousberg.itch.io/kaykit-forest
- Quaternius Stylized Nature MegaKit: https://quaternius.com/packs/stylizednaturemegakit.html
- Kenney Nature Kit: https://kenney.nl/assets/nature-kit

Not verified: the KayKit, MegaKit and Kenney Nature images; no primary source for A Short Hike.
