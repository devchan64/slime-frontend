import test from 'node:test';
import assert from 'node:assert/strict';
import {followShotCenter,storyActorDepth,duration,prepareDirection,confirmedDirection,observedStoryReturn} from '../src/game/storyDirector.mjs';

const enter={op:'appear',actor:'guide',anchor:'entry',id:'enter'};
const move={id:'move',op:'moveVisual',path:'route',actor:'guide',durationMs:1000};
const follow={id:'track',op:'camera',mode:'follow',focus:'guide',durationMs:800};
const sound={id:'cue',op:'sound',asset:'cue'};
const group={id:'cross',op:'parallel',children:[move,follow,sound]};
const stage={anchors:{entry:[1,2]},paths:{route:[[2,2],[2,3]]}};
const doc={stage,steps:[enter,group],cursor:'cross',view:group};
const history=[{step:'enter',event:'shown'}];
const field={check(){}};

test('parallel camera samples movement without accumulating offsets',()=>{
  const sample=prepareDirection(doc,history,field);
  assert.equal(duration(group),1000);
  assert.equal(sample(250).actors[0].progress,.5);
  assert.deepEqual(sample(750).camera.cell,[2,2]);
  assert.deepEqual(sample(250).camera.to,[2,2]);
  assert.deepEqual(sample(1000).actors[0].cell,[2,3]);
});
test('skip restores final positions without replaying sound',()=>{
  const sample=prepareDirection({...doc,view:{status:'COMPLETED'}},[...history,{step:'cross',event:'skip'}],field);
  assert.deepEqual(sample(0).camera.cell,[2,3]);
  assert.deepEqual(sample(0).sounds,[]);
});
test('completed children are restored once and missing routes block playback',()=>{
  const sample=prepareDirection({...doc,view:{children:[follow]}},[...history,{step:'cross',event:'child',value:'move'}],field);
  assert.deepEqual(sample(100).camera.cell,[2,3]);
  assert.throws(()=>prepareDirection({...doc,stage:{...stage,paths:{}}},history,field)(0),/경로/);
});

test('initial cast shares the field positions and respects explicit motion timing',()=>{
  const stage={cast:{guide:{anchor:'entry',direction:'left'}},anchors:{entry:[4,7]}};
  const step={id:'walk',op:'motion',actor:'guide',clip:'walk'};
  const sample=prepareDirection({steps:[step],cursor:step.id,view:step,stage},[],field);
  const [actor]=sample(350).actors;
  assert.deepEqual(actor.cell,[4,7]);
  assert.equal(actor.direction,'left');
  assert.equal(actor.frameMs,350);
  assert.throws(()=>prepareDirection({steps:[step],cursor:step.id,view:step,stage:{...stage,anchors:{}}},[],field),/entry/);
});

const before={sceneId:'story',beatIndex:2,objectiveAction:'MOVE_ACTOR:route',fieldStage:{
  mapId:'field',cast:{guide:{anchor:'entry',direction:'left'}},anchors:{entry:[1,2]}}};
const movement={actor:'guide',step:'route',origin:[1,2],cells:[[2,2],[2,3]]};
const after={...before,beatIndex:3,fieldStage:{...before.fieldStage,slot:3,movement,anchors:{entry:[2,3]}}};

test('only a live confirmed movement animates and duplicate snapshots preserve elapsed time',()=>{
  const active=confirmedDirection(before,after,100,null,field);
  assert.equal(confirmedDirection(null,after,200,null,field),null);
  assert.equal(confirmedDirection(after,after,300,active,field),active);
  assert.equal(confirmedDirection({...before,sceneId:'other'},after,400,null,field),null);
  assert.equal(confirmedDirection({...before,objectiveAction:'REGROUP'},after,400,null,field),null);
  assert.deepEqual(active.sample(420).actors[0].cell,[2,2]);
  assert.equal(active.sample(740),null);
  assert.equal(confirmedDirection(after,after,800,null,field),null);
});

test('approved parallel direction samples match editor movement, focus and sound',()=>{
  const target={...after,fieldStage:{...after.fieldStage,directions:[group]}};
  const active=confirmedDirection(before,target,100,null,field);
  const preview=prepareDirection({...doc,stage:{...stage,appearance:before.fieldStage.cast}},history,field);
  assert.equal(active.length,1000);
  for(const [ms,expected] of [[0,0],[200,.125],[400,.5],[600,.875],[800,1]]){
    assert.equal(active.sample(100+ms).camera.t,expected);
    assert.equal(preview(ms).camera.t,expected);
  }
  for(const ms of [0,270,500,810,999]){
    assert.deepEqual(active.sample(100+ms),{...preview(ms),offset:0});
  }
  assert.equal(active.sample(1100),null);
  const endpoint=active.sample(1200,true);
  assert.deepEqual(endpoint.camera,preview(1000).camera);
  assert.deepEqual(endpoint.sounds,[]);
  active.skip();
  assert.equal(active.sample(1200,true),null);
  assert.equal(confirmedDirection(after,target,2000,null,field),null);
});

