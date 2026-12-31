import {lockedAnimation} from './ledger-fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
const {outputFiles}=await build({entryPoints:['src/game/battle/actionTimeline.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {withFinalAction,resolveHitHealthChange,advancePresentationHitClock,advanceBattleReaction,advanceBattlePlayback,prepareBattlePlayback,sampleBattleActionClock,sampleBattleHitPlayback,planBattleActionPlayback,shouldPlayBattleHurt,sampleBattleActorPlayback,samplePresentationResultTransition,hasPresentationPlaybackCompleted,BattleActionTimeline,calculatePresentationReactionOffset,selectPresentationReactionResult,resolvePresentationHitMarkers,formatPresentationHitResult,resolveActionHitTimes,collectCrossedHitIndices,transformSpriteHitPoint}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

test('공통 재생 계획은 마지막 타격과 피격 시트 길이를 종료 시각에 반영한다',()=>{
 const plan=prepareBattlePlayback({frameDurations:[100,100,100,100],hasAttackClip:false,humanSlash:false,result:{presentationHitTimesMs:[50,250],presentationHits:[{outcome:'hit'},{outcome:'hit'}]},layoutDuration:100,recoveryDuration:100,effectDuration:200,hurtDuration:600});
 assert.equal(plan.lastHitTime,250);
 assert.equal(plan.totalDuration,1050);
});

test('공격 시트 없는 회복은 긴 등록 대기 시트에서도 시간 한도 내에 표시하고 서버 시각은 보존한다',async()=>{
 const idle=lockedAnimation('assets/characters/garam/animations/light-leather/idle/idle-26frames-v1.animation.json');
 const frames=idle.clips[0].frames.map(frame=>frame.durationMs);
 const base={frameDurations:frames,hasAttackClip:false,humanSlash:false,supportWithoutAttack:true,result:{healing:5},layoutDuration:140,recoveryDuration:280,effectDuration:800,hurtDuration:0};
 const fallback=prepareBattlePlayback(base);
 assert.deepEqual(fallback.hitTimes,[0]);
 assert.equal(fallback.hitMarkers[0].result.healing,5);
 assert.ok(fallback.totalDuration<=5000);
 const explicit=prepareBattlePlayback({...base,result:{healing:5,presentationHitTimesMs:[500]}});
 assert.deepEqual(explicit.hitTimes,[500]);
 const attack=prepareBattlePlayback({...base,supportWithoutAttack:false,result:{damage:3}});
 assert.ok(attack.hitTimes[0]>0);
});

test('명시한 명중 프레임의 시작 시각에 타격을 맞추고 범위 밖 마커를 거절한다',()=>{
 const base={frameDurations:[50,100,150,200],hasAttackClip:true,humanSlash:false,result:{}};
 assert.deepEqual(planBattleActionPlayback({...base,contactFrameIndex:2}).hitTimes,[150]);
 assert.throws(()=>planBattleActionPlayback({...base,contactFrameIndex:4}),/명중 프레임/);
 assert.throws(()=>planBattleActionPlayback({...base,contactFrameIndex:-1}),/명중 프레임/);
});

test('공통 재생은 배치 대기와 지연된 연속 타격을 실제 관찰 시점부터 처리한다',()=>{
 const markers=[{time:0,result:{outcome:'hit'}},{time:100,result:{outcome:'guarded'}}];
 const common={active:true,layoutDuration:140,attackStart:0,clipDuration:300,markers,riseMs:100,recoveryMs:300,hitRatio:.2,guardRatio:.1,missRatio:.05};
 const initial={lastHitTime:null,lastObserved:null,initial:0,peak:0};
 const before=advanceBattlePlayback({...common,elapsed:139,previousClip:-1,reaction:initial});
 assert.deepEqual(before.clock.crossed,[]);assert.equal(before.reaction.result,undefined);
 const first=advanceBattlePlayback({...common,elapsed:140,previousClip:before.clock.previousClip,reaction:before.reaction});
 assert.deepEqual(first.clock.crossed,[0]);assert.equal(first.reaction.peak,.2);
 const delayed=advanceBattlePlayback({...common,elapsed:300,previousClip:first.clock.previousClip,reaction:first.reaction});
 assert.deepEqual(delayed.clock.crossed,[1]);assert.equal(delayed.reaction.reactionElapsed,0);assert.equal(delayed.reaction.result.outcome,'guarded');
 const next=advanceBattlePlayback({...common,elapsed:320,previousClip:delayed.clock.previousClip,reaction:delayed.reaction});
 assert.deepEqual(next.clock.crossed,[]);assert.equal(next.reaction.reactionElapsed,20);
});

test('공통 반응은 실제 관찰된 타격만 표시하고 연속 타격의 이전 반동을 이어받는다',()=>{
 const markers=[{time:0,result:{outcome:'hit'}},{time:50,result:{outcome:'guarded'}}];
 const settings={markers,riseMs:100,recoveryMs:300,hitRatio:.2,guardRatio:.1,missRatio:.05};
 const before=advanceBattleReaction({...settings,crossed:[],clipElapsed:0,lastHitTime:null,lastObserved:null,initial:0,peak:0});
 assert.equal(before.result,undefined);
 const first=advanceBattleReaction({...settings,...before,crossed:[0],clipElapsed:0});
 assert.equal(first.peak,.2);
 const second=advanceBattleReaction({...settings,...first,crossed:[1],clipElapsed:50});
 assert.equal(second.initial,.1);
 assert.equal(second.peak,.1);
 assert.equal(second.result.outcome,'guarded');
});
test('공격자와 피격자는 같은 시계에서 동작별 시트 시각을 선택한다',()=>{
 const base={attackActive:true,clipElapsed:410,attackElapsed:400,reactionElapsed:25,hurtDuration:300,outcome:'hit'};
 assert.deepEqual(sampleBattleActorPlayback({...base,isAttacker:true,isTarget:false}),{attackActive:true,hurtActive:false,idleTime:410,attackTime:400,hurtTime:25});
 assert.deepEqual(sampleBattleActorPlayback({...base,isAttacker:false,isTarget:true}),{attackActive:false,hurtActive:true,idleTime:410,attackTime:400,hurtTime:25});
 assert.equal(sampleBattleActorPlayback({...base,isAttacker:false,isTarget:true,outcome:'miss'}).hurtActive,false);
 assert.equal(sampleBattleActorPlayback({...base,isAttacker:false,isTarget:true,reactionElapsed:Infinity}).idleTime,410);
});
test('피격 동작은 선택된 시트의 길이와 타격 결과를 따른다',()=>{
 assert.equal(shouldPlayBattleHurt(-1,600,'hit'),false);
 assert.equal(shouldPlayBattleHurt(0,600,'hit'),true);
 assert.equal(shouldPlayBattleHurt(599,600,'guarded'),true);
 assert.equal(shouldPlayBattleHurt(600,600,'hit'),false);
 for(const outcome of ['miss','immune','healing'])assert.equal(shouldPlayBattleHurt(50,600,outcome),false);
 assert.equal(shouldPlayBattleHurt(50,0,'hit'),false);
});
test('공격 시트 유무와 서버 타격 시점에 따라 같은 재생 계획을 만든다',()=>{
 const frames=[100,100,100,100,100,100];
 const normal=planBattleActionPlayback({frameDurations:frames,hasAttackClip:true,humanSlash:false,result:{damage:3}});
 assert.equal(normal.attackStart,0);assert.deepEqual(normal.hitTimes,[400]);
 const fallback=planBattleActionPlayback({frameDurations:frames,hasAttackClip:false,humanSlash:false,result:{damage:3}});
 assert.equal(fallback.attackStart,null);assert.deepEqual(fallback.hitTimes,[500]);
 const delayed=planBattleActionPlayback({frameDurations:frames,hasAttackClip:true,humanSlash:false,result:{presentationHitTimesMs:[500],presentationHits:[{damage:3}]}});
 assert.equal(delayed.attackStart,100);assert.deepEqual(delayed.hitTimes,[500]);
});
test('다중 명중 마커는 확정 결과와 순서대로 연결되고 수가 다르면 거절된다',()=>{
 const base={frameDurations:[100,150,200,100],hasAttackClip:true,humanSlash:false,contactFrameIndices:[1,3]};
 const plan=planBattleActionPlayback({...base,result:{presentationHits:[{damage:2},{damage:3}]}});
 assert.deepEqual(plan.hitTimes,[100,450]);
 assert.deepEqual(plan.hitMarkers.map(marker=>marker.result.damage),[2,3]);
 assert.throws(()=>planBattleActionPlayback({...base,result:{presentationHits:[{damage:2},{damage:3},{damage:4}]}}),/마커와 확정 타격 수/);
 const server=planBattleActionPlayback({...base,result:{presentationHitTimesMs:[200,500],presentationHits:[{damage:2},{damage:3}]}});
 assert.deepEqual(server.hitTimes,[200,500]);
});
test('단일 확정 피해의 추가 마커는 피해를 복제하지 않는 시각 효과로 재생한다',()=>{
 const plan=planBattleActionPlayback({frameDurations:[100,100,100,100],hasAttackClip:true,humanSlash:false,contactFrameIndices:[1,3],result:{damage:7}});
 assert.deepEqual(plan.hitTimes,[100,300]);
 assert.equal(plan.hitMarkers[0].result.damage,7);
 assert.equal(plan.hitMarkers[1].result.visualOnly,true);
 assert.equal(plan.hitMarkers[1].result.damage,undefined);
 const lethal=planBattleActionPlayback({frameDurations:[100,100,100,100],hasAttackClip:true,humanSlash:false,contactFrameIndices:[1,3],result:{presentationHits:[{damage:7,outcome:'hit',targetHealthDepleted:true}]}});
 assert.equal(lethal.hitMarkers[1].result.targetHealthDepleted,true);
 assert.deepEqual(formatPresentationHitResult(lethal.hitMarkers[0].result),[{kind:'damage',value:'7'},{kind:'label',value:'battle.incapacitated'}]);
 const args={active:true,layoutDuration:0,attackStart:plan.attackStart,clipDuration:plan.clipDuration,markers:plan.hitMarkers,riseMs:30,recoveryMs:200,hitRatio:.1,guardRatio:.05,missRatio:.05};
 const first=advanceBattlePlayback({...args,elapsed:100,previousClip:-1,reaction:{lastHitTime:null,lastObserved:null,initial:0,peak:0}});
 const second=advanceBattlePlayback({...args,elapsed:300,previousClip:first.clock.previousClip,reaction:first.reaction});
 assert.deepEqual(first.clock.crossed,[0]);assert.deepEqual(second.clock.crossed,[1]);
 assert.equal(first.reaction.reactionElapsed,0);assert.equal(second.reaction.reactionElapsed,0);
});
test('배치 대기 직후 0ms 타격을 한 번만 소비하고 지연 타격은 관찰 시점에 시작한다',()=>{
 const base={layoutDuration:140,attackStart:0,clipDuration:300,hitTimes:[0,100],previousClip:-1,lastObserved:null};
 const before=sampleBattleHitPlayback({...base,elapsed:139});
 assert.deepEqual(before.crossed,[]);assert.equal(before.previousClip,-1);
 const start=sampleBattleHitPlayback({...base,elapsed:140,previousClip:before.previousClip});
 assert.deepEqual(start.crossed,[0]);assert.equal(start.reactionElapsed,0);
 const late=sampleBattleHitPlayback({...base,elapsed:300,previousClip:start.previousClip,lastObserved:start.lastObserved});
 assert.deepEqual(late.crossed,[1]);assert.equal(late.reactionElapsed,0);
 const next=sampleBattleHitPlayback({...base,elapsed:320,previousClip:late.previousClip,lastObserved:late.lastObserved});
 assert.deepEqual(next.crossed,[]);assert.equal(next.reactionElapsed,20);
});
test('지연 프레임에 감지된 타격은 그 시점부터 피격 반응을 유지한다',()=>{
 const late=advancePresentationHitClock([100],0,250,null);
 assert.deepEqual(late,{crossed:[0],lastObserved:250,reactionElapsed:0});
 assert.deepEqual(advancePresentationHitClock([100],250,300,late.lastObserved),{crossed:[],lastObserved:250,reactionElapsed:50});
});
test('공격 클립은 배치 대기와 공격 지연이 지난 뒤 재생하고 종료 시 대기로 돌아간다',()=>{
 const sample=elapsed=>sampleBattleActionClock({elapsed,layoutDuration:140,attackStart:50,clipDuration:300});
 assert.equal(sample(139).attackActive,false);
 assert.equal(sample(189).attackActive,false);
 assert.deepEqual(sample(190),{clipElapsed:50,attackActive:true,attackElapsed:0});
 assert.equal(sample(489).attackActive,true);
 assert.equal(sample(490).attackActive,false);
 assert.equal(sampleBattleActionClock({elapsed:200,layoutDuration:140,attackStart:null,clipDuration:300}).attackActive,false);
});
test('가변 프레임의 마지막 진입과 복수 타격, 저FPS에서도 각 타격을 한 번 처리한다',()=>{
 assert.deepEqual(resolveActionHitTimes([100,150,200]),[250]);
 assert.deepEqual(resolveActionHitTimes([100]),[0]);
 const currentHitTimes=resolveActionHitTimes([100,150,200],[0,100,100,300]);
 assert.deepEqual(collectCrossedHitIndices(currentHitTimes,-1,200),[0,1,2]);
 assert.deepEqual(collectCrossedHitIndices(currentHitTimes,200,500),[3]);
 for(const currentInvalidMarkers of [[450],[-1],[300,100],[NaN]])assert.throws(()=>resolveActionHitTimes([100,150,200],currentInvalidMarkers));
});
test('작은 대상의 비중앙 앵커·반전·회전·배율은 피격점을 같은 몸체 픽셀에 유지한다',()=>{
 const currentFrameGeometry={anchorX:80,anchorY:190,hitX:110,hitY:120,width:160,height:180};
 for(const currentSizeScale of [0.25,0.5,0.75,1]){
  assert.deepEqual(transformSpriteHitPoint(currentFrameGeometry,{x:300,y:500,scale:currentSizeScale,rotation:0,flipped:false}),{x:300+30*currentSizeScale,y:500-70*currentSizeScale});
  assert.deepEqual(transformSpriteHitPoint(currentFrameGeometry,{x:300,y:500,scale:currentSizeScale,rotation:0,flipped:true}),{x:300-30*currentSizeScale,y:500-70*currentSizeScale});
  const currentRotatedHit=transformSpriteHitPoint(currentFrameGeometry,{x:300,y:500,scale:currentSizeScale,rotation:Math.PI/2,flipped:false});
  assert.ok(Math.abs(currentRotatedHit.x-(300+70*currentSizeScale))<1e-9);
 }
});
test('매 액션을 순서대로 수집하고 최초 접속·중복 수신·OFF·재진입의 과거 공격을 재생하지 않는다',()=>{
 const currentTimeline=new BattleActionTimeline();
 const currentBaseBattle={id:'battle',units:[{id:'hero',hp:10},{id:'target',hp:10}],log:[]};
 const currentAttackResult={action:'ATTACK',unitId:'hero',targetId:'target',damage:2};
 currentTimeline.synchronizeActionResults(currentBaseBattle,'session',true);
 const currentUpdatedBattle={...currentBaseBattle,log:[currentAttackResult,currentAttackResult],units:[{id:'hero',hp:10},{id:'target',hp:6}]};
 currentTimeline.synchronizeActionResults(currentUpdatedBattle,'session',true);
 assert.equal(currentTimeline.pendingActionEntries.length,2);
 assert.equal(new Set(currentTimeline.pendingActionEntries.map(currentEntry=>currentEntry.executionIdentifier)).size,2);
 currentTimeline.synchronizeActionResults(currentUpdatedBattle,'session',true);assert.equal(currentTimeline.pendingActionEntries.length,2);
 currentTimeline.synchronizeActionResults(currentUpdatedBattle,'session',false);assert.equal(currentTimeline.pendingActionEntries.length,0);
 currentTimeline.synchronizeActionResults(currentUpdatedBattle,'session',true);assert.equal(currentTimeline.pendingActionEntries.length,0);
 currentTimeline.synchronizeActionResults(currentUpdatedBattle,'new-session',true);assert.equal(currentTimeline.pendingActionEntries.length,0);
 assert.equal(currentUpdatedBattle.units[1].hp,6);
});

test('공격 결과의 정수 HP 0만으로 생존 대상 연출을 삭제하지 않는다',()=>{
 const currentTimeline=new BattleActionTimeline();
 const currentInitialBattle={id:'fraction',units:[{id:'hero',hp:10},{id:'target',hp:1}],log:[]};
 currentTimeline.synchronizeActionResults(currentInitialBattle,'session',true);
 currentTimeline.synchronizeActionResults({...currentInitialBattle,units:[currentInitialBattle.units[0],{id:'target',hp:0,healthDepleted:false}],log:[{action:'ATTACK',unitId:'hero',targetId:'target',damage:1,targetHp:0}]},'session',true);
 assert.equal(currentTimeline.pendingActionEntries.length,1);
 assert.equal(currentTimeline.pendingActionEntries[0].targetSnapshot.id,'target');
});

test('시점 미지정 다중 타격은 모두 마지막 프레임에 연결하고 합산 피해를 복제하지 않는다',()=>{
 const currentHitMarkers=resolvePresentationHitMarkers([100,150,200],{damage:9,presentationHits:[{damage:2},{damage:3},{damage:4}]});
 assert.deepEqual(currentHitMarkers.map(currentHitMarker=>currentHitMarker.time),[250,250,250]);
 assert.deepEqual(currentHitMarkers.map(currentHitMarker=>formatPresentationHitResult(currentHitMarker.result)[0].value),['2','3','4']);
 assert.deepEqual(collectCrossedHitIndices(currentHitMarkers.map(currentHitMarker=>currentHitMarker.time),100,900),[0,1,2]);
 assert.deepEqual(resolvePresentationHitMarkers([100],{healing:5}),[{time:0,result:{damage:undefined,healing:5}}]);
 assert.deepEqual(formatPresentationHitResult({healing:5}),[{kind:'healing',value:'+5'}]);
 assert.deepEqual(formatPresentationHitResult({damage:0}),[{kind:'damage',value:'0'}]);
});
test('마커 누락·초과·잘못된 확정 결과를 기본값으로 덮지 않는다',()=>{
 for(const currentInvalidResult of [
  {presentationHits:[]},
  {presentationHitTimesMs:[0,100],damage:9},
  {presentationHitTimesMs:[0],presentationHits:[{damage:2},{damage:3}]},
  {presentationHits:[{damage:NaN}]},
  {presentationHits:[{healing:-1}]},
 ])assert.throws(()=>resolvePresentationHitMarkers([100,150,200],currentInvalidResult));
 const currentHitMarkers=resolvePresentationHitMarkers([100,150,200],{presentationHitTimesMs:[0,100,100],presentationHits:[{damage:2},{damage:3},{damage:4}]});
 assert.deepEqual(currentHitMarkers.map(currentHitMarker=>currentHitMarker.time),[0,100,100]);
});

test('서버 버전 1의 대상·타격 ID·판정 계약을 검증하고 방어·회복 수치를 구분한다',()=>{
 const currentResultRecord={presentationVersion:1,targetId:'enemy',presentationHits:[{id:'hit-1',targetId:'enemy',outcome:'guarded',damage:2}]};
 assert.deepEqual(formatPresentationHitResult(resolvePresentationHitMarkers([100],currentResultRecord)[0].result),[{kind:'label',value:'battle.resultGuarded'},{kind:'damage',value:'2'}]);
 for(const currentInvalidRecord of [
  {...currentResultRecord,presentationVersion:2},
  {...currentResultRecord,presentationHits:undefined},
  {...currentResultRecord,presentationHits:[{damage:2}]},
  {...currentResultRecord,presentationHits:[{id:'hit-1',targetId:'other',outcome:'hit',damage:2}]},
  {...currentResultRecord,presentationHits:[...currentResultRecord.presentationHits,...currentResultRecord.presentationHits]},
  {...currentResultRecord,presentationHits:[{id:'hit-1',targetId:'enemy',outcome:'miss',damage:2}]},
 ])assert.throws(()=>resolvePresentationHitMarkers([100],currentInvalidRecord));
 assert.deepEqual(formatPresentationHitResult({outcome:'miss',damage:0}),[{kind:'label',value:'battle.resultMiss'}]);
 assert.deepEqual(formatPresentationHitResult({outcome:'immune',damage:0}),[{kind:'label',value:'battle.resultImmune'}]);
});

const {outputFiles: currentLayoutFiles}=await build({entryPoints:['@slime/engine/battle/actionLayout'],bundle:true,write:false,platform:'node',format:'esm'});
const {calculatePresentationActorLayout,shouldMirrorPresentationActor}=await import(`data:text/javascript;base64,${Buffer.from(currentLayoutFiles[0].text).toString('base64')}`);
test('소형부터 대형까지 몸체 경계와 진영을 보존하고 좁은 화면에도 배치한다',()=>{
 for(const currentViewportWidth of [240,800,1600])for(const currentSizeRatio of [.5,1,1.5,2]){
  for(const currentActorSides of [['ally','enemy'],['enemy','ally'],['ally','ally'],['enemy','enemy']]){
   const currentActorBounds=currentActorSides.map((currentActorSide,currentActorIndex)=>({side:currentActorSide,minimumOffsetX:-30*(currentActorIndex?currentSizeRatio:1),maximumOffsetX:100*(currentActorIndex?currentSizeRatio:1)}));
   const currentLayoutResult=calculatePresentationActorLayout(currentViewportWidth,currentActorBounds,20);
   currentActorBounds.forEach((currentActorBound,currentActorIndex)=>{
    const currentLeftEdge=currentLayoutResult.positions[currentActorIndex]+currentActorBound.minimumOffsetX*currentLayoutResult.scale;
    const currentRightEdge=currentLayoutResult.positions[currentActorIndex]+currentActorBound.maximumOffsetX*currentLayoutResult.scale;
    if(currentActorSides[0]===currentActorSides[1]){
     assert.ok(currentLeftEdge>=0&&currentRightEdge<=currentViewportWidth);
     assert.ok(currentActorBound.side==='ally'?currentRightEdge<=currentViewportWidth/2+1e-8:currentLeftEdge>=currentViewportWidth/2-1e-8);
    }
   });
   if(currentActorSides[0]!==currentActorSides[1]){
    const currentAllyIndex=currentActorSides.indexOf('ally'),currentEnemyIndex=currentActorSides.indexOf('enemy');
    const currentAllyLeft=currentLayoutResult.positions[currentAllyIndex]+currentActorBounds[currentAllyIndex].minimumOffsetX*currentLayoutResult.scale;
    const currentAllyRight=currentLayoutResult.positions[currentAllyIndex]+currentActorBounds[currentAllyIndex].maximumOffsetX*currentLayoutResult.scale;
    const currentEnemyLeft=currentLayoutResult.positions[currentEnemyIndex]+currentActorBounds[currentEnemyIndex].minimumOffsetX*currentLayoutResult.scale;
    const currentEnemyRight=currentLayoutResult.positions[currentEnemyIndex]+currentActorBounds[currentEnemyIndex].maximumOffsetX*currentLayoutResult.scale;
    assert.ok(Math.abs(currentEnemyLeft-currentAllyRight-20)<1e-8);
    assert.ok(Math.abs(currentEnemyLeft+currentAllyRight-currentViewportWidth)<1e-8);
    assert.equal(currentLayoutResult.scale,1);
   }
  }
 }
 const currentSingleActor=calculatePresentationActorLayout(800,[{side:'ally',minimumOffsetX:-10,maximumOffsetX:80}],20);
 assert.equal(currentSingleActor.positions.length,1);
});

const {outputFiles: currentDefinitionFiles}=await build({entryPoints:['src/game/battle/definitionSchema.ts'],bundle:true,write:false,platform:'browser',format:'esm'});
const {parseBattlePresentationDefinition}=await import(`data:text/javascript;base64,${Buffer.from(currentDefinitionFiles[0].text).toString('base64')}`);
const {readFile:readDefinitionFile}=await import('node:fs/promises');
const currentDefinitionSource=await readDefinitionFile('src/game/battle/actionDefinitions.yaml','utf8');
test('연출 정의의 미구현 모션·효과 정책은 명시하고 잘못된 게시 데이터를 거절한다',()=>{
 const currentDefinitionRecord=parseBattlePresentationDefinition(currentDefinitionSource);
 assert.equal(currentDefinitionRecord.attackClipPolicy,'player-monster-attack-or-idle');
 assert.equal(currentDefinitionRecord.projectilePolicy,'instant-effect');
 for(const currentInvalidSource of [
  currentDefinitionSource+'unexpected: true\n',
  currentDefinitionSource+'schemaVersion: 1\n',
  currentDefinitionSource.replace('schemaVersion: 1','schemaVersion: 2'),
  currentDefinitionSource.replace('recoveryDurationMs: 280','recoveryDurationMs: -1'),
  currentDefinitionSource.replace('maximumDurationMs: 5000','maximumDurationMs: 6000'),
  currentDefinitionSource.replace('projectilePolicy: instant-effect','projectilePolicy: invented-projectile'),
 ])assert.throws(()=>parseBattlePresentationDefinition(currentInvalidSource));
});

test('연속 타격 반동은 현재 위치에서 이어지고 동시 반응은 사망·명중 우선이다',()=>{
 const currentPriorOffset=calculatePresentationReactionOffset(100,0,.06,35,280);
 assert.ok(currentPriorOffset>0&&currentPriorOffset<.06);
 assert.equal(calculatePresentationReactionOffset(0,currentPriorOffset,.06,35,280),currentPriorOffset);
 assert.equal(calculatePresentationReactionOffset(35,currentPriorOffset,.06,35,280),.06);
 assert.equal(calculatePresentationReactionOffset(280,currentPriorOffset,.06,35,280),0);
 assert.equal(selectPresentationReactionResult([{outcome:'miss'},{outcome:'hit'},{outcome:'guarded'}]).outcome,'hit');
 assert.equal(selectPresentationReactionResult([{outcome:'hit'},{outcome:'guarded',targetHealthDepleted:true}]).targetHealthDepleted,true);
});

test('좌측은 오른쪽·우측은 왼쪽을 보되 원본 방향이 같으면 반전하지 않는다',()=>{
 assert.equal(shouldMirrorPresentationActor('down_right',true),false);
 assert.equal(shouldMirrorPresentationActor('down_left',true),true);
 assert.equal(shouldMirrorPresentationActor('down_right',false),true);
 assert.equal(shouldMirrorPresentationActor('down_left',false),false);
});

test('지연된 마지막 타격의 효과와 반동이 끝나면 액션을 종료한다',()=>{
 assert.equal(hasPresentationPlaybackCompleted(3000,1800,0,280,260,0),false);
 assert.equal(hasPresentationPlaybackCompleted(3260,1800,260,280,260,0),false);
 assert.equal(hasPresentationPlaybackCompleted(3280,1800,280,280,260,0),true);
 assert.equal(hasPresentationPlaybackCompleted(3280,1800,280,280,800,0),false);
 assert.equal(hasPresentationPlaybackCompleted(3800,1800,800,280,800,0),true);
 assert.equal(hasPresentationPlaybackCompleted(1000,1800,800,280,800,0),false);
 assert.equal(hasPresentationPlaybackCompleted(3800,1800,800,280,260,1200),false);
 assert.equal(hasPresentationPlaybackCompleted(4200,1800,1200,280,260,1200),true);
});

test('누적 로그 끝에 같은 서버 실행 ID가 다시 추가되어도 한 번만 재생한다',()=>{
 const currentTimeline=new BattleActionTimeline();
 const currentBaseBattle={id:'battle',units:[{id:'hero',hp:10},{id:'enemy',hp:10}],log:[]};
 const currentActionResult={action:'ATTACK',unitId:'hero',targetId:'enemy',damage:2,executionId:'action-1'};
 currentTimeline.synchronizeActionResults(currentBaseBattle,'session',true);
 currentTimeline.synchronizeActionResults({...currentBaseBattle,log:[currentActionResult]},'session',true);
 currentTimeline.synchronizeActionResults({...currentBaseBattle,log:[currentActionResult,{...currentActionResult}]},'session',true);
 assert.equal(currentTimeline.pendingActionEntries.length,1);
 currentTimeline.clearActionTimeline();
 currentTimeline.synchronizeActionResults({...currentBaseBattle,log:[currentActionResult]},'session-2',true);
 currentTimeline.synchronizeActionResults({...currentBaseBattle,log:[currentActionResult,{...currentActionResult}]},'session-2',true);
 assert.equal(currentTimeline.pendingActionEntries.length,0);
});

test('결과 숫자는 400ms 정지한 뒤 상승하며 사라진다',()=>{
 assert.deepEqual(samplePresentationResultTransition(0),{alpha:0,riseProgress:0});
 assert.equal(samplePresentationResultTransition(84).alpha,1);
 assert.equal(samplePresentationResultTransition(385).alpha,1);
 assert.deepEqual(samplePresentationResultTransition(700),{alpha:0,riseProgress:1});
 assert.ok(samplePresentationResultTransition(600).alpha>0&&samplePresentationResultTransition(600).alpha<1);
 assert.deepEqual(samplePresentationResultTransition(80),{alpha:1,riseProgress:0});
 assert.deepEqual(samplePresentationResultTransition(480),{alpha:1,riseProgress:0});
});

test('몬스터 전투 동작은 등록한 순서와 시간을 보존하고 슬라임 피격은 8프레임 뒤 끝난다',async()=>{
  const {createRequire}=await import('node:module');
  const currentAttackBundle=await build({entryPoints:['src/game/animation/monsterAttack.ts'],bundle:true,write:false,platform:'node',format:'cjs',loader:{'.yaml':'text'},define:{'import.meta.url':'"file:///tmp/monster-attack-test.js"'}});
  const currentAttackModule={exports:{}};
  new Function('module','exports','require',currentAttackBundle.outputFiles[0].text)(currentAttackModule,currentAttackModule.exports,createRequire(import.meta.url));
  const currentAttackAssets=currentAttackModule.exports.MONSTER_ATTACK_ASSETS;
  const currentReadyAssets=currentAttackModule.exports.MONSTER_READY_ASSETS;
  const currentHurtAssets=currentAttackModule.exports.MONSTER_HURT_ASSETS;
  const {parse}=await import('yaml');
  const registeredSpriteFiles=parse(await readFile('sprite-assets.lock.yaml','utf8')).files;
  for(const [selectedActionName,selectedActionAssets] of Object.entries({ready:currentReadyAssets,hurt:currentHurtAssets,attack:currentAttackAssets})){
    const registeredActionPaths=registeredSpriteFiles.map(currentAssetRecord=>currentAssetRecord.source_path)
      .filter(currentAssetPath=>currentAssetPath.startsWith('assets/sprites/monsters/registered/')&&['-v','-main/'].some(version=>currentAssetPath.includes('/'+selectedActionName+version))&&currentAssetPath.endsWith('/sheet.animation.json'));
    assert.deepEqual(Object.keys(selectedActionAssets).sort(),registeredActionPaths.map(currentAssetPath=>currentAssetPath.split('/')[4]).sort());
    for(const registeredActionPath of registeredActionPaths){
      const originalAnimationData=lockedAnimation(registeredActionPath);
      assert.deepEqual(selectedActionAssets[registeredActionPath.split('/')[4]].animation.data.clips,originalAnimationData.clips);
    }
  }
  for(const currentMonsterId of new Set([...Object.keys(currentReadyAssets),...Object.keys(currentHurtAssets)])){
    for(const [action,assets,loop] of [['ready',currentReadyAssets,true],['hurt',currentHurtAssets,false]]){
      if(!assets[currentMonsterId])continue;
      const animation=assets[currentMonsterId].animation;
      const clip=animation.data.clips[0];
      assert.equal(clip.action,action,currentMonsterId);
      assert.equal(clip.loop,loop,currentMonsterId);
      assert.ok(clip.frames.length>0,currentMonsterId);
      for(const frame of animation.data.frames)assert.ok(Number.isFinite(frame.anchor.x)&&Number.isFinite(frame.anchor.y),currentMonsterId);
    }
    assert.equal(currentAttackModule.exports.getMonsterHurtDuration(currentMonsterId)>0,!!currentHurtAssets[currentMonsterId],currentMonsterId);
  }
  assert.equal(currentAttackModule.exports.getMonsterHurtDuration('ash-fox-combat'),currentAttackModule.exports.getMonsterHurtDuration('ash-fox'));
  const scaleBundle=await build({entryPoints:['src/game/battle/battleSpriteScale.ts'],bundle:true,write:false,platform:'node',format:'cjs'});
  const scaleModule={exports:{}};
  new Function('module','exports',scaleBundle.outputFiles[0].text)(scaleModule,scaleModule.exports);
  const scale=scaleModule.exports.battleSpriteScale;
  assert.ok(Math.abs(scale('giant','hurt','v1')*415*(380/456)/(380/385)-349)<1e-9);
  assert.ok(Math.abs(scale('giant','hurt','v1.edit-2026-12-14_15-00-00-abcdef12')*415*(380/456)/(380/385)-349)<1e-9);
  assert.equal(scale('giant','hurt','v2'),1);
  assert.equal(scale('giant','attack','v3'),1);
  assert.ok(currentAttackAssets.slime);
  for(const [currentMonsterId,currentAttackAsset] of Object.entries(currentAttackAssets)){
    const attackAnimationRecord=currentAttackAsset.animation.data;
    const [attackClipRecord]=attackAnimationRecord.clips;
    const attackFrameIdentifiers=attackClipRecord.frames.map(frame=>frame.frameId);
    assert.ok(attackFrameIdentifiers.length>0,currentMonsterId);
    if(currentMonsterId==='slime'){
      assert.deepEqual(attackFrameIdentifiers,attackAnimationRecord.frames.map(frame=>frame.frameId));
      assert.deepEqual(attackClipRecord.frames.map(frame=>frame.durationMs),[167,166,167,167,166,167,167,166]);
    }
    assert.equal(attackClipRecord.loop,false);
  }
  const currentHurtAnimation=currentAttackModule.exports.MONSTER_HURT_ASSETS.slime.animation;
  const currentHurtClip=currentHurtAnimation.data.clips[0];
  assert.equal(currentHurtClip.action,'hurt');
  assert.equal(currentHurtClip.loop,false);
  assert.equal(currentHurtClip.frames.length,8);
  assert.equal(currentAttackModule.exports.getMonsterHurtDuration('slime'),1333);
  for(const currentOutcome of ['miss','immune','healing'])assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('slime',currentOutcome,0),false);
  for(const currentOutcome of ['hit','guarded',undefined])assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('slime',currentOutcome,0),true);
  assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('slime','hit',1333),false);
  const currentRabbitHurt=currentAttackModule.exports.MONSTER_HURT_ASSETS['field-rabbit'].animation.data;
  assert.equal(currentRabbitHurt.clips[0].action,'hurt');
  assert.equal(currentRabbitHurt.clips[0].loop,false);
  assert.equal(currentRabbitHurt.clips[0].frames.length,8);
  assert.equal(currentAttackModule.exports.getMonsterHurtDuration('field-rabbit'),1333);
  assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('field-rabbit','hit',0),true);
  assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('field-rabbit','miss',0),false);
  assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('field-rabbit','hit',1333),false);
  assert.equal(currentAttackModule.exports.shouldPlayMonsterHurt('unknown','hit',0),false);
});

