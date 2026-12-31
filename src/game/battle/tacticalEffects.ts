import Phaser from 'phaser';
import type {MainScene} from '../scenes/MainScene';
import type {Battle, Position, Unit} from '../../client/types';
import {movementOutlineEdges} from '@slime/engine/battle/movementOutline';
import {TERRAIN_DEPTH} from '../terrain/elevation';
import {actorSize} from '../terrain/sizes';
import {battleMonsterAppearance} from './unitAppearance';
import atlas from '../../../../slime-assets/assets/ui/battle/tactical-effects-main.png';
import {BATTLE_UNIT_SIDE} from '../../client/actorContract';
import {reserveColors} from '../../client/movementReserve';
const TACTICAL_MOVE_MODE = 'move';


const key=(p:Position)=>p.column+','+p.row;
type Settings={mode:string;range:boolean;marker:boolean;rings:boolean;glow:boolean;speed:number};
type Plan={actor:Unit;candidates:Unit[];range:Position[];paths:Map<string,Position[]>;impact?:Position[]};
const sheet='battle-tactical-effects';
const colors:Record<string,number>={
  move:0x88dfbf,attack:0xf2ad69,physical:0xe68b63,magic:0xd2a5ed,support:0x96ddf3,area:0xd2a5ed
};
const allyTint=0xa1d8f4,enemyTint=0xe9765e;
const crests:Record<string,number>={magic:6,area:6,support:7};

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

export function drawActiveTurnRing(scene:MainScene,foot:{x:number;y:number;depth:number},
  size:ReturnType<typeof actorSize>,tile:{width:number;height:number}){
  const scale=size.scale===0.5?0.8:size.scale;
  const diameter=size.tiles===1?0.82:0.92;
  const width=tile.width*diameter*scale,height=tile.height*(diameter-0.08)*scale;
  // 금빛 문양 아래에 고정된 명암을 남겨 밝은 지면과 그림자 모두에서 경계를 유지한다.
  scene.add.graphics({x:foot.x,y:foot.y}).setDepth(foot.depth+TERRAIN_DEPTH.overlay+2)
    .lineStyle(tile.width*0.058*scale,0x513814,0.58).strokeEllipse(0,0,width*0.77,height*0.77)
    .lineStyle(tile.width*0.032*scale,0xffce62,0.84).strokeEllipse(0,0,width*0.77,height*0.77);
  return scene.add.image(foot.x,foot.y,sheet,0)
    .setDisplaySize(width,height)
    .setDepth(foot.depth+TERRAIN_DEPTH.overlay+3)
    .setAlpha(0.89).setData('activeTurnRing',true);
}

