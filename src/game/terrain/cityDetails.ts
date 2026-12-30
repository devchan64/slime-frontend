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
export const SALTFORD_BLEND_WIDTH = .72;
const DETAIL_DEPTH_OFFSET = 1;
const innerWestReef='saltford-reef-7-29';
const reefDrawOffset={column:.15,row:.55};
const reefTexture='town-saltford-reef-main';
const shoreNormals = [[1,0],[0,1],[-1,0],[0,-1]] as const;
const stoneSteps = [0x584b41,0xafa08c,0xd8c7ab,0x897c70];
export const courtyardWall = 'field-dry-wall-v1';

/** 물속 재질끼리만 혼합한다. 육지와의 경계는 통행 판정을 따라 선명하게 남긴다. */
export function waterSurface(map:SurfaceRecord) {
  if(map.id!==town.waterknot && map.id!==town.saltford)return;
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
  if(map.id===town.saltford && object.textureKey===reefTexture && object.id===innerWestReef){
    const offset=rotateSurfacePosition(reefDrawOffset,rotation);
    return {visual:object,anchor:{
      x:screen.x+(offset.column-offset.row)*size.width/2,
      y:screen.y+(offset.column+offset.row)*size.height/2,
    }};
  }
  const accent=gardenAccent(map,object,rotation,size);
  if(!accent)return {visual:object,anchor:screen};
  return {
    visual:{...object,displayHeight:object.displayHeight*accent.scale},
    anchor:{x:screen.x+accent.x,y:screen.y+accent.y},
  };
}

/** 남북 양쪽이 한 단씩 이어지는 포장면만 계단으로 표시한다. 부호는 오르는 방향이다. */
export function stairDirection(map:SurfaceRecord,{column,row}:SurfacePosition,kind:string) {
  const pavedTown=map.id===town.potpass || map.id===town.stonewarm || map.id===town.saltford;
  if(!pavedTown || (kind!==terrain.paving && !(map.id===town.potpass && kind===terrain.stone)))return 0;
  const heights=map.elevations;
  if(!heights || row<=0 || row>=heights.length-1)return 0;
  const rise=heights[row+1][column]-heights[row][column];
  return Math.abs(rise)===1 && rise===heights[row][column]-heights[row-1][column] ? rise : 0;
}

type Decoration = {id?:string; position:SurfacePosition; textureKey?:string};
/** 마당 앞뒤 담의 꺾이는 곳에만 안쪽을 향하는 곡선 담을 놓는다. */
export function wallReturn(map:SurfaceRecord,cell:SurfacePosition,objects:readonly Decoration[]) {
  if(map.id!==town.potpass || cell.column!==23 || (cell.row!==11 && cell.row!==14))return 0;
  const direction=cell.row===11 ? 1 : -1;
  const wallAt=(x:number,y:number)=>objects.some(o=>o.textureKey===courtyardWall && o.position.column===x && o.position.row===y);
  return wallAt(23,cell.row) && wallAt(20,cell.row-direction) ? direction : 0;
}

const forgePlaza={column:15,row:16,radius:2.04};

/** 각 타일의 깊이를 따르도록 광장 문양을 회전·투영 전에 타일 경계에서 자른다. */
function clipPaving(points:Point[],axis:keyof Point,sign:number){
  const clipped:Point[]=[];
  for(let i=0;i<points.length;i++){
    const a=points[i], b=points[(i+1)%points.length];
    const start=a[axis]*sign-.5, end=b[axis]*sign-.5;
    if(start<=0)clipped.push(a);
    if((start<0 && end>0)||(start>0 && end<0)){
      const t=start/(start-end);
      clipped.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)});
    }
  }
  return clipped;
}

