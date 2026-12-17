# Next steps (Dec 17)

**Rewrite v2** on branch `rewrite-v2`, folder `wood/`: a truffle-farm diorama incremental (DESIGN §32).
The old game in `truffles/` is frozen as reference. Play: http://localhost:5173/wood/ (`?reset` wipes the save once).

Built and played (bot + in-browser autoplayer + real clicks):
- Hand digging (Trowel), selling at the cart (Cart seller automates it), pigs that sniff, dig, sometimes eat one, and carry
  truffles to the cart; petting (Belly rubs); oaks/poplars/hazels that grow then ripen truffles; land plots with three biomes.
- 11 upgrades, golden truffles (rush / lucky coins / pig party), the Truffle Fair prestige (ribbons = +10% prices each).
- Old saves are migrated, never dropped. Owner's play copy on :5174 serves `dist/play` (old game at /truffles/, v2 at /wood/).
- Offline progress (up to 8 h), autosave, soundtrack (M toggles), pig sounds, hover card per pig, camera fits the farm.
- Pacing (bot): first pig ~1 min, 5 pigs ~7 min, stream ~10 min, fair ready ~50 min; later seasons ~39, ~30 min.

Next, in order:
1. Things to spend ribbons on (a small perk tree) so the fair is more than a multiplier.
2. Hazel hills are rarely reached before the first fair: make burgundy truffles a goal (cheaper hills, or a fair requirement).
3. Biome look: done (flowers / reeds / limestone + lavender, own grass colours). Still to do: a windmill or barn as a landmark.
4. Pigs: names you can change, per-pig traits (fast, greedy, keen nose), maybe a pig pen that grows.
5. Settings (volume, graphics), touch controls, number formatting for big values.

Dev: `window.game` debug API: `fast(secs)` (autoplayer fast-forward), `autoplay()`, `speed(x)`, `give(c)`, `summary()`, `reset()`.
Tests: `npm test`; balance timeline: `npm run bot`.