test('return camera precedes appearance and facing, and a fresh snapshot does not re-enter',()=>{
  const previous={sceneId:'story',beatIndex:4};
  const next={sceneId:'story',beatIndex:5,fieldStage:{...before.fieldStage,slot:5,directions:[
    {op:'camera',focus:'entry',durationMs:600,zoom:.75},
    {op:'parallel',children:[enter]},
    {op:'face',actor:'guide',direction:'right'},
    {op:'motion',actor:'guide',clip:'walk'},
  ]}};
  const active=confirmedDirection(previous,next,0,null,field);
  assert.equal(active.sample(100).camera.zoom,.75);
  assert.deepEqual(active.sample(599).actors,[]);
  assert.equal(active.sample(600).actors[0].direction,'left');
  assert.equal(active.sample(1100).actors[0].direction,'right');
  assert.equal(active.sample(1850).actors[0].frameMs,250);
  assert.equal(active.sample(2100),null);
  assert.equal(confirmedDirection(null,next,5000,null,field),null);
});

test('a malformed receipt never substitutes a client route for the confirmed destination',()=>{
  const target={...after,fieldStage:{...after.fieldStage,anchors:{entry:[9,9]}}};
  assert.equal(confirmedDirection(before,target,0,null,field),null);
});

test('pausing freezes the field timeline and skip never replays a cue',()=>{
  const target={...after,fieldStage:{...after.fieldStage,directions:[group]}};
  const track=confirmedDirection(before,target,100,null,field);
  const first=track.sample(150);
  assert.deepEqual(track.sounds(first),['cue']);
  track.pause(150);
  assert.deepEqual(track.sample(5000),first);
  track.resume(5150);
  assert.deepEqual(track.sample(5150),first);
  assert.deepEqual(track.sounds(track.sample(5200)),[]);
  assert.equal(confirmedDirection(target,target,5200,track,field),track);
  track.skip();
  assert.equal(track.sample(5300),null);
  assert.deepEqual(track.sounds(first),[]);
});

test('only the observed story victory may start return direction',()=>{
  const me={id:'actor',storyPrologue:{sceneId:'story'}};
  const start={generation:2,battle:{id:'a'},me};
  const lastResult={result:'WIN',battleId:'a',storySceneId:'story'};
  const end={generation:2,me:{...me,mode:'FIELD',lastResult}};
  assert.equal(observedStoryReturn(start,end),me.storyPrologue);
  assert.equal(observedStoryReturn({...start,battle:{id:'a',storySceneId:'other'}},end),null);
  for(const patch of [{result:'LOSE'},{result:'SURRENDER'},{battleId:'b'},{storySceneId:'other'}])
    assert.equal(observedStoryReturn(start,{...end,me:{...end.me,lastResult:{...lastResult,...patch}}}),null);
  assert.equal(observedStoryReturn(start,{...end,generation:3}),null);
  assert.equal(observedStoryReturn(start,{...end,me:{...end.me,id:'other'}}),null);
  assert.equal(observedStoryReturn(null,end),null);
});

test('a newly appearing actor uses its authored facing',()=>{
  const sample=prepareDirection({...doc,field:{bindings:{cast:{guide:{direction:'right'}}}},cursor:'enter',view:enter},[],field);
  assert.equal(sample(0).actors[0].direction,'right');
});

test('이미지 대기 중에는 이동과 효과음이 진행되지 않고 스킵한 연출은 재개되지 않는다',()=>{
  const currentTargetState={...after,fieldStage:{...after.fieldStage,directions:[group]}};
  for(const shouldSkipPlayback of [false,true]){
    const currentFieldTrack=confirmedDirection(before,currentTargetState,100,null,field);
    currentFieldTrack.pause(100);
    const initialMotionFrame=currentFieldTrack.sample(100);
    assert.deepEqual(currentFieldTrack.sample(9000),initialMotionFrame);
    assert.deepEqual(currentFieldTrack.sounds(initialMotionFrame),[]);
    if(shouldSkipPlayback)currentFieldTrack.skip();
    currentFieldTrack.resume(9000);
    assert.deepEqual(currentFieldTrack.sample(9000),shouldSkipPlayback?null:initialMotionFrame);
    assert.deepEqual(currentFieldTrack.sounds(initialMotionFrame),shouldSkipPlayback?[]:['cue']);
  }
});

