import Phaser from 'phaser';
import type {MainScene} from '../scenes/MainScene';
import type {Battle, Position, Unit} from '../../client/types';
import {movementOutlineEdges} from '../battle/movementOutline';
import {TERRAIN_DEPTH} from '../terrain/elevation';
import {actorSize} from '../terrain/sizes';
import {battleMonsterAppearance} from './unitAppearance';
import atlas from '../../../../slime-assets/assets/ui/battle/tactical-effects-main.png';

const key=(p:Position)=>p.column+','+p.row;
type Settings={mode:string;range:boolean;marker:boolean;rings:boolean;glow:boolean;speed:number};
type Plan={actor:Unit;candidates:Unit[];range:Position[];paths:Map<string,Position[]>;impact?:Position[]};
const sheet='battle-tactical-effects';
export const spectral={
  sheet,translucent:true,
  colors:{move:0x9bd3bc,attack:0xe4a174,physical:0xdc906e,magic:0xceb0d4,support:0xa6d3e0,area:0xceb0d4},
  ally:0x9bc5e4,enemy:0xd67760,trail:0xb4e1c5
};

const palette:Record<string,[number,number]>={
  move:[0x45d6b0,4],attack:[0xffab45,5],physical:[0xff912e,5],
  magic:[0xb789ff,6],support:[0x65d8ff,7],area:[0xb789ff,6],
};

export function loadTacticalAtlas(scene:MainScene){
  scene.load.image('battle-effects-source',atlas);
}

export function prepareTacticalAtlas(scene:MainScene){
  if(scene.textures.exists(sheet))return;
  const image=scene.textures.get('battle-effects-source').getSourceImage() as HTMLImageElement;
  // 작은 표식에서 금속 테두리가 깨지지 않도록 표시용 프레임을 한 번만 축소한다.
  const cell=112;
  const canvas=document.createElement('canvas');
  canvas.width=cell*4;
  canvas.height=cell*3;
  const context=canvas.getContext('2d')!;
  context.imageSmoothingQuality='high';
  for(let i=0;i<12;i++){
    const row=Math.floor(i/4);
    const x=[192,547,902,1256][i%4],y=[195,546,889][row];
    context.drawImage(image,x-172,y-172,344,344,i%4*cell,row*cell,cell,cell);
  }
  const texture=scene.textures.addCanvas(sheet,canvas);
  if(!texture)throw Error('전투 이펙트 시트를 등록하지 못했습니다.');
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  for(let i=0;i<12;i++)texture.add(i,0,i%4*cell,Math.floor(i/4)*cell,cell,cell);
}

