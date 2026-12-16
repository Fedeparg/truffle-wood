# Pig face references (DESIGN §30)

Searched Dec 16. The web search returned few direct images/pages for A Short Hike and Ooblets (no usable pages found), so those two are named as style
references from memory only; the cited links are what was actually found.

- Animal Crossing villagers: face is separate from the head; eyes and mouth are swapped textures chosen by the rig. A Blender villager rig splits the head
  (back + ears / eyes / mouth) and picks the texture to show. https://80.lv/articles/custom-animal-crossing-villager-3d-rig-built-in-blender
- Texture-swap method for low poly: leave a seam where the mouth goes, then swap the mouth in code; a texture atlas shader selects the sub-region.
  https://www.leadwerks.com/community/topic/13209-facial-expressions-via-texture-swapping
- Low-poly character faces carry the personality; keep silhouettes hard and flat-normal, exaggerate shapes. https://80.lv/articles/the-soul-of-low-poly-characters/
  and https://studio.blender.org/blog/devlog-papercraft-woods/
- A Short Hike (from memory, not fetched): tiny dot eyes + a few shape swaps on chunky flat-shaded animals; Ooblets (from memory): round creatures with big
  glossy eyes and simple mouth shapes.

Takeaway: the cute-low-poly games keep the 3D geometry dumb and chunky and put the expression in a few swappable flat shapes (eyes, mouth, blush, small
effects). So the pig keeps real eye meshes (white + sliding pupil + skin eyelid, so it still looks around and blinks in 3D) and puts mouth, blush and
hearts / "!" / sleep bubble on small decal planes that show one cell of a procedural 4x3 atlas, swapped like sprite frames.

Our code pig, before: `shots/pig-glb/*.jpg` left column ("code pig"); the GLB pig is the right column, one image per state.
