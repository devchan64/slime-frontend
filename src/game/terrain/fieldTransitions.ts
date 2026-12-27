import type Phaser from 'phaser';
import {findSurfaceStair, readSurfaceHeight, rotateSurfacePosition, type SurfacePosition, type SurfaceRecord} from '../../../packages/field-surface/field-surface.mjs';
import {roadCoverage} from './battleRoadEdges';
import {FIELD_TERRAIN_KIND, isWaterTerrainKind} from './terrainContract';


const SIZE = 128;
// 앞쪽 재질부터 그린다. 타일마다 같은 순서를 써야 세 재질이 만나는 곳도 이어진다.
const materials = ['deep-water','shallow-water','water','reed-bed','dirt-road','road',
  'flowers','wind-swept-grass','upland-grass-earth','upland-rock-grass','dew','grass'];
const bit = (x:number,y:number) => 1 << (4+3*y+x);

// 두 타일 주기로 이어지는 잡음. 큰 굴곡과 잔풀 크기의 변화를 분리한다.
const noiseTiles = new Map<number,Float32Array>();
function noiseTile(phase:number) {
  const cached = noiseTiles.get(phase);
  if (cached) return cached;
  const values = new Float32Array(SIZE*SIZE);
  function sample(x:number,y:number,step:number) {
    const period = 2*SIZE/step;
    function hash(i:number,j:number) {
      let n = Math.imul(i%period+1,73856093) ^ Math.imul(j%period+1,19349663);
      n = Math.imul(n ^ (n>>>16),0x45d9f3b);
      return ((n ^ (n>>>16))>>>0)/4294967296-.5;
    }
    const i=Math.floor(x/step), j=Math.floor(y/step);
    const u=x/step-i, v=y/step-j;
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1));
  }
  for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
    const u=x+(phase&1)*SIZE+.5, v=y+(phase>>1)*SIZE+.5;
    values[y*SIZE+x]=.18*sample(u,v,32)+.12*sample(u,v,8)+.12*sample(u,v,2);
  }
  noiseTiles.set(phase,values);
  return values;
}

export const isWaterMaterial = isWaterTerrainKind;
type Layer = {kind:string; key:string; mask:number};

function smooth(value:number) {
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}

// 네 칸 모두 물이고 같은 수심이 대각선으로 만나는 꼭짓점만 보정한다.
// 이차 스플라인에서 대각 수로 중심의 비중은 19/32, 접점은 16/32이다.
function diagonalJoins(mask:number, water:number) {
  const corners=[];
  for(const y of [-1,1]) for(const x of [-1,1]) {
    const diagonal=bit(0,0)|bit(x,y);
    const across=bit(x,0)|bit(0,y);
    const square=diagonal|across;
    const pair=mask & square;
    if((water & square)===square && (pair===diagonal || pair===across)) {
      corners.push({x:(x+1)/2,y:(y+1)/2});
    }
  }
  return corners;
}

