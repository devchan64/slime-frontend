import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const source = await build({entryPoints:['src/client/fieldStoryScreen.ts'],bundle:true,write:false,format:'esm'});
const {fieldStoryScreen} = await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
const traceLines=[{text:'지문'},{text:' '},{actor:'화자',text:'대사'}];

test('계속 명령은 마지막 대사에서만 사용하고 장면 삽화를 보존한다',()=>{
  const illustration={url:'scene.png',alt:'장면'};
  const screen=fieldStoryScreen({traceLines,illustration,options:[{id:'CONTINUE'}]});
  assert.deepEqual(screen.readingTurns,[{speaker:'',line:'지문'}]);
  assert.equal(screen.line,'대사');
  assert.equal(screen.speaker,'화자');
  assert.deepEqual(screen.propImage,{...illustration,kind:'scene'});
  assert.deepEqual(screen.options,{});
});

test('대사가 있거나 없는 조사에서 서버의 선택 순서를 유지한다',()=>{
  const options=[{id:'2',label:'먼저'},{id:'1',label:'나중'}];
  for (const lines of [traceLines,[]]) {
    const screen=fieldStoryScreen({traceLines:lines,options,traceQuestion:'질문'});
    assert.equal(screen.readingTurns.length,lines.length ? 2 : 0);
    assert.deepEqual(screen.optionOrder,['2','1']);
    assert.equal(screen.question,'질문');
    assert.equal(screen.line,undefined);
  }
});

test('가람과 필드 대본은 같은 화면 구조와 재생기를 사용한다',()=>{
  const panel=readFileSync('src/ui/StoryProloguePanel.tsx','utf8');
  const field=readFileSync('src/ui/FieldStoryReader.tsx','utf8');
  assert.equal(panel.split('return renderStoryReader(').length-1,2);
  assert.equal(panel.split('class="story-scene garam-reader"').length-1,1);
  assert.equal(panel.split('class="garam-content"').length-1,1);
  assert.doesNotMatch(panel,/scripted\?|class="story-scene"/);
  assert.match(panel,/step\.traceTravel \? <>[\s\S]*?resumeFieldMovement[\s\S]*?<\/> : <FieldStoryReader/);
  assert.match(field,/return <StoryScreenPlayer/);
  assert.doesNotMatch(panel+field,/field-script|field-reader/);
});
