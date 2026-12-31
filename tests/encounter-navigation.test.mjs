import {readFileSync} from 'node:fs';
import {parsePack} from '../src/i18n/catalog.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({stdin:{contents:"export * from './src/ui/encounterNavigation'; export * from './src/client/notice'; export * from './src/game/terrain/movementTransition';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {approachMonster,noticeText,createFieldMovementSchedule}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
function setup() {
 const state={me:{id:'hero',mode:'FIELD',position:{column:0,row:1}},map:{columns:6,rows:4,blocked:[]},location:{id:'meadow'},generation:1,epoch:1,monsters:[{id:'slime',state:'AVAILABLE',position:{column:4,row:1}}]};
 const events=[];
 const controls={state:()=>state,stopped:()=>false,move:async p=>{events.push(['move',p]);state.me.position=p;},reserve:async id=>events.push(['reserve',id]),progress:()=>{},pause:async()=>{}};
 return {state,events,controls};
}
test('접근 중 FP가 소진되면 다음 칸과 조우를 요청하지 않는다',async()=>{
 const {state,events,controls}=setup();state.me.fp=1;
 const move=controls.move;controls.move=async p=>{await move(p);state.me.fp-=1;};
 await assert.rejects(approachMonster('slime',controls),{name:'LocalizedError',key:'field.insufficientFp'});
 assert.deepEqual(events.map(e=>e[0]),['move']);
});
test('음수 FP는 조우를 막지만 0 FP에서 인접 조우는 가능하다',async()=>{
 const {state,events,controls}=setup();state.me.position={column:3,row:1};state.me.fp=-1;
 await assert.rejects(approachMonster('slime',controls),{name:'LocalizedError',key:'field.approachFpDebt'});
 assert.deepEqual(events,[]);
 state.me.fp=0;await approachMonster('slime',controls);
 assert.deepEqual(events,[['reserve','slime']]);
});
test('원거리 몬스터 인접 위치에 도착한 후 한 번만 조우 요청',async()=>{
 const {state,events,controls}=setup();
 const calculateMovementDelay=createFieldMovementSchedule();
 let confirmedMovementTime=0;
 controls.pause=async(_completedStepCount,hasNextStep)=>{
   confirmedMovementTime+=calculateMovementDelay(confirmedMovementTime,hasNextStep);
 };
 await approachMonster('slime',controls);
 assert.ok(Math.abs(confirmedMovementTime-2090)<1e-7);
 assert.deepEqual(state.me.position,{column:3,row:1});
 assert.deepEqual(events.map(e=>e[0]),['move','move','move','reserve']);
});
test('추적 대상이 가까워지면 총거리를 줄이고 이전 경로의 남은 칸은 걷지 않는다',async()=>{
 const {state,events,controls}=setup();
 const totals=[];
 controls.progress=(completed,total)=>totals.push([completed,total]);
 controls.pause=async()=>{state.monsters[0].position={column:3,row:1};};
 await approachMonster('slime',controls);
 assert.deepEqual(totals[0],[0,3]);
 assert.deepEqual(totals.at(-1),[2,2]);
 assert.deepEqual(events.map(event=>event[0]),['move','move','reserve']);
 assert.deepEqual(events.at(-1),['reserve','slime']);
});
test('이동 중인 대상은 최신 위치로 접근 경로 갱신',async()=>{
 const {state,events,controls}=setup();controls.pause=async()=>{state.monsters[0].position={column:4,row:2};};
 await approachMonster('slime',controls);
 assert.equal(Math.abs(state.me.position.column-4)+Math.abs(state.me.position.row-2),1);
 assert.equal(events.at(-1)[0],'reserve');
});
test('중지·맵 변경·예약된 대상은 자동 조우하지 않음',async()=>{
 for(const reason of ['stop','map','RESERVED','ENGAGED','COOLDOWN']) {
  const {state,events,controls}=setup();let stop=false;controls.stopped=()=>stop;
  controls.pause=async()=>{if(reason==='stop')stop=true;else if(reason==='map')state.location.id='grove';else state.monsters[0].state=reason;};
  if(reason==='RESERVED'||reason==='ENGAGED')await assert.rejects(approachMonster('slime',controls),{name:'LocalizedError',key:'field.approachTargetBusy'});
  else if(reason==='COOLDOWN')await assert.rejects(approachMonster('slime',controls),{name:'LocalizedError',key:'field.approachTargetLost'});
  else await approachMonster('slime',controls);
  assert.equal(events.length,1);assert.equal(events[0][0],'move');
 }
});

