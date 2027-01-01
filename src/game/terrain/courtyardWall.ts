import {bendStartColumn} from '../../../packages/field-renderer/surface-policy.mjs';
import {buildBillboardShadowLayers, type BillboardGradient} from '@slime/engine/field';
import type Phaser from 'phaser';
import {rotateSurfacePosition} from '@slime/engine/surface';

const WALL_BEND='potpass-courtyard-bend';
const SIZE=480;
const radius=1.4;
const halfWidth=.46;
const bottomCount=5;
const courseHeight=15;
const SCALE=2;
// 원본을 384 정사각 기준으로 환산한 돌 윗면과 측면의 내부 표본.
const sampleSize=384;
const caps=[[178,145,90,32],[105,114,61,29],[211,163,74,27],[55,93,47,21]];
const faces=[[119,223,55,17],[71,171,32,24],[203,250,42,20],[265,284,29,19]];
type Point={x:number;y:number};

/** 직선 담 끝에서 안쪽으로 90도 돌고 중앙 출입구를 비운다. */
export function wallPoint(direction:number,rotation:number,t:number,radius:number){
  const angle=t*Math.PI/2;
  const v=rotateSurfacePosition({
    column:bendStartColumn+radius*Math.sin(angle),
    row:direction*(.4-radius*Math.cos(angle)),
  },rotation);
  return {x:(v.column-v.row)*40,y:(v.column+v.row)*20};
}

// 하단 돌마다 같은 각도로 나눠 안쪽 빈 공간과 통로에는 그림자가 번지지 않게 한다.
export function wallShadowLayers(direction:number,rotation:number,center:Point,
  size:{width:number;height:number},settings:Partial<BillboardGradient> & {shadowScaleY?:number}){
  const extent=halfWidth+.14;
  // 첫 단면만 직선 그림자 폭에 맞추고 첫 돌의 끝에서 곡선 폭으로 이어진다.
  const entryExtent=Math.max(halfWidth+.01,(settings.shadowScaleY??1)/2);
  const section=[{x:0,y:extent},{x:0,y:-extent}];
  const gradient=buildBillboardShadowLayers(section,{x:0,y:0},settings);
  const project=(t:number,r:number)=>{
    const p=wallPoint(direction,rotation,t,r);
    return {x:center.x+p.x*size.width/80,y:center.y+p.y*size.height/40};
  };
  return gradient.flatMap(({alpha,points})=>{
    const inner=radius-points[0].y,outer=radius+points[0].y;
    return Array.from({length:bottomCount},(_,i)=>{
      const a=i/bottomCount,b=(i+1)/bottomCount;
      const startWidth=points[0].y*(i===0 ? entryExtent/extent : 1);
      return {alpha,points:[project(a,radius-startWidth),project(a,radius+startWidth),project(b,outer),project(b,inner)]};
    });
  });
}

function stoneFace(ctx:CanvasRenderingContext2D,points:Point[],source:HTMLImageElement,index:number,isTop:boolean,northEnd:boolean,shade=0){
  const last=points[points.length-1];
  ctx.beginPath();
  ctx.moveTo((last.x+points[0].x)/2,(last.y+points[0].y)/2);
  points.forEach((p,i)=>{
    const next=points[(i+1)%points.length];
    const prev=points[(i+points.length-1)%points.length];
    ctx.lineTo(.78*p.x+.22*prev.x,.78*p.y+.22*prev.y);
    ctx.quadraticCurveTo(p.x,p.y,.78*p.x+.22*next.x,.78*p.y+.22*next.y);
  });
  ctx.closePath();
  const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
  const width=Math.max(...points.map(p=>p.x))-x,height=Math.max(...points.map(p=>p.y))-y;
  const samples=isTop?caps:faces;
  const [sx,sy,w,h]=samples[index%samples.length];
  const scale=source.width/sampleSize;
  ctx.save();
  ctx.clip();
  ctx.fillStyle=isTop?'#ccc5b2':'#968b73';
  ctx.fill();
  ctx.drawImage(source,sx*scale,sy*scale,w*scale,h*scale,x,y,width,height);
  const gradient=ctx.createLinearGradient(x,y,x,y+height);
  gradient.addColorStop(0,isTop?'#fffce62a':'#45392540');
  gradient.addColorStop(.35,'#fff9df16');
  gradient.addColorStop(1,isTop?'#66583926':'#46392466');
  ctx.fillStyle=gradient;
  ctx.fill();
  if(shade){
    ctx.globalAlpha=shade;
    ctx.fillStyle='#433929';
    ctx.fill();
    ctx.globalAlpha=1;
  }
  if(northEnd){
    // 직선 담의 이끼 낀 돌 가장자리를 잘라 윗면과 하단에 서로 다른 방향으로 입힌다.
    const patch=isTop ? [242,156,48,25] : [15,146,29,42];
    const [left,upper,pw,ph]=patch;
    ctx.globalAlpha=isTop ? .9 : .76;
    ctx.drawImage(source,left*scale,upper*scale,pw*scale,ph*scale,x,y,width,height);
    ctx.globalAlpha=1;
    const relief=ctx.createLinearGradient(x,y,x+width*.3,y+height);
    relief.addColorStop(0,isTop?'#fffae121':'#40332552');
    relief.addColorStop(.45,'#f6edce08');
    relief.addColorStop(1,isTop?'#6b5b4038':'#473e3275');
    ctx.fillStyle=relief;
    ctx.fill();
  }
  ctx.translate(0,1.3);
  ctx.lineWidth=3;
  ctx.strokeStyle=isTop?'#fffbe483':'#fff9e52c';
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle='#5a4c39db';
  ctx.lineWidth=northEnd ? 1 : 1.4;
  ctx.stroke();
}

