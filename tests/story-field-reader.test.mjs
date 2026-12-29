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

test('조사 기술명은 질문 앞에 표시하고 보기와 명령 ID는 보존한다',()=>{
  const inquiryStoryScreen=fieldStoryScreen({
    inquirySkill:'관측',traceQuestion:'무엇이 보이나요?',
    options:[{id:'answer:0',label:'별'}],
  });
  assert.equal(inquiryStoryScreen.question,'관측 · 무엇이 보이나요?');
  assert.deepEqual(inquiryStoryScreen.options,{'answer:0':'별'});
  assert.equal(fieldStoryScreen({inquirySkill:'관측'}).question,undefined);
});

test('현재 편의 전용 초상화와 배우 대기 첫 셀을 구분하고 다른 편에는 노출하지 않는다',async()=>{
  const fieldPortraitBundle=await build({entryPoints:['src/ui/fieldSpeakerPortrait.tsx'],bundle:true,
    write:false,format:'esm',jsx:'automatic',jsxImportSource:'preact',define:{'import.meta.url':JSON.stringify(import.meta.url)}});
  const {fieldSpeakerPortrait}=await import('data:text/javascript;base64,'+
    Buffer.from(fieldPortraitBundle.outputFiles[0].contents).toString('base64'));
  for(const [actorDisplayName,actorAssetId] of Object.entries({새녘:'saenyeok',키란:'kiran',여울:'yeoul',마엘:'mael'})){
    const portraitViewNode=fieldSpeakerPortrait('saenyeok',actorDisplayName);
    const [left,top,width,height]=portraitViewNode.props.viewBox.split(' ').map(Number);
    assert.equal(width,height);
    assert.ok(left>=0 && top===0 && height>0 && left+width<=(actorAssetId==='mael'?94:256));
    assert.ok(portraitViewNode.props.children.props.href.includes('/'+actorAssetId+'/animations/idle/'));
  }
  const dedicatedFaces = {
    귀접이:'gwijeopi', 달무리:'dalmuri', 세온:'seon', 끝:'kkeut', 숨:'sum', 또각이:'ttogagi', 올:'ol',
  };
  for (const [name,id] of Object.entries(dedicatedFaces)) {
    const portrait = fieldSpeakerPortrait('saenyeok', name);
    assert.equal(portrait.type, 'img');
    assert.ok(portrait.props.src.endsWith('/portraits/saenyeok-'+id+'-face-main.webp'));
    assert.equal(fieldSpeakerPortrait('other', name), null);
  }
  const trace = fieldSpeakerPortrait('trace','트레이스');
  assert.equal(trace.type,'img');
  assert.ok(trace.props.src.endsWith('/portraits/trace-face-main.webp'));
  assert.equal(fieldSpeakerPortrait('trace','그물코'),null);
  assert.equal(fieldSpeakerPortrait('saenyeok','트레이스'),null);
  assert.equal(fieldSpeakerPortrait('other','키란'),null);
  assert.equal(fieldSpeakerPortrait('saenyeok','이름 없는 사람'),null);
  assert.equal(fieldSpeakerPortrait(undefined,'여울'),null);
});
