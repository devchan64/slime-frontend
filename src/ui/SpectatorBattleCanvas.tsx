import {spectatorSpriteScale} from '../game/battle/spectatorSpriteScale';
import {hasActorHeightProfile} from '../game/animation/actorScale';
import {battleMonsterKind} from '../game/animation/monsterProfiles';
import {firstHitMarkerFrame} from '../game/animation/cellAnimation';
import {shouldMirrorPresentationActor} from '../game/battle/actionLayout';
import {resolveStoryActorId} from '../game/story-actors';
import {companionPresentationSheets} from '../game/animation/companionBattle';
import {useEffect, useRef} from 'preact/hooks';
import type {State} from '../client/types';
import {BOARD_IDLE_ASSETS, DEFAULT_IDLE_BODY_HEIGHT, type IdleActorKind} from '../game/animation/idleActors';

import {sampleActorSpriteFrame,selectActorSpriteAction,type ActorSpriteSheet} from '../game/animation/actorSpriteEngine';
import {MONSTER_ATTACK_ASSETS,MONSTER_READY_ASSETS} from '../game/animation/monsterBattleAssets';
import {HUMAN_SLASH_ASSET,HUMAN_SLASH_BODY_HEIGHT} from '../game/animation/humanSlash';
import {battleAttackMotion,spectatorActorKind,spectatorTurnIndex} from '../game/battle/unitAppearance';
import {BATTLE_BACKGROUND_SOURCE_URL, BATTLE_HEALING_SOURCE_URL, BATTLE_IMPACT_SOURCE_URL} from '../game/battle/actionEffects';
import {BATTLE_PRESENTATION_DEFINITION} from '../game/battle/actionDefinitions';

type SpectatorBattleSnapshot = NonNullable<State['spectating']>;
const spectatorTerrainColors: Record<string,string> = {
  grass:'#51754d', meadow:'#51754d', dirt:'#876844', flower:'#75845a', water:'#417581',
  flowers:'#85865b', road:'#977c54', boulder:'#697476', rock:'#657574', thicket:'#385e49',
};

