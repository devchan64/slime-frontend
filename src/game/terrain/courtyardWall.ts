import type Phaser from 'phaser';
import {rotateSurfacePosition} from '@slime/engine/surface';

const WALL_BEND='potpass-courtyard-bend';
const SIZE=448;
const SCALE=2;
const tops=['#d5cebc','#c8c3ae','#dfd7c6','#cec9b6'];
type Point={x:number;y:number};

/** 직선 담 끝에서 안쪽으로 90도 돌고 중앙 출입구를 비운다. */
export function wallPoint(direction:number,rotation:number,t:number,radius:number){
  const angle=t*Math.PI/2;
  const v=rotateSurfacePosition({
    column:-.82+radius*Math.sin(angle),
    row:-.2+direction*(.4-radius*Math.cos(angle)),
  },rotation);
  return {x:(v.column-v.row)*40,y:(v.column+v.row)*20};
}

function stoneFace(ctx:CanvasRenderingContext2D,points:Point[],color:string){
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
  const gradient=ctx.createLinearGradient(last.x,last.y,last.x+6,last.y+17);
  gradient.addColorStop(0,color);
  gradient.addColorStop(1,tops.includes(color)?'#bdb699':'#766d58');
  ctx.fillStyle=gradient;
  ctx.fill();
  ctx.strokeStyle='#635741';
  ctx.lineWidth=1.5;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.translate(0,1.6);
  ctx.strokeStyle='#fffce285';
  ctx.stroke();
  ctx.fillStyle='#80833477';
  for(let i=0;i<72;i++){
    ctx.fillRect(last.x+Math.sin(i*17)*12,last.y+Math.cos(i*35)*7,2+i%3,1+i%2);
  }
  ctx.restore();
}

/** 상하단의 줄눈을 엇갈리게 쌓고 회전 후 화면 앞쪽 돌을 마지막에 그린다. */
export function paintWall(ctx:CanvasRenderingContext2D,direction:number,rotation:number){
  ctx.save();
  ctx.translate(SIZE/2,SIZE/2);
  ctx.scale(SCALE,SCALE);
  ctx.lineJoin='round';
  for(const course of [0,1]){
    const count=4-course;
    const blocks=Array.from({length:count},(_,i)=>{
      const point=(t:number,r:number)=>wallPoint(direction,rotation,t,r);
      const a=i/count,b=(i+1)/count;
      const corners=[point(a,.94),point(a,1.86),point(b,1.86),point(b,.94)];
      return {corners,i,y:point((a+b)/2,1.4).y};
    });
    for(const {corners,i} of blocks.sort((a,b)=>a.y-b.y)){
      const base=corners.map(p=>({...p,y:p.y-course*13}));
      const top=base.map(p=>({...p,y:p.y-14}));
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        const dx=top[k].x-top[j].x;
        if(dx*direction>=0)continue;
        const lit=(top[k].y-top[j].y)*direction<0;
        stoneFace(ctx,[base[j],base[k],top[k],top[j]],lit?'#aba38f':'#8e856e');
      }
      stoneFace(ctx,top,tops[i]);
    }
  }
  ctx.restore();
}

export function drawWallBend(scene:Phaser.Scene,direction:number,rotation:number,center:Point,size:{width:number;height:number}){
  const key=[WALL_BEND,direction,rotation].join(':');
  if(!scene.textures.exists(key)){
    const texture=scene.textures.createCanvas(key,SIZE,SIZE);
    if(!texture)throw new Error('곡선 돌담 생성 실패');
    try{
      paintWall(texture.context,direction,rotation);
      texture.refresh();
    }catch(error){
      scene.textures.remove(key);
      throw error;
    }
  }
  return scene.add.image(center.x,center.y,key).setDisplaySize(SIZE/SCALE*size.width/80,SIZE/SCALE*size.height/40);
}
