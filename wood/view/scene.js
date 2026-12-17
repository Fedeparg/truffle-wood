// Engine, scene, camera, lights, sky, fog, shadows and post-processing. Late-afternoon autumn light (DESIGN §2).
import * as B from '@babylonjs/core';

export const LOOK = {
  sunDir: new B.Vector3(-0.5, -0.7, 0.55).normalize(),  // low sun from the north-east-ish: long shadows, warm light
  sun: new B.Color3(1.0, 0.86, 0.66), sunI: 2.6,
  sky: new B.Color3(0.62, 0.72, 0.86), ground: new B.Color3(0.42, 0.34, 0.26), hemiI: 1.25,
  fog: new B.Color3(0.93, 0.80, 0.68), fogDensity: 0.006,
  skyTop: new B.Color3(0.36, 0.55, 0.82), skyHorizon: new B.Color3(0.99, 0.84, 0.66),
};

// graphics quality (Settings → Graphics): 'high' = sharp, MSAA, bloom, big soft shadow map; 'low' = for phones, old PCs and
// integrated GPUs: native-ish resolution, FXAA only, no bloom, a smaller shadow map. 'auto' starts low on phones and drops
// to low on any device that can't hold ~40 fps (main.js).
export const isPhone = () => /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
export function applyQuality({ engine, shadows, pipe }, q) {
  const low = q === 'low';
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5));
  pipe.samples = low ? 1 : 4; pipe.bloomEnabled = !low;
  const size = low ? 1024 : 4096;
  if (shadows.getShadowMap().getSize().width !== size) shadows.getShadowMap().resize(size);
  shadows.filteringQuality = low ? B.ShadowGenerator.QUALITY_LOW : B.ShadowGenerator.QUALITY_MEDIUM;
}

export function createScene(canvas, quality = 'high') {
  // no preserveDrawingBuffer: it costs a full-screen copy every frame on mobile GPUs and nothing reads the canvas back
  const engine = new B.Engine(canvas, true, { stencil: true, powerPreference: 'high-performance' }, true);
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new B.Color4(LOOK.fog.r, LOOK.fog.g, LOOK.fog.b, 1);
  scene.skipPointerMovePicking = true;
  scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogColor = LOOK.fog; scene.fogDensity = LOOK.fogDensity;

  // diorama camera: wheel zooms here; drag to pan, right/modifier-drag to turn, Q/E, WASD (view/controls.js, main.js)
  const cam = new B.ArcRotateCamera('cam', Math.PI / 2 + 0.45, 0.7, 19, new B.Vector3(0, 0, 0), scene);
  cam.minZ = 1;  /* not closer: the zoom stops at 9 m, and a far near plane keeps 16-bit depth (some phones) from z-fighting the ink */ cam.maxZ = 900; cam.fov = 0.72;
  cam.lowerBetaLimit = 0.35; cam.upperBetaLimit = 1.15; cam.lowerRadiusLimit = 9; cam.upperRadiusLimit = 70;
  cam.wheelDeltaPercentage = 0.01; cam.inertia = 0.82; cam.panningInertia = 0.82;
  cam.attachControl(canvas, true);
  cam.inputs.remove(cam.inputs.attached.pointers); // drags (pan / turn / pinch) are handled in view/controls.js
  cam.inputs.remove(cam.inputs.attached.keyboard);

  // the hemisphere light first and the sun second: the toon shader reads the last light's `shadow` (toon.js)
  const hemi = new B.HemisphericLight('sky', new B.Vector3(0, 1, 0), scene);
  hemi.diffuse = LOOK.sky; hemi.groundColor = LOOK.ground; hemi.intensity = LOOK.hemiI; hemi.specular = B.Color3.Black();
  const sun = new B.DirectionalLight('sun', LOOK.sunDir.clone(), scene);
  sun.diffuse = LOOK.sun; sun.intensity = LOOK.sunI; sun.specular = B.Color3.Black();
  sun.position = LOOK.sunDir.scale(-90);
  scene.metadata = { lights: { sun, hemi }, time: 0 };

  // one shadow map over the whole farm (a diorama: everything is in view at once)
  sun.autoUpdateExtends = false; sun.shadowMinZ = 1; sun.shadowMaxZ = 200;
  sun.orthoLeft = -40; sun.orthoRight = 40; sun.orthoTop = 40; sun.orthoBottom = -40;
  const shadows = new B.ShadowGenerator(4096, sun);
  shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.0015; shadows.normalBias = 0.015; shadows.darkness = 0;

  makeSky(scene);

  const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]);
  pipe.fxaaEnabled = true; pipe.samples = 4;
  pipe.bloomEnabled = true; pipe.bloomThreshold = 0.92; pipe.bloomWeight = 0.35; pipe.bloomKernel = 48; pipe.bloomScale = 0.5;
  pipe.imageProcessingEnabled = true;
  const ip = pipe.imageProcessing;
  ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.25; ip.contrast = 1.08;
  ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new B.Color4(0.25, 0.12, 0.05, 0); ip.vignetteCameraFov = 0.6;

  const ctx = { engine, scene, cam, sun, hemi, shadows, pipe };
  applyQuality(ctx, quality);
  return ctx;
}

// sky dome: vertical gradient, a warm glow around the sun and the sun disc itself (the owner wants the sun visible, §6)
function makeSky(scene) {
  B.Effect.ShadersStore.woodSkyVertexShader = `
    precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 vDir;
    void main() { vDir = position; gl_Position = worldViewProjection * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`;
  B.Effect.ShadersStore.woodSkyFragmentShader = `
    precision highp float; varying vec3 vDir; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
    void main() {
      vec3 d = normalize(vDir); float h = clamp(d.y, -0.2, 1.0);
      vec3 c = mix(horizon, top, pow(max(h, 0.0), 0.55));
      c = mix(c, horizon * 0.92, clamp(-h * 4.0, 0.0, 1.0));
      float s = max(dot(d, sunDir), 0.0);
      c += sunCol * (pow(s, 12.0) * 0.35 + pow(s, 120.0) * 0.6);
      c = mix(c, vec3(1.0, 0.97, 0.88) * 1.6, smoothstep(0.9993, 0.9996, s));
      gl_FragColor = vec4(c, 1.0);
    }`;
  const mat = new B.ShaderMaterial('sky', scene, { vertex: 'woodSky', fragment: 'woodSky' },
    { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'horizon', 'sunDir', 'sunCol'] });
  mat.backFaceCulling = false; mat.disableDepthWrite = true;
  mat.setColor3('top', LOOK.skyTop); mat.setColor3('horizon', LOOK.skyHorizon);
  mat.setVector3('sunDir', LOOK.sunDir.scale(-1)); mat.setColor3('sunCol', new B.Color3(1.0, 0.75, 0.45));
  const dome = B.MeshBuilder.CreateSphere('skyDome', { diameter: 800, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene);
  dome.material = mat; dome.isPickable = false; dome.infiniteDistance = true; dome.applyFog = false;
  dome.renderingGroupId = 0;
  return dome;
}