export function paintTacticalEffects(scene:MainScene,b:Battle,settings:Settings,plan:Plan,
  selected:Position|null,selectedUnit:Unit|undefined){
  const arrivalColor=colors.attack;
  const {project,depth,placement,dimensions,rotation,annotation}=scene.battleProjection();
  const {width:w,height:h}=dimensions;
  const color=colors[settings.mode],icon=crests[settings.mode];
  const animations:((time:number,pixel:number)=>void)[]=[];
  const sprite=(x:number,y:number,index:number,z:number,width:number,height=width)=>
    scene.add.image(x,y,sheet,index).setDepth(z).setDisplaySize(width,height).setAlpha(0.83);
  const route=selected && settings.mode===TACTICAL_MOVE_MODE?plan.paths.get(key(selected)):undefined;
  const arrival=route && b.tactics.moves.find(move=>key(move.position)===key(selected!));
  const reserve = reserveColors(settings.mode === TACTICAL_MOVE_MODE ? b : undefined, key);
  const reachable=settings.mode===TACTICAL_MOVE_MODE?new Set(plan.paths.keys()):new Set(plan.range.map(key));
  if (arrival?.maxReachableSteps !== undefined) reachable.delete(key(arrival.position));
  const impact=plan.impact??[];
  const cells=new Map<string,Position>();
  for(const cell of [...plan.range,...impact,...(arrival?.attackRange??[])])cells.set(key(cell),cell);
  if(settings.mode===TACTICAL_MOVE_MODE)for(const path of plan.paths.values()){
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
  // 도착점과 광역 중심은 밝은 지형에서도 보이도록 문양 아래에 어두운 테두리를 둔다.
  const groundRing=(cell:Position,index:number,diameter:number,shade:number)=>{
    const p=project(cell),z=layer(cell);
    scene.add.graphics().setDepth(z+1)
      .lineStyle(w*0.055,shade,0.72)
      .strokeEllipse(p.x,p.y,w*diameter*0.77,h*diameter*0.77);
    sprite(p.x,p.y,index,z+2,w*diameter,h*diameter).setAlpha(0.97);
  };
  if(settings.range){
    for(const cell of cells.values()){
      const id=key(cell);
      if(!reachable.has(id)&&!hit.has(id)&&!after.has(id))continue;
      const {x,y}=project(cell);
      const g=scene.add.graphics().setDepth(layer(cell));
      const corners=(s:number)=>[[0,-1],[1,0],[0,1],[-1,0]].map(([a,c])=>new Phaser.Geom.Point(x+a*w*s/2,y+c*h*s/2));
      if(reachable.has(id)){
        const band = reserve.get(id);
        g.fillStyle(trail.has(id) ? 0xa6efd1 : band ?? color, trail.has(id) ? 0.38 : selected ? 0.11 : band ? 0.32 : 0.15).fillPoints(corners(1),true);
        const border=movementOutlineEdges(cell,b.field,rotation,reachable);
        if(border.length)edges.push(cell);
        const points=corners(0.94);
        for(const i of border){
          const a=points[i],d=points[(i+1)%4];
          g.lineStyle(w*0.07,0x26221d,0.53).lineBetween(a.x,a.y,d.x,d.y);
          g.lineStyle(w*0.032,color,0.92).lineBetween(a.x,a.y,d.x,d.y);
        }
      }
      if(after.has(id)){
        const inner=corners(0.82);
        g.fillStyle(arrivalColor,0.1).fillPoints(inner,true);
        for(const side of movementOutlineEdges(cell,b.field,rotation,after)){
          const a=inner[side],d=inner[(side+1)%4];
          g.lineStyle(w*0.059,0x462615,0.54).lineBetween(a.x,a.y,d.x,d.y);
          g.lineStyle(w*0.031,arrivalColor,0.93).lineBetween(a.x,a.y,d.x,d.y);
        }
      }
      appear(g);
      if(hit.has(id)){
        const outline=corners(0.9);
        g.fillStyle(enemyTint,0.34).fillPoints(outline,true)
          .lineStyle(w*0.064,0x51232a,0.54).strokePoints(outline,true)
          .lineStyle(w*0.033,0xff9876,0.95).strokePoints(outline,true);
      }
    }
    if(icon!==undefined){
      const occupied=new Set(b.units.map(u=>key(u.position)));
      const freeEdges=edges.filter(p=>!occupied.has(key(p)) && !hit.has(key(p)));
      for(let i=0;i<freeEdges.length;i+=Math.max(1,Math.ceil(freeEdges.length/4))){
        const cell=freeEdges[i],p=project(cell);
        sprite(p.x,p.y,icon,layer(cell)+1,w*0.36).setTintFill(0x221f34).setAlpha(0.85);
        sprite(p.x,p.y,icon,layer(cell)+2,w*0.3).setAlpha(0.96);
      }
    }
    if(impact.length && selected)groundRing(selected,2,0.96,0x782a24);
  }
  if(route){
    route.slice(1).forEach((cell,i)=>{
      const a=project(route[i]),p=project(cell);
      if(i===route.length-2){
        groundRing(cell,3,0.82,0x174e41);
      }else{
        const angle=Math.atan2(p.y-a.y,p.x-a.x)+Math.PI/2;
        // 밝은 잔디와 어두운 바닥 모두에서 반투명 발자국의 윤곽을 유지한다.
        sprite(p.x,p.y,11,layer(cell)+1,w*0.46).setRotation(angle).setTintFill(0x102c29).setAlpha(0.98);
        sprite(p.x,p.y,11,layer(cell)+2,w*0.37).setRotation(angle).setTintFill(0xe0ffef).setAlpha(0.94);
      }
    });
  }
  const targetRingObjects = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.Graphics>();
  const candidates=arrival?b.units.filter(u=>arrival.attacks.some(a=>a.targetId===u.id)):
    settings.mode===TACTICAL_MOVE_MODE?[]:plan.candidates;
  for(const unit of b.units){
    const active=unit===plan.actor, chosen=unit===selectedUnit, ally=unit.side===BATTLE_UNIT_SIDE.ally;
    if(!chosen && !candidates.includes(unit))continue;
    const foot=placement(unit.position,battleMonsterAppearance(unit));
    const size=actorSize(battleMonsterAppearance(unit));
    const scale=size.scale===0.5?0.8:size.scale;
    const z=foot.depth+TERRAIN_DEPTH.overlay+3;
    const tint=ally?allyTint:enemyTint;
    if(settings.rings && !active){
      if(chosen){
        const index=ally?1:2;
        const diameter=size.tiles===1?0.86:0.98;
        const ring=scene.add.image(0,0,sheet,index);
        scene.add.container(foot.x,foot.y,[ring]).setDepth(z)
          .setScale(w*diameter*scale/ring.width,h*(diameter-0.08)*scale/ring.height);
        // 얇은 색 띠를 반투명 문양 아래에 두어 밝은 바닥에서도 선택 색상이 남는다.
        const alpha=0.94;
        ring.setAlpha(alpha);
        targetRingObjects.set(key(unit.position), ring);
        scene.add.graphics().setDepth(z-1)
          .lineStyle(w*0.061*scale,ally?0x2c537c:0x912f28,0.76)
          .strokeEllipse(foot.x,foot.y,w*diameter*scale*0.77,h*(diameter-0.08)*scale*0.77);
        if(settings.glow)animations.push(time=>ring.setAlpha(alpha+0.06*Math.cos(time*Math.PI/1450)));
      } else targetRingObjects.set(key(unit.position), scene.add.graphics().setDepth(z).lineStyle(w*0.057,0x27202a,0.65)
        .strokeEllipse(foot.x,foot.y,w*0.65*scale,h*0.58*scale)
        .lineStyle(w*0.032,tint,0.88).strokeEllipse(foot.x,foot.y,w*0.65*scale,h*0.58*scale));
    }
    if(candidates.includes(unit)){
      const label=scene.add.text(foot.x,foot.y,unit.name,{
        fontSize:'26px',color:'#fff3c5',backgroundColor:'#142a30',padding:{x:10,y:5}
      }).setDepth(annotation+60).setOrigin(0.5,0).setVisible(false);
      const accent=scene.add.graphics().setDepth(z+2).lineStyle(w*0.034,0xffe7b0)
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
      const marker=sprite(0,0,ally?8:9,annotation+50,22)
        .setOrigin(0.5,1).setVisible(false);
      marker.setAlpha(0.98);
      let badge:Phaser.GameObjects.Image|undefined;
      animations.push((_time,pixel)=>{
        if(!badge?.scene)badge=scene.children.list.find(item=>{
          const position=item.getData('battlePosition') as Position|undefined;
          return position && key(position)===key(unit.position);
        }) as Phaser.GameObjects.Image|undefined;
        marker.setVisible(Boolean(badge));
        if(badge)marker.setPosition(badge.x,badge.y-22*pixel)
          .setScale((size.tiles===1?22:size.scale===2?30:26)*1.24*pixel/marker.width);
      });
    }
  }
  // 맵 준비·회전 등으로 MainScene이 표시물을 정리하면 다음 프레임에 재구성한다.
  const anchor=scene.add.zone(0,0,1,1);
  return {anchor,animations,targetRingObjects};
}
