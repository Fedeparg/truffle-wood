// Water (shallow-to-deep gradient + a foam line where it meets the ground, from the baked heightmap) and the unlit, hazed distant mountains.
import * as B from '@babylonjs/core';

const WATER_VS = `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; uniform mat4 world; varying vec3 vW; void main() { vec4 w = world * vec4(position, 1.); vW = w.xyz; gl_Position = worldViewProjection * vec4(position, 1.); }`;
const WATER_FS = `precision highp float; varying vec3 vW; uniform sampler2D uHeight; uniform float uExt, uNG, uTime, uFogStart, uFogEnd; uniform vec3 uCam, uFogCol;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float ground(vec2 xz) { vec2 g = (xz + uExt) / (2. * uExt) * (uNG - 1.); g = clamp(g, vec2(0.), vec2(uNG - 1.001)); vec2 i = floor(g), f = g - i; vec2 u = (i + 0.5) / uNG, e = vec2(1. / uNG, 0.);
  float a = texture2D(uHeight, u).r, b = texture2D(uHeight, u + e.xy).r, c = texture2D(uHeight, u + e.yx).r, d = texture2D(uHeight, u + e.xx).r; return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
void main() { float depth = vW.y - ground(vW.xz); float dT = smoothstep(0., 2.6, depth);
  vec3 col = mix(vec3(0.50, 0.72, 0.64), vec3(0.20, 0.46, 0.52), smoothstep(0., 0.9, depth)); col = mix(col, vec3(0.07, 0.20, 0.32), smoothstep(0.8, 3., depth));
  float rip = vn2(vW.xz * 0.9 + vec2(uTime * 0.25, uTime * 0.12)) * 0.6 + vn2(vW.xz * 2.4 - vec2(uTime * 0.2, 0.)) * 0.4; col *= 0.9 + 0.2 * rip;
  float foam = smoothstep(0.38, 0.02, depth) * (0.55 + 0.45 * vn2(vW.xz * 2.1 + uTime * 0.3)); col = mix(col, vec3(0.97, 0.94, 0.84), clamp(foam, 0., 1.));
  float a = mix(0.5, 0.93, dT); a = mix(a, 0.96, foam); float f = clamp((distance(vW, uCam) - uFogStart) / max(1., uFogEnd - uFogStart), 0., 1.); col = mix(col, uFogCol, f);
  gl_FragColor = vec4(col, a); }`;
export function makeWaterMaterial(scene, hf, st) {
  const NG = hf.ng, tex = B.RawTexture.CreateRTexture(Float32Array.from(hf.heights), NG, NG, scene, false, false, B.Texture.NEAREST_SAMPLINGMODE, B.Constants.TEXTURETYPE_FLOAT); tex.wrapU = tex.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  const m = new B.ShaderMaterial('waterM', scene, { vertexSource: WATER_VS, fragmentSource: WATER_FS }, { attributes: ['position'], uniforms: ['worldViewProjection', 'world', 'uExt', 'uNG', 'uTime', 'uFogStart', 'uFogEnd', 'uCam', 'uFogCol'], samplers: ['uHeight'] });
  m.setTexture('uHeight', tex); m.setFloat('uExt', hf.ext); m.setFloat('uNG', NG); m.backFaceCulling = false; m.needAlphaBlending = () => true;
  m.onBindObservable.add(() => { m.setFloat('uTime', st.time); m.setFloat('uFogStart', scene.fogStart); m.setFloat('uFogEnd', scene.fogEnd); m.setVector3('uCam', st.camPos); m.setColor3('uFogCol', scene.fogColor); }); return m; }
export function makeMountainMaterial(scene) {
  const m = new B.ShaderMaterial('mountainM', scene, { vertexSource: `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 worldViewProjection; varying vec4 vC; void main() { vC = color; gl_Position = worldViewProjection * vec4(position, 1.); }`,
    fragmentSource: `precision highp float; varying vec4 vC; void main() { gl_FragColor = vec4(vC.rgb, 1.); }` }, { attributes: ['position', 'color'], uniforms: ['worldViewProjection'] }); m.backFaceCulling = false; return m; }
