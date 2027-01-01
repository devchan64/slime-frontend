import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({entryPoints:['src/client/monsterText.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const { fieldMonsterName, battleMutation, localizedMonsters, localizedMonster, localizedSpectatorBattle } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('필드·전투 이름 전환은 원본과 아군 이름 및 전투 수치를 보존한다', () => {
  const monster = {id:'slime',name:'슬라임',nameTranslations:{ko:'슬라임',en:'Slime'},position:{column:1,row:2}};
  const ally = {side:'ally',owner:'hero',name:'내 이름',nameTranslations:{ko:'무시',en:'Ignored'}};
  const enemy = {...monster,side:'enemy',owner:null,hp:1,maxHp:2,healthVisibility:'BANDED',nameTranslations:{ko:'슬라임 1',en:'Slime 1'},name:'슬라임 1'};
  const state = {monsters:[monster],battle:{units:[ally,enemy],log:[{targetId:'slime'}]}};
  const copy = structuredClone(state);
  const en = localizedMonsters(state,'en');
  assert.equal(en.monsters[0].name,'Slime');
  assert.equal(en.battle.units[1].name,'Slime 1');
  assert.equal(en.battle.units[0],ally);
  assert.equal(en.battle.units[1].hp,1);
  assert.equal(en.battle.units[1].maxHp,2);
  assert.equal(en.battle.log,state.battle.log);
  assert.deepEqual(state,copy);
  assert.deepEqual(localizedMonsters(en,'ko'),state);
  assert.equal(localizedMonster({name:'기존 몬스터'},'en').name,'기존 몬스터');
});
test('불완전한 새 번역은 거절한다', () => {
  for (const nameTranslations of [null,{}, {ko:'이름'}, {ko:'이름',en:' '}, {ko:'이름',en:'Name',ja:'名前'}])
    assert.throws(()=>localizedMonster({name:'이름',nameTranslations},'en'));
});

test('진영을 바꿔도 사람형 NPC와 몬스터의 이름만 번역하고 플레이어의 이름은 보존한다',()=>{
 const actor={name:'수호자',nameTranslations:{ko:'수호자',en:'Guard'},owner:null};
 const units=[{...actor,side:'ally',monsterTypeId:'wolf'},{...actor,side:'enemy',appearance:'human',storyOpponent:true},
  {...actor,side:'ally',storyCompanion:'mire'},{...actor,side:'enemy',owner:'hero',appearance:'human'}];
 assert.deepEqual(localizedMonsters({monsters:[],battle:{units}},'en').battle.units.map(u=>u.name),['Guard','Guard','Guard','수호자']);
});

test('동명 NPC와 플레이어의 전투·관전·행동 기록은 공개 인덱스를 따라 번역한다',()=>{
 const name='초보 길드원';
 const units=[{name,owner:'hero'},{name,owner:'loan:1',npcRole:'guildNovice',nameTranslations:{ko:name,en:'Novice Guild Member'}}];
 const state={monsters:[],battle:{units}};
 const translated=localizedMonsters(state,'en').battle.units;
 assert.deepEqual(translated.map(u=>u.name),[name,'Novice Guild Member']);
 const view={units,currentActor:name,currentActorIndex:1,actions:[{actor:name,actorIndex:0},{actor:name,actorIndex:1},{actor:name,presentation:{actorIndex:1}},{actor:name}]};
 const en=localizedSpectatorBattle(view,'en');
 assert.equal(en.currentActor,'Novice Guild Member');
 assert.deepEqual(en.actions.map(a=>a.actor),[name,en.currentActor,en.currentActor,name]);
 assert.equal(localizedSpectatorBattle(en,'ko').currentActor,name);
 assert.equal(view.units[1].name,name);
});

test('필드 명패는 기본 슬라임과 이름이 없는 다른 종류를 구별한다', () => {
  const monsters = [{}, {appearance:'beast'}, {monsterTypeId:'unknown'}, {nameTranslations:{ko:'갈대등벌레',en:'Reed beetle'}}];
  const scene = localizedMonsters({monsters}, 'en', key => key);
  assert.deepEqual(scene.monsters.map(m => m.name), ['field.legacyslime','field.legacybeast','field.monster','Reed beetle']);
  assert.deepEqual(monsters[0], {});
});

test('필드에서는 변이 단서만, 전투에서는 특성과 경화 소모 상태를 표시한다', () => {
  const t = key => key;
  for (const worldMutation of ['harden', 'elastic', 'absorb']) {
    const unit = {name:'슬라임', worldMutation};
    const name = fieldMonsterName(unit, t);
    assert.equal(name, '슬라임 · field.' + worldMutation + 'Clue');
    assert.equal(fieldMonsterName({...unit,name},t), name);
    assert.equal(battleMutation(unit,t), 'battle.' + worldMutation);
  }
  assert.equal(battleMutation({worldMutation:'harden',hardeningSpent:true},t), 'battle.hardenSpent');
  assert.equal(fieldMonsterName({name:'슬라임'},t), '슬라임');
});

test('정찰 전 위험 표식은 변이 단서와 함께 한 번만 표시하고 미지원 코드는 생략한다', () => {
  const translate = key => key;
  const monster = {name:'거북', worldMutation:'harden', riskLabel:'CHALLENGE'};
  const name = fieldMonsterName(monster, translate);
  assert.equal(name, '거북 · field.hardenClue · field.riskChallenge');
  assert.equal(fieldMonsterName({...monster, name}, translate), name);
  assert.equal(fieldMonsterName({name:'거북', riskLabel:'CAUTION'}, translate), '거북 · field.riskCaution');
  assert.equal(fieldMonsterName({name:'거북', riskLabel:'UNKNOWN'}, translate), '거북');
});
