// npm run map          -> (first time only: dump + bake the .blend from the retired generator) then ALWAYS export to truffles/assets/map/
// npm run map -- --rebake   -> throw the .blend away and bake it again from the generator (loses hand edits!)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), BLENDER = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender', BLEND = path.join(ROOT, 'assets-src/map/valley.blend');
const run = (cmd, args) => { console.log('>', path.basename(cmd), ...args.map(a => path.relative(ROOT, a))); const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' }); if (r.status) process.exit(r.status); };
const bl = script => run(BLENDER, ['-b', '--factory-startup', '--python', path.join(ROOT, 'tools/map', script)]);
if (process.argv.includes('--rebake') || !fs.existsSync(BLEND)) { run('node', [path.join(ROOT, 'tools/map/dump.mjs')]); bl('bake_from_generator.py'); } else console.log('valley.blend exists: exporting your edits (use --rebake to regenerate)');
bl('export.py');
