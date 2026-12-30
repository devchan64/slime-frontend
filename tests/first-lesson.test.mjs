import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({
  entryPoints:['src/ui/FirstLesson.tsx'], bundle:true, write:false,
  format:'esm', platform:'node', jsx:'automatic', jsxImportSource:'preact',
  plugins:[{name:'lesson',setup(builder){
    builder.onResolve({filter:/^(preact\/hooks|\.\.\/i18n)$/},({path})=>({path,namespace:'lesson'}));
    builder.onLoad({filter:/.*/,namespace:'lesson'},()=>({contents:`
      export const useState = value => [value,()=>{}];
      export const useTranslation = () => ({t:key=>key});
    `}));
  }}]
});
const {FirstLesson,offersFirstLesson}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

test('전용 캐릭터는 이슬온에서 시민권·카드·FP 없이 문해 첫 수업을 선택한다',async()=>{
  const me={openWorldOnly:true,playMode:'WORLD_STORY',worldSeries:{serviceStatus:'OPEN'},skills:{},fp:0};
  const calls=[];
  const client={state:{me},command:async path=>calls.push(path)};
  assert.equal(offersFirstLesson(client,'iseulon-bookshop'),true);
  assert.equal(offersFirstLesson(client,'other'),false);
  const render=()=>FirstLesson({client,disabled:false}).props.children[1];
  await render().props.children[1].props.onClick();
  assert.deepEqual(calls,['/v1/game/bookshops/iseulon-bookshop/first-lesson']);
  me.skills.literacy=0;
  assert.equal(render().props.children,'cards.lessonKnown');
  me.worldSeries.serviceStatus='PREPARING';
  assert.equal(offersFirstLesson(client,'iseulon-bookshop'),false);
  me.worldSeries.serviceStatus='OPEN';
  me.playMode='SEASON';
  assert.equal(offersFirstLesson(client,'iseulon-bookshop'),false);
});
