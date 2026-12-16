# Which pack model stands in for each placement kind (shared by the bake and the export). Paths are under truffles/assets/models/.
Q = 'quaternius-ultimate-nature/'
KIND_MODELS = {
    'oak':     [Q + 'CommonTree_Autumn_1.glb', Q + 'CommonTree_Autumn_2.glb', Q + 'CommonTree_Autumn_3.glb'],
    'green':   [Q + 'CommonTree_1.glb', Q + 'CommonTree_2.glb', Q + 'CommonTree_3.glb'],
    'dead':    [Q + 'CommonTree_Dead_1.glb', Q + 'CommonTree_Dead_3.glb', Q + 'Willow_Dead_1.glb'],
    'willow':  [Q + 'Willow_1.glb', Q + 'Willow_2.glb', Q + 'Willow_3.glb'],
    'dark':    [Q + 'CommonTree_1.glb', Q + 'CommonTree_2.glb', Q + 'CommonTree_3.glb'],
    'pine':    [Q + 'PineTree_1.glb', Q + 'PineTree_2.glb', Q + 'PineTree_3.glb'],
    'fern':    [Q + 'Plant_1.glb', Q + 'Plant_2.glb'],
    'reed':    [Q + 'Grass.glb', Q + 'Grass_2.glb'],
    'rockA':   [Q + 'Rock_1.glb', Q + 'Rock_2.glb', Q + 'Rock_3.glb', Q + 'Rock_Moss_2.glb'],
    'rockB':   [Q + 'Rock_6.glb', Q + 'Rock_7.glb', Q + 'Rock_Moss_6.glb'],
    'pebble':  [Q + 'Rock_6.glb', Q + 'Rock_Moss_7.glb'],
    'log':     [Q + 'WoodLog.glb', Q + 'WoodLog_Moss.glb'],
    'hollowTree': [Q + 'CommonTree_2.glb'],
    'windmill': ['kenney-fantasy-town-kit/windmill.glb'],
}
# collection each kind lives in (in the .blend)
KIND_COLLECTION = {'oak': 'Trees', 'green': 'Trees', 'dead': 'Trees', 'willow': 'Trees', 'dark': 'Trees', 'pine': 'Trees', 'fern': 'Shrubs', 'reed': 'Shrubs', 'rockA': 'Rocks', 'rockB': 'Rocks', 'pebble': 'Rocks', 'log': 'Logs', 'hollowTree': 'Landmarks', 'windmill': 'Landmarks'}
BRIDGE_BROKEN = 'custom/Bridge_Plank_Broken.glb'; BRIDGE_FIXED = 'custom/Bridge_Plank.glb'
GLB_ROOT = 'truffles/assets/models/'