test('사람형의 근접 참격과 몬스터 공격을 구분하고 지원 및 회복 동작에는 공격을 생략한다',async()=>{
 const bundle=await build({entryPoints:['src/game/battle/unitAppearance.ts'],bundle:true,write:false,platform:'node',format:'esm'});
 const {battleAttackMotion,spectatorActorKind,spectatorTurnIndex}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const view={units:[{name:'same'},{name:'same'}],currentActor:'same'};
 assert.equal(spectatorTurnIndex({...view,currentActorIndex:0}),0);
 assert.equal(spectatorTurnIndex({...view,currentActorIndex:1}),1);
 assert.equal(spectatorTurnIndex(view),null);
 assert.equal(spectatorTurnIndex({...view,units:view.units.slice(0,1)}),0);
 assert.equal(spectatorActorKind({side:'enemy',appearance:'human'}),'human');
 assert.equal(spectatorActorKind({side:'ally',monsterTypeId:'wolf',appearance:'beast'}),'wolf');
 assert.equal(spectatorActorKind({side:'enemy'}),'slime');
 assert.equal(spectatorActorKind({side:'enemy',monsterTypeId:'',storyCompanion:'다미'}),'human');
 assert.equal(spectatorActorKind({side:'ally'}),'human');
 assert.equal(battleAttackMotion('human',{action:'ATTACK'}),'slash');
 assert.equal(battleAttackMotion('human',{action:'SKILL',actionId:'spear_thrust',presentationMotion:'melee'}),'thrust');
 assert.equal(battleAttackMotion('human',{action:'SKILL',actionId:'longsword_push_kick',presentationMotion:'melee'}),'push-kick');
 assert.equal(battleAttackMotion('human',{action:'SKILL',presentationMotion:'push-kick'}),'push-kick');
 assert.equal(battleAttackMotion('human',{action:'SKILL',actionId:'longsword_push_kick',presentationMotion:'support'}),'none');
 assert.equal(battleAttackMotion('human',{action:'ATTACK',presentationMotion:'ranged'}),'none');
 assert.equal(battleAttackMotion('beast',{action:'ATTACK'}),'monster');
 for(const kind of ['human','beast']){
  assert.equal(battleAttackMotion(kind,{action:'SKILL',presentationMotion:'support'}),'none');
  assert.equal(battleAttackMotion(kind,{action:'SKILL',healing:5}),'none');
 }
});

