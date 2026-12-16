# Stylise the CC0 ground colour maps for the toon look (DESIGN §31, research/ground-textures.md). Re-runnable:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/map/stylise_textures.py
# Albedo only: wrap-around blur (keeps it tileable) removes the photo grain, the luminance is posterised to a few tones and mapped through an autumn palette,
# with a little of the original colour kept for variety. Writes truffles/assets/textures/ground_<layer>.jpg (512 px).
import bpy, numpy as np, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets-src/textures/color'); OUT = os.path.join(ROOT, 'truffles/assets/textures'); os.makedirs(OUT, exist_ok=True)
SIZE = 512
# layer: (source file, dark colour, light colour, tones, blur px, keep original colour)
LAYERS = {
  'grass':  ('Grass001_1K-JPG_Color.jpg',          (0.20, 0.27, 0.07), (0.66, 0.68, 0.20), 5, 3, 0.15),   # olive
  'forest': ('Ground037_1K-JPG_Color.jpg',         (0.16, 0.12, 0.07), (0.50, 0.38, 0.20), 5, 3, 0.20),   # forest floor
  'leaves': ('leaves_forest_ground_diff_1k.jpg',   (0.30, 0.10, 0.05), (0.80, 0.40, 0.12), 5, 2, 0.20),   # rust leaf litter
  'dirt':   ('Ground048_1K-JPG_Color.jpg',         (0.36, 0.23, 0.10), (0.76, 0.56, 0.27), 5, 3, 0.15),   # ochre
  'path':   ('Ground048_1K-JPG_Color.jpg',         (0.22, 0.13, 0.07), (0.50, 0.33, 0.17), 4, 3, 0.10),   # worn trail
  'rock':   ('Rock030_1K-JPG_Color.jpg',           (0.24, 0.21, 0.18), (0.66, 0.60, 0.52), 5, 2, 0.20),
  'sand':   ('Ground080_1K-JPG_Color.jpg',         (0.58, 0.47, 0.30), (0.92, 0.82, 0.58), 4, 3, 0.15),
  'gravel': ('Gravel023_1K-JPG_Color.jpg',         (0.26, 0.24, 0.21), (0.66, 0.61, 0.54), 5, 2, 0.15),   # riverbed
}
def blur(a, r):  # separable box blur with wrap-around (tileable stays tileable), applied twice ~ triangle kernel
    for _ in range(2):
        for ax in (0, 1):
            acc = np.zeros_like(a)
            for k in range(-r, r + 1): acc += np.roll(a, k, axis=ax)
            a = acc / (2 * r + 1)
    return a
for name, (fn, dark, light, tones, br, keep) in LAYERS.items():
    img = bpy.data.images.load(os.path.join(SRC, fn)); img.scale(SIZE, SIZE)
    buf = np.zeros(SIZE * SIZE * 4, dtype=np.float32); img.pixels.foreach_get(buf); px = buf.reshape(SIZE, SIZE, 4)[:, :, :3].copy()
    px = blur(px, br); lum = px @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    lo, hi = np.percentile(lum, 3), np.percentile(lum, 97); l = np.clip((lum - lo) / (hi - lo + 1e-6), 0, 1)
    q = np.round(l * (tones - 1)) / (tones - 1); q = 0.65 * q + 0.35 * l * 0 + 0.0 * l  # hard tones; (a soft term would reintroduce banding noise)
    pal = np.array(dark)[None, None, :] * (1 - q[..., None]) + np.array(light)[None, None, :] * q[..., None]
    orig = px / (lum[..., None] + 1e-4) * (0.5 * (np.array(dark) + np.array(light)).mean())  # original hue, rescaled to the palette's brightness
    out = np.clip(pal * (1 - keep) + np.clip(orig, 0, 1) * q[..., None] * 0 + pal * keep, 0, 1)
    out = np.clip(out * (0.92 + 0.16 * l[..., None]), 0, 1)  # a little soft shading back on top of the flat tones
    res = bpy.data.images.new('o_' + name, SIZE, SIZE, alpha=False); rgba = np.concatenate([out, np.ones((SIZE, SIZE, 1), np.float32)], axis=2)
    res.pixels.foreach_set(rgba.ravel().astype(np.float32)); res.filepath_raw = os.path.join(OUT, f'ground_{name}.jpg'); res.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = 88; res.save(); print('wrote', res.filepath_raw)