/** 상하단의 줄눈을 엇갈리게 쌓고 회전 후 화면 앞쪽 돌을 마지막에 그린다. */
export function paintWall(ctx:CanvasRenderingContext2D,direction:number,rotation:number,source:HTMLImageElement){
  ctx.save();
  ctx.translate(SIZE/2,SIZE/2);
  ctx.scale(SCALE,SCALE);
  ctx.lineJoin='round';
  for(const course of [0,1]){
    const count=bottomCount-course;
    const blocks=Array.from({length:count},(_,i)=>{
      const point=(t:number,r:number)=>wallPoint(direction,rotation,t,r);
      const a=i/count,b=(i+1)/count;
      const corners=[point(a,radius-halfWidth),point(a,radius+halfWidth),point(b,radius+halfWidth),point(b,radius-halfWidth)];
      return {corners,i,y:point((a+b)/2,radius).y};
    });
    for(const {corners,i} of blocks.sort((a,b)=>a.y-b.y)){
      const northEnd=direction===1 && i===count-1;
      const base=corners.map(p=>({...p,y:p.y-course*courseHeight}));
      const top=base.map(p=>({...p,y:p.y-courseHeight-1}));
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        const dx=top[k].x-top[j].x;
        if(dx*direction>=0)continue;
        const lit=(top[k].y-top[j].y)*direction<0;
        stoneFace(ctx,[base[j],base[k],top[k],top[j]],source,i+j+course,false,northEnd,lit?0:.16);
      }
      stoneFace(ctx,top,source,i+course,true,northEnd);
    }
  }
  ctx.restore();
}

export function drawWallBend(scene:Phaser.Scene,direction:number,rotation:number,sourceKey:string,center:Point,size:{width:number;height:number}){
  const key=[WALL_BEND,sourceKey,direction,rotation].join(':');
  if(!scene.textures.exists(key)){
    const texture=scene.textures.createCanvas(key,SIZE,SIZE);
    if(!texture)throw new Error('곡선 돌담 생성 실패');
    try{
      const source=scene.textures.get(sourceKey).getSourceImage() as HTMLImageElement;
      paintWall(texture.context,direction,rotation,source);
      texture.refresh();
    }catch(error){
      scene.textures.remove(key);
      throw error;
    }
  }
  return scene.add.image(center.x,center.y,key).setDisplaySize(SIZE/SCALE*size.width/80,SIZE/SCALE*size.height/40);
}

// 검수점은 둥근 호가 아니라 실제 아래 돌의 직선 모서리를 따라 찍는다.
export function wallContactLines(direction:number,rotation:number,size:{width:number;height:number}){
  const subdivisions=4;
  return [radius-halfWidth,radius,radius+halfWidth].map(r=>
    Array.from({length:bottomCount*subdivisions+1},(_,index)=>{
      const block=Math.min(bottomCount-1,Math.floor(index/subdivisions));
      const t=index/subdivisions-block;
      const a=wallPoint(direction,rotation,block/bottomCount,r);
      const b=wallPoint(direction,rotation,(block+1)/bottomCount,r);
      return {x:(a.x+(b.x-a.x)*t)*size.width/80,y:(a.y+(b.y-a.y)*t)*size.height/40};
    }));
}
