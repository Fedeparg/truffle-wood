# Truffle Wood: balance (zone 1)

Tune with the scripted bot in `sim.test.js` (`BALANCE_PRINT=1 node --test truffles/sim.test.js` prints timelines and per-upgrade value).
The bot is a model, not a measurement: pick time, walk and aim constants are guesses, so re-check by playing.

## Facts used
406 truffles (14 groves x 28 + 14 by the cart), never respawn. Cart (3, 13.5), groves 9-45 m away. Start: basket 8, 4.5 m/s,
click 0.55 s, hold 0.45 s, reach 3.2. Stall x1 / 1.1 / 1.25 / 1.5 at 40 / 150 / 500 earned.
Zone 1 pays ~485 coins from black truffles alone (stall bonus included); Keen nose adds up to ~+195 (whites 12 coins).
So zone 1 = 485-680 coins, whatever you buy. Upgrades make zone 1 faster, they don't add coins (except luck).

## Timeline (bot buys the cheapest useful upgrade, zone-1 caps only)
| time | bought | cost | gap |
|---|---|---|---|
| 0:32 | Steady hands | 16 | 32 s |
| 1:50 | Bigger basket L1 (8 -> 10) | 25 | 78 s |
| 2:33 | Truffle sense | 25 | 43 s |
| 3:38 | Quick fingers L1 (2.2 -> 2.8/s) | 30 | 65 s |
| 4:42 | Lingering scent | 35 | 63 s |
| 5:47 | Long arms | 40 | 66 s |
| 6:54 | Comfy boots | 40 | 67 s |
| 8:20 | Wide sniff | 40 | 86 s |
| 9:26 | Fresh nose | 40 | 66 s |
| 10:35 | Bigger basket L2 | 46 | 69 s |
| 11:55 | Keen nose | 50 | 80 s |
| 13:54 | Quick fingers L2 | 51 | 119 s (zone nearly empty) |
Cleared at 15:09 (no upgrades: 21:05). A payback-driven player (buys the best seconds-saved per coin, saves up for Scoop) clears at 13:11.

## Decisions
- **Steady hands 20 -> 16**: two full baskets (16 coins) is ~30 s; at 20 it took ~43 s. Every other first level costs 25-50, so it stays the cheapest and comes first.
- **Quick fingers needs Steady hands** (it says "while holding"); before this it could be bought and did nothing.
- **Steps are big**: basket x1.26 (8, 10, 13, 16, 20...), speed x1.28, reach +0.8 m, boots +0.4, sniff radius +4 m, glow +2 s, cooldown x0.78 (12 s -> 9.4 s...), luck 0.1% -> 0.75% -> 1.5% -> 2.35%. Old curves had levels with no visible change (luck 0.1% -> 0.16%; cooldown stuck at its floor); a test now checks every level moves the shop value by 5% or more.
- **Basket was dominant** (x1.45 for 15 levels = 2000 truffles): now x1.26, 10 levels, costs x1.85 per level. All-in basket is still the best single path but is ~13% slower than a mixed build (test: >= 5%).
- **Scoop** is the one big milestone (-19% time at 80 coins, then 192, 460...). Only L1 is zone 1.
- **Sniff trio + Truffle sense** save only 1-4% each in zone 1, because truffles are visible; they are cheap comfort buys there and shine later with hidden truffles. They are not useless (test: each saves >= 1%).
- **Keen nose** is the only upgrade that adds coins: ~+65 per level early. It never pays back on its own (50+ coins for ~1.4 expected whites at L1), a luxury gamble by design.

## Zone gating (`z1` field, `zoneCap(key, zone)`; `max` is the full ladder)
| upgrade | z1 | max | | upgrade | z1 | max |
|---|---|---|---|---|---|---|
| Steady hands | 1 | 1 | | Wide sniff | 2 | 8 |
| Quick fingers | 3 | 7 | | Lingering scent | 2 | 8 |
| Long arms | 3 | 8 | | Fresh nose | 2 | 6 |
| Scoop | 1 | 6 | | Keen nose | 3 | 10 |
| Bigger basket | 4 | 10 | | Truffle sense | 1 | 1 |
| Comfy boots | 3 | 8 | | | | |
The full zone-1 ladder costs ~1650 coins (25 levels) vs ~500-680 earned, so you pick ~12 of 25 levels; the rest waits for zone 2+. `canBuy` does NOT enforce `z1` yet (no zone state in the game): enforce it when zones land.

## Found while checking (not fixed, outside my files)
- `babylon.js` calls `S.sniff(S.level(G, 'vision'))` (a number), so Wide sniff / Lingering scent / Fresh nose have NO effect: it should be `S.sniff(G)`.
- Reach, Comfy boots, Scoop and Bigger basket are not read by `babylon.js` (walk 4.5 and picking are hard-coded); wire them or they are useless in play.
- `T.forEach(t => t.kind = S.rollKind(G))` rolls white truffles once at load, so Keen nose only helps after a reload; roll at pick time.

## Dig-out update (Dec 15): hold to dig, Tools group
Picking is now digging: `digTime(g)` = 1.2 s x 0.85^Quick fingers x 0.5 (machete) x 0.85^Sharper blade. Without Steady hands the bot adds 0.25 s per truffle (re-click).
`digRadius(g)` = Wide blade radius (0 = not owned): 0.6 m at L1, +0.28 per level to 2.0 m at L6. Bot model: a wide dig takes 1 + 0.2*pi*R^2 truffles (groves ~0.25/m2).
Scoop (`multi`) is removed. Pig digger gets `multiDig` (Double dig, 1 -> 3 truffles within `PIG_DIG_RADIUS` 1.5 m; 150 coins, x2.2).
New/changed bases (growth, max, z1): Steady hands 8 | Quick fingers 15 (x1.7, 7, z1 3, no longer needs Steady hands) | Long arms 18 | Truffle machete 36 (1, 1) |
Sharper blade 20 (x1.7, 6, z1 3, needs machete) | Wide blade 42 (x1.8, 6, z1 3, needs machete) | Bigger basket 14 | Comfy boots 20 | Truffle sense 14 |
Wide sniff 18 | Lingering scent 15 | Fresh nose 18 (z1 now 3: at 2 it saved <1%) | Keen nose 28. All other growths unchanged.
Zone 1 clear time (bot): cheapest 15:09 -> 16:48 (+11%), payback 13:11 -> 14:16 (+8%). No upgrades 27:10, hold only 25:28.
Machete L1 saves ~16%, wide z1 ~14%, Quick fingers z1 ~12%. Pig and per-level shop steps pass the existing tests.
