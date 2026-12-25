import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {build} from 'esbuild';
import {parse} from 'yaml';

const {outputFiles}=await build({entryPoints:['src/game/animation/monsterBattleMetadata.ts'],bundle:true,write:false,platform:'node',format:'esm',loader:{'.yaml':'text'},banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(process.cwd()+'/package.json');"}});
const metadata=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

test('편집기 시트 선택은 실제 게임에 연결된 모든 등록 시트와 일치한다',async()=>{
 const {outputFiles}=await build({entryPoints:['src/game/animation/monsterBattleAssets.ts'],bundle:true,write:false,format:'esm',define:{'import.meta.url':JSON.stringify(new URL('../src/game/animation/monsterBattleAssets.ts',import.meta.url).href)}});
 const registeredBattleAssets=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
 for(const action of ['ready','attack','hurt']){
  const mapping=metadata[`MONSTER_${action.toUpperCase()}_METADATA`];
  for(const kind of Object.keys(mapping)){
   const selected=metadata.registeredMonsterBattleSheetPath(kind,action);
   assert.ok(registeredBattleAssets[`MONSTER_${action.toUpperCase()}_ASSETS`][kind].url().endsWith(`/slime-assets/${selected}`),`${kind} ${action}: 게임 경로 불일치`);
   await access(`../slime-assets/${selected}`);
  }
 }
 assert.equal(metadata.registeredMonsterBattleSheetPath('ash-fox-combat','ready'),'assets/sprites/monsters/registered/ash-fox/ready-v1/sheet.png');
 assert.equal(metadata.registeredMonsterBattleSheetPath('ash-fox-combat','attack'),metadata.registeredMonsterBattleSheetPath('ash-fox','attack'));
 assert.equal(metadata.registeredMonsterBattleSheetPath('unknown','attack'),undefined);
});

test('편집기 전투자 목록은 준비 시트와 에셋 명칭 원본을 따른다',async()=>{
 const labels=parse(await readFile('../slime-assets/assets/ui/animation-labels.yaml','utf8')).animations;
 assert.deepEqual(metadata.MONSTER_BATTLE_OPTIONS.map(([id])=>id),Object.keys(metadata.MONSTER_READY_METADATA).filter(id=>!['beast-elder','orchard-moss-turtle'].includes(id)));
 for(const [id,label] of metadata.MONSTER_BATTLE_OPTIONS){
  const expected=labels.filter(record=>record.animationId===`monster.${id}.idle`);
  assert.equal(expected.length,1);
  assert.equal(`${label} · 대기`,expected[0].displayNameKo);
 }
});

test('출현 체급에 따라 필드와 전투 시트를 선택한다',async()=>{
 const bundle=await build({entryPoints:['src/game/animation/monsterProfiles.ts'],bundle:true,write:false,format:'esm'});
 const labels=parse(await readFile('../slime-assets/assets/ui/animation-labels.yaml','utf8')).animations;
 const {combatSheetId,monsterSheetId}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
 for(const [actor,size,id] of [['beast','large','beast-elder'],['moss-turtle','medium','orchard-moss-turtle']]){
   assert.equal(monsterSheetId(actor,size),id);
   assert.equal(monsterSheetId(actor),actor);
   assert.equal(labels.filter(record=>record.animationId==='monster.'+id+'.idle').length,1);
   assert.equal(combatSheetId(actor,size),id);
   assert.equal(combatSheetId(actor),actor);
   for(const action of ['ready','attack','hurt']){
     assert.ok(metadata.registeredMonsterBattleSheetPath(id,action));
     const animationId='monster.'+id+'.'+action;
     const matches=labels.filter(record=>record.animationId===animationId);
     assert.equal(matches.length,1,animationId);
     assert.match(matches[0].displayNameKo,/[가-힣]/,animationId);
   }
 }
});

test('초보 길드원의 창 찌르기는 전투와 관전에서 같은 창 공격 시트를 쓴다',async()=>{
  const {outputFiles}=await build({stdin:{contents:`
    export {companionPresentationSheets} from './src/game/animation/companionBattle';
    export {planActionSheets} from './src/game/battle/actionSheets';
  `,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',loader:{'.yaml':'text'},
    define:{'import.meta.url':JSON.stringify(import.meta.url)}});
  const {companionPresentationSheets,planActionSheets}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const sheets=companionPresentationSheets('guild-novice');
  for(const motion of [{actionId:'spear_thrust',presentationMotion:'melee'},{presentationMotion:'thrust'}]){
    const plan=planActionSheets('human',sheets,'human',{action:'SKILL',targetId:'enemy',damage:5,...motion});
    assert.equal(plan.attack?.animation.data.animationId,'character.guild-novice.attack');
  }
});

test('인간형 스토리 적은 한 칸에 배치되고 전용 준비·공격·피격 시트를 사용한다',async()=>{
  const currentActorBundle=await build({stdin:{resolveDir:process.cwd(),contents:`
    export {actorSize} from './src/game/terrain/sizes';
    export {battleMonsterAppearance,spectatorActorKind} from './src/game/battle/unitAppearance';
    export {monsterSheetId} from './src/game/animation/monsterProfiles';
  `},bundle:true,write:false,platform:'node',format:'esm'});
  const {actorSize,battleMonsterAppearance,spectatorActorKind,monsterSheetId}=await import(
    'data:text/javascript;base64,'+Buffer.from(currentActorBundle.outputFiles[0].contents).toString('base64'));
  for(const currentActorId of ['guard','captain','pursuer']){
    const currentEnemyUnit={side:'enemy',storyOpponent:true,appearance:'human',sizeClass:'medium',monsterTypeId:currentActorId};
    const currentActorAppearance=battleMonsterAppearance(currentEnemyUnit);
    assert.equal(actorSize(currentActorAppearance).tiles,1);
    assert.equal(actorSize(currentActorAppearance).scale,1);
    assert.equal(spectatorActorKind(currentEnemyUnit),currentActorId);
    const currentSheetId=monsterSheetId(currentActorAppearance.monsterTypeId,currentActorAppearance.sizeClass);
    for(const currentBattleAction of ['ready','attack','hurt']){
      const currentSheetPath=metadata.registeredMonsterBattleSheetPath(currentSheetId,currentBattleAction);
      assert.ok(currentSheetPath.includes('/'+currentActorId+'/'),currentSheetPath);
      await access('../slime-assets/'+currentSheetPath);
    }
  }
});
