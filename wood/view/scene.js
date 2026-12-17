// Engine, scene, camera, lights, sky, fog, shadows and post-processing. Late-afternoon autumn light (DESIGN §2).
import * as B from '@babylonjs/core';

export const LOOK = {
  sunDir: new B.Vector3(-0.55, -0.42, 0.72).normalize(),  // low sun from the north-east-ish: long shadows, warm light
  sun: new B.Color3(1.0, 0.86, 0.66), sunI: 2.6,
  sky: new B.Color3(0.62, 0.72, 0.86), ground: new B.Color3(0.42, 0.34, 0.26), hemiI: 1.25,
  fog: new B.Color3(0.93, 0.80, 0.68), fogDensity: 0.0075,
  skyTop: new B.Color3(0.36, 0.55, 0.82), skyHorizon: new B.Color3(0.99, 0.84, 0.66),
};

export function createScene(canvas) {
  const engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true }, true);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new B.Color4(LOOK.fog.r, LOOK.fog.g, LOOK.fog.b, 1);
  scene.skipPointerMovePicking = true;
  scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogColor = LOOK.fog; scene.fogDensity = LOOK.fogDensity;

  const cam = new B.UniversalCamera('cam', new B.Vector3(0, 2, 0), scene);
  cam.minZ = 0.05; cam.maxZ = 900; cam.fov = 1.05; cam.inputs.clear();

  // the hemisphere light first and the sun second: the toon shader reads the last light's `shadow` (toon.js)
  const hemi = new B.HemisphericLight('sky', new B.Vector3(0, 1, 0), scene);
  hemi.diffuse = LOOK.sky; hemi.groundColor = LOOK.ground; hemi.intensity = LOOK.hemiI; hemi.specular = B.Color3.Black();
  const sun = new B.DirectionalLight('sun', LOOK.sunDir.clone(), scene);
  sun.diffuse = LOOK.sun; sun.intensity = LOOK.sunI; sun.specular = B.Color3.Black();
  sun.position = LOOK.sunDir.scale(-80);
  scene.metadata = { lights: { sun, hemi }, time: 0 };

  const shadows = new B.CascadedShadowGenerator(2048, sun);
  shadows.numCascades = 3; shadows.shadowMaxZ = 120; shadows.lambda = 0.85;
  shadows.stabilizeCascades = true; shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.004; shadows.normalBias = 0.02; shadows.darkness = 0; shadows.autoCalcDepthBounds = false;
  shadows.splitFrustum();

  makeSky(scene);

  const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [cam]);
  pipe.fxaaEnabled = true; pipe.samples = 4;
  pipe.bloomEnabled = true; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.35; pipe.bloomKernel = 48; pipe.bloomScale = 0.5;
  pipe.imageProcessingEnabled = true;
  const ip = pipe.imageProcessing;
  ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = 1.05; ip.contrast = 1.12;
  ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteColor = new B.Color4(0.25, 0.12, 0.05, 0); ip.vignetteCameraFov = 0.6;

  return { engine, scene, cam, sun, hemi, shadows, pipe };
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