function compose(scene:Phaser.Scene, layers:Layer[], valid:number, phase:number, rotation:number) {
  const key = ['field-transition',...layers.map(layer=>layer.kind+'/'+layer.key+'/'+layer.mask),phase,rotation].join(':');
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key,SIZE,SIZE);
  if (!texture) throw Error('필드 재질 경계 합성 실패');
  const ctx = texture.context;
  const noise = noiseTile(phase);
  // 세 재질 이상이면 중간층만 별도 캔버스에서 마스킹해 앞쪽 수면을 보존한다.
  const scratch = layers.length>2 ? document.createElement('canvas') : undefined;
  if (scratch) scratch.width=scratch.height=SIZE;
  const buffer=scratch?.getContext('2d');
  ctx.save();
  // 물가의 실루엣은 전체 물 면적으로, 수심별 색은 그 안의 비율로 계산한다.
  const waterMask=layers.reduce((bits,layer)=>isWaterMaterial(layer.kind) ? bits|layer.mask : bits,0);
  const depthLayers=layers.filter(layer=>isWaterMaterial(layer.kind)).length;
  const painted=depthLayers>1 ? new Float32Array(SIZE*SIZE) : undefined;
  let remaining=valid;
  for(const [index,{kind,key:sourceKey,mask}] of layers.entries()) {
    const source=scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
    if(index===layers.length-1) {
      ctx.drawImage(source,0,0,SIZE,SIZE);
      break;
    }
    const target=index===0 ? ctx : buffer!;
    const image=target.createImageData(SIZE,SIZE);
    const water=isWaterMaterial(kind);
    const joins=kind===FIELD_TERRAIN_KIND.deepWater ? diagonalJoins(mask,waterMask) : [];
    for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
      const u=(x+.5)/SIZE, v=(y+.5)/SIZE;
      const weight=remaining===511 ? 1 : roadCoverage(remaining,u,v);
      const density=weight ? roadCoverage(mask,u,v)/weight : 0;
      const jitter=noise[y*SIZE+x];
      let opacity:number;
      if(water && painted) {
        const pixel=y*SIZE+x;
        const total=valid===511 ? 1 : roadCoverage(valid,u,v);
        const wet=roadCoverage(waterMask,u,v);
        const shoreline=smooth(.5+(wet/total-.47+.6*jitter)/.17);
        const available=roadCoverage(remaining & waterMask,u,v);
        // 한 칸 너비의 대각 수로는 꼭짓점에서 비율이 0.5까지 낮아진다.
        // 이 지점에서도 진한 색을 유지하고 가장자리로 갈수록 천천히 옅어진다.
        let ratio=available ? roadCoverage(mask,u,v)/available : 0;
        for(const corner of joins) {
          const distanceSquared=(u-corner.x)**2+(v-corner.y)**2;
          ratio+=(3/32)*smooth(1-4*distanceSquared);
        }
        const tint=ratio + .45*jitter*ratio*(1-ratio);
        const share=(remaining & waterMask)===mask ? 1 : smooth(tint/.60);
        const previous=painted[pixel];
        const amount=Math.max(0,shoreline-previous)*share;
        opacity=previous<1 ? amount/(1-previous) : 0;
        painted[pixel]=previous+amount;
      } else {
        opacity=smooth(.5+(water ? (density-.47+.6*jitter)/.17 : (density-.52+jitter)/.24));
      }
      let i=x, j=y;
      for(let turn=0;turn<rotation;turn++) [i,j]=[SIZE-1-j,i];
      image.data[(j*SIZE+i)*4+3]=255*opacity;
    }
    target.putImageData(image,0,0);
    target.globalCompositeOperation='source-in';
    target.drawImage(source,0,0,SIZE,SIZE);
    ctx.globalCompositeOperation='destination-over';
    if(index>0) ctx.drawImage(target.canvas,0,0);
    remaining &= ~mask;
  }
  ctx.restore();
  texture.refresh();
  return key;
}

export function fieldTransition(scene:Phaser.Scene, surface:SurfaceRecord, cell:SurfacePosition, rotation:number,
  frame:(kind:string)=>string, overrideAt:(p:SurfacePosition)=>string|undefined) {
  const material = (p:SurfacePosition) => {
    const code = surface.terrainRows?.[p.row]?.[p.column];
    return code ? surface.terrainCodes?.[code] ?? '' : '';
  };
  const kind=material(cell);
  const customWater=overrideAt(cell)!==undefined;
  if (!materials.includes(kind) || (customWater && !isWaterMaterial(kind)) || findSurfaceStair(cell,surface)) return;
  const height=readSurfaceHeight(cell,surface);
  const masks=new Map<string,Layer>();
  let valid=0;
  for(let y=-1;y<=1;y++) for(let x=-1;x<=1;x++) {
    const p={column:cell.column+x,row:cell.row+y};
    const other=material(p);
    if (!materials.includes(other) || findSurfaceStair(p,surface) || readSurfaceHeight(p,surface)!==height) continue;
    const override=overrideAt(p);
    if (override!==undefined && !isWaterMaterial(other)) continue;
    if ((customWater || override!==undefined) && !(isWaterMaterial(kind) && isWaterMaterial(other))) continue;
    const key=override??'terrain-source-'+frame(other);
    const layer=masks.get(key)??{kind:other,key,mask:0};
    layer.mask |= bit(x,y);
    masks.set(key,layer);
    valid |= bit(x,y);
  }
  if(masks.size<2) return;
  const layers=[...masks.values()].sort((a,b)=>materials.indexOf(a.kind)-materials.indexOf(b.kind)||a.key.localeCompare(b.key));
  if(customWater && layers.every(layer=>layer.kind===kind)) return;
  const phase=(cell.column&1)+2*(cell.row&1);
  const boundary=valid & ~layers.find(layer=>layer.mask & bit(0,0))!.mask;
  return {
    ground:compose(scene,layers,valid,phase,(rotation%4+4)%4),
    blends(dx:number,dy:number) {
      const offset=rotateSurfacePosition({column:dx,row:dy},-rotation);
      return Boolean(boundary & bit(offset.column,offset.row));
    }
  };
}
