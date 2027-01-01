import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {actorDocument,lockedAnimation} from './ledger-fixtures.mjs';

const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
  export * from './src/game/battle/spectatorSpriteScale';
  export * from './src/game/battle/spectatorPlayback';
  export * from './src/game/battle/actionTimeline';
  export * from './src/game/battle/battleSpriteScale';
  export * from './src/game/animation/actorScale';
`},bundle:true,write:false,format:'esm',platform:'node'});
const {SpectatorPlayback,publicHitResults,sceneReadiness,prepareBattlePlayback,spectatorSpriteScale,calculateBattleActorSheetScale,calculateMonsterIdleScale}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

const spectatorScaleDefaults={referenceHeight:160,frameHeight:256,standingFrameHeight:256,
  version:'v1',humanIdleHeight:320,humanAttackHeight:400};

for(const kind of ['guard','pursuer','captain','dren-enemy','barden-enemy','orsen-enemy','sabel-enemy','heavy-escort','musketeer']){
  test(kind+' 관전판과 관전 액션이 같은 기준 높이에서 일반 전투 배율을 따른다',()=>{
    const actor=actorDocument('monster-'+kind);
    const profile=actor.sprite_profiles;
    const percent=profile.rows[0][profile.columns.indexOf('height_percent')];
    assert.ok(percent>0);
    const selectedSheet=action=>{
      const binding=actor.sprite_action_bindings.rows.find(([id,context,name])=>
        id===kind && context==='battle' && name===action);
      return actor.sprite_sheet_versions.rows.find(([id,version])=>id===binding[3] && version===binding[4]);
    };
    const animation=action=>lockedAnimation(selectedSheet(action)[4]);
    const ready=animation('ready'),attack=animation('attack');
    for(const referenceHeight of [80,160]){
      const bodyHeight=referenceHeight*percent/100;
      const options={...spectatorScaleDefaults,kind,profileId:kind,referenceHeight};
      const idleFrameHeight=options.standingFrameHeight;
      assert.equal(spectatorSpriteScale({...options,action:'board',standingFrameHeight:idleFrameHeight}),
        calculateMonsterIdleScale(bodyHeight,idleFrameHeight,kind));
      const standingFrameHeight=ready.frames[0].rect.height;
      const baseScale=calculateMonsterIdleScale(bodyHeight,standingFrameHeight,kind);
      for(const [action,sheet] of [['idle',ready],['attack',attack],['hurt',animation('hurt')]]){
        const version=sheet.version;
        const expected=calculateBattleActorSheetScale({actorKind:kind,action,version,bodyHeight,baseScale,playerAttackBodyHeight:400});
        const selected=selectedSheet(action==='idle'?'ready':action);
        const {headY,frameId}=selected[5].bodyReference;
        const guideHeight=sheet.frames.find(frame=>frame.frameId===frameId).anchor.y-headY;
        assert.ok(guideHeight>0);
        assert.equal(expected,bodyHeight/guideHeight);
        if(kind==='dren-enemy'){
          // 준비와 피격의 발은 254이며 정수리는 각각 14와 18이다. 찌르기는 발 326과 정수리 66을 쓴다.
          assert.equal(guideHeight,{idle:240,attack:260,hurt:236}[action]);
        }
        for(const revision of [version,version+'.edit-test']){
          assert.equal(spectatorSpriteScale({...options,sheetId:kind,readyVersion:ready.version,
            action,version:revision,standingFrameHeight}),expected);
        }
      }
    }
  });
}

test('관전 플레이어와 동료는 각 동작의 신체 기준을 유지한다',()=>{
  const options={...spectatorScaleDefaults,kind:'human',profileId:'garam'};
  assert.equal(spectatorSpriteScale({...options,action:'board'}),0.5);
  assert.equal(spectatorSpriteScale({...options,action:'attack'}),0.4);
  assert.equal(spectatorSpriteScale({...options,action:'attack',companionBodyHeight:200}),0.8);
});

test('신장 미등록 몬스터는 관전 화면의 기존 셀 높이 기준을 유지한다',()=>{
  const board={...spectatorScaleDefaults,action:'board',frameHeight:320};
  assert.equal(spectatorSpriteScale({...board,kind:'unregistered'}),0.5);
  const optimized=spectatorSpriteScale({...board,kind:'giant',frameHeight:384});
  assert.ok(Math.abs(optimized-calculateMonsterIdleScale(160,384,'giant')*0.75)<1e-10);
  for(const action of ['idle','attack']){
    assert.equal(spectatorSpriteScale({...spectatorScaleDefaults,kind:'giant',profileId:'giant',action,frameHeight:320}),0.5);
  }
});

test('관전은 모든 이미지가 준비될 때까지 대기하고 실패하거나 지연 한도를 넘긴 장면을 건너뛴다',()=>{
  const ready={complete:true,naturalWidth:256},loading={complete:false,naturalWidth:0};
  const images=[ready,ready,loading,ready];
  assert.equal(sceneReadiness(images,450,5000),'waiting');
  assert.equal(sceneReadiness(images,5000,5000),'failed');
  loading.complete=true;
  assert.equal(sceneReadiness(images,500,5000),'failed');
  loading.naturalWidth=512;
  assert.equal(sceneReadiness(images,600,5000),'ready');
});

test('관전 공개 결과로 일반 전투와 같은 연속 타격·피격·복귀 시각을 계산한다',()=>{
  const plan=result=>prepareBattlePlayback({frameDurations:[100,100,100,100],hasAttackClip:true,humanSlash:false,
    contactFrameIndices:[1,3],layoutDuration:140,recoveryDuration:280,effectDuration:260,hurtDuration:600,result});
  const normal=plan({presentationHits:[{outcome:'miss',damage:0},{outcome:'hit',damage:4}],presentationHitTimesMs:[120,320]});
  const watched=plan(publicHitResults({hitTimes:[120,320],outcomes:['miss','hit']}));
  assert.deepEqual(watched.hitTimes,normal.hitTimes);
  assert.equal(watched.attackStart,normal.attackStart);
  assert.equal(watched.totalDuration,normal.totalDuration);
  assert.deepEqual(watched.hitMarkers.map(marker=>marker.result),[{outcome:'miss'},{outcome:'hit'}]);
  assert.deepEqual(plan(publicHitResults({hitTimes:[],outcomes:[]})).hitTimes,[100,300]);
});

test('관전은 느린 경비대장 시트를 기다린 뒤 양쪽 준비 자세에서 시작해 공격·피격과 복귀를 그린다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/battle/spectatorAction.ts'],bundle:true,write:false,
    platform:'node',format:'esm',loader:{'.yaml':'text'},
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/battle/spectatorAction.ts',import.meta.url).href)},
    banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(process.cwd()+'/package.json');"},
    plugins:[{name:'관전 그래픽 장치',setup(builder){
      const stubs={
        './actionEffects':"export const actionBackground=id=>({url:id}), BATTLE_HEALING_SOURCE_URL='heal', BATTLE_IMPACT_SOURCE_URL='impact';",
        './battleShadow':"export const resolveBattleSpriteShadow=()=>({opacity:.45,width:.48,height:.1});",
        '@slime/engine/battle/spriteGeometry':"export const readBattleSpriteGeometry=()=>new Map([['body',{anchorX:30,minimumX:0,maximumX:60}]]);",
      };
      builder.onResolve({filter:/.*/},entry=>Object.hasOwn(stubs,entry.path)?{path:entry.path,namespace:'device'}:undefined);
      builder.onLoad({filter:/.*/,namespace:'device'},entry=>({contents:stubs[entry.path]}));
    }}]});
  const {createSpectatorRenderer}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  const images=new Map(),drawn=[],labels=[];
  function load(src){
    if(!images.has(src))images.set(src,{src,complete:!src.includes('/captain/attack-'),naturalWidth:600,naturalHeight:340});
    return images.get(src);
  }
  const anchors=[];
  const gradients=[];
  const context={canvas:{width:600,height:340},fillRect(){},rect(){},clip(){},save(){},restore(){},translate(x,y){anchors.push({x,y});},scale(){},beginPath(){},ellipse(){},fill(){},
    createRadialGradient(...args){
      assert.deepEqual(args,[0,0,0,0,0,1]);
      const stops=[];
      gradients.push(stops);
      return {addColorStop(radius,color){stops.push([radius,color]);}};
    },
    drawImage(image){drawn.push(image.src);},measureText(name){return {width:name.length*17};},
    fillText(name,x,y,width){labels.push({name,x,y,width});}};
  const prepare=createSpectatorRenderer(context,'meadow',load);
  const snapshot={units:[{side:'ally',appearance:'human',name:'가람'},{side:'enemy',monsterTypeId:'captain',name:'경비대장'}]};
  const scene={action:'ATTACK',actorIndex:1,targetIndex:0,motion:'melee',hitTimes:[],outcomes:['hit']};
  const draw=prepare(scene,snapshot);
  const now=performance.now()+500;
  assert.equal(draw(now),'waiting');
  assert.equal(drawn.length,0);
  for(const image of images.values())image.complete=true;
  assert.equal(draw(now+500),'playing');
  assert.equal(gradients.length,2);
  for(const stops of gradients){
    assert.equal(stops[0][0],0);
    assert.notEqual(stops[0][1],'rgba(0,0,0,0)');
    assert.deepEqual(stops.at(-1),[1,'rgba(0,0,0,0)']);
  }
  assert.equal(drawn[0],'meadow');
  assert.deepEqual(anchors.slice(0,2).map(point=>point.y),[238,238]);
  assert.match(drawn[1],/captain\/ready-/);
  assert.match(drawn[2],/longsword-ready/);
  function play(render,start){
    const frames=[];
    for(let ms=0;ms<=5100;ms+=20){
      drawn.length=0;
      labels.length=0;
      if(render(start+ms)==='finished')return frames;
      assert.equal(labels.length,2);
      const [first,second]=labels;
      assert.ok(Math.abs(first.y-second.y)>=20 || Math.abs(first.x-second.x)>=(first.width+second.width)/2);
      frames.push(drawn.slice());
    }
    assert.fail('연출이 종료되지 않았습니다.');
  }
  const attack=play(draw,now+500);
  assert.ok(attack.some(frame=>frame[1].includes('captain/attack-')));
  assert.match(attack.at(-1)[1],/captain\/ready-/);
  const counter=play(prepare({...scene,actorIndex:0,targetIndex:1},snapshot),performance.now());
  assert.ok(counter.some(frame=>frame[2].includes('captain/hurt-')));
  assert.match(counter.at(-1)[2],/captain\/ready-/);
});

const actionAt=(sequence,actorIndex)=>({turnId:sequence+10,action:'ATTACK',
  presentation:{sequence,actorIndex,targetIndex:0,motion:'melee',hitTimes:[],outcomes:['hit']}});
test('관전은 다음 차례가 도착해도 재생 중인 행동자를 유지하고 정산에 포함된 마지막 공격까지 한 번씩 보여 준다',()=>{
  const queue=new SpectatorPlayback();
  const live={id:'battle',actionCount:5,actions:[actionAt(4,1)]};
  assert.equal(queue.update(live,undefined,true).scene,undefined);
  const next={...live,currentActorIndex:2,actionCount:6,actions:[...live.actions,actionAt(5,1)]};
  const first=queue.update(next,undefined,true).scene;
  assert.equal(first.turnId,15);
  assert.equal(first.actorIndex,1);
  const result={id:'battle',result:'LOSE',finalActions:[...next.actions,actionAt(6,2)]};
  assert.equal(queue.update(null,result,true).scene,first);
  queue.finish(first);
  const last=queue.update(null,result,true);
  assert.equal(last.scene.actorIndex,2);
  assert.equal(last.scene.turnId,16);
  assert.equal(last.view,next);
  queue.finish(last.scene);
  assert.deepEqual(queue.update(null,result,true),{scene:undefined,view:undefined});
});

test('관전 재접속·연출 해제·다른 전투 진입 시 지난 공격을 재생하지 않는다',()=>{
  const queue=new SpectatorPlayback();
  const live={id:'one',actionCount:3,actions:[]};
  const result={id:'one',finalActions:[actionAt(3,1)]};
  assert.equal(queue.update(null,result,true).scene,undefined);
  queue.update(live,undefined,true);
  assert.ok(queue.update(null,result,true).scene);
  assert.equal(queue.update(null,result,false).view,undefined);
  assert.equal(queue.update(null,result,true).scene,undefined);
  queue.update(live,undefined,true);
  assert.equal(queue.update({...live,id:'two',actionCount:5,actions:[actionAt(4,2)]},undefined,true).scene,undefined);
});

test('관전 대치는 미등록 체급을 준비 자세에 한 번만 적용한다',()=>{
  const options={...spectatorScaleDefaults,kind:'giant',sheetId:'giant',action:'idle',readyVersion:'v1'};
  const medium=spectatorSpriteScale({...options,defaultSizeRatio:1});
  for(const ratio of [.5,1,1.5,2]){
    assert.ok(Math.abs(spectatorSpriteScale({...options,defaultSizeRatio:ratio,frameHeight:384})-medium*ratio)<1e-10);
  }
});

test('야생 짐승 v1은 준비·공격·피격의 대표 실루엣 면적을 유지한다',()=>{
  const area={idle:31355,attack:37381,hurt:30162.5};
  for(const version of ['v1','v1.edit-test']){
    for(const [action,pixels] of Object.entries(area)){
      const scale=calculateBattleActorSheetScale({actorKind:'beast',action,version,bodyHeight:160,baseScale:0.5});
      assert.ok(Math.abs(pixels*scale**2-area.idle*0.5**2)<0.01);
      const watch=spectatorSpriteScale({...spectatorScaleDefaults,kind:'beast',sheetId:'beast',version,action});
      const ready=spectatorSpriteScale({...spectatorScaleDefaults,kind:'beast',sheetId:'beast',version,action:'idle'});
      assert.ok(Math.abs(watch/ready-scale/0.5)<0.00001);
    }
  }
  assert.equal(calculateBattleActorSheetScale({actorKind:'beast',action:'hurt',version:'v2',bodyHeight:160,baseScale:0.5}),0.5);
});