test('a leaving actor stays drawable until exit and is absent after skip or reload',()=>{
  const leave={op:'disappear',actor:'guide'};
  const target={...after,fieldStage:{mapId:'field',cast:{},anchors:{},directions:[{op:'wait',durationMs:300},leave]}};
  const track=confirmedDirection(before,target,0,null,field);
  assert.deepEqual(track.transientActors,[{name:'guide',direction:'left',cell:[1,2]}]);
  assert.deepEqual(track.sample(299).actors,track.transientActors);
  assert.deepEqual(track.sample(300).actors,[]);
  track.skip();
  assert.equal(track.sample(400),null);
  assert.equal(confirmedDirection(null,target,500,null,field),null);
  const visit={...target,fieldStage:{...target.fieldStage,anchors:stage.anchors,directions:[{...enter,direction:'left'},leave]}};
  const short=confirmedDirection({...before,fieldStage:{...target.fieldStage}},visit,0,null,field);
  assert.deepEqual(short.sample(100).actors,track.transientActors);
  assert.deepEqual(short.sample(500).actors,[]);
});

test('parallel speech stays on screen with motion and skips no required cue',()=>{
  const firstStage={mapId:'meadow',anchors:{entry:[1,2]},cast:{guide:{anchor:'entry',direction:'right'}}};
  const currentDirection={op:'parallel',children:[
    {id:'say',op:'say',actor:'guide',text:'건너세요.',skippable:false},
    {id:'music',op:'music',action:'play',asset:'meadow'},
    {id:'look',op:'emote',actor:'guide',expression:'놀람'}]};
  const track=confirmedDirection({sceneId:'road',beatIndex:0,fieldStage:firstStage},
    {sceneId:'road',beatIndex:1,fieldStage:{...firstStage,directions:[currentDirection]}},0,null,field);
  assert.equal(track.skippable,false);
  assert.equal(track.sample(1400).music,'meadow');
  assert.match(track.sample(1400).caption,/놀람.*건너세요/);
  assert.equal(track.sample(track.length),null);
});

test('moving to the second map ignores the first map motion history',()=>{
  const scene={...doc,stage:{...stage,anchors:{},localSteps:[],references:{}},field:{bindings:{stages:{}}}};
  const frame=prepareDirection(scene,history,field)(150);
  assert.deepEqual(frame.actors,[]);
  assert.deepEqual(frame.sounds,[]);
  assert.equal(frame.camera,null);
});

test('parallel portraits override speech for the same actor and expire with the illustration',()=>{
  const step={...group,children:[
    {id:'speech',op:'say',actor:'guide',text:'여기',portrait:'neutral'},
    {id:'face',op:'emote',actor:'guide',expression:'놀람',portrait:'surprised'},
    {id:'picture',op:'show',asset:'map',durationMs:500},
  ]};
  const scene={...doc,steps:[enter,step],view:step};
  assert.deepEqual(prepareDirection(scene,history,field)(0).pictures.map(p=>p.asset),['map','surprised']);
  assert.deepEqual(prepareDirection({...scene,view:{status:'COMPLETED'}},history,field)(0).pictures,[]);
});

test('도착 직후 화면 밖 화자의 초상과 카메라는 함께 멈추고 재접속 때 반복하지 않는다',()=>{
  const stage={mapId:'broken-quarry',anchors:{ridge:[18,14]},cast:{}};
  const cue={op:'parallel',children:[
    {id:'overlook',op:'camera',focus:'ridge',durationMs:600,zoom:.75},
    {id:'lookout',op:'say',actor:'라온',portrait:'raon-face-v1',text:'두 길을 모두 살펴봐.'},
  ]};
  const start={sceneId:'ridge',beatIndex:0,fieldStage:stage};
  const arrived={...start,beatIndex:1,fieldStage:{...stage,directions:[cue]}};
  const track=confirmedDirection(start,arrived,100,null,field);
  track.pause(400);
  const paused=track.sample(900);
  assert.deepEqual(paused.pictures,[{asset:'raon-face-v1',actor:'라온',alt:'라온'}]);
  assert.deepEqual(paused.camera.cell,[18,14]);
  assert.equal(paused.camera.t,.5);
  assert.deepEqual(paused.actors,[]);
  track.resume(1000);
  assert.equal(track.sample(1300).camera.t,1);
  assert.equal(track.sample(2700),null);
  assert.equal(confirmedDirection(null,arrived,2700,null,field),null);
  assert.equal(confirmedDirection(arrived,arrived,2800,null,field),null);
});

