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
const grassEdge=Object.freeze({cover:.62,shade:.24});
const earthEdge=Object.freeze({cover:.42,shade:.30});
const stoneEdge=Object.freeze({cover:.18,shade:.34});
// 야외·마을·전투 및 검수 화면이 같은 지면 설정을 사용한다.
export const GAME_TERRAIN_RELIEF = Object.freeze({
  smoothSteps: true,
  stepRiseRatio: .375,
  cornerRadius: .115,
  defaultEdge: earthEdge,
  edgeMaterials: Object.freeze({
    grass:grassEdge, flowers:grassEdge, moss:grassEdge, 'wind-swept-grass':grassEdge,
    'upland-grass-earth':grassEdge, 'leaf-litter':grassEdge, 'golden-grain-field':grassEdge,
    stone:stoneEdge, paving:stoneEdge, wall:stoneEdge, boulder:stoneEdge,
    'stone-road':stoneEdge, 'fractured-bedrock':stoneEdge, 'angular-quarry-scree':stoneEdge,
  }),
  cliffShadow: .32,
  levelMaterials: Object.freeze(['water','shallow-water','deep-water']),
});
export const GAME_TOWER_TEXTURE = 'structure-ward-tower-v1';

export function gameSurfacePolicy(map) {
  return {bridgeTextureKeys:GAME_BRIDGE_KEYS, terrainRelief: GAME_TERRAIN_RELIEF};
}
