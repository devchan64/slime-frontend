import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const walkingBundleResult = await build({stdin:{contents:'export {MONSTER_READY_ASSETS} from "./src/game/animation/monsterBattleAssets"; export {companionBattleSheets} from "./src/game/animation/companionBattle"; export {calculateMonsterIdleScale} from "./src/game/animation/actorScale"; export {companionMotion} from "./src/game/story-actors"; export {selectedSourceMetadata} from "./src/game/animation/player-walk-catalog"; export * from "./src/game/animation/walkingActors"; export * from "./src/game/animation/idleActors";',resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',loader:{'.yaml':'text'},define:{'import.meta.url':JSON.stringify(pathToFileURL(resolve('src/game/animation/walkingActors.ts')).href)}});
const {MONSTER_READY_ASSETS,BOARD_IDLE_ASSETS,boardActorMirror,createActorIdleImage,companionBattleSheets,calculateMonsterIdleScale,companionMotion,selectedSourceMetadata,DEFAULT_HUMAN_WALK_ASSET,updateBoardActorSprite,ACTOR_IDLE_TEXTURES,actorWalkingProfiles} = await import(`data:text/javascript;base64,${Buffer.from(walkingBundleResult.outputFiles[0].text).toString('base64')}`);
function createCharacterTestImage(actorIdleKindValue = 'human') {
  const characterDataValues = new Map(Object.entries({actorIdleKind:actorIdleKindValue,idlePhaseOffset:0,actorDisplayHeight:80}));
  const registeredSpriteTextures = new Map([...ACTOR_IDLE_TEXTURES,...Object.values(actorWalkingProfiles).map(profile=>profile.sheet)].map(currentSpriteAsset=>[currentSpriteAsset.key,{
    getSourceImage:()=>currentSpriteAsset.animation.data.sheet,has:()=>false,add:()=>true,
  }]));
  return {
    scene:{time:{now:0},textures:{exists:()=>true,get:currentTextureKey=>registeredSpriteTextures.get(currentTextureKey)}},
    frame:{name:''},scaleX:80/708,originX:0,originY:0,
    getData(currentDataIdentifier){return characterDataValues.get(currentDataIdentifier);},
    setData(currentDataIdentifier,currentDataValue){characterDataValues.set(currentDataIdentifier,currentDataValue);return this;},
    setScale(currentScaleValue){this.scaleX=currentScaleValue;return this;},
    setTexture(currentTextureIdentifier,currentFrameIdentifier){this.textureKey=currentTextureIdentifier;this.frame.name=currentFrameIdentifier;return this;},
    setOrigin(currentOriginValueX,currentOriginValueY){this.originX=currentOriginValueX;this.originY=currentOriginValueY;return this;},
  };
}
test('정면오른쪽 걷기는 6 FPS로 6프레임을 반복하고 정지 시 대기 크기·기준점을 복구한다',()=>{
  const renderedCharacterImage=createCharacterTestImage();
  renderedCharacterImage.scene.time.now=2371;
  for(const currentDirectionName of ['down_left']) {
    for(let frameColumnIndex=0;frameColumnIndex<=6;frameColumnIndex++) {
      renderedCharacterImage.scene.time.now=2371+Math.round(frameColumnIndex*1000/6)+10;
      updateBoardActorSprite(renderedCharacterImage,currentDirectionName,{rest:null,movement:Math.round(frameColumnIndex*1000/6)+10});
      assert.equal(renderedCharacterImage.textureKey,DEFAULT_HUMAN_WALK_ASSET.key);
      assert.ok(renderedCharacterImage.frame.name.endsWith(`down_right.${frameColumnIndex%6}`));
      assert.equal(renderedCharacterImage.scaleX,80/selectedSourceMetadata.referenceBodyHeight);
    }
    updateBoardActorSprite(renderedCharacterImage,currentDirectionName,{rest:null,movement:undefined});
    assert.equal(renderedCharacterImage.textureKey,'idle-human');
    assert.equal(renderedCharacterImage.scaleX,80/708);
  }
});
test('이동 재시작은 첫 프레임부터 재생하고 몬스터·휴식은 대기를 유지한다',()=>{
  const renderedCharacterImage=createCharacterTestImage();
  updateBoardActorSprite(renderedCharacterImage,'down_left',{rest:null,movement:0});
  updateBoardActorSprite(renderedCharacterImage,'down_left',{rest:null,movement:undefined});
  renderedCharacterImage.scene.time.now=375;
  updateBoardActorSprite(renderedCharacterImage,'down_left',{rest:null,movement:0});
  assert.ok(renderedCharacterImage.frame.name.endsWith('down_right.0'));
  for(const actorIdleKindValue of ['slime','human-rest']) {
    const otherCharacterImage=createCharacterTestImage(actorIdleKindValue);
    updateBoardActorSprite(otherCharacterImage,'down_left',{rest:null,movement:0});
    assert.notEqual(otherCharacterImage.textureKey,DEFAULT_HUMAN_WALK_ASSET.key);
  }
});


test('화면 재생성 후에도 이동 경과 시간으로 같은 걷기 프레임을 이어 표시한다',()=>{
 const originalCharacterImage=createCharacterTestImage();
 const recreatedCharacterImage=createCharacterTestImage();
 originalCharacterImage.scene.time.now=100;
 recreatedCharacterImage.scene.time.now=2000;
 updateBoardActorSprite(originalCharacterImage,'down_left',{rest:null,movement:860});
 updateBoardActorSprite(recreatedCharacterImage,'down_left',{rest:null,movement:860});
 assert.equal(originalCharacterImage.frame.name,recreatedCharacterImage.frame.name);
 assert.ok(recreatedCharacterImage.frame.name.endsWith('down_right.5'));
 updateBoardActorSprite(recreatedCharacterImage,'down_left',{rest:null,movement:1000});
 assert.ok(recreatedCharacterImage.frame.name.endsWith('down_right.0'));
});

test('휴식 해제와 이동이 겹치면 해제 후 걷고 정지하면 대기 시트로 돌아간다',()=>{
  const currentActorImage=createCharacterTestImage('human-rest');
  const currentRestSample={actionNameValue:'rest-exit',elapsedTimeValue:1200};
  assert.equal(updateBoardActorSprite(currentActorImage,'down_right',{rest:currentRestSample,movement:0}),'rest-exit');
  assert.equal(currentActorImage.textureKey,'resting-human');
  assert.equal(updateBoardActorSprite(currentActorImage,'down_right',{rest:null,movement:100}),'walk');
  assert.equal(currentActorImage.textureKey,DEFAULT_HUMAN_WALK_ASSET.key);
  assert.equal(updateBoardActorSprite(currentActorImage,'down_right',{rest:null}),'idle');
  assert.equal(currentActorImage.textureKey,'idle-human');
});

test('캐릭터와 몬스터는 반복 반전에도 원본 프레임 기준으로 접지한다',()=>{
  for(const currentActorKind of ['human','slime','ash-fox']){
    const currentActorImage=createCharacterTestImage(currentActorKind);
    const currentActorState={rest:null,movement:0};
    updateBoardActorSprite(currentActorImage,'down_left',currentActorState);
    const originalActorOrigin=currentActorImage.originX;
    const originalActorFrame=currentActorImage.frame.name;
    currentActorImage.flipX=true;
    for(let currentFrameIndex=0;currentFrameIndex<2;currentFrameIndex++){
      updateBoardActorSprite(currentActorImage,'down_left',currentActorState);
      assert.equal(currentActorImage.originX,1-originalActorOrigin);
      assert.equal(currentActorImage.frame.name,originalActorFrame);
    }
    currentActorImage.flipX=false;
    updateBoardActorSprite(currentActorImage,'down_left',currentActorState);
    assert.equal(currentActorImage.originX,originalActorOrigin);
  }
});

for(const id of ['guard','pursuer','captain','serk']) test(id+' 걷기 전체 프레임은 양쪽 방향에서 대기와 표시 높이 및 발 기준점을 유지한다',()=>{
  const profile=actorWalkingProfiles[id];
  const clip=profile.sheet.animation.data.clips.find(item=>item.action==='walk'&&item.direction==='down_left');
  const frameCount=profile.sheet.animation.data.frames.length;
  assert.ok(frameCount>1);
  assert.equal(clip.frames.length,frameCount);
  assert.equal(clip.loop,true);
  for(const flip of [false,true]){
    const actor=createCharacterTestImage(id);
    actor.flipX=flip;
    actor.scaleX=calculateMonsterIdleScale(80,256,id);
    assert.equal(actor.scaleX,80/252);
    // 가로 여백을 잘라낸 시트는 셀 너비가 달라 각 프레임의 앵커를 기준으로 검사한다.
    const pose=()=>{
      const sheet=actor.textureKey===profile.sheet.key?profile.sheet:ACTOR_IDLE_TEXTURES.find(item=>item.key===actor.textureKey);
      const frame=sheet.animation.data.frames.find(item=>actor.frame.name.endsWith(':'+item.frameId));
      const x=frame.anchor.x/frame.rect.width;
      assert.equal(actor.originX,flip?1-x:x);
      assert.equal(actor.originY,frame.anchor.y/frame.rect.height);
      const referenceHeight=sheet===profile.sheet?profile.height:252;
      assert.equal(actor.scaleX,80/referenceHeight);
      return [frame.rect.height-frame.anchor.y,actor.scaleX*referenceHeight];
    };
    updateBoardActorSprite(actor,'down_left',{rest:null,idle:0});
    const initial=pose();
    let time=0;
    for(const frame of clip.frames){
      assert.equal(updateBoardActorSprite(actor,'down_left',{rest:null,movement:time}),'walk');
      assert.equal(actor.textureKey,'walk-'+id);
      assert.equal(actor.frame.name,'cell:monster.'+id+'.walk@'+profile.sheet.animation.data.version+':'+frame.frameId);
      assert.deepEqual(pose(),initial);
      assert.equal(updateBoardActorSprite(actor,'down_left',{rest:null,idle:time}),'idle');
      assert.equal(actor.textureKey,'idle-'+id);
      assert.deepEqual(pose(),initial);
      time+=frame.durationMs;
    }
    assert.equal(time,Math.round(frameCount*1000/6));
  }
});

test('라이트아머 걷기 각 셀에서 정지하거나 휴식해도 양방향 앵커와 대기 배율이 복구된다',()=>{
  for(const flip of [false,true]){
    const actor=createCharacterTestImage();
    actor.flipX=flip;
    actor.scaleX=80/246;
    const direction=flip?'down_left':'down_right';
    const idleSheet=ACTOR_IDLE_TEXTURES.find(sheet=>sheet.key==='idle-human');
    const restSheet=ACTOR_IDLE_TEXTURES.find(sheet=>sheet.key==='resting-human');
    const check=(state,action,sheet,index,height)=>{
      assert.equal(updateBoardActorSprite(actor,direction,state),action);
      assert.equal(actor.textureKey,sheet.key);
      const frame=sheet.animation.data.frames[index];
      const originX=frame.anchor.x/frame.rect.width;
      assert.equal(actor.originX,flip?1-originX:originX);
      assert.equal(actor.originY,frame.anchor.y/frame.rect.height);
      assert.equal(actor.scaleX,80/height);
    };
    const idle=()=>check({rest:null,idle:0},'idle',idleSheet,0,246);
    idle();
    for(const i of DEFAULT_HUMAN_WALK_ASSET.animation.data.frames.keys()){
      const walk=()=>check({rest:null,movement:Math.round(i*1000/6)},'walk',DEFAULT_HUMAN_WALK_ASSET,i,244);
      walk();
      idle();
      walk();
      check({rest:{actionNameValue:'rest-entry',elapsedTimeValue:0}},'rest-entry',restSheet,0,246);
      check({rest:{actionNameValue:'rest-exit',elapsedTimeValue:1666}},'rest-exit',restSheet,20,246);
      idle();
    }
  }
});

for(const companionActorId of ['raon','mire','다미','tesa','doyun']) test(companionActorId+' 전투판은 준비 시트가 있어도 야외 대기→보행→대기로 전환한다',()=>{
  const companionTestImage=createCharacterTestImage();
  const companionFieldActions=companionMotion(companionActorId);
  const companionIdleSheet=companionFieldActions.idle.sheet;
  const companionWalkSheet=companionFieldActions.walk?.sheet;
  const battleReadySheet=companionBattleSheets(companionActorId).ready;
  const loadedCompanionSheets=new Map([companionIdleSheet,companionWalkSheet,battleReadySheet].filter(Boolean).map(sheet=>[sheet.key,sheet]));
  companionTestImage.setData('companionBattleReady',battleReadySheet);
  companionTestImage.setData('storyCompanion',companionActorId);
  companionTestImage.setVisible=function(value){this.visible=value;return this};
  companionTestImage.setFlipX=function(value){this.flipX=value;return this};
  companionTestImage.scene.textures.exists=key=>key!==companionIdleSheet.key;
  updateBoardActorSprite(companionTestImage,'down_right',{rest:null,movement:0});
  assert.equal(companionTestImage.visible,false);
  companionTestImage.scene.textures.exists=()=>true;
  companionTestImage.scene.textures.get=key=>({getSourceImage:()=>loadedCompanionSheets.get(key).animation.data.sheet,has:()=>false,add:()=>true});
  updateBoardActorSprite(companionTestImage,'down_right',{rest:null});
  assert.equal(companionTestImage.textureKey,companionIdleSheet.key);
  assert.equal(companionTestImage.visible,true);
  updateBoardActorSprite(companionTestImage,'down_right',{rest:null,movement:0});
  assert.equal(companionTestImage.textureKey,companionWalkSheet?.key??companionIdleSheet.key);
  updateBoardActorSprite(companionTestImage,'down_right',{rest:null});
  assert.equal(companionTestImage.textureKey,companionIdleSheet.key);
});

test('가람은 출발·회전·정지 자세만 조정하고 직선의 6fps 순서를 유지한다',()=>{
  const currentActorImage=createCharacterTestImage();
  const sampleWalkingPose=(movement,flags={})=>{
    const contact={leavingStop:false,approachingStop:false,turningOut:false,shiftX:0,shiftY:0,...flags};
    updateBoardActorSprite(currentActorImage,'down_right',{rest:null,movement,contact});
    return currentActorImage.frame.name.split('.').at(-1);
  };
  assert.deepEqual([0,167,333,500,667,833,1000].map((time,index)=>sampleWalkingPose(time,{leavingStop:index===0})),
    ['1','2','3','4','5','0','1']);
  assert.equal(sampleWalkingPose(1167,{approachingStop:true}),'3');
  currentActorImage.flipX=true;
  assert.equal(sampleWalkingPose(1334,{leavingStop:true,turningOut:true}),'2');
  assert.equal(sampleWalkingPose(1834,{approachingStop:true}),'4');
  for(const turnTimeMilliseconds of [667,1334,2000]){
    const previousWalkingPose=sampleWalkingPose(turnTimeMilliseconds-80,{approachingStop:true});
    const turningWalkingPose=sampleWalkingPose(turnTimeMilliseconds+80,{leavingStop:true,turningOut:true});
    assert.notEqual(previousWalkingPose,turningWalkingPose);
    assert.notEqual(turningWalkingPose,sampleWalkingPose(turnTimeMilliseconds+240));
  }
  updateBoardActorSprite(currentActorImage,'down_right',{rest:null});
  assert.equal(currentActorImage.textureKey,'idle-human');
});

test('접지 보정은 좌우 반전과 무관하게 화면 방향을 따르고 같은 시각 재표시에서 누적되지 않는다',()=>{
  for(const flipX of [false,true]){
    const currentActorImage=createCharacterTestImage();
    currentActorImage.flipX=flipX;
    const contact={leavingStop:false,approachingStop:false,turningOut:false,shiftX:0,shiftY:0};
    const renderCurrentFrame=()=>updateBoardActorSprite(currentActorImage,'down_right',{rest:null,movement:220,contact});
    renderCurrentFrame();
    const originalOriginPosition=currentActorImage.originX;
    contact.shiftX=-10;
    renderCurrentFrame();
    const shiftedOriginPosition=currentActorImage.originX;
    const frameWidthPixels=DEFAULT_HUMAN_WALK_ASSET.animation.data.frames[2].rect.width;
    assert.ok(Math.abs((shiftedOriginPosition-originalOriginPosition)*currentActorImage.scaleX*frameWidthPixels-2)<1e-8);
    renderCurrentFrame();
    assert.equal(currentActorImage.originX,shiftedOriginPosition);
    contact.shiftX=0;
    renderCurrentFrame();
    assert.equal(currentActorImage.originX,originalOriginPosition);
  }
});

test('가람은 회전 경계에서 좌우로 반전해도 몸통 중심이 같은 위치에 남는다',()=>{
  for(const flipX of [false,true]){
    const currentActorImage=createCharacterTestImage();
    currentActorImage.flipX=flipX;
    const contact={leavingStop:true,approachingStop:false,turningOut:true,turnWeight:1,shiftX:0,shiftY:0};
    updateBoardActorSprite(currentActorImage,'down_right',{rest:null,movement:667,contact});
    const torsoCenterRatio=(57-3.1)/116;
    assert.ok(Math.abs(currentActorImage.originX-(flipX?1-torsoCenterRatio:torsoCenterRatio))<1e-10);
  }
});

for (const actor of ['dren','barden','sabel','orsen']) test(`${actor} 적은 전투판에 야외 시트를 쓰고 카드 준비는 별도로 유지한다`,()=>{
  const id=actor+'-enemy';
  const {idle,walk}=companionMotion(actor);
  const standing=BOARD_IDLE_ASSETS[id];
  const walking=actorWalkingProfiles[id].sheet;
  assert.equal(standing.key,idle.sheet.key);
  assert.equal(walking.key,walk.sheet.key);
  assert.ok(standing.url.endsWith(`characters/${actor}/animations/idle/idle-v1.png`));
  assert.ok(walking.url.endsWith(`characters/${actor}/animations/walk/walk-v1.png`));
  assert.equal(MONSTER_READY_ASSETS[id].key,'ready-'+id);
  assert.notEqual(standing.key,MONSTER_READY_ASSETS[id].key);
  assert.ok(ACTOR_IDLE_TEXTURES.includes(standing));
  assert.equal(boardActorMirror(id,undefined,0),true);
  for(const [facing,flip] of [['column_positive',false],['row_positive',true]]){
    const image=createCharacterTestImage(id);
    image.setFlipX=value=>{image.flipX=value;return image;};
    image.scene.add={image:()=>image};
    createActorIdleImage(image.scene,id,{x:0,y:0},80,'down_left',id);
    assert.equal(image.textureKey,standing.key);
    assert.equal(image.scaleX,80/idle.bodyHeight);
    assert.equal(boardActorMirror(id,facing,0),true);
    for(const [movement,asset,profile] of [[0,walking,walk],[240,walking,walk],[undefined,standing,idle]]){
      image.flipX=boardActorMirror(id,facing,0,undefined,movement!==undefined);
      assert.equal(image.flipX,movement===undefined?true:flip);
      updateBoardActorSprite(image,'down_left',{rest:null,movement});
      assert.equal(image.textureKey,asset.key);
      assert.equal(image.scaleX,80/profile.bodyHeight);
      const frame=asset.animation.data.frames.find(item=>image.frame.name.endsWith(':'+item.frameId));
      const x=frame.anchor.x/frame.rect.width;
      assert.equal(image.originX,image.flipX?1-x:x);
      assert.equal(image.originY,frame.anchor.y/frame.rect.height);
    }
  }
});

test('드렌 전투판 대기와 걷기는 승인된 6fps 야외 루프와 발 기준점을 유지한다',()=>{
  const enemy = 'dren-enemy';
  const sheets = [
    [BOARD_IDLE_ASSETS[enemy],16,2667,46],
    [actorWalkingProfiles[enemy].sheet,12,2000,62],
  ];
  for (const [sheet,count,duration,mirroredX] of sheets) {
    const {clips,frames} = sheet.animation.data;
    assert.equal(clips[0].frames.length,count);
    assert.equal(clips[0].frames.reduce((sum,step)=>sum+step.durationMs,0),duration);
    assert.equal(clips[0].loop,true);
    for (const frame of frames) {
      assert.equal(frame.rect.width-frame.anchor.x,mirroredX);
      assert.equal(frame.anchor.y,254);
    }
  }
});

// 여백이 다른 시트이므로 중앙 대신 등록된 각 동작의 발 기준점을 확인한다.
const outdoorAnimationExpectations = {
  musketeer: {idle:[12,2000,44], walk:[8,1333,71]},
  'heavy-escort': {idle:[10,1667,60], walk:[12,2000,79]},
};
for (const [actor,actions] of Object.entries(outdoorAnimationExpectations)) test(`${actor}의 야외 대기와 걷기는 등록된 왼쪽 루프와 발 기준점을 유지하며 액션 카드를 대체하지 않는다`,()=>{
  assert.equal(boardActorMirror(actor,undefined,0),false);
  for (const [action,sheet] of [['idle',BOARD_IDLE_ASSETS[actor]],['walk',actorWalkingProfiles[actor].sheet]]) {
    const [count,duration,anchorX] = actions[action];
    const {clips,frames,animationId} = sheet.animation.data;
    assert.equal(animationId,`monster.${actor}.${action}`);
    const [clip] = clips;
    assert.equal(clip.action,action);
    assert.equal(clip.direction,'down_left');
    assert.equal(clip.loop,true);
    assert.equal(frames.length,count);
    assert.deepEqual(clip.frames.map(step=>step.frameId),frames.map(frame=>frame.frameId));
    assert.equal(clip.frames.reduce((sum,step)=>sum+step.durationMs,0),duration);
    for (const frame of frames) {
      assert.equal(frame.anchor.y,254);
      assert.equal(frame.anchor.x,anchorX);
    }
    assert.notEqual(sheet.key,MONSTER_READY_ASSETS[actor].key);
  }
});

test('잿빛여우는 이동을 시작하고 멈춰도 대기 루프를 같은 시점에서 이어 간다',()=>{
  const fox=createCharacterTestImage('ash-fox');
  const idle=BOARD_IDLE_ASSETS['ash-fox'];
  const frames=idle.animation.data.clips.find(clip=>clip.action==='idle').frames;
  assert.ok(frames.length>1);
  let now=0;
  for(const frame of [...frames,frames[0]]){
    fox.scene.time.now=now;
    for(const movement of [undefined,0,180,undefined]){
      assert.equal(updateBoardActorSprite(fox,'down_left',{rest:null,movement}),'idle');
      assert.equal(fox.textureKey,idle.key);
      assert.ok(fox.frame.name.endsWith(':'+frame.frameId));
    }
    now+=frame.durationMs;
  }
});
