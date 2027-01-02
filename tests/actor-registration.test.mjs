import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {build} from 'esbuild';
import {storyActorModule} from '../scripts/story-actor-catalog.mjs';
import {monsterActorModules} from '../scripts/monster-actor-catalog.mjs';

// 등록 데이터로 생성한 모듈만 교체한 뒤 실제 게임 로더와 상태 전환을 실행한다.
test('신규 동료와 몬스터의 시트를 등록하면 개체별 코드 없이 재생한다',async currentTestContext=>{
  const temporaryAssetRoot=mkdtempSync(resolve(tmpdir(),'slime-actor-registration-'));
  currentTestContext.after(()=>rmSync(temporaryAssetRoot,{recursive:true,force:true}));
  const fixtureSheets={};
  const readSheet=path=>fixtureSheets[path];
  const registeredAssetFiles=[];
  function registerFixtureAsset(currentAssetPath,currentAssetData){
    const selectedAssetPath=resolve(temporaryAssetRoot,currentAssetPath);
    mkdirSync(dirname(selectedAssetPath),{recursive:true});
    if(currentAssetData)fixtureSheets[currentAssetPath]=currentAssetData;
    else writeFileSync(selectedAssetPath,'');
    registeredAssetFiles.push({source_path:currentAssetPath,sha256:'fixture'});
  }
  function registerFixtureSheet(currentSheetPath,currentAnimationId,selectedActionNames){
    const registeredSheetFrames=selectedActionNames.flatMap(currentActionName=>[0,1].map(currentFrameIndex=>({
      frameId:currentActionName+'.'+currentFrameIndex,rect:{x:currentFrameIndex*16,y:0,width:16,height:16},anchor:{x:4,y:14},
    })));
    registerFixtureAsset(currentSheetPath+'.png',null);
    registerFixtureAsset(currentSheetPath+'.animation.json',{animationId:currentAnimationId,version:currentSheetPath.includes('-main')?'main':'v1',sheet:{width:32,height:16},frames:registeredSheetFrames,
      clips:selectedActionNames.map(currentActionName=>({action:currentActionName,clipId:currentActionName,direction:'down_right',
        frames:[0,1].map(currentFrameIndex=>({frameId:currentActionName+'.'+currentFrameIndex,durationMs:100})),
        loop:!['attack','hide','release','rest'].includes(currentActionName),nextClipId:null}))});
  }
  const companionSheetPath='assets/characters/iris/animations/field/field-main';
  registerFixtureSheet(companionSheetPath,'character.iris.field',['idle','walk']);
  const restSheetPath='assets/characters/iris/animations/rest/rest-main';
  registerFixtureSheet(restSheetPath,'character.iris.rest',['rest']);
  const currentSourceProfiles=new Map([[companionSheetPath,{actorId:'iris',displayName:'테스트 동료',clips:{idle:{fps:2,bodyHeight:12},walk:{fps:4,bodyHeight:10}}}]]);
  const storyBindings=new Map(['idle','walk','rest'].map(action=>{
    const sheetPrefix=action==='rest'?restSheetPath:companionSheetPath;
    return [sheetPrefix+'/'+action,{actorId:'iris',name:'테스트 동료',context:'story',action,sheetPrefix,fps:action==='idle'?2:4,bodyHeight:action==='idle'?12:10}];
  }));
  // 스토리 로더가 초기화할 때 필요한 세르크 필드 시트도 테스트 원장에 포함한다.
  for(const currentActionName of ['idle','walk'])
    registerFixtureSheet('assets/sprites/monsters/registered/serk/'+currentActionName+'-v1/sheet','monster.serk.'+currentActionName,[currentActionName]);
  for(const currentActionName of ['idle','walk','attack','hide','release'])
    registerFixtureSheet('assets/sprites/monsters/registered/test-bird/'+currentActionName+'-main/sheet','monster.test-bird.'+currentActionName,[currentActionName]);
  const testRegistrationData={combat_idle:{},battle_scale:{},player:{artwork:'down_right'}};
  assert.throws(()=>monsterActorModules(registeredAssetFiles.slice(0,-1),temporaryAssetRoot,testRegistrationData,readSheet),/잠금 누락/);
  const monsterCatalogSources=monsterActorModules(registeredAssetFiles,temporaryAssetRoot,testRegistrationData,readSheet);
  for(const specialActionName of ['hide','release']){
    assert.ok(monsterCatalogSources.battle.includes(`id:'test-bird',action:'${specialActionName}'`));
    assert.ok(!monsterCatalogSources.field.includes(`action:'${specialActionName}'`));
  }
  registerFixtureSheet('assets/sprites/monsters/registered/test-bird/idle-battle-v1/sheet','monster.test-bird.idle',['idle']);
  const variants=monsterActorModules(registeredAssetFiles,temporaryAssetRoot,
    {...testRegistrationData,combat_idle:{'test-bird':'idle-battle-v1'}},readSheet);
  assert.ok(variants.field.includes("id:'test-bird',action:'idle',folder:'idle-main'"));
  assert.ok(variants.field.includes("id:'test-bird-combat',action:'idle',folder:'idle-battle-v1'"));
  const injectionSources=new Map([['story-actor-catalog.ts',storyActorModule(registeredAssetFiles,temporaryAssetRoot,{},storyBindings,currentSourceProfiles,readSheet)],
    ...Object.entries(monsterCatalogSources).map(([currentModuleName,currentModuleText])=>['monster-'+currentModuleName+'-catalog.ts',currentModuleText])]);
  const compiledActorModule=await build({stdin:{resolveDir:process.cwd(),contents:`
    export * from './src/game/story-actors';
    export * from './src/game/animation/walkingActors';
    export * from './src/game/animation/idleActors';
    export * from './src/game/animation/monsterAttack';
    export * from './src/game/animation/companionBattle';
    export * from './src/game/animation/facing';
  `},bundle:true,write:false,format:'esm',loader:{'.yaml':'text'},define:{'import.meta.url':'"file:///game/module.js"'},
    banner:{js:`class Image {naturalWidth=32;naturalHeight=16;async decode(){}}
    const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:[]}),putImageData(){}})})};`},
    plugins:[{name:'registration-data',setup(currentBundleBuilder){
      currentBundleBuilder.onLoad({filter:/ledger[.]generated[.]ts$/},entry=>({contents:readFileSync(entry.path,"utf8")+"\nObject.assign(sheets,"+JSON.stringify(fixtureSheets)+");",loader:'ts'}));
      currentBundleBuilder.onLoad({filter:/-catalog\.ts$/},currentModuleEntry=>{
        const currentModuleSource=injectionSources.get(currentModuleEntry.path.split('/').at(-1));
        if(currentModuleEntry.path.endsWith('story-actor-catalog.ts')){
          const fixture=currentModuleSource.replace(/^import .*$/m,"").replace("export const actors =", "const fixtureActors =");
          const actual=readFileSync(currentModuleEntry.path,"utf8").replace("export const actors =", "const actualActors =");
          return {contents:actual+"\n{"+fixture+"\nactualActors.push(...fixtureActors); }\nexport {actualActors as actors};",loader:'ts'};
        }
        if(currentModuleSource)return {contents:currentModuleSource,loader:'ts',resolveDir:dirname(currentModuleEntry.path)};
      });
      currentBundleBuilder.onResolve({filter:/\/(iris|test-bird)\//},currentAssetEntry=>({path:resolve(temporaryAssetRoot,currentAssetEntry.path.split('slime-assets/')[1])}));
    }}]});
  const actorRuntimeModule=await import('data:text/javascript;base64,'+Buffer.from(compiledActorModule.outputFiles[0].text).toString('base64'));
  const loadedActorTextures=new Map();
  function loadActorTexture(currentTextureKey){
    const currentTextureRecord={getSourceImage:()=>({width:32,height:16}),has:()=>false,add:()=>true};
    loadedActorTextures.set(currentTextureKey,currentTextureRecord);
    return currentTextureRecord;
  }
  const currentActorScene={time:{now:0},events:{on(){}},load:{image:loadActorTexture},textures:{
    exists:currentTextureKey=>loadedActorTextures.has(currentTextureKey),get:currentTextureKey=>loadedActorTextures.get(currentTextureKey),addCanvas:loadActorTexture,
  },add:{image:()=>({
    scene:currentActorScene,texture:{key:''},frame:{name:''},scaleX:1,once(){},
    setData(currentDataName,currentDataValue){this[currentDataName]=currentDataValue;return this;},getData(currentDataName){return this[currentDataName];},
    setTexture(currentTextureKey,currentFrameName){this.texture.key=currentTextureKey;this.frame.name=currentFrameName;return this;},
    setFlipX(currentMirrorValue){this.flipX=currentMirrorValue;return this;},setScale(currentScaleValue){this.scaleX=currentScaleValue;return this;},
    setOrigin(currentOriginValue){this.originX=currentOriginValue;return this;},
  })}};
  const drawRegisteredCompanion=await actorRuntimeModule.loadStoryActors(['iris']);
  const companionActorImage=drawRegisteredCompanion(currentActorScene,{name:'테스트 동료',clip:'idle',frameMs:250},0,0,60);
  assert.match(companionActorImage.frame.name,/:idle\.0$/);
  companionActorImage.applyStoryPose({name:'iris',clip:'walk',frameMs:250,direction:'left'});
  assert.match(companionActorImage.frame.name,/:walk\.1$/);
  assert.equal(companionActorImage.originX,0.75);
  assert.equal(companionActorImage.scaleX,6);
  companionActorImage.applyStoryPose({name:'iris',clip:'rest',frameMs:250});
  assert.match(companionActorImage.frame.name,/:rest\.1$/);
  const mire=actorRuntimeModule.companionBattleSheets('mire');
  const tesa=actorRuntimeModule.companionBattleSheets('tessa');
  assert.equal(tesa,actorRuntimeModule.companionBattleSheets('테사'));
  assert.equal(tesa,actorRuntimeModule.companionBattleSheets('tesa'));
  const trace=actorRuntimeModule.companionBattleSheets('trace');
  assert.equal(trace.ready.clip.frames.length,12);
  assert.equal(trace.ready.clip.loop,true);
  assert.equal(trace.attack.clip.frames.length,8);
  assert.equal(trace.attack.clip.loop,false);
  assert.deepEqual(trace.attack.animation.data.markers,[{clipId:'attack.down_right',frameIndex:3,type:'hit'}]);
  assert.equal(trace.attack.clip.frames.slice(0,3).reduce((ms,frame)=>ms+frame.durationMs,0),500);
  assert.equal(trace.hurt.clip.frames.length,6);
  assert.equal(trace.hurt.clip.loop,false);
  assert.deepEqual(trace.hurt.animation.data.markers,[{clipId:'hurt.down_right',frameIndex:1,type:'hurtStart'}]);
  const saenyeokRest=actorRuntimeModule.mazeActorAction('saenyeok','rest');
  assert.equal(saenyeokRest.clip.frames.length,24);
  assert.equal(saenyeokRest.clip.loop,false);
  assert.equal(actorRuntimeModule.mazeActorAction('trace','rest').clip.frames.length,24);
  assert.equal(actorRuntimeModule.mazeActorAction('trace','rest').clip.loop,false);
  assert.equal(actorRuntimeModule.mazeActorAction('saenyeok','walk').clip.frames.length,10);
  for(const [action,count,height,marker,frameIndex] of [
    ['ready',12,277,null,null],['attack',12,226,'hit',6],['hurt',6,266,'hurtStart',1],
  ]){
    const {clip,animation,bodyHeight}=tesa[action];
    assert.equal(animation.data.animationId,'character.tesa.'+action);
    assert.equal(clip.frames.length,count);
    assert.equal(clip.loop,action==='ready');
    assert.equal(bodyHeight,height);
    if(marker)assert.deepEqual(animation.data.markers,[{clipId:action+'.down_right',frameIndex,type:marker}]);
  }
  const raon=actorRuntimeModule.companionBattleSheets('raon');
  for(const [id,{attack}] of [['raon',raon],['doyun',actorRuntimeModule.companionBattleSheets('doyun')]]){
    assert.equal(attack.animation.data.animationId,'character.'+id+'.attack');
    assert.equal(attack.clip.loop,false);
    // 두 동료의 등록된 6fps 공격은 10프레임이며 타격 시점은 그대로 유지한다.
    assert.equal(attack.clip.frames.length,10);
    assert.equal(attack.clip.frames.reduce((total,frame)=>total+frame.durationMs,0),1667);
    assert.equal(attack.clip.frames.slice(0,6).reduce((total,frame)=>total+frame.durationMs,0),1000);
    assert.deepEqual(attack.animation.data.markers,[{clipId:'attack.down_right',frameIndex:6,type:'hit'}]);
  }
  assert.equal(actorRuntimeModule.companionBattleSheets('미레'),mire);
  actorRuntimeModule.queueBattleActionAssets(currentActorScene,{units:[{side:'ally',name:'미레'}]});
  assert.equal(loadedActorTextures.has(mire.attack.key),false);
  actorRuntimeModule.queueBattleActionAssets(currentActorScene,{units:[{side:'ally',storyCompanion:'미레'},{side:'ally',storyCompanion:'raon'}]});
  assert.ok(loadedActorTextures.has(raon.attack.key));
  for(const [action,sheet] of Object.entries(mire)){
    assert.equal(loadedActorTextures.has(sheet.key),true);
    assert.equal(sheet.animation.data.animationId,'character.mire.'+action);
    assert.ok(sheet.bodyHeight>0);
    assert.ok(sheet.animation.sample(sheet.clipId,0).frame);
  }
  assert.ok(mire.attack.animation.data.markers.some(marker=>marker.type==='hit'));
  for(const [id,sheets] of Object.entries({mire,raon})){
    const board=currentActorScene.add.image().setData('actorIdleKind','human').setData('storyCompanion',id)
      .setData('idlePhaseOffset',0).setData('actorDisplayHeight',60).setFlipX(false);
    for(const sheet of [sheets.idle,sheets.walk]){
      loadedActorTextures.get(sheet.key).getSourceImage=()=>sheet.animation.data.sheet;
    }
    for(const movement of [undefined,0,510,undefined]){
      const action=movement===undefined?'idle':'walk';
      const sheet=sheets[action];
      assert.equal(actorRuntimeModule.updateBoardActorSprite(board,'down_right',{rest:null,movement}),action);
      assert.equal(board.texture.key,sheet.key);
      assert.equal(board.scaleX,60/sheet.bodyHeight);
      assert.ok(board.frame.name.endsWith(':'+sheet.animation.sample(sheet.clipId,movement??0).frame.frameId));
    }
  }
  const monsterActorImage=currentActorScene.add.image().setData('actorIdleKind','test-bird').setData('idlePhaseOffset',0).setData('actorDisplayHeight',24);
  assert.equal(actorRuntimeModule.resolveActorArtworkDirection('test-bird'),'down_right');
  loadActorTexture(actorRuntimeModule.ACTOR_IDLE_ASSETS['test-bird'].key);
  // 걷기 원본이 등록돼 있어도 필드와 전투판에서는 대기 시트 한 장만으로 이동한다.
  assert.equal(actorRuntimeModule.actorWalkingProfiles['test-bird'],undefined);
  const idleAnimation=actorRuntimeModule.ACTOR_IDLE_ASSETS['test-bird'].animation;
  const secondFrameTime=idleAnimation.data.clips[0].frames[0].durationMs;
  for (const [now,movement,frame] of [[0,undefined,0],[secondFrameTime,0,1],[secondFrameTime+1,1,1],[secondFrameTime+2,undefined,1]]) {
    currentActorScene.time.now=now;
    assert.equal(actorRuntimeModule.updateBoardActorSprite(monsterActorImage,'down_left',{rest:null,movement}),'idle');
    assert.equal(monsterActorImage.texture.key,'idle-test-bird');
    assert.ok(monsterActorImage.frame.name.endsWith(':idle.'+frame));
  }
  actorRuntimeModule.queueBattleActionAssets(currentActorScene,{units:[{side:'ally',monsterTypeId:'test-bird'},{side:'enemy',appearance:'human'}]});
  assert.equal(actorRuntimeModule.updateMonsterAttackFrame(monsterActorImage,'test-bird',500),true);
  assert.match(monsterActorImage.frame.name,/:attack\.1$/);
});
