# Ground textures (researched Dec 16)

**Recommendation:** take the albedo ("Color") map of CC0 textures, posterise to 4–6 levels, blur, and tint to the autumn palette. Tile it at a large scale with a second rotated sample, and blend by vertex-colour splat with noisy edges. The cute look comes from low-frequency colour variation and a warm, restricted palette, not from fine detail.

## CC0 picks (ambientCG, 1K JPG; Poly Haven)
| Layer | Texture | Zip |
|---|---|---|
| Grass | [Grass001](https://ambientcg.com/view?id=Grass001) | 10 MB |
| Forest floor | [Ground037](https://ambientcg.com/view?id=Ground037) | 10 MB |
| Dirt / path | [Ground048](https://ambientcg.com/view?id=Ground048) | 10 MB |
| Gravel / riverbed | [Gravel023](https://ambientcg.com/view?id=Gravel023) | 9 MB |
| Sand / bank | [Ground080](https://ambientcg.com/view?id=Ground080) | 7 MB |
| Rock | [Rock030](https://ambientcg.com/view?id=Rock030) | 9 MB |
| Leaf litter | Poly Haven [leaves_forest_ground](https://polyhaven.com/a/leaves_forest_ground), 1K diffuse | 1.1 MB |

Licences: ambientCG is all CC0; Poly Haven is CC0, credit not needed.

## Alternatives
- **Procedural textures baked in Blender** (noise or voronoi): in-house and exactly on palette, but tiling needs care. About 1–2 h.
- **Local image model** (diffusers on `mps`, circular padding for tiling): painterly, but a multi-GB setup, hit-and-miss tiling, and style drift between layers. Only if the CC0 route isn't painterly enough.

## Style notes (mostly fan sources, low confidence)
- Genshin: hand-painted ground plus a painted grass layer.
- Breath of the Wild: grass as blade geometry, swapped for cards at distance.
- Tunic: no textures, a saturated palette, light flecks.
- A Short Hike: palette plus colour grading.