export function paintTacticalEffects(scene:MainScene,b:Battle,settings:Settings,plan:Plan,
  selected:Position|null,selectedUnit:Unit|undefined,
  style:{translucent?:boolean;sheet:string;colors:Record<string,number>;ally:number;enemy:number;trail:number}|string=spectral){
  const matte=typeof style==='string'?undefined:style;
  const translucent=matte?.translucent;
  const textureKey=typeof style==='string'?style:style.sheet;
  const arrivalColor=matte?.colors.attack??0xffab45;
  const {project,depth,placement,dimensions,rotation,annotation}=scene.battleProjection();
  const {width:w,height:h}=dimensions;
  const [baseColor,icon]=palette[settings.mode];
  const color=matte?.colors[settings.mode]??baseColor;
  const animations:((time:number,pixel:number)=>void)[]=[];
  const sprite=(x:number,y:number,index:number,z:number,width:number,height=width)=>
    scene.add.image(x,y,textureKey,index).setDepth(z).setDisplaySize(width,height).setAlpha(translucent?0.83:1);
  const route=selected && settings.mode==='move'?plan.paths.get(key(selected)):undefined;
  const arrival=route && b.tactics.moves.find(move=>key(move.position)===key(selected!));
  const reachable=settings.mode==='move'?new Set(plan.paths.keys()):new Set(plan.range.map(key));
  const impact=plan.impact??[];
  const cells=new Map<string,Position>();
  for(const cell of [...plan.range,...impact,...(arrival?.attackRange??[])])cells.set(key(cell),cell);
  if(settings.mode==='move')for(const path of plan.paths.values()){
    const end=path[path.length-1];
    if(end)cells.set(key(end),end);
  }
  const hit=new Set(impact.map(key));
  const after=new Set(arrival?.attackRange.map(key));
  const edges:Position[]=[];
  const trail=new Set(route?.map(key));
  let started:number|undefined;
  const appear=(object:Phaser.GameObjects.Graphics)=>{
    const alpha=object.alpha;
    animations.push(t=>{
      started??=t;
      object.alpha=settings.speed===0?alpha:alpha*Math.min(1,0.2+(t-started)/240);
    });
  };
  const layer=(p:Position)=>depth(p)+TERRAIN_DEPTH.overlay;
  if(settings.range){
    for(const cell of cells.values()){
      const id=key(cell);
      if(!reachable.has(id)&&!hit.has(id)&&!after.has(id))continue;
      const {x,y}=project(cell);
      const g=scene.add.graphics().setDepth(layer(cell));
      const corners=(s:number)=>[[0,-1],[1,0],[0,1],[-1,0]].map(([a,c])=>new Phaser.Geom.Point(x+a*w*s/2,y+c*h*s/2));
      if(reachable.has(id)){
        g.fillStyle(trail.has(id)?(matte?.trail??0xa2ffe0):color,trail.has(id)?(matte?0.32:0.42):selected?0.09:matte?0.12:0.16).fillPoints(corners(1),true);
        const border=movementOutlineEdges(cell,b.field,rotation,reachable);
        if(border.length)edges.push(cell);
        const points=corners(0.94);
        for(const i of border){
          const a=points[i],d=points[(i+1)%4];
          g.lineStyle(w*0.07,matte?0x30281f:color,translucent?0.34:matte?0.56:0.32).lineBetween(a.x,a.y,d.x,d.y);
          g.lineStyle(w*0.026,color,translucent?0.8:0.98).lineBetween(a.x,a.y,d.x,d.y);
        }
      }
      if(after.has(id)){
        const inner=corners(0.82);
        g.fillStyle(arrivalColor,0.07).fillPoints(inner,true);
        for(const side of movementOutlineEdges(cell,b.field,rotation,after)){
          const a=inner[side],d=inner[(side+1)%4];
          g.lineStyle(w*0.028,arrivalColor,translucent?0.76:0.94).lineBetween(a.x,a.y,d.x,d.y);
        }
      }
      appear(g);
      if(hit.has(id))g.fillStyle(matte?matte.enemy:0xff4029,matte?0.28:0.44).fillPoints(corners(0.94),true)
        .lineStyle(w*0.035,matte?matte.enemy:0xff8854).strokePoints(corners(0.9),true);
    }
    const occupied=new Set(b.units.map(u=>key(u.position)));
    const freeEdges=edges.filter(p=>!occupied.has(key(p)));
    for(let i=0;i<freeEdges.length;i+=Math.max(1,Math.ceil(freeEdges.length/4))){
      const cell=freeEdges[i],p=project(cell);
      if(matte && !['magic','area','support'].includes(settings.mode))continue;
      const crest=sprite(p.x,p.y,icon,layer(cell)+1,w*0.25);
      if(matte)crest.setAlpha(0.78);
      else animations.push(time=>crest.setAlpha(0.8+0.2*Math.cos(time*Math.PI/1200+i)));
    }
    if(impact.length && selected){
      const point=project(selected);
      sprite(point.x,point.y,matte?2:9,layer(selected)+1,w*0.96,h*0.96);
    }
  }
  if(route){
    route.slice(1).forEach((cell,i)=>{
      const a=project(route[i]),p=project(cell);
      if(i===route.length-2){
        const destination=sprite(p.x,p.y,3,layer(cell)+2,w*0.72,h*0.72);
        if(!matte)animations.push(time=>destination.setAlpha(0.78+0.22*Math.sin(time*Math.PI/600)));
      }else{
        const angle=Math.atan2(p.y-a.y,p.x-a.x)+Math.PI/2;
        // 밝은 잔디와 어두운 바닥 모두에서 반투명 발자국의 윤곽을 유지한다.
        if(translucent){
          sprite(p.x,p.y,11,layer(cell)+1,w*0.46).setRotation(angle).setTintFill(0x102c29).setAlpha(0.98);
          sprite(p.x,p.y,11,layer(cell)+2,w*0.37).setRotation(angle).setTintFill(0xe0ffef).setAlpha(0.94);
        }else sprite(p.x,p.y,11,layer(cell)+2,w*0.32).setRotation(angle);
      }
    });
  }
  const candidates=arrival?b.units.filter(u=>arrival.attacks.some(a=>a.targetId===u.id)):
    settings.mode==='move'?[]:plan.candidates;
  for(const unit of b.units){
    const active=unit===plan.actor, chosen=unit===selectedUnit, ally=unit.side==='ally';
    if(!active && !chosen && !candidates.includes(unit))continue;
    const foot=placement(unit.position,battleMonsterAppearance(unit));
    const size=actorSize(battleMonsterAppearance(unit));
    const scale=size.scale===0.5?0.8:size.scale;
    const z=foot.depth+TERRAIN_DEPTH.overlay+3;
    const tint=ally?(matte?.ally??0x459dff):(matte?.enemy??0xff453a);
    if(settings.rings){
      if(active || chosen){
        const index=chosen?(ally?1:2):0;
        const diameter=(size.tiles===1?0.76:0.88)+(translucent && chosen?0.1:0);
        const ring=scene.add.image(0,0,textureKey,index);
        scene.add.container(foot.x,foot.y,[ring]).setDepth(z)
          .setScale(w*diameter*scale/ring.width,h*(diameter-0.08)*scale/ring.height);
        if(translucent){
          // 얇은 색 띠를 반투명 문양 아래에 두어 밝은 바닥에서도 선택 색상이 남는다.
          const alpha=chosen?0.9:0.74;
          ring.setAlpha(alpha);
          if(chosen)scene.add.graphics().setDepth(z-1)
            .lineStyle(w*0.055*scale,ally?0x345779:0x963731,0.66)
            .strokeEllipse(foot.x,foot.y,w*diameter*scale*0.77,h*(diameter-0.08)*scale*0.77);
          if(settings.glow)animations.push(time=>ring.setAlpha(alpha+0.06*Math.cos(time*Math.PI/1450)));
        }else if(matte){
          if(settings.glow)animations.push(time=>ring.setAlpha(0.94+0.06*Math.cos(time*Math.PI/1450)));
        }else animations.push(time=>ring.setRotation(time*Math.PI/6000));
        if(!matte && settings.glow){
          const halo=scene.add.graphics().setDepth(z-1);
          halo.lineStyle(w*0.065,chosen?tint:0xffd56a,0.56).strokeEllipse(foot.x,foot.y,w*0.7*scale,h*0.66*scale);
          const spark=sprite(foot.x,foot.y,10,z+1,w*0.17).setBlendMode(Phaser.BlendModes.ADD);
          animations.push(time=>{
            const pulse=Math.sin(time*Math.PI/800);
            halo.setAlpha(0.68+0.31*pulse);
            ring.setAlpha(0.92+0.08*pulse);
            const angle=time*Math.PI/6000;
            spark.setPosition(foot.x+Math.cos(angle)*w*0.36*scale,foot.y+Math.sin(angle)*h*0.34*scale);
          });
        }
      } else scene.add.graphics().setDepth(z).lineStyle(w*0.05,0x31172a,translucent?0.46:0.82)
        .strokeEllipse(foot.x,foot.y,w*0.65*scale,h*0.58*scale)
        .lineStyle(w*0.028,tint,translucent?0.72:1).strokeEllipse(foot.x,foot.y,w*0.65*scale,h*0.58*scale);
    }
    if(candidates.includes(unit)){
      const label=scene.add.text(foot.x,foot.y,unit.name,{
        fontSize:'26px',color:'#fff3c5',backgroundColor:'#142a30',padding:{x:10,y:5}
      }).setDepth(annotation+60).setOrigin(0.5,0).setVisible(false);
      const accent=scene.add.graphics().setDepth(z+2).lineStyle(w*0.03,matte?0xdac5a2:0xffecac)
        .strokeEllipse(foot.x,foot.y,w*0.67*scale,h*0.6*scale);
      animations.push((_time,pixel)=>{
        const pointer=scene.input.activePointer;
        const at=scene.cameras.main.getWorldPoint(pointer.x,pointer.y);
        const hover=scene.input.isOver && !pointer.isDown && !pointer.wasTouch &&
          Math.abs(at.x-foot.x)<w*0.36*scale && at.y>foot.y-h*2*scale && at.y<foot.y+h*0.3*scale;
        label.setVisible(hover).setScale(pixel/2).setY(foot.y+h*0.34*scale);
        accent.setVisible(hover);
      });
    }
    if(chosen && settings.marker){
      const marker=(matte?sprite(0,0,ally?8:9,annotation+50,22):ally?sprite(0,0,8,annotation+50,22):scene.add.image(0,0,'battle-target-marker').setDepth(annotation+50))
        .setOrigin(0.5,1).setVisible(false);
      if(translucent)marker.setAlpha(0.92);
      let badge:Phaser.GameObjects.Image|undefined;
      animations.push((time,pixel)=>{
        if(!badge?.scene)badge=scene.children.list.find(item=>{
          const position=item.getData('battlePosition') as Position|undefined;
          return position && key(position)===key(unit.position);
        }) as Phaser.GameObjects.Image|undefined;
        marker.setVisible(Boolean(badge));
        if(badge)marker.setPosition(badge.x,badge.y-(matte?22:22+2*Math.sin(time*Math.PI/700))*pixel)
          .setScale((size.tiles===1?22:size.scale===2?30:26)*(translucent?1.16:1)*pixel/marker.width);
      });
    }
  }
  // 맵 준비·회전 등으로 MainScene이 표시물을 정리하면 다음 프레임에 재구성한다.
  const anchor=scene.add.zone(0,0,1,1);
  return {anchor,animations};
}
