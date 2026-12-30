import type {CityBuilding} from '../../client/types';
import type Phaser from 'phaser';
import {rotateSurfacePosition, type SurfaceRecord, type SurfacePosition} from '@slime/engine/surface';
import {FIELD_TERRAIN_KIND as terrain, TERRAIN_MAP_ID as town, isWaterTerrainKind} from './terrainContract';

type Point = {x:number; y:number};
type Size = {width:number; height:number};
const beds = [
  {left:7,right:10,top:16,bottom:17},
  {left:4,right:5,top:24,bottom:25},
  {left:7,right:8,top:24,bottom:25},
];
const STAIR_DEPTH_OFFSET = 1;
const stoneSteps = [0x584b41,0xafa08c,0xd8c7ab,0x897c70];
export const courtyardWall = 'field-dry-wall-v1';

/** 물속 재질끼리만 혼합한다. 육지와의 경계는 통행 판정을 따라 선명하게 남긴다. */
export function waterSurface(map:SurfaceRecord) {
  if(map.id!==town.waterknot)return;
  const codes=Object.entries(map.terrainCodes??{}).filter(([,kind])=>isWaterTerrainKind(kind));
  return {...map,terrainCodes:Object.fromEntries(codes)};
}

export function gardenBed(map:SurfaceRecord,cell:SurfacePosition,kind:string) {
  if(map.id!==town.waterknot || kind!==terrain.drySoilBranches)return;
  return beds.find(b=>cell.column>=b.left && cell.column<=b.right && cell.row>=b.top && cell.row<=b.bottom);
}

const gardenHouse='waterknot-house-14';
const gardenHouseInset=.68;

/** 기본 시점에서 오른쪽 밭을 가리는 기와집만 전면 접지점을 유지한 채 줄인다. */
export function gardenHouseDisplay(map:SurfaceRecord,building:CityBuilding,rotation:number,tileWidth:number){
  if(map.id!==town.waterknot || building.id!==gardenHouse || rotation!==0)return building;
  const {sprite}=building;
  const inset=tileWidth*gardenHouseInset;
  return {...building,sprite:{
    ...sprite,
    displayWidthAdjustment:(sprite.displayWidthAdjustment??0)-inset,
    displayHeightAdjustment:(sprite.displayHeightAdjustment??0)-inset,
  }};
}

const planter='town-herb-planter-v1';
const gardenFoliage=new Set([
  'town-iseulon-lemon-herb-clump-v1','town-grainstead-field-clover-cushion-v1',
  'town-reedhaven-water-mint-bush-v1',
]);

/** 밭 중앙에 겹친 장식만 가까운 두둑 끝으로 옮긴다. 충돌 좌표는 그대로 둔다. */
export function gardenAccent(map:SurfaceRecord,object:Decoration,rotation:number,size:Size){
  const {position,textureKey}=object;
  if(!textureKey || (textureKey!==planter && !gardenFoliage.has(textureKey)))return;
  const code=map.terrainRows?.[position.row]?.[position.column];
  if(!code || map.terrainCodes?.[code]!==terrain.drySoilBranches)return;
  const bed=gardenBed(map,position,terrain.drySoilBranches);
  if(!bed)return;
  const offset=rotateSurfacePosition({column:0,row:position.row===bed.top?-.38:.38},rotation);
  return {
    x:(offset.column-offset.row)*size.width/2,
    y:(offset.column+offset.row)*size.height/2,
    scale:textureKey===planter ? .66 : .56,
  };
}

/** 충돌·깊이 계산에 쓰는 원본을 유지하고 장식의 표시 위치와 크기만 보정한다. */
export function gardenDecorationDisplay<T extends Decoration & {displayHeight:number}>(
  map:SurfaceRecord,object:T,rotation:number,size:Size,screen:Point,
){
  const accent=gardenAccent(map,object,rotation,size);
  if(!accent)return {visual:object,anchor:screen};
  return {
    visual:{...object,displayHeight:object.displayHeight*accent.scale},
    anchor:{x:screen.x+accent.x,y:screen.y+accent.y},
  };
}

/** 남북 양쪽이 한 단씩 이어지는 포장면만 계단으로 표시한다. 부호는 오르는 방향이다. */
export function stairDirection(map:SurfaceRecord,{column,row}:SurfacePosition,kind:string) {
  if(map.id!==town.potpass || (kind!==terrain.paving && kind!==terrain.stone))return 0;
  const heights=map.elevations;
  if(!heights || row<=0 || row>=heights.length-1)return 0;
  const rise=heights[row+1][column]-heights[row][column];
  return Math.abs(rise)===1 && rise===heights[row][column]-heights[row-1][column] ? rise : 0;
}

type Decoration = {position:SurfacePosition; textureKey?:string};
/** 마당 앞뒤 담의 꺾이는 곳에만 안쪽을 향하는 곡선 담을 놓는다. */
export function wallReturn(map:SurfaceRecord,cell:SurfacePosition,objects:readonly Decoration[]) {
  if(map.id!==town.potpass || cell.column!==23 || (cell.row!==11 && cell.row!==14))return 0;
  const direction=cell.row===11 ? 1 : -1;
  const wallAt=(x:number,y:number)=>objects.some(o=>o.textureKey===courtyardWall && o.position.column===x && o.position.row===y);
  return wallAt(23,cell.row) && wallAt(20,cell.row-direction) ? direction : 0;
}

export function drawCityDetails(scene:Phaser.Scene,map:SurfaceRecord,cell:SurfacePosition,kind:string,
  center:Point,size:Size,rotation:number,groundDepth:number) {
  const rise=stairDirection(map,cell,kind);
  if(!rise)return;
  const graphic=scene.add.graphics().setDepth(groundDepth + STAIR_DEPTH_OFFSET);
  const project=(column:number,row:number,height=0)=>{
    const v=rotateSurfacePosition({column,row},rotation);
    return {x:center.x+(v.column-v.row)*size.width/2,y:center.y+(v.column+v.row-height)*size.height/2};
  };
  function strip(left:number,right:number,start:number,end:number,color:number,opacity:number) {
    graphic.fillStyle(color,opacity).fillPoints([
      project(left,start),project(right,start),project(right,end),project(left,end),
    ],true);
  }
  if(rise){
    const [shade,face,lip,side]=stoneSteps;
    strip(-.5,.5,-.5,.5,shade,.83);
    for(let i=0;i<3;i++){
      const edge=(fraction:number)=>rise*((i+fraction)/3-.5);
      strip(-.5,.5,edge(.12),edge(.93),face,.79);
      strip(-.5,.5,edge(.15),edge(.29),lip,.85);
      strip(-.5,.5,edge(.75),edge(.96),side,.84);
      const joint=i%2 ? -.24 : .23;
      strip(joint,joint+.035,edge(.13),edge(.95),shade,.68);
    }
  }
  return graphic;
}