test('전투 불능 표시는 일반 피해가 사라진 뒤에도 유지하다가 종료한다',()=>{
 assert.equal(samplePresentationResultTransition(700).alpha,0);
 assert.equal(samplePresentationResultTransition(700,600).alpha,1);
 assert.equal(samplePresentationResultTransition(1300,600).alpha,0);
});

test('연속 공격의 아군 HP는 각 행동의 서버 확정값을 연결하고 초과 피해는 막대에서 제외한다',()=>{
 const currentActionTimeline=new BattleActionTimeline();
 const currentBattleState={id:'battle',units:[{id:'enemy',side:'enemy'},{id:'ally',side:'ally',hp:10,maxHp:10}],log:[]};
 currentActionTimeline.synchronizeActionResults(currentBattleState,'session',true);
 const firstHitRecord={action:'ATTACK',unitId:'enemy',targetId:'ally',damage:4,targetHp:6};
 currentActionTimeline.synchronizeActionResults({...currentBattleState,log:[firstHitRecord,{...firstHitRecord,damage:13,targetHp:0}]},'session',true);
 const [firstHitEntry,lastHitEntry]=currentActionTimeline.pendingActionEntries;
 const currentHitMarkers=[{result:{damage:4}},{result:{damage:4,visualOnly:true}}];
 assert.deepEqual(resolveHitHealthChange(firstHitEntry,currentHitMarkers,0),{previousHitPoints:10,hp:6,maxHp:10});
 assert.deepEqual(resolveHitHealthChange(lastHitEntry,[{result:{damage:13}}],0),{previousHitPoints:6,hp:0,maxHp:10});
 assert.equal(resolveHitHealthChange(firstHitEntry,currentHitMarkers,1),undefined);
 assert.equal(resolveHitHealthChange(firstHitEntry,[{result:{damage:2}},{result:{damage:2}}],0),undefined);
 assert.equal(resolveHitHealthChange({...firstHitEntry,targetSnapshot:{...firstHitEntry.targetSnapshot,side:'enemy'}},currentHitMarkers,0),undefined);
 assert.equal(resolveHitHealthChange({...firstHitEntry,resultRecord:{damage:4}},currentHitMarkers,0),undefined);
});

