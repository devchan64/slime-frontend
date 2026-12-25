import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

test('게임과 관리자 화면에서 브라우저 기본 대화상자를 호출하지 않는다',()=>{
  const root=new URL('../src/',import.meta.url);
  const nativeDialog=/\b(?:window|globalThis)\s*\.\s*(?:alert|confirm|prompt)\s*\(/;
  const violations=readdirSync(root,{recursive:true})
    .filter(file=>/\.[cm]?[jt]sx?$/.test(file))
    .filter(file=>nativeDialog.test(readFileSync(new URL(file,root),'utf8')));
  assert.deepEqual(violations,[]);
});
