# Truffle Wood: working rules

Browser 3D incremental (Babylon.js + Vite), in `truffles/`. The living design doc is `truffles/DESIGN.md`; next steps are in `truffles/NEXT.md`: current state only, keep it updated as decisions are made. Research lives in `research/`.

**Phase: prototype.** Fast and rough is fine; don't polish what may be thrown away.

## Rules (from the owner, adapted from a game-dev stream they liked)
1. **Restate long or dictated requests** into DESIGN.md and confirm before building big things.
2. **References before visuals.** Whenever the owner gives visual feedback, look for real references first and show/cite them, then change.
3. **Decide defaults yourself.** If research or a reasonable default answers a question, decide and note the assumption in DESIGN.md. Ask the owner only premise and taste decisions.
4. **Prove it's done.** Never say something works without evidence: run `npm test`, play it in the Browser pane, and show a screenshot or the output.
5. **Constrain the scope of every change.** Change only what was asked; say what must not change. An agent asked to tweak one model must not restyle everything.
6. **Parallelise only what doesn't collide.** Agents on independent files or research; one owner per shared file (`truffles/game/main.js` is the main session's).
7. **Honest critique, calibrated.** Reviews give a 1–10 and the single core thing to fix, without nitpicking.
8. **Watch the spend.** No always-on agents or big swarms; the owner pays a flat subscription. A scripted bot (no AI) for regression playtests; an AI playtester only when asked.
9. **Short summaries.** The owner often talks over voice: brief, plain updates, only when there is something real.
10. **Act on defaults, don't ask permission for routine things** (owner, Dec 15): install npm libraries the project needs without asking, after a short check that it's the best free option, and note the choice in the design doc. Still ask about premise and taste.
11. **Iteration tools.** Prefer building tools that speed up the owner's loop: in-game debug panel for tuning constants, scripted test bots, one-command rebuilds.

## Practical
- Dev server: `npm run dev` (http://localhost:5173/truffles/, hot-reloads on every edit).
- **Owner's play copy:** a frozen build on http://localhost:5174 (`npx vite build --outDir <dir>` then `npx vite preview --outDir <dir> --port 5174`), so agents editing files don't reload or reset the owner's game. **Never update it automatically:** when a new version is ready, tell the owner and update only when they say so.
- Saves are in localStorage (`truffle-wood-bjs-v1:slot<N>`); `?reset` wipes the active slot, `?explore&play` gives everything unlocked.
- Logic is pure in `truffles/sim.js` with `node --test`; tests: `npm test`.
- **v2 (in `wood/`, merged into main on Dec 17):** http://localhost:5173/wood/, code in `wood/`, save `truffle-v2:farm`, `?reset` wipes it; `window.game` debug API (`fast(secs)`, `autoplay()`, `give()`); bot: `npm run bot`.
- **Public: https://truferos.fpardo.net** (Docker on the NAS, behind Nginx Proxy Manager). Deploy ONLY when the owner says so:
  `tools/deploy-truferos.sh [commit]` (builds that exact commit from GitHub main). NPM API: `tools/npm.sh`. PRs are disabled on the repo.
- Everything free and in-house: no paid services or assets.
