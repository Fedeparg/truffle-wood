# Next steps (Dec 17)

**Rewrite v2 in progress** on branch `rewrite-v2`, folder `wood/` (DESIGN §32). The old game in `truffles/` is frozen as reference.

Slices, in order:
1. Core loop: walk, tap-dig, loose pickup, basket, well, shop, save. ← now
2. Zones: bridge to Riverside, jump to Pine Shelf.
3. Pigs: diggers with panniers → crates, haulers → well.
4. Sniff, white truffles, chests.
5. Menu, settings, music and sounds (reuse `music.js`, `pig-sound.js`).

Dev: http://localhost:5173/wood/?play · `?reset` wipes the v2 save · backtick opens the debug panel · `window.game` is the bot API.