test('같은 맵으로 복귀해도 이전 공간·플레이어의 접근 지시를 재개하지 않는다',async()=>{
 for(const changed of ['epoch','player','generation','interruption']) {
  const {state,events,controls}=setup();
  controls.pause=async()=>{
   if(changed==='epoch')state.epoch++;
   if(changed==='player')state.me.id='another-hero';
   if(changed==='generation')state.generation++;
   if(changed==='interruption')state.me.lastFieldInterruption={battleId:'new-aggro'};
  };
  await approachMonster('slime',controls);
  assert.deepEqual(events.map(e=>e[0]),['move'],changed);
 }
});

test('같은 공간의 정상 스냅샷 갱신은 접근을 중단하지 않는다',async()=>{
 const {state,events,controls}=setup();
 state.me.lastFieldInterruption={battleId:'past-battle'};
 controls.pause=async()=>{state.cursor=(state.cursor??0)+1;state.me.version=(state.me.version??0)+1;};
 await approachMonster('slime',controls);
 assert.deepEqual(events.map(e=>e[0]),['move','move','move','reserve']);
});

 test('저장된 접근 오류를 재실행 없이 언어팩으로 다시 표시한다',async()=>{
 const {state,events,controls}=setup();state.me.fp=-1;
 let error;try{await approachMonster('slime',controls);}catch(captured){error=captured;}
 const ko=parsePack(readFileSync('src/i18n/locales/ko/field.yaml','utf8'),'ko.field');
 const en=parsePack(readFileSync('src/i18n/locales/en/field.yaml','utf8'),'en.field');
 assert.equal(noticeText(error,'ko',key=>ko[key.slice(6)]),ko.approachFpDebt);
 assert.equal(noticeText(error,'en',key=>en[key.slice(6)]),en.approachFpDebt);
 assert.notEqual(ko.approachFpDebt,en.approachFpDebt);
 assert.deepEqual(events,[]);
});

test('HP 0이면 접근 이동과 인접 조우를 모두 중단하고 HP 1에서 재개한다', async () => {
 const {state: currentFieldState, events: recordedFieldEvents, controls: encounterActionControls} = setup();
 currentFieldState.me.hp = 0;
 await assert.rejects(approachMonster('slime', encounterActionControls), {key:'field.healthDepleted'});
 assert.deepEqual(recordedFieldEvents, []);
 currentFieldState.me.position = {column:3,row:1};
 await assert.rejects(approachMonster('slime', encounterActionControls), {key:'field.healthDepleted'});
 assert.deepEqual(recordedFieldEvents, []);
 currentFieldState.me.hp = 1;
 await approachMonster('slime', encounterActionControls);
 assert.deepEqual(recordedFieldEvents, [['reserve','slime']]);
});

test('전투불능 회복 대기는 접근 이동만 막고 HP 양수의 인접 조우는 유지한다',async()=>{
 const {state,events,controls}=setup();
 state.me.hp=1;state.me.healthRecoveryPending=true;
 await assert.rejects(approachMonster('slime',controls),{name:'LocalizedError',key:'field.recoveryPending'});
 assert.deepEqual(events,[]);
 state.me.position={column:3,row:1};
 await approachMonster('slime',controls);
 assert.deepEqual(events,[['reserve','slime']]);
});

for(const interruptionStepCount of [1,2,3]) {
 test(`접근 ${interruptionStepCount}칸째 선공·중지·공간 변경 뒤 남은 이동과 조우 예약을 중단한다`,async()=>{
  for(const currentStopReason of ['aggro','stop','transition']) {
   const {state,events,controls}=setup();
   state.me.fp=6;
   const submitApprovedMove=controls.move;
   controls.move=async currentTargetPosition=>{
    await submitApprovedMove(currentTargetPosition);
    state.me.fp--;
   };
   controls.pause=async currentCompletedSteps=>{
    if(currentCompletedSteps!==interruptionStepCount)return;
    if(currentStopReason==='aggro')state.me.lastFieldInterruption={battleId:'new-battle'};
    if(currentStopReason==='stop')controls.stopped=()=>true;
    if(currentStopReason==='transition')state.epoch++;
   };
   await approachMonster('slime',controls);
   assert.deepEqual(events.map(currentEventEntry=>currentEventEntry[0]),Array(interruptionStepCount).fill('move'));
   assert.deepEqual(state.me.position,{column:interruptionStepCount,row:1});
   assert.equal(state.me.fp,6-interruptionStepCount);
  }
 });
}

