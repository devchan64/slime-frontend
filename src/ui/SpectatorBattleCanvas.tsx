import type {Scene} from '../game/battle/spectatorPlayback';
import {createSpectatorRenderer} from '../game/battle/spectatorAction';
import {spectatorSpriteScale} from '../game/battle/spectatorSpriteScale';
import {battleMonsterKind} from '../game/animation/monsterProfiles';
import {resolveStoryActorId} from '../game/story-actors';
import {companionPresentationSheets} from '../game/animation/companionBattle';
import {useEffect, useRef} from 'preact/hooks';
import type {State} from '../client/types';
import {BOARD_IDLE_ASSETS, DEFAULT_IDLE_BODY_HEIGHT, type IdleActorKind} from '../game/animation/idleActors';

import {sampleActorSpriteFrame} from '@slime/engine/actor/actorSpriteEngine';
import {battleCompanionId,spectatorActorKind,spectatorTurnIndex} from '../game/battle/unitAppearance';
import {BATTLE_UNIT_SIDE, ACTOR_APPEARANCE_ID} from '../client/actorContract';
const SPECTATOR_PLAYBACK_STATUS = {
  playing: 'playing',
  finished: 'finished',
} as const;

type SpectatorBattleSnapshot = NonNullable<State['spectating']>;
const spectatorTerrainColors: Record<string,string> = {
  'fractured-bedrock':'#89857c', 'angular-quarry-scree':'#ac9b82',
  grass:'#51754d', meadow:'#51754d', dirt:'#876844', flower:'#75845a', water:'#417581',
  flowers:'#85865b', road:'#977c54', boulder:'#697476', rock:'#657574', thicket:'#385e49',
};

