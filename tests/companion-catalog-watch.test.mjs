import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareCompanionBattleCatalog} from '../scripts/story-actor-catalog.mjs';

test('동료 목록은 변경된 경우에만 기록하고 검사 모드는 파일을 보존한다',t=>{
  const dir=mkdtempSync(join(tmpdir(),'companion-watch-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'catalog.ts');
  const prepare=check=>prepareCompanionBattleCatalog({stories:new Map()},file,check);
  assert.throws(()=>prepare(true),/갱신 필요/);
  prepare(false);
  const expected=readFileSync(file,'utf8');
  utimesSync(file,1,1);
  const stamp=statSync(file,{bigint:true}).mtimeNs;
  prepare(false);
  prepare(true);
  assert.equal(statSync(file,{bigint:true}).mtimeNs,stamp);
  writeFileSync(file,'stale');
  assert.throws(()=>prepare(true),/갱신 필요/);
  assert.equal(readFileSync(file,'utf8'),'stale');
  prepare(false);
  assert.equal(readFileSync(file,'utf8'),expected);
});
