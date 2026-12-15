# Next steps (handoff, Dec 15)

Where things stand: the game runs inside the 500 m valley (`truffles/game/*` modules plus `valley.js`). Truffles grow in every zone, the edges are real terrain, and the main menu and save slots work. The CC0 and in-house GLB models are in `truffles/assets/` (see `INVENTORY.md`).

Queued, in order:
1. **Wire `valley.blocked()` and `valley.collidersNear()`** into player movement (stops hopping up walls; trunks become solid).
2. **Asset loader** `game/assets.js` (`@babylonjs/loaders`, toon material on the models, hidden `COL_*` nodes). Swap grove props: chest, crates, mushrooms, machete, panniers (offset in `INVENTORY.md`). **Keep our own round pig and truffles**; the owner rejected the pack pig.
3. **Wells as selling points**, replacing the cart and stall (DESIGN, end of §29). Uses `custom/Well.glb`, with a throw arc into `Mouth`, a splash, and a coin burst.
4. Language selector, English and Spanish (§27).
5. Map as editable data: a heightmap PNG plus a placement JSON baked from the generator (~3–4 h of agent time).
6. Balance pass for zone truffle counts (the owner is fine with large counts).

Owner taste notes: cute, round, cartoon low-poly; no high-detail remodelling; no single giant files; references before visuals.
Dev: `?explore&play` gives everything unlocked; V is the free camera (C goes down).