test('dialogue movement needs the matching visual path and a live dialogue transition',()=>{
  const dialogue={...before,objectiveAction:undefined};
  const target={...after,fieldStage:{...after.fieldStage,movement:{...movement,kind:'dialogue'},directions:[move]}};
  const track=confirmedDirection(dialogue,target,100,null,field);
  assert.equal(track.sample(350).actors[0].clip,'walk');
  assert.equal(track.sample(1100),null);
  assert.equal(confirmedDirection(null,target,100,null,field),null);
  assert.equal(confirmedDirection(before,target,100,null,field),null);
  for(const directions of [[],[{...move,path:'other'}]]){
    assert.equal(confirmedDirection(dialogue,{...target,fieldStage:{...target.fieldStage,directions}},100,null,field),null);
  }
});

test('dialogue camera settles before walking and follows each interpolated step',()=>{
  const dialogue={...before,objectiveAction:undefined};
  const trackFor=camera=>confirmedDirection(dialogue,{...after,fieldStage:{
    ...after.fieldStage,movement:{...movement,kind:'dialogue'},directions:[camera,move]
  }},0,null,field);
  const track=trackFor(follow);
  assert.equal(track.sample(400).camera.t,.5);
  assert.deepEqual(track.sample(400).actors[0].cell,movement.origin);
  for(const time of [800,1050,1300,1550,1800]){
    const {actors:[actor],camera}=track.sample(time,true);
    assert.equal(camera.t,1);
    assert.deepEqual([camera.cell,camera.to,camera.progress],[actor.cell,actor.to,actor.progress]);
  }
  assert.deepEqual(track.sample(1801,true).camera.cell,movement.cells.at(-1));
  assert.equal(trackFor({...follow,focus:'other'}),null);
  assert.equal(trackFor({...follow,mode:'pan'}),null);
});

test('follow keeps head and boots inside the frame from the first guild shot',()=>{
  for(const height of [248,140]){
    for(const start of [{x:120,y:60},{x:-600,y:-400}]){
      for(const t of [0,.25,.5,.75,1]){
        const target={x:t*60,y:t*20};
        const center=followShotCenter(start,target,t,330,height,80);
        assert.ok(center.y-height/2<=target.y-80);
        assert.ok(center.y+height/2>=target.y);
        assert.ok(Math.abs(center.x-target.x)<=125);
        if(t===1&&height===248)assert.deepEqual(center,target);
      }
    }
  }
});

test('only the followed actor clears scenery and returns to ground depth after playback',()=>{
  assert.equal(storyActorDepth(follow,'guide',300,10000),9999);
  assert.equal(storyActorDepth(follow,'other',300,10000),300);
  assert.equal(storyActorDepth({...follow,mode:'pan'},'guide',300,10000),300);
  assert.equal(storyActorDepth(null,'guide',300,10000),300);
});

test('같은 전투 승리 후 지정된 필드 연출만 한 번 연결하고 대사 단계는 바로 반환한다',()=>{
  const base={mapId:'field',anchors:{entry:[1,2]},cast:{}};
  const me={id:'hero',storyPrologue:{sceneId:'story',beatIndex:1,fieldStage:base}};
  const start={generation:2,battle:{id:'a',storySceneId:'story'},me};
  const next={sceneId:'story',beatIndex:2,fieldStage:{...base,cast:{guide:{anchor:'entry',direction:'left'}},directions:[enter]}};
  const end={generation:2,me:{...me,mode:'FIELD',storyPrologue:next,lastResult:{result:'WIN',battleId:'a',storySceneId:'story'}}};
  const previous=observedStoryReturn(start,end);
  const direction=confirmedDirection(previous,next,0,null,field);
  assert.ok(direction);
  assert.equal(confirmedDirection(next,next,1,direction,field),direction);
  assert.equal(confirmedDirection(previous,{...next,fieldStage:base},0,null,field),null);
});


test('가람 연출은 같은 맵에서 승인된 직전 단계에만 연결하고 재접속 시 재생하지 않는다',()=>{
  const prior={...before,objectiveAction:undefined,status:'WAIT_ANIMATION',stepId:'walk',
    fieldStage:{...before.fieldStage,pendingDirection:true}};
  const next={...after,stepId:'talk',fieldStage:{...after.fieldStage,sourceStepId:'walk',
    movement:{...movement,kind:'dialogue'},directions:[move]}};
  const track=confirmedDirection(prior,next,0,null,field);
  assert.deepEqual(track.sample(500).actors[0].cell,[2,2]);
  assert.equal(confirmedDirection(next,next,600,track,field),track);
  for(const old of [null,{...prior,stepId:'other'},{...prior,status:'WAIT_INPUT'},
      {...prior,fieldStage:{...prior.fieldStage,mapId:'town'}}])
    assert.equal(confirmedDirection(old,next,0,null,field),null);
});
