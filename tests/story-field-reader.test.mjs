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
  assert.match(panel,/step\.traceTravel \? <>[\s\S]*?resumeFieldMovement[\s\S]*?<\/> : <DialogueContext\.Provider[^>]*><FieldStoryReader/);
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

test('페인 이동 배경은 해당 필드의 48장면에만 연결하고 도착 시 해제한다', async () => {
  const entry = 'src/ui/fieldStoryArt.ts';
  const bundle = await build({
    entryPoints: [entry], bundle: true, write: false, format: 'esm',
    define: {'import.meta.url': JSON.stringify(new URL('../' + entry, import.meta.url).href)},
  });
  const {fieldOverview, travelBackground} = await import('data:text/javascript;base64,' +
    Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const travel = {characterStory: 'feinn', region: {position: {mapId: 'feinn-court'}}, traceTravel: true};
  for (const chapter of ['01', '02', '03', '04']) {
    for (let i = 1; i <= 12; i++) {
      const sceneId = chapter + '.' + String(i).padStart(2, '0');
      const src = travelBackground({...travel, sceneId});
      if (['01.08', '01.09', '02.11', '03.03', '03.04', '03.08', '03.10', '03.11', '03.12',
           '04.01', '04.02', '04.03', '04.12'].includes(sceneId)) assert.equal(src, fieldOverview['feinn-court']);
      else if (chapter === '01' && i <= 7) assert.match(src, /dojang-main\.png$/);
      else assert.match(src, /maroo-main\.png$/);
      assert.equal(travelBackground({...travel, sceneId, traceTravel: false}), undefined);
    }
  }
  assert.match(fieldOverview['feinn-court'], /feinn-court-eagle-eye-main\.png$/);
  assert.equal(travelBackground({...travel, sceneId: '05.01'}), undefined);
  assert.equal(travelBackground({...travel, sceneId: '01.01', characterStory: 'saenyeok'}), undefined);
  assert.equal(travelBackground({...travel, sceneId: '01.01', region: undefined}), undefined);
});

test('대본 전용 지문이 끝나면 다음 대사에서 단계 그림을 다시 표시한다', async () => {
  const bundle = await build({entryPoints:['src/client/storyIllustration.ts'],bundle:true,write:false,format:'esm'});
  const {storyIllustration} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const screen = {propImage:'room'};
  const text = {textOnly:true};
  for (const turn of [text, text]) {
    assert.deepEqual(storyIllustration(screen, turn, 'fallback'), {textOnly:true,image:undefined});
  }
  assert.equal(storyIllustration(screen, {}).image, 'room');
  assert.equal(storyIllustration(text, {}, 'fallback').image, undefined);
  assert.deepEqual(storyIllustration(text, {propImage:'clue'}), {textOnly:false,image:'clue'});
  assert.equal(storyIllustration({}, undefined, 'fallback').image, 'fallback');
  assert.equal(fieldStoryScreen({textOnly:true,traceLines}).textOnly, true);
});

test('첫 대사와 마지막 대사의 글 전용 지시를 각각 적용한다', async()=>{
  const result=await build({entryPoints:['src/client/storyIllustration.ts'],bundle:true,write:false,format:'esm'});
  const {storyIllustration}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const illustration={url:'scene.png',alt:'장면'};
  for (const hidden of [0,1]) {
    const traceLines=['앞','뒤'].map((text,index)=>({text,textOnly:index===hidden}));
    const screen=fieldStoryScreen({traceLines,illustration,options:[{id:'CONTINUE'}]});
    const pages=[storyIllustration(screen,screen.readingTurns[0]),storyIllustration(screen)];
    assert.deepEqual(pages[hidden],{textOnly:true,image:undefined});
    assert.equal(pages[1-hidden].image.url,illustration.url);
  }
});

test('연속 장면의 재생 설정을 작품과 플레이어별로 분리하고 기존 가람 설정을 읽는다',async context=>{
  const result=await build({entryPoints:['src/ui/storyPlayback.ts'],bundle:true,write:false,format:'esm'});
  const {storyPlayback}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const settings=new Map();
  globalThis.localStorage={getItem:key=>settings.get(key),setItem:(key,value)=>settings.set(key,value)};
  context.after(()=>{delete globalThis.localStorage;});
  const first=storyPlayback(undefined,'hero','book');
  first.cycleSpeed();
  first.cycleSpeed();
  first.setAutomatic(true);
  assert.equal(storyPlayback(first,'hero','book'),first);
  for(const other of [storyPlayback(first,'hero','other'),storyPlayback(first,'other','book'),storyPlayback(first,'hero')]){
    assert.equal(other.automatic,false);
    assert.equal(other.speed,1);
  }
  const restored=storyPlayback(undefined,'hero','book');
  assert.equal(restored.automatic,true);
  assert.equal(restored.speed,2);
  const scope=JSON.stringify(['hero']);
  settings.set('slime.garam.reading.v1:'+scope,JSON.stringify({scope,automatic:true,speed:2}));
  assert.equal(storyPlayback(restored,'hero').speed,2);
});

test('새녘 완결 재열람은 마지막 발화를 넘긴 책갈피만 처음으로 연다', async () => {
  const endingReaderBundle = await build({
    entryPoints:['src/ui/FieldStoryReader.tsx'], bundle:true, write:false, format:'esm',
    jsx:'automatic', jsxImportSource:'preact', define:{'import.meta.url':JSON.stringify(import.meta.url),'import.meta.env':'{}'},
    plugins:[{name:'ending-reader',setup(bundleBuildContext) {
      bundleBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},
        ({path})=>({path,namespace:'reading-fixture'}));
      bundleBuildContext.onLoad({filter:/.*/,namespace:'reading-fixture'},()=>({contents:`
        export const useTranslation=()=>({t:messageKey=>messageKey,locale:'ko'});
        export const useState=initialValue=>[typeof initialValue==='function'?initialValue():initialValue,()=>{}];
        export const useRef=initialValue=>({current:initialValue}), useContext=()=>null, useEffect=()=>{}, useLayoutEffect=()=>{};
      `}));
    }}],
  });
  const {FieldStoryReader} = await import('data:text/javascript;base64,'+
    Buffer.from(endingReaderBundle.outputFiles[0].contents).toString('base64'));
  const completedStoryStep = {
    characterStory:'saenyeok', sceneId:'63.11', status:'COMPLETED', traceJourney:{endingReached:true},
    traceLines:[{text:'첫 줄',textOnly:true},{text:' '},{text:'중간',textOnly:true},{text:'마지막'}],
    illustration:{url:'ending.png',alt:'마지막 장면'}, options:[],
  };
  const readingBookmarkRef = {current:null};
  function reopenStoryReader(stepOverrides = {}, justSubmitted = false) {
    return FieldStoryReader({
      justSubmitted, step:{...completedStoryStep,...stepOverrides}, bookmark:readingBookmarkRef, readingKey:'ending',
      disabled:false, submit:()=>assert.fail('재열람 중 서버 명령이 발생함'),
    }).props;
  }
  const completed = reopenStoryReader({}, true);
  assert.equal(completed.initialReadingPage, 3);
  assert.equal(completed.children[1].props.children[0].props.children, '마지막');
  completed.children[1].props.children[1].props.onClick();
  const initialStoryReader = reopenStoryReader();
  assert.equal(initialStoryReader.initialReadingPage,0);
  assert.equal(initialStoryReader.allowAutomaticPlayback,false);
  assert.equal(initialStoryReader.waitForIllustration,true);
  for (const otherStoryIdentifier of ['feinn','trace',undefined]) {
    assert.equal(reopenStoryReader({characterStory:otherStoryIdentifier}).waitForIllustration,false);
  }
  for (const characterStory of ['trace', undefined]) {
    const reader = reopenStoryReader({characterStory, illustration:undefined,
      traceLines:[{text:'길목'}, {text:'개울', propImage:{url:'creek.webp',alt:'개울'}}]});
    assert.equal(reader.waitForIllustration,true);
    assert.equal(reopenStoryReader({characterStory,textOnly:true}).hidePortraitOnTextOnly,true);
  }
  for (const savedReadingPage of [1,2]) {
    initialStoryReader.onReadingPageChange(savedReadingPage);
    assert.equal(reopenStoryReader().initialReadingPage,savedReadingPage);
  }
  initialStoryReader.onReadingPageChange(3);
  for (const stepOverrides of [{traceReview:true},{characterStory:'feinn'},{status:'WAIT_INPUT'},
    {traceJourney:{endingReached:false}},{options:[{id:'CONTINUE'}]},{traceLines:[]}]){
    assert.equal(reopenStoryReader(stepOverrides).initialReadingPage,3);
  }
  for (let readingCycleIndex=0;readingCycleIndex<2;readingCycleIndex++) {
    const reopenedStoryReader = reopenStoryReader();
    assert.equal(reopenedStoryReader.initialReadingPage,0);
    reopenedStoryReader.onStoryAction('CONTINUE');
    reopenedStoryReader.onReadingPageChange(3);
  }
});