test('전투와 관전에서 밀치기·강베기·견제 베기의 시트와 타격 시점을 구분한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/battle/actionSheets.ts'],loader:{'.yaml':'text'},
    bundle:true,platform:'browser',format:'esm',write:false,define:{'import.meta.url':JSON.stringify(import.meta.url)}});
  const {planActionSheets}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const plan=result=>planActionSheets('human',undefined,undefined,{...result,targetId:'t',damage:5});
  for(const result of [{action:'SKILL',actionId:'longsword_push_kick',presentationMotion:'melee'},
                       {action:'SKILL',presentationMotion:'push-kick'}]){
    const playback=plan(result);
    assert.equal(playback.attack.key,'player-push-kick-main');
    assert.equal(playback.clipDuration,1333);
    assert.deepEqual(playback.hitTimes,[playback.attackStart+667]);
  }
  const heavy=plan({action:'SKILL',presentationMotion:'heavy-slash'});
  assert.equal(heavy.attack.key,'player-heavy-slash-main');
  assert.equal(heavy.clipDuration,1333);
  assert.deepEqual(heavy.hitTimes,[heavy.attackStart+833]);
  const rising=plan({action:'SKILL',presentationMotion:'rising-slash'});
  assert.equal(plan({action:'SKILL',actionId:'longsword_harassing_cut',presentationMotion:'melee'}).attack.key,rising.attack.key);
  assert.equal(plan({action:'SKILL',actionId:'longsword_sweep',presentationMotion:'melee'}).attack,undefined);
  assert.equal(rising.attack.key,'player-rising-slash-main');
  assert.equal(rising.clipDuration,1333);
  assert.deepEqual(rising.hitTimes,[rising.attackStart+833]);
  for(const result of [{action:'SKILL',actionId:'longsword_gap_thrust',presentationMotion:'melee'},{action:'SKILL',presentationMotion:'thrust'}]){
    const thrust=plan(result);
    assert.equal(thrust.attack.key,'player-thrust-main');
    assert.equal(thrust.clipDuration,1333);
    assert.deepEqual(thrust.hitTimes,[thrust.attackStart+500]);
  }
  const parry=plan({action:'SKILL',actionId:'longsword_parry',presentationMotion:'melee'});
  assert.equal(parry.attack.key,'player-parry-main');
  assert.equal(plan({action:'SKILL',actionId:'longsword_return_wind',presentationMotion:'melee'}).attack.key,parry.attack.key);
  assert.equal(plan({action:'SKILL',actionId:'longsword_wind_path',presentationMotion:'melee'}).attack.key,
    plan({action:'SKILL',actionId:'longsword_cut',presentationMotion:'melee'}).attack.key);
  assert.equal(parry.clipDuration,1667);
  assert.deepEqual(parry.hitTimes,[parry.attackStart+1000]);
  assert.equal(plan({action:'SKILL',actionId:'longsword_parry',presentationMotion:'support'}).attack,undefined);
  for(const result of [{action:'SKILL',actionId:'longsword_strong_strike',presentationMotion:'melee'},{action:'SKILL',presentationMotion:'strong-strike'}]){
    const strike=plan(result);
    assert.equal(strike.attack.key,'player-strong-strike-main');
    assert.equal(strike.clipDuration,1333);
    assert.deepEqual(strike.hitTimes,[strike.attackStart+667]);
  }
  for(const result of [{action:'ATTACK'}, {action:'SKILL',actionId:'longsword_cut',presentationMotion:'melee'},
                       {action:'SKILL',presentationMotion:'slash'}]){
    const slash=plan(result);
    assert.match(slash.attack.key,/longsword-slash/);
    assert.equal(slash.clipDuration,1333);
    assert.deepEqual(slash.hitTimes,[slash.attackStart+833]);
  }
});

