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
const gardenSoil = [0x684429,0xad7844,0xc29456,0x8e5932];
const stoneSteps = [0x584b41,0xafa08c,0xd8c7ab,0x897c70];
const courtyardWall = 'field-dry-wall-v1';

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

/** 남북 양쪽이 한 단씩 이어지는 포장면만 계단으로 표시한다. 부호는 오르는 방향이다. */
export function stairDirection(map:SurfaceRecord,{column,row}:SurfacePosition,kind:string) {
  if(map.id!==town.potpass || (kind!==terrain.paving && kind!==terrain.stone))return 0;
  const heights=map.elevations;
  if(!heights || row<=0 || row>=heights.length-1)return 0;
  const rise=heights[row+1][column]-heights[row][column];
  return Math.abs(rise)===1 && rise===heights[row][column]-heights[row-1][column] ? rise : 0;
}

type Decoration = {position:SurfacePosition; textureKey?:string};
/** 마당 앞뒤 담의 꺾이는 곳에만 안쪽을 향하는 낮은 마감돌을 놓는다. */
export function wallReturn(map:SurfaceRecord,cell:SurfacePosition,objects:readonly Decoration[]) {
  if(map.id!==town.potpass || cell.column!==23 || (cell.row!==11 && cell.row!==14))return 0;
  const direction=cell.row===11 ? 1 : -1;
  const wallAt=(x:number,y:number)=>objects.some(o=>o.textureKey===courtyardWall && o.position.column===x && o.position.row===y);
  return wallAt(23,cell.row) && wallAt(20,cell.row-direction) ? direction : 0;
}

export function drawCityDetails(scene:Phaser.Scene,map:SurfaceRecord,cell:SurfacePosition,kind:string,
  objects:readonly Decoration[],center:Point,size:Size,rotation:number,groundDepth:number) {
  const bed=gardenBed(map,cell,kind);
  const rise=stairDirection(map,cell,kind);
  const corner=wallReturn(map,cell,objects);
  if(!bed && !rise && !corner)return;
  const graphic=scene.add.graphics().setDepth(groundDepth);
  const project=(column:number,row:number,height=0)=>{
    const v=rotateSurfacePosition({column,row},rotation);
    return {x:center.x+(v.column-v.row)*size.width/2,y:center.y+(v.column+v.row-height)*size.height/2};
  };
  function strip(left:number,right:number,start:number,end:number,color:number,opacity:number) {
    graphic.fillStyle(color,opacity).fillPoints([
      project(left,start),project(right,start),project(right,end),project(left,end),
    ],true);
  }
  if(bed || rise){
    const [shade,face,lip,side]=bed ? gardenSoil : stoneSteps;
    const count=bed ? 2 : 3;
    const left=bed && cell.column===bed.left ? -.41 : -.5;
    const right=bed && cell.column===bed.right ? .41 : .5;
    strip(left,right,-.5,.5,shade,.83);
    for(let i=0;i<count;i++){
      const edge=(fraction:number)=>(rise||1)*((i+fraction)/count-.5);
      strip(left,right,edge(.12),edge(.93),face,.79);
      strip(left,right,edge(.15),edge(.29),lip,.85);
      strip(left,right,edge(.75),edge(.96),side,.84);
      if(rise){
        const joint=i%2 ? -.24 : .23;
        strip(joint,joint+.035,edge(.13),edge(.95),shade,.68);
      }else{
        for(let j=0;j<5;j++){
          const x=left+.08+j*.16;
          const offset=(i+j+cell.column)%3*.06;
          strip(x,x+.055,edge(.38+offset),edge(.49+offset),side,.8);
        }
      }
    }
  }
  if(corner)drawCornerStones(graphic,project,corner,size);
  return graphic;
}

type ProjectPoint = (column:number,row:number,height?:number)=>Point;

// 두 담 사이의 단차를 따라 세 돌을 놓고 회전 후 화면에서 가까운 돌을 마지막에 그린다.
function drawCornerStones(graphic:Phaser.GameObjects.Graphics,project:ProjectPoint,direction:number,size:Size) {
  const stones=[0,1,2].map(step=>({
    x:-.49+step*.22,
    y:direction*(-.82+step*.34),
    height:.71-step*.07,
  }));
  stones.sort((a,b)=>project(a.x,a.y).y-project(b.x,b.y).y);
  for(const {x,y,height} of stones){
    const top=[
      project(x-.23,y-.21,height),project(x+.23,y-.21,height),
      project(x+.23,y+.21,height),project(x-.23,y+.21,height),
    ];
    const base=top.map(p=>({x:p.x,y:p.y+height*size.height/2}));
    const nearest=Math.max(...top.map(v=>v.y));
    const front=top.findIndex(p=>p.y===nearest);
    for(const side of [(front+1)%4,(front+3)%4]){
      const color=top[side].x<top[front].x ? 0x857f68 : 0x666550;
      graphic.fillStyle(color).fillPoints([top[front],top[side],base[side],base[front]],true);
    }
    graphic.fillStyle(0xc2bfa2).fillPoints(top,true).lineStyle(1,0x655f4b,.75).strokePoints(top,true);
  }
}
