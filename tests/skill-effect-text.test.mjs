import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:currentBundledFiles}=await build({entryPoints:['src/client/skillEffectText.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {formatSkillEffectPreview}=await import(`data:text/javascript;base64,${Buffer.from(currentBundledFiles[0].text).toString('base64')}`);
const translateEffectMessage=(currentMessageKey,currentMessageValues)=>currentMessageKey+':'+Object.values(currentMessageValues).join(',');
test('공격·회복·포식 효과를 구분한다',()=>{
 assert.equal(formatSkillEffectPreview({damage:3,minimumDamage:1},translateEffectMessage),'battle.expectedDamage:1–3');
 assert.equal(formatSkillEffectPreview({damage:1,minimumDamage:1},translateEffectMessage),'battle.expectedDamage:1');
 assert.equal(formatSkillEffectPreview({damage:8},translateEffectMessage),'battle.expectedDamage:8');
 assert.equal(formatSkillEffectPreview({healing:400},translateEffectMessage),'battle.expectedHealing:4');
 assert.equal(formatSkillEffectPreview({damage:0,healing:400,effectiveHealingHundredths:125},translateEffectMessage),'battle.expectedHealing:1.25');
 assert.equal(formatSkillEffectPreview({damage:0,healing:400,effectiveHealingHundredths:0},translateEffectMessage),'battle.expectedHealing:0');
 assert.throws(()=>formatSkillEffectPreview({effectiveHealingHundredths:-1},translateEffectMessage));
 assert.throws(()=>formatSkillEffectPreview({},translateEffectMessage));
 assert.equal(formatSkillEffectPreview({damage:0,healing:16},translateEffectMessage),'battle.expectedHealing:16');
 assert.equal(formatSkillEffectPreview({damage:22,drainHealing:5},translateEffectMessage),'battle.expectedDamage:22 · battle.expectedDrain:5');
 assert.throws(()=>formatSkillEffectPreview({damage:0,healing:-1},translateEffectMessage));
});

test('호위 전술은 0 피해 대신 지원 효과를 표시한다',()=>{
 for(const [escortEffect,message] of [['protect','protectEffect'],['rally_guard','rallyGuardEffect'],['swap_positions','swapEffect']]){
  assert.equal(formatSkillEffectPreview({escortEffect},translateEffectMessage),'battle.'+message+':');
  assert.equal(formatSkillEffectPreview({damage:0,escortEffect},translateEffectMessage),'battle.'+message+':');
 }
});
test('강화와 약화의 감소량은 피해 0에 우선한다',()=>{
  assert.equal(formatSkillEffectPreview({damage:0,magicBarrier:3},translateEffectMessage),'battle.barrierEffect:3');
  assert.equal(formatSkillEffectPreview({damage:0,magicWeakness:7},translateEffectMessage),'battle.weaknessEffect:7');
  assert.throws(()=>formatSkillEffectPreview({magicBarrier:-1},translateEffectMessage));
});
