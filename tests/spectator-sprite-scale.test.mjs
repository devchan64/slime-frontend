import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {actorDocument,lockedAnimation} from './ledger-fixtures.mjs';

const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
  export * from './src/game/battle/spectatorSpriteScale';
  export * from './src/game/battle/battleSpriteScale';
  export * from './src/game/animation/actorScale';
`},bundle:true,write:false,format:'esm',platform:'node'});
const {spectatorSpriteScale,calculateBattleActorSheetScale,calculateMonsterIdleScale}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

const spectatorScaleDefaults={referenceHeight:160,frameHeight:256,standingFrameHeight:256,
  version:'v1',humanIdleHeight:320,humanAttackHeight:400};

for(const kind of ['guard','pursuer','captain']){
  test(kind+' 관전판과 관전 액션이 같은 기준 높이에서 일반 전투 배율을 따른다',()=>{
    const profile=actorDocument('monster-'+kind).sprite_profiles;
    const percent=profile.rows[0][profile.columns.indexOf('height_percent')];
    assert.ok(percent>0);
    const animation=action=>lockedAnimation('assets/sprites/monsters/registered/'+kind+'/'+action+'-v1/sheet.animation.json');
    const idle=animation('idle'),ready=animation('ready'),attack=animation('attack');
    for(const referenceHeight of [80,160]){
      const bodyHeight=referenceHeight*percent/100;
      const options={...spectatorScaleDefaults,kind,profileId:kind,referenceHeight};
      const idleFrameHeight=idle.frames[0].rect.height;
      assert.equal(spectatorSpriteScale({...options,action:'board',standingFrameHeight:idleFrameHeight}),
        calculateMonsterIdleScale(bodyHeight,idleFrameHeight,kind));
      const standingFrameHeight=ready.frames[0].rect.height;
      const baseScale=calculateMonsterIdleScale(bodyHeight,standingFrameHeight,kind);
      for(const [action,sheet] of [['idle',ready],['attack',attack]]){
        const version=sheet.version;
        const expected=calculateBattleActorSheetScale({actorKind:kind,action,version,bodyHeight,baseScale,playerAttackBodyHeight:400});
        if(action==='attack')assert.ok(expected>baseScale);
        assert.equal(spectatorSpriteScale({...options,action,version,standingFrameHeight}),expected);
      }
    }
  });
}

test('관전 플레이어와 동료는 각 동작의 신체 기준을 유지한다',()=>{
  const options={...spectatorScaleDefaults,kind:'human',profileId:'default'};
  assert.equal(spectatorSpriteScale({...options,action:'board'}),0.5);
  assert.equal(spectatorSpriteScale({...options,action:'attack'}),0.4);
  assert.equal(spectatorSpriteScale({...options,action:'attack',companionBodyHeight:200}),0.8);
});

test('신장 미등록 몬스터는 관전 화면의 기존 셀 높이 기준을 유지한다',()=>{
  for(const action of ['board','idle','attack']){
    assert.equal(spectatorSpriteScale({...spectatorScaleDefaults,kind:'giant',profileId:'giant',action,frameHeight:320}),0.5);
  }
});
