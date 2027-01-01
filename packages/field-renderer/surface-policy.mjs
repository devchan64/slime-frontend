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
export const courtyardWall = 'field-dry-wall-v1';

export const courtyardTown = 'potpass';
export const bendStartColumn = -.74;
const wallSpan = 3;
const edgeBleed = .001;

/** 마당 앞뒤 담의 꺾이는 곳에만 안쪽을 향하는 곡선 담을 놓는다. */
export function wallReturn(map,cell,objects) {
  if(map.id!==courtyardTown || cell.column!==23 || (cell.row!==11 && cell.row!==14))return 0;
  const direction=cell.row===11 ? 1 : -1;
  const wallAt=(x,y)=>objects.some(o=>o.textureKey===courtyardWall && o.position.column===x && o.position.row===y);
  return wallAt(cell.column,cell.row) && wallAt(cell.column-wallSpan,cell.row-direction) ? direction : 0;
}

// 같은 높이의 이웃만 연결한다. 한쪽 끝만 연결되면 반대쪽의 기존 감쇠를 보존한다.
export function wallJoins(record,map) {
  if(!map?.objects || record.groundFootprintColumns!==wallSpan)return;
  const {column,row}=record.position;
  const elevation=map.elevations?.[row]?.[column]??0;
  const joins={};
  for(const other of map.objects){
    if(other.textureKey!==courtyardWall)continue;
    const pos=other.position;
    if(Math.abs(pos.column-column)!==wallSpan || (map.elevations?.[pos.row]?.[pos.column]??0)!==elevation)continue;
    const turn=wallReturn(map,pos,map.objects);
    if(pos.row!==row+turn)continue;
    if(pos.column>column)joins.end=turn ? wallSpan-1+bendStartColumn+edgeBleed : wallSpan/2+edgeBleed;
    else if(!turn)joins.start=-wallSpan/2-edgeBleed;
  }
  if(joins.start!==undefined || joins.end!==undefined)return joins;
}
