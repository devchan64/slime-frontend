import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild=await build({entryPoints:['src/client/costumeAppearance.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {resolveCostumeActorKind,validateSceneCostumeReferences}=await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
const DEFAULT_COSTUME_REFERENCE={costumeId:'default',costumeVersion:1,designId:'default',designVersion:1};
test('과거 누락 참조와 기본 전체 디자인만 승인된 렌더링 묶음으로 연결한다',()=>{
 assert.equal(resolveCostumeActorKind(undefined),'human');
 assert.equal(resolveCostumeActorKind(DEFAULT_COSTUME_REFERENCE),'human');
 for(const currentInvalidReference of [null,{}, {...DEFAULT_COSTUME_REFERENCE,designVersion:2},{...DEFAULT_COSTUME_REFERENCE,designId:'unknown'},{...DEFAULT_COSTUME_REFERENCE,designVersion:true},{...DEFAULT_COSTUME_REFERENCE,hairId:'hair'}])assert.throws(()=>resolveCostumeActorKind(currentInvalidReference));
});
test('본인·근처 캐릭터·전투 사람형의 미지원 외형을 그리기 전에 거절한다',()=>{
 const currentSceneState={me:{},members:[{}],battle:{units:[{side:'ally'},{side:'enemy',appearance:'beast',costumeAppearance:null},{side:'enemy',appearance:'human'},{side:'ally',monsterTypeId:'wolf',costumeAppearance:null}]}};
 assert.doesNotThrow(()=>validateSceneCostumeReferences(currentSceneState));
 for(const currentTargetPath of ['me','member','ally','enemy']){
  const currentChangedState=structuredClone(currentSceneState);
  const currentTargetRecord=currentTargetPath==='me'?currentChangedState.me:currentTargetPath==='member'?currentChangedState.members[0]:currentChangedState.battle.units[currentTargetPath==='enemy'?2:0];
  currentTargetRecord.costumeAppearance={...DEFAULT_COSTUME_REFERENCE,designId:'unregistered'};
  assert.throws(()=>validateSceneCostumeReferences(currentChangedState));
 }
});

test('옷장은 개방된 오픈월드 전용 캐릭터에게만 표시한다', async () => {
  const {outputFiles} = await build({bundle:true, entryPoints:['src/client/costumeAccess.ts'],format:'esm',write:false});
  const {canUseCostumes} = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const me = {openWorldOnly:true, playMode:'WORLD_STORY', worldSeries:{serviceStatus:'OPEN'}};
  assert.equal(canUseCostumes(me), true);
  assert.equal(canUseCostumes({...me, openWorldOnly:false}), false);
  assert.equal(canUseCostumes({...me, playMode:'SEASON'}), false);
  assert.equal(canUseCostumes({...me, worldSeries:{serviceStatus:'PREPARING'}}), false);
  assert.equal(canUseCostumes(), false);
});
