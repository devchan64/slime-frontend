import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  stdin: {contents: `
    export {fieldStoryScreen} from './src/client/fieldStoryScreen';
    export {storyIllustration} from './src/client/storyIllustration';
  `, resolveDir: process.cwd()},
  bundle:true, write:false, format:'esm',
});
const {fieldStoryScreen, storyIllustration} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const picture = {url:'door.webp', alt:'열린 문', kind:'scene'};
const traceLines = [{text:'기다린다.'}, {text:'문이 열린다.', propImage:picture}];

test('계속 버튼과 합친 마지막 발화의 그림은 앞 발화와 기본 배경에 새지 않는다', () => {
  const screen = fieldStoryScreen({traceLines, textOnly:true, options:[{id:'CONTINUE'}]});
  assert.equal(storyIllustration(screen, screen.readingTurns[0], 'map').image, undefined);
  assert.deepEqual(storyIllustration(screen), {textOnly:false, image:picture});
});

test('선택 전 발화의 그림과 글 전용 지시가 끝나면 단계 그림을 복원한다', () => {
  const illustration = {url:'room.webp', alt:'방'};
  const screen = fieldStoryScreen({
    traceLines:[...traceLines, {text:'목소리', textOnly:true}, {text:'돌아온다.'}],
    illustration, options:[{id:'wait', label:'기다린다'}],
  });
  const images = screen.readingTurns.map(turn => storyIllustration(screen, turn).image?.url);
  assert.deepEqual(images, ['room.webp','door.webp',undefined,'room.webp']);
  assert.equal(storyIllustration(screen).image.url, 'room.webp');
  assert.deepEqual(screen.optionOrder, ['wait']);
});