export function SpectatorBattleCanvas({battle, label, showEffects}: {battle:SpectatorBattleSnapshot; label:string; showEffects:boolean}) {
  const battleCanvasElement = useRef<HTMLCanvasElement>(null);
  const latestBattleSnapshot = useRef(battle);
  latestBattleSnapshot.current = battle;

  useEffect(() => {
    const canvas = battleCanvasElement.current;
    const context = canvas?.getContext('2d');
    if (!context || !canvas) return;
    const actorSpriteImages = new Map<string,HTMLImageElement>();
    const displayedUnitPositions = new Map<number,{x:number;y:number}>();

    let previousActionCount = latestBattleSnapshot.current.actionCount;
    type PublicPresentation = NonNullable<SpectatorBattleSnapshot['actions'][number]['presentation']> & {action:string};
    const pendingActionScenes: PublicPresentation[] = [];
    let activeActionScene: PublicPresentation | undefined;
    let actionSceneStarted = 0;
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
      height:number, elapsed:number, presentation?:{attackAsset?:typeof HUMAN_SLASH_ASSET | typeof MONSTER_ATTACK_ASSETS[string]; facesRight:boolean}) {
      if (!context) return;
      const kind = battleMonsterKind(spectatorActorKind(unit));
      const companion=kind==='human'?companionPresentationSheets(unit.storyCompanion):undefined;
      const {attackAsset,facesRight}=presentation??{};
      const readyAsset=presentation && hasActorHeightProfile(kind) && Object.hasOwn(MONSTER_READY_ASSETS,kind) ? MONSTER_READY_ASSETS[kind] : undefined;
      const idleAsset = readyAsset ?? companion?.idle ?? BOARD_IDLE_ASSETS[Object.hasOwn(BOARD_IDLE_ASSETS,kind) ? kind as IdleActorKind : 'slime'];
      const selectedActorAction=selectActorSpriteAction<ActorSpriteSheet,'idle'|'attack'>(
        {idle:idleAsset,attack:attackAsset},{idle:elapsed,attack:attackAsset?elapsed:undefined});
      const spriteUrl=(attackAsset??idleAsset).url;
      const image = loadSpriteImage(typeof spriteUrl==='string'?spriteUrl:spriteUrl());
      if (!image.complete || !image.naturalWidth) return;
      const frame = sampleActorSpriteFrame(selectedActorAction.sheet,selectedActorAction.time);
      const {rect,anchor} = frame;
      const scale=spectatorSpriteScale({
        kind,profileId:resolveStoryActorId(kind==='human'?unit.storyCompanion:kind),referenceHeight:height,
        frameHeight:rect.height,
        standingFrameHeight:idleAsset.animation.data.frames[0].rect.height,
        action:presentation?selectedActorAction.action:'board',version:selectedActorAction.sheet.animation.data.version,
        companionBodyHeight:(attackAsset?companion?.attack:companion?.idle)?.bodyHeight,
        humanIdleHeight:DEFAULT_IDLE_BODY_HEIGHT,humanAttackHeight:HUMAN_SLASH_BODY_HEIGHT,
      });
      context.save();
      context.translate(x,y);
      const direction=selectedActorAction.sheet.animation.data.clips.find(clip=>clip.clipId===selectedActorAction.sheet.clipId)?.direction
        ?? selectedActorAction.sheet.animation.data.clips[0].direction;
      const mirror=facesRight!==undefined && shouldMirrorPresentationActor(companion?.idle.direction??(direction.endsWith('right')?'down_right':'down_left'),facesRight);
      context.scale(mirror ? -1 : 1,1);
      context.drawImage(image,rect.x,rect.y,rect.width,rect.height,-anchor.x*scale,-anchor.y*scale,rect.width*scale,rect.height*scale);
      context.restore();
    }
    function renderActionScene(scene:PublicPresentation, snapshot:SpectatorBattleSnapshot, elapsed:number) {
      if (!context || !canvas) return false;
      const actor = snapshot.units[scene.actorIndex], target = snapshot.units[scene.targetIndex];
      if (!actor || !target) return false;
      const kind = battleMonsterKind(spectatorActorKind(actor));
      const motion = battleAttackMotion(kind,{action:scene.action,presentationMotion:scene.motion});
      const attackingCompanionSheets=motion==='slash'?companionPresentationSheets(actor.storyCompanion):undefined;
      const companionAttack=attackingCompanionSheets?.attack;
      const attackAsset = motion==='slash' ? (attackingCompanionSheets ? companionAttack : HUMAN_SLASH_ASSET) :
        motion==='monster' && Object.hasOwn(MONSTER_ATTACK_ASSETS,kind) ? MONSTER_ATTACK_ASSETS[kind] : undefined;
      const attackClip = companionAttack?.clip ?? attackAsset?.animation.data.clips[0];
      const hitFrame=attackAsset && attackClip ? firstHitMarkerFrame(attackAsset.animation.data,attackClip.clipId) : undefined;
      const clipHitTime = attackClip?.frames.slice(0,hitFrame??-1).reduce((total, frame) => total+frame.durationMs,0) ?? 500;
      const times = scene.hitTimes.length ? scene.hitTimes : [clipHitTime];
      const lastHit = times[times.length-1];
      const effectDuration = scene.motion === 'support' ? BATTLE_PRESENTATION_DEFINITION.healingEffectDurationMs : BATTLE_PRESENTATION_DEFINITION.effectDurationMs;
      if (elapsed > lastHit + effectDuration + BATTLE_PRESENTATION_DEFINITION.recoveryDurationMs) return false;
      const background = loadSpriteImage(BATTLE_BACKGROUND_SOURCE_URL);
      context.fillStyle='#142830'; context.fillRect(0,0,canvas.width,canvas.height);
      if (background.complete && background.naturalWidth) context.drawImage(background,0,0,canvas.width,canvas.height);
      const direction = actor.side === 'ally' ? 1 : -1;
      const advance = scene.motion === 'melee' ? Math.sin(Math.PI*Math.min(1,elapsed/(lastHit+280)))*52 : 0;
      const actorX = canvas.width*(direction===1 ? .28 : .72)+direction*advance;
      const targetX = scene.actorIndex===scene.targetIndex ? actorX : canvas.width*(direction===1 ? .72 : .28);
      const groundY = canvas.height*.77;
      drawActorSprite(actor,actorX,groundY,160,elapsed,{attackAsset,facesRight:direction===1});
      if (scene.actorIndex!==scene.targetIndex) drawActorSprite(target,targetX,groundY,160,elapsed,{facesRight:direction!==1});
      context.font='bold 17px sans-serif'; context.textAlign='center'; context.fillStyle='#fff';
      context.fillText(actor.name,actorX,groundY+25);
      if (scene.actorIndex!==scene.targetIndex) context.fillText(target.name,targetX,groundY+25);
      const hitIndex = times.filter(time=>elapsed>=time).length-1;
      if (hitIndex>=0 && elapsed-times[hitIndex]<effectDuration && !['miss','immune'].includes(scene.outcomes[hitIndex])) {
        const effect = loadSpriteImage(scene.motion==='support' ? BATTLE_HEALING_SOURCE_URL : BATTLE_IMPACT_SOURCE_URL);
        if (effect.complete && effect.naturalWidth) context.drawImage(effect,targetX-40,groundY-100,80,80);
      }
      return true;
    }

    function drawBattleFrame() {
      if (!canvas || !context) return;
      const snapshot = latestBattleSnapshot.current;
      if (snapshot.actionCount !== previousActionCount) {
        for (const action of snapshot.actions) {
          if (showEffects && action.presentation && action.presentation.sequence >= (previousActionCount ?? Infinity))
            pendingActionScenes.push({...action.presentation,action:action.action});
        }
        previousActionCount = snapshot.actionCount;
      }
      if (!activeActionScene && pendingActionScenes.length) {
        activeActionScene=pendingActionScenes.shift(); actionSceneStarted=performance.now();
      }
      if (activeActionScene) {
        if (renderActionScene(activeActionScene,snapshot,performance.now()-actionSceneStarted)) {
          canvas.dataset.battleAction=String(activeActionScene.sequence);
          return;
        }
        activeActionScene=undefined;
        delete canvas.dataset.battleAction;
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
        context.fillStyle=unit.side==='ally'?'#95e2cf':'#ffad99'; context.fill();
        if (active) { context.lineWidth=2; context.strokeStyle='#ffe57a'; context.stroke(); context.lineWidth=1; }
        drawActorSprite(unit,x,y,halfWidth*2.1,performance.now());
      }
    }
    drawBattleFrame();
    const animationTimer = window.setInterval(drawBattleFrame,100);
    return () => {
      window.clearInterval(animationTimer);
      delete canvas.dataset.battleAction;
    };
  }, [battle.id, showEffects]);

  return <canvas class="spectator-battle-canvas" ref={battleCanvasElement} width={600} height={340} role="img" aria-label={label}/>;
}
