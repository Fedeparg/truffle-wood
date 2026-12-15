// Truffle look test: one hero truffle + a patch of varied truffles under a warm sunset.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeTruffleGeometry } from './truffle.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 200);
cam.position.set(0.55, 0.32, 0.6);
const controls = new OrbitControls(cam, renderer.domElement); controls.target.set(0, 0.15, 0); controls.enableDamping = true;

// sunset sky dome
const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 p; void main(){ float y = p.y;
    vec3 c = mix(vec3(1.0,0.62,0.33), vec3(0.95,0.55,0.55), smoothstep(0.0,0.18,y));
    c = mix(c, vec3(0.36,0.45,0.58), smoothstep(0.18,0.6,y));
    c = mix(vec3(0.55,0.32,0.25), c, smoothstep(-0.1,0.0,y));
    float sun = smoothstep(0.995,0.999, dot(p, normalize(vec3(-0.8,0.12,-0.6))));
    gl_FragColor = vec4(c + sun*vec3(1.,.8,.5), 1.); }` }));
scene.add(sky);
scene.fog = new THREE.Fog(0xe89a6a, 4, 22);

// light: low warm sun, cool fill
const sun = new THREE.DirectionalLight(0xffb36b, 3.2); sun.position.set(-4, 1.6, -3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -3; sun.shadow.camera.right = sun.shadow.camera.top = 3; sun.shadow.bias = -0.0005;
scene.add(sun, new THREE.HemisphereLight(0x8fa0d8, 0x5a3424, 1.1));

const ramp = (() => { const d = new Uint8Array([90, 90, 110, 160, 225, 245, 255, 255]); const t = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
const ink = new THREE.MeshBasicMaterial({ color: 0x120a06, side: THREE.BackSide });

// ground: soil + leaf litter
const groundGeo = new THREE.CircleGeometry(30, 64); groundGeo.rotateX(-Math.PI / 2);
const ground = new THREE.Mesh(groundGeo, toon({ color: 0x5e3d2a })); ground.receiveShadow = true; scene.add(ground);
const leafShape = new THREE.Shape(); leafShape.moveTo(0, -0.05); leafShape.quadraticCurveTo(0.045, -0.01, 0.028, 0.02); leafShape.quadraticCurveTo(0.012, 0.04, 0, 0.055); leafShape.quadraticCurveTo(-0.012, 0.04, -0.028, 0.02); leafShape.quadraticCurveTo(-0.045, -0.01, 0, -0.05);
const leafGeo = new THREE.ShapeGeometry(leafShape, 4); leafGeo.rotateX(-Math.PI / 2);
const leaves = new THREE.InstancedMesh(leafGeo, toon({ side: THREE.DoubleSide }), 900); const o = new THREE.Object3D();
const leafCols = [0xd9622b, 0xe8a03a, 0xb8401f, 0xc98a3c, 0x8a3a1e].map(c => new THREE.Color(c));
for (let i = 0; i < leaves.count; i++) { const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * 4;
  o.position.set(Math.cos(a) * rr, 0.003 + Math.random() * 0.004, Math.sin(a) * rr); o.rotation.set((Math.random() - .5) * .3, Math.random() * 6.28, 0); o.scale.setScalar(0.7 + Math.random() * 0.8); o.updateMatrix();
  leaves.setMatrixAt(i, o.matrix); leaves.setColorAt(i, leafCols[i % 5]); }
leaves.receiveShadow = true; scene.add(leaves);

// truffles: 6 shape variants, each instanced with small size variation, half buried
const VARIANTS = 6, geos = Array.from({ length: VARIANTS }, (_, i) => makeTruffleGeometry(i + 1, 5));
const tMat = toon({ vertexColors: true, color: 0xffffff });
const heroGeo = makeTruffleGeometry(1, 6); const hero = new THREE.Mesh(heroGeo, tMat); hero.scale.setScalar(0.12); hero.position.y = 0.11; hero.castShadow = true;
const heroInk = new THREE.Mesh(heroGeo, ink); heroInk.scale.setScalar(1.025); hero.add(heroInk); scene.add(hero);
// soil mound under hero
const mound = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 12, 0, 6.29, 0, 1.2), toon({ color: 0x4e3020 })); mound.scale.y = 0.25; mound.receiveShadow = true; scene.add(mound);
for (let v = 0; v < VARIANTS; v++) {
  const n = 14, im = new THREE.InstancedMesh(geos[v], tMat, n), imInk = new THREE.InstancedMesh(geos[v], ink, n);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, rr = 0.5 + Math.sqrt(Math.random()) * 2.4, s = 0.035 * (0.8 + Math.random() * 0.45);
    o.position.set(Math.cos(a) * rr, s * 0.35, Math.sin(a) * rr); o.rotation.set(Math.random(), Math.random() * 6.28, Math.random()); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    o.scale.setScalar(s * 1.04); o.updateMatrix(); imInk.setMatrixAt(i, o.matrix); }
  im.castShadow = true; scene.add(im, imInk);
}

addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => { hero.rotation.y += clock.getDelta() * 0.3; controls.update(); renderer.render(scene, cam); });
window.__truffles = { scene, cam, controls };