test('전투와 관전에서 가람과 초보 길드원의 피격 시트를 구분하고 실제 피격 시간만 반영한다',async()=>{
  const {outputFiles}=await build({stdin:{contents:`
    export {battleActionSheets,planActionSheets} from './src/game/battle/actionSheets';
    export {battleCompanionId} from './src/game/battle/unitAppearance';
    export {companionPresentationSheets,companionBattleSheets} from './src/game/animation/companionBattle';
  `,resolveDir:process.cwd()},loader:{".yaml":"text"},bundle:true,write:false,format:'esm',define:{'import.meta.url':JSON.stringify(import.meta.url)}});
  const {battleActionSheets,planActionSheets,battleCompanionId,companionPresentationSheets,companionBattleSheets}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const actor=battleCompanionId({npcRole:'guildNovice'});
  assert.equal(actor,'guild-novice');
  assert.equal(battleCompanionId({name:'초보 길드원'}),undefined);
  assert.equal(battleCompanionId({storyCompanion:'doyun'}),'doyun');
  const field=companionBattleSheets(actor),battle=companionPresentationSheets(actor);
  assert.equal(battle.idle,field.ready);
  assert.notEqual(battle.idle,field.idle);
  assert.equal(battle.idle.clipId,'ready.down_right');
  assert.equal(battle.idle.clip.frames.length,12);
  const hurt=battleActionSheets('human',battle).hurt;
  assert.equal(hurt.clipId,'hurt.down_right');
  assert.equal(hurt.clip.loop,false);
  assert.equal(hurt.clip.frames.length,6);
  const result={action:'ATTACK',targetId:'t',damage:5};
  const plan=target=>planActionSheets('human',undefined,'human',result,undefined,'human',target);
  assert.equal(plan(battle).hurtDuration,833);
  const playerHurtSheet=battleActionSheets('human',undefined).hurt;
  assert.equal(playerHurtSheet.key,'player-hurt-main');
  assert.equal(playerHurtSheet.clip.frames.length,8);
  assert.equal(playerHurtSheet.clip.loop,false);
  assert.equal(plan(undefined).hurtDuration,1000);
  assert.equal(plan({...battle,hurt:undefined}).hurtDuration,0);
  assert.equal(planActionSheets('human',undefined,'human',result,()=>false).hurtDuration,0);
  for(const currentHitOutcome of ['miss','immune','healing']){
    const currentActionResult={action:'ATTACK',presentationHits:[{outcome:currentHitOutcome}]};
    const currentPlaybackPlan=planActionSheets('human',undefined,'human',currentActionResult);
    assert.equal(currentPlaybackPlan.hurtDuration,0,currentHitOutcome);
    assert.equal(currentPlaybackPlan.totalDuration,planActionSheets('human',undefined,undefined,currentActionResult).totalDuration);
  }
  assert.equal(planActionSheets('human',undefined,'human',{action:'SKILL',healing:5}).hurtDuration,0);
  assert.equal(planActionSheets('human',undefined,'human',{action:'SKILL',presentationMotion:'support'}).hurtDuration,0);
  assert.equal(planActionSheets('human',undefined,'human',{action:'ATTACK',presentationHits:[{outcome:'guarded'}]}).hurtDuration,1000);
});