function drawForgePlaza(graphic:Phaser.GameObjects.Graphics,cell:SurfacePosition,project:(x:number,y:number)=>Point){
  function inlay(color:number,points:Point[]){
    let local=points.map(p=>({x:p.x+forgePlaza.column-cell.column,y:p.y+forgePlaza.row-cell.row}));
    for(const axis of ['x','y'] as const){
      local=clipPaving(clipPaving(local,axis,1),axis,-1);
    }
    if(local.length>=3)graphic.fillStyle(color,.88).fillPoints(local.map(p=>project(p.x,p.y)),true);
  }
  const polar=(r:number,a:number)=>({x:r*Math.cos(a),y:r*Math.sin(a)});
  const stones=[0xa4886c,0xb29576,0x947961,0xb7a089];
  const step=Math.PI/12;
  for(let i=0;i<24;i++){
    const a=i*step, b=a+step-.014;
    const outer=forgePlaza.radius;
    inlay(stones[i%stones.length],[polar(1.57,a),polar(outer,a),polar(outer,b),polar(1.57,b)]);
    inlay(0x735440,[polar(1.44,a),polar(1.52,a),polar(1.52,a+step),polar(1.44,a+step)]);
  }
  for(const sign of [-1,1]){
    const hammer=(x:number,y:number)=>({x:sign*(x+y)*Math.SQRT1_2,y:(y-x)*Math.SQRT1_2});
    inlay(0x825631,[hammer(-.09,-.9),hammer(.09,-.9),hammer(.09,1.12),hammer(-.09,1.12)]);
    inlay(0x574c42,[hammer(-.46,-1.12),hammer(.46,-1.12),hammer(.46,-.74),hammer(-.46,-.74)]);
  }
}

/** 남쪽 해안의 2×2 암초는 앞줄이 얕은 물에 걸치도록 표시한다.
 * 깊이와 접지 그림자에는 같은 표시 좌표를 쓰고 서버의 충돌 칸은 보존한다. */
export function coastalScenery<T extends Decoration>(map:SurfaceRecord,objects:readonly T[]){
  if(map.id!==town.saltford)return objects;
  return objects.map(object=>{
    if(object.textureKey!==reefTexture)return object;
    const {column,row}=object.position;
    const front=map.terrainRows?.[row+2];
    const touchesWater=[column,column+1].some(x=>{
      const code=front?.[x];
      return code && map.terrainCodes?.[code]===terrain.shallowWater;
    });
    return touchesWater ? {...object,position:{column,row:row+1}} : object;
  });
}

export function reefCenters(map:SurfaceRecord,objects:readonly Decoration[]){
  if(map.id!==town.saltford)return [];
  return coastalScenery(map,objects).filter(o=>o.textureKey===reefTexture)
    .map(({position,id})=>{
      const offset=id===innerWestReef ? reefDrawOffset : {column:0,row:0};
      return {column:position.column+.5+offset.column,row:position.row+.5+offset.row};
    });
}

// 512px 원본에서 앞돌의 하단은 y=399, 좌우 어깨는 y=372 부근이다.
const frontRock={center:242/512,bottom:399/512,radius:63/512,rise:29/512};

/** 바다가 보이는 쪽에서만 앞돌에 물거품을 얹는다. 반대 시점의 파도는 지면 포말로 남긴다. */
export function drawReefWash(scene:Phaser.Scene,map:SurfaceRecord,object:Decoration,
  rotation:number,anchor:Point,height:number,depth:number){
  if(map.id!==town.saltford || object.textureKey!==reefTexture)return;
  const sea=rotateSurfacePosition({column:0,row:1},rotation);
  if(sea.column+sea.row<0)return;
  const side=sea.column-sea.row;
  const foam=scene.add.graphics().setDepth(depth+.005);
  const phase=object.position.column*.81;
  function point(t:number,spread:number){
    const angle=(t-.5)*2.65;
    const ripple=.004*Math.sin(phase+t*32)+.002*Math.sin(t*73);
    return {
      x:anchor.x+height*(frontRock.center-.5+side*(frontRock.radius+spread)*Math.sin(angle)),
      y:anchor.y+height*(frontRock.bottom-1-frontRock.rise+(frontRock.rise+spread)*Math.cos(angle)+ripple),
    };
  }
  const steps=28;
  for(let i=0;i<steps;i++){
    const a=i/steps,b=(i+1)/steps;
    const strength=Math.sin(Math.PI*a)*(.72+.28*Math.sin(phase+i*1.3));
    function band(inner:number,outer:number,color:number,alpha:number){
      foam.fillStyle(color,alpha).fillPoints([
        point(a,inner),point(b,inner),point(b,outer),point(a,outer),
      ],true);
    }
    band(-.006,.045,0x87ebdf,.43*strength);
    band(-.004,.008+.014*strength,0xf5fffc,strength);
    if(Math.sin(i*.81+phase)>.12)band(.031,.042,0xe2fffe,.84*strength);
  }
  return foam;
}