test('접근 도중 다음 칸의 기본 FP가 부족하면 이동과 예약을 더 요청하지 않는다', async () => {
  const {state, events, controls} = setup();
  state.me.fp = 3;
  Object.assign(state.map, {
    terrainRows: Array(4).fill('gggggg'), terrainCodes: {g: 'grass'},
    movementCosts: {version: 1, rows: [{tileId: 'grass', fp: {baseCost: 2, extraCost: 0, extraChanceBasisPoints: 0}}]},
  });
  const submitFieldMovement = controls.move;
  controls.move = async nextCellPosition => {
    await submitFieldMovement(nextCellPosition);
    state.me.fp -= 2;
  };
  await assert.rejects(approachMonster('slime', controls), {name: 'LocalizedError', key: 'field.insufficientFp'});
  assert.deepEqual(events, [['move', {column: 1, row: 1}]]);
});

test('여러 칸을 연속 요청할 때 응답 지연을 빼고 긴 지연 뒤에는 최소 간격을 지킨다',()=>{
 const calculateMovementDelay=createFieldMovementSchedule();
 let confirmedMovementTime=0;
 for(let currentStepIndex=0;currentStepIndex<12;currentStepIndex++){
   const scheduledRequestTime=confirmedMovementTime+calculateMovementDelay(confirmedMovementTime,true);
   assert.ok(Math.abs(scheduledRequestTime-(currentStepIndex*1000/1.5+250))<1e-7);
   confirmedMovementTime=scheduledRequestTime+80;
 }
 assert.equal(calculateMovementDelay(12000,true),250);
});

test('몬스터가 멀어지면 이동 전에 남은 비용을 계산할 최신 경로를 전달한다',async()=>{
  const {state,controls}=setup();
  const previews=[];
  controls.progress=(completed,total,route)=>previews.push([completed,total,route.length,route[0]]);
  controls.pause=async()=>{state.monsters[0].position={column:5,row:1};};
  await approachMonster('slime',controls);
  assert.deepEqual(previews.slice(0,3),[
    [0,3,3,{column:1,row:1}],
    [1,3,2,{column:2,row:1}],
    [1,4,3,{column:2,row:1}],
  ]);
  assert.deepEqual(previews.at(-1),[4,4,0,undefined]);
});

test('추적 이동이 확정된 직후부터 대기 중인 칸만 남은 FP에 포함한다',async()=>{
  const {state,controls}=setup();
  let preview;
  controls.progress=(completed,total,route)=>{preview={completed,total,route};};
  controls.pause=async completed=>{
    assert.equal(preview.completed,completed);
    assert.equal(preview.route.length,preview.total-completed);
    assert.ok(preview.route.every(step=>step.column>state.me.position.column));
  };
  await approachMonster('slime',controls);
});

test('오픈월드 접근 중 휴식이나 회복 대기가 시작되면 마지막 인접 예약까지 중단한다',async()=>{
  for(const steps of [0,1,3]) for(const pending of [false,true]){
    const {state,events,controls}=setup();
    Object.assign(state.me,{openWorldOnly:true,hp:1});
    controls.sync=async()=>{
      if(events.length===steps) Object.assign(state.me,{fieldRest:{active:true},healthRecoveryPending:pending});
      return state;
    };
    await assert.rejects(approachMonster('slime',controls),{key:pending?'field.recoveryPending':'field.stopRestToEncounter'});
    assert.deepEqual(events.map(event=>event[0]),Array(steps).fill('move'));
    state.me.fieldRest.active=false;
    state.me.healthRecoveryPending=false;
    await approachMonster('slime',{...controls,sync:undefined});
    assert.deepEqual(events.at(-1),['reserve','slime']);
  }
});