test('정산 타격은 이전 전투를 변경하지 않고 한 번만 재생하고 재접속하면 건너뛴다',()=>{
  const before={id:'sample',units:[{id:'hero',hp:9,side:'ally'},{id:'slime',hp:1,side:'enemy'}],log:[]};
  const action={executionId:'sample:9',turnId:4,unitId:'hero',targetId:'slime',action:'ATTACK',damage:3,
    presentationVersion:1,presentationHits:[{id:'sample:9:0',targetId:'slime',outcome:'hit',damage:3,targetHealthDepleted:true}]};
  const after=withFinalAction(before,action);
  assert.equal(before.units[1].hp,1);
  assert.equal(after.units[1].hp,0);
  assert.equal(after.units[1].healthDepleted,true);
  assert.equal(withFinalAction(before,{...action,targetId:'absent'}),before);
  const duplicate=withFinalAction(after,{...action,at:123});
  assert.equal(duplicate.log.length,1);
  const timeline=new BattleActionTimeline();
  for(const state of [before,after,duplicate])timeline.synchronizeActionResults(state,'session',true);
  assert.equal(timeline.pendingActionEntries.length,1);
  assert.equal(timeline.pendingActionEntries[0].targetSnapshot.hp,1);
  assert.equal(resolvePresentationHitMarkers([100,120],action)[0].result.targetHealthDepleted,true);
  timeline.synchronizeActionResults(after,'reconnect',true);
  assert.equal(timeline.pendingActionEntries.length,0);
});

test('라온의 전투판 고리는 앞뒤 타격 카드의 순서와 개수를 바꾸지 않는다',()=>{
  const timeline = new BattleActionTimeline();
  const base = {id:'escort',units:[{id:'hero',hp:10},{id:'enemy',hp:10},{id:'support',storyCompanion:'raon',hp:2}],log:[]};
  const attack = {action:'ATTACK',unitId:'hero',targetId:'enemy',damage:1};
  const rally = {action:'SKILL',unitId:'support',targetId:'hero',escortEffect:'rally_guard'};
  timeline.synchronizeActionResults(base,'session',true);
  timeline.synchronizeActionResults({...base,log:[attack,rally,attack]},'session',true);
  assert.deepEqual(timeline.pendingActionEntries.map(entry=>entry.executionIdentifier),
    ['session:escort:0','session:escort:2']);
});
