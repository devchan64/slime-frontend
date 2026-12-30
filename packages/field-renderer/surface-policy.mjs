import {DEFAULT_TERRAIN_RELIEF, TERRAIN_EDGE_PROFILES} from '@slime/engine/surface';

export const GAME_BRIDGE_KEYS = Object.freeze({
  connection:'bridge-connection-details-v1',
  timber:'bridge-timber-components-v1',
  stone:'bridge-stone-components-v1',
  'farm-timber':'bridge-farm-timber-components-v1',
});
export const GAME_EFFECT_KEYS = Object.freeze({
  cap:'safe-terrain-glow-core', area:'safe-terrain-glow-halo',
  moths:'safe-terrain-moth-swarm', fireflies:'safe-terrain-firefly-swarm',
});
const {grass:grassEdge, stone:stoneEdge} = TERRAIN_EDGE_PROFILES;
export const GAME_TERRAIN_RELIEF = Object.freeze({
  ...DEFAULT_TERRAIN_RELIEF,
  edgeMaterials: Object.freeze({
    grass:grassEdge, dew:grassEdge, flowers:grassEdge, moss:grassEdge, 'reed-bed':grassEdge,
    'wind-swept-grass':grassEdge, 'upland-rock-grass':grassEdge,
    'upland-grass-earth':grassEdge, 'leaf-litter':grassEdge, 'golden-grain-field':grassEdge,
    stone:stoneEdge, paving:stoneEdge, wall:stoneEdge, boulder:stoneEdge,
    'stone-road':stoneEdge, 'fractured-bedrock':stoneEdge, 'angular-quarry-scree':stoneEdge,
  }),
  levelMaterials: Object.freeze(['water','shallow-water','deep-water']),
});
export const GAME_TOWER_TEXTURE = 'structure-ward-tower-v1';

export function gameSurfacePolicy(map) {
  return {bridgeTextureKeys:GAME_BRIDGE_KEYS, terrainRelief: GAME_TERRAIN_RELIEF};
}
