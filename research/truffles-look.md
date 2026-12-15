# Truffle Wood: autumn look references (Dec 15, researcher agent; links from search summaries, not opened)

## References
- Firewatch: layered amber/rust palette from National Park posters; a few great tree modules instanced everywhere.
  https://www.pcgamer.com/uk/why-less-is-more-when-it-comes-to-firewatchs-beautiful-trees/
  https://blog.threadless.com/the-stunning-concept-art-of-firewatch/
- BotW/TotK, A Short Hike, Tunic, Genshin, Ghibli: soft clumped foliage, warm key light + cool shadows, thin outlines, layered haze.

## Techniques (Three.js)
- Trees: alpha-textured leaf cards in clumps, normals = normalize(vertex - crownCentre) so the crown shades as one soft shape.
  https://javascriptweekly.com/link/131623/web (fluffy trees in three.js)
  Free CC0 assets: Quaternius Stylized Nature MegaKit, 150 lowpoly nature models (recolour to autumn).
- Falling leaves: one InstancedMesh, per-instance phase/sway/tumble in the vertex shader, instanceColor for variety.
- Sky: gradient dome (orange horizon → rose → dusty teal) or three's Sky.js; low sun 8–15°, warm key #ffb36b, cool hemisphere fill, FogExp2 matching horizon.
- Post: ACESFilmic tone mapping; pmndrs/postprocessing (Zlib) for bloom, vignette, warm grade.

## Truffle facts
- Autumn truffle: Burgundy (Tuber aestivum var. uncinatum). Black Périgord: winter (Nov–Mar). White Alba: Sep–Dec.
- Grow on roots of oak and hazel. Pigs were the original hunters but eat the truffles; dogs replaced them.

## Next step suggested
Build one hero tree + sunset lighting first, judge against Firewatch, then the forest.

## Free models (researcher, Dec 15; licences read on pages, nothing downloaded)
- Pig: Quaternius LowPoly Animated Animals (CC0; FBX/OBJ/Blend, needs GLB conversion; idle/walk/run, no eat) https://quaternius.itch.io/lowpoly-animated-animals
  Quaternius Ultimate Animated Animals (CC0, glTF; pig not confirmed) https://quaternius.com/packs/ultimateanimatedanimals.html
- Trees/bushes/rocks: Quaternius Stylized Nature MegaKit (CC0, glTF) https://quaternius.com/packs/stylizednaturemegakit.html
- Logs/mushrooms: Kenney Nature Kit (CC0) https://kenney.nl/assets/nature-kit
- Leaf-litter texture: Poly Haven Leaves Forest Ground (CC0) https://polyhaven.com/a/leaves_forest_ground
- A Short Hike: low-res render upscaled (pixel size adjustable). BotW: Wind Waker-evolved cel shading.