type CanvasProps={mapId:string;battle:SpectatorBattleSnapshot;label:string;showEffects:boolean;scene?:Scene;onFinish:(scene:Scene)=>void};
export function SpectatorBattleCanvas(props:CanvasProps) {
  const {battle,label,showEffects,mapId}=props;
  const battleCanvasElement=useRef<HTMLCanvasElement>(null);
  const latest=useRef(props);
  latest.current=props;

  useEffect(() => {
    const canvas = battleCanvasElement.current;
    const context = canvas?.getContext('2d');
    if (!context || !canvas) {
      if(latest.current.scene)latest.current.onFinish(latest.current.scene);
      return;
    }
    const actorSpriteImages = new Map<string,HTMLImageElement>();
    const displayedUnitPositions = new Map<number,{x:number;y:number}>();

    let currentScene:Scene|undefined;
    const prepare=showEffects?createSpectatorRenderer(context,mapId,loadSpriteImage):undefined;
    let active:ReturnType<NonNullable<typeof prepare>>|undefined;
    function loadSpriteImage(url:string) {
      let image = actorSpriteImages.get(url);
      if (!image) {
        image = new Image();
        image.src = url;
        actorSpriteImages.set(url,image);
      }
      return image;
    }
    function drawActorSprite(unit:SpectatorBattleSnapshot['units'][number], x:number, y:number,
      height:number, elapsed:number) {
      if (!context) return;
      const kind=battleMonsterKind(spectatorActorKind(unit));
      const companion=kind===ACTOR_APPEARANCE_ID.human?companionPresentationSheets(battleCompanionId(unit)):undefined;
      const idle=companion?.idle??BOARD_IDLE_ASSETS[Object.hasOwn(BOARD_IDLE_ASSETS,kind)?kind as IdleActorKind:'slime'];
      const image=loadSpriteImage(idle.url);
      if(!image.complete||!image.naturalWidth)return;
      const {rect,anchor}=sampleActorSpriteFrame(idle,elapsed);
      const scale=spectatorSpriteScale({kind,profileId:resolveStoryActorId(kind===ACTOR_APPEARANCE_ID.human?battleCompanionId(unit):kind),
        referenceHeight:height,frameHeight:rect.height,standingFrameHeight:idle.animation.data.frames[0].rect.height,
        action:'board',version:idle.animation.data.version,companionBodyHeight:companion?.idle.bodyHeight,
        humanIdleHeight:DEFAULT_IDLE_BODY_HEIGHT,humanAttackHeight:DEFAULT_IDLE_BODY_HEIGHT});
      context.drawImage(image,rect.x,rect.y,rect.width,rect.height,x-anchor.x*scale,y-anchor.y*scale,rect.width*scale,rect.height*scale);
    }

    function drawBattleFrame() {
      if (!canvas || !context) return;
      const {battle:snapshot,scene,onFinish}=latest.current;
      if(scene!==currentScene){
        currentScene=scene;
        active=undefined;
      }
      if(prepare && scene){
        try {
          active??=prepare(scene,snapshot);
          const status=active(performance.now());
          if(status===SPECTATOR_PLAYBACK_STATUS.playing){
            canvas.dataset.battleAction=String(scene.sequence);
            return;
          }
          if(status===SPECTATOR_PLAYBACK_STATUS.finished)active=undefined;
        } catch(error){
          console.error('관전 액션 연출 중단',scene.sequence,error);
          active=undefined;
        }
        if(!active){
          onFinish(scene);
          delete canvas.dataset.battleAction;
          return;
        }
      }
      const field = snapshot.field;
      if (!field?.columns || !field.rows) return;
      const halfWidth = Math.min(25, (canvas.width-60)/(field.columns+field.rows), (canvas.height-80)/(field.columns+field.rows)*2);
      const halfHeight = halfWidth/2;
      const projectCell = (column:number,row:number) => ({
        x:canvas.width/2 + (column-row-(field.columns-field.rows)/2)*halfWidth,
        y:54+(column+row)*halfHeight-(field.elevations?.[row]?.[column] ?? 0)*halfHeight/2,
      });
      context.clearRect(0,0,canvas.width,canvas.height);
      const terrainByCell = new Map(field.cells?.map(cell => [cell.row*field.columns+cell.column,cell.terrain]));
      for (let row=0;row<field.rows;row++) for (let column=0;column<field.columns;column++) {
        const {x,y} = projectCell(column,row);
        context.beginPath();
        context.moveTo(x,y-halfHeight); context.lineTo(x+halfWidth,y);
        context.lineTo(x,y+halfHeight); context.lineTo(x-halfWidth,y); context.closePath();
        context.fillStyle = spectatorTerrainColors[terrainByCell.get(row*field.columns+column) ?? 'grass'] ?? '#59795c';
        context.fill(); context.strokeStyle='#385548'; context.stroke();
      }
      const drawingOrder = snapshot.units.map((unit,index)=>({unit,index})).sort((a,b)=>
        a.unit.position.column+a.unit.position.row-b.unit.position.column-b.unit.position.row);
      const activeIndex = spectatorTurnIndex(snapshot);
      for (const {unit,index} of drawingOrder) {
        const target = projectCell(unit.position.column,unit.position.row);
        const previous = displayedUnitPositions.get(index) ?? target;
        const x = target.x+(previous.x-target.x)*0.42, y = target.y+(previous.y-target.y)*0.42;
        displayedUnitPositions.set(index,{x,y});
        const active = index === activeIndex;
        context.beginPath(); context.ellipse(x,y,halfWidth*.64,halfHeight*.56,0,0,Math.PI*2);
        context.fillStyle=unit.side===BATTLE_UNIT_SIDE.ally?'#95e2cf':'#ffad99'; context.fill();
        if (active) { context.lineWidth=2; context.strokeStyle='#ffe57a'; context.stroke(); context.lineWidth=1; }
        drawActorSprite(unit,x,y,halfWidth*2.1,performance.now());
      }
    }
    // 관전판의 이동 보간은 기존 100ms 간격을 유지하고 액션은 화면 갱신에 맞춘다.
    let nextBoardFrame=0;
    let animationFrame:number;
    function tick(now:number){
      if(canvas?.dataset.battleAction!==undefined || now>=nextBoardFrame){
        drawBattleFrame();
        nextBoardFrame=now+100;
      }
      animationFrame=window.requestAnimationFrame(tick);
    }
    tick(performance.now());
    return () => {
      window.cancelAnimationFrame(animationFrame);
      delete canvas.dataset.battleAction;
    };
  }, [battle.id, showEffects,mapId]);

  return <canvas class="spectator-battle-canvas" ref={battleCanvasElement} width={600} height={340} role="img" aria-label={label}/>;
}