/** 실제 육지와 맞닿은 변만 고른다. 맵 바깥과 수심 변화에는 파도가 부서지지 않는다. */
function shoreEdges(map:SurfaceRecord,cell:SurfacePosition,kind:string){
  if(map.id!==town.saltford || !isWaterTerrainKind(kind))return [];
  return shoreNormals.filter(([dx,dy])=>{
    const code=map.terrainRows?.[cell.row+dy]?.[cell.column+dx];
    const neighbor=code && map.terrainCodes?.[code];
    return neighbor && !isWaterTerrainKind(neighbor);
  });
}

/** 물가의 옅은 띠 위에 잘게 끊긴 포말과 물방울을 겹친다. 회전해도 물결은 지형에 고정된다. */
function drawFoam(graphic:Phaser.GameObjects.Graphics,cell:SurfacePosition,
  project:(x:number,y:number)=>Point,dx:number,dy:number,reefs:readonly SurfacePosition[]){
  const phase=cell.column*2.31+cell.row*4.27+dx-dy;
  const point=(t:number,inset:number)=>project(dx*(.5-inset)-dy*(t-.5),dy*(.5-inset)+dx*(t-.5));
  // 암초 가까이에서 물결이 넓게 부서지고 빈 물가에서는 흰 선이 끊기도록 한다.
  function surf(t:number){
    const x=cell.column+dx*.5-dy*(t-.5),y=cell.row+dy*.5+dx*(t-.5);
    let strength=0;
    for(const reef of reefs){
      const distance=Math.hypot(x-reef.column,y-reef.row);
      strength=Math.max(strength,Math.min(1,(2.1-distance)/1.25));
    }
    const wave=.5+.3*Math.sin(phase+8*t)+.2*Math.sin(phase*3+23*t);
    return {strength,crest:(.035+.09*wave)*(1+strength*1.55)};
  }
  const count=22;
  let start=surf(0);
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count,end=surf(b);
    const {crest:u,strength}=start,v=end.crest;
    start=end;
    graphic.fillStyle(0xacf5e5,.22+.24*strength).fillPoints([
      point(a,0),point(b,0),point(b,v+.08),point(a,u+.08),
    ],true);
    const ripple=Math.sin(phase+i*1.7);
    if(ripple+.65*Math.cos(phase+i*.38)>.1-strength){
      graphic.fillStyle(0xf5fff6,.65+.14*ripple+.18*strength).fillPoints([
        point(a,u*.48),point(b,v*.48),point(b,v+.01),point(a,u+.01),
      ],true);
    }
    if(strength>.25 && Math.sin(phase+i*.72)>.1){
      graphic.fillStyle(0xd8fff9,.76*strength).fillPoints([
        point(a,u+.09),point(b,v+.09),point(b,v+.125),point(a,u+.125),
      ],true);
    }
    if(ripple>.65-strength){
      const depth=u+.135+.05*Math.cos(i+phase);
      const size=.012+.019*strength;
      graphic.fillStyle(0xe9ffff,.86).fillPoints([
        point(a,depth),point(a+.02,depth-size),point(a+.04,depth),point(a+.02,depth+size),
      ],true);
    }
  }
}

export function drawCityDetails(scene:Phaser.Scene,map:SurfaceRecord,cell:SurfacePosition,kind:string,
  center:Point,size:Size,rotation:number,groundDepth:number,reefs:readonly SurfacePosition[]=[]) {
  const rise=stairDirection(map,cell,kind);
  const plaza=map.id===town.stonewarm && kind===terrain.paving &&
    Math.hypot(cell.column-forgePlaza.column,cell.row-forgePlaza.row)<forgePlaza.radius+Math.SQRT1_2;
  const edges=shoreEdges(map,cell,kind);
  if(!rise && !plaza && !edges.length)return;
  const graphic=scene.add.graphics().setDepth(groundDepth + DETAIL_DEPTH_OFFSET);
  const project=(column:number,row:number,height=0)=>{
    const v=rotateSurfacePosition({column,row},rotation);
    return {x:center.x+(v.column-v.row)*size.width/2,y:center.y+(v.column+v.row-height)*size.height/2};
  };
  function strip(left:number,right:number,start:number,end:number,color:number,opacity:number) {
    graphic.fillStyle(color,opacity).fillPoints([
      project(left,start),project(right,start),project(right,end),project(left,end),
    ],true);
  }
  for(const [dx,dy] of edges)drawFoam(graphic,cell,project,dx,dy,reefs);
  if(plaza)drawForgePlaza(graphic,cell,project);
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
