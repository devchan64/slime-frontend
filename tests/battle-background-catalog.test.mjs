import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,readdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {parse} from 'yaml';
import {resolveBattleBackgroundId} from '../src/game/battle/battleBackgroundSelection.mjs';

test('편집기 배경 목록은 등록 필드 전체와 게임의 배경 선택 규칙을 따른다',async()=>{
 execFileSync(process.execPath,['scripts/build-battle-renderer.mjs'],{stdio:'pipe'});
 const version=JSON.parse(await readFile('packages/battle-renderer/package.json','utf8')).version;
 const {BATTLE_BACKGROUND_OPTIONS}=await import(pathToFileURL(resolve(`.tmp/battle-renderer/${version}/battle-renderer.mjs`)));
 const root='../slime-assets/assets';
 const index=parse(await readFile(`${root}/maps/field_tiles/index.yaml`,'utf8'));
 const files=await readdir(`${root}/backgrounds/battle`);
 const ids=new Set(files.filter(name=>name.endsWith('-v1.png')).map(name=>name.slice(0,-7)));
 assert.deepEqual(BATTLE_BACKGROUND_OPTIONS.map(option=>option.id),Object.keys(index.data.includes.maps));
 for(const option of BATTLE_BACKGROUND_OPTIONS){
  const name=parse(await readFile(`${root}/maps/map_names/${option.id}.yaml`,'utf8'));
  assert.equal(option.label,name.data.ko);
  assert.equal(option.imageId,resolveBattleBackgroundId(option.id,ids));
  assert.ok(files.includes(`${option.imageId}-v1.png`));
 }
 assert.equal(resolveBattleBackgroundId('grove',ids),'forest-clearing');
 assert.equal(resolveBattleBackgroundId('unregistered',ids),'forest-clearing');
});
