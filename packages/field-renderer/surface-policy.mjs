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
const SMOOTH_ROAD_MAPS = new Set(['saltford']);
export const GAME_TOWER_TEXTURE = 'structure-ward-tower-v1';

export function gameSurfacePolicy(map) {
  return {bridgeTextureKeys:GAME_BRIDGE_KEYS, smoothPavedRoads: SMOOTH_ROAD_MAPS.has(map.id)};
}
