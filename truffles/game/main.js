// Truffle Wood (Babylon.js): entry point (index.html loads this). The modules are consecutive slices of the old babylon.js and run in
// this order, so start-up is unchanged. scene: engine, camera, sky, sun, shadows · world: valley hookup, grove node, materials, ground
// shader · vegetation: grass, trees, bushes, path · truffles: truffle data + instances · props: cart, leaves, forest memory, stall ·
// save: slots, autosave, bridge · input: controls, menu · dig: taps, loose truffles · gfx: post-fx, graphics presets ·
// posts: pig spots, selling posts, crates · chests · fx: panniers, sprites · pigs · loop: player movement, frame, window.__truffles.
// Cross-module state: plain ES imports for reads; game/state.js (st) for writes from other modules and late references.
import './scene.js';
import './world.js';
import './assets.js';
import './vegetation.js';
import './truffles.js';
import './props.js';
import './save.js';
import './zones.js';
import './input.js';
import './dig.js';
import './gfx.js';
import './posts.js';
import './wells.js';
import './chests.js';
import './fx.js';
import './pigs.js';
import './loop.js';
import { st } from './state.js';
import * as S from '../sim.js';
import { scene, cam, engine } from './scene.js';
import { valley, groveNode } from './world.js';
import { G } from './save.js';
Object.assign(st, { G, S, scene, cam, engine, valley, groveNode }); // the core refs, for new modules
