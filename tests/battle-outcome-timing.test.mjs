import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/game/battle/actionSettings.ts'],bundle:true,write:false,format:'esm'});
const settings=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('결정타가 대기열에 들어가기 전과 재생 중에는 결과를 숨기고 완료·생략 뒤 공개한다',()=>{
  const visible=id=>settings.canRevealBattleOutcome('battle-2',id,settings.readBattleActionSettings().busy);
  assert.equal(visible(undefined),false);
  assert.equal(visible('battle-1'),false);
  const unsubscribe=settings.subscribeBattleActionSkip(()=>settings.publishBattleActionBusy(false));
  try {
    for(const skip of [false,true]){
      settings.publishBattleActionBusy(true);
      assert.equal(visible('battle-2'),false);
      if(skip)settings.skipPendingBattleActions('battle-2');
      else settings.publishBattleActionBusy(false);
      assert.equal(visible('battle-2'),true);
    }
  } finally {
    unsubscribe();
    settings.publishBattleActionBusy(false);
  }
});
