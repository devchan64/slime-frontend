import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['src/ui/StoryProloguePanel.tsx'],bundle:true,write:false,platform:'node',
  format:'esm',jsx:'automatic',jsxImportSource:'preact',define:{'import.meta.env':'{}','import.meta.url':JSON.stringify(import.meta.url)},
  plugins:[{name:'locale',setup(ctx){
    ctx.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'locale',namespace:'locale'}));
    ctx.onLoad({filter:/.*/,namespace:'locale'},()=>({contents:'export const useTranslation=()=>({t:key=>key});'}));
    ctx.onLoad({filter:/scenery\.asset-list\.yaml$/},()=>({contents:'export default {}'}));
  }}]});
const {readStoryOpening,prepareStoryRetry,storyRetryAdvice,storyRetryGuide,mustStopRestForStory}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const sceneId='CS-GARAM-SC0009';
function player(){
  return {id:'hero',mode:'FIELD',hp:15,fieldRest:{active:true},lastResult:{result:'LOSE',storySceneId:sceneId,battleId:'guard'},
    storyPrologue:{sceneId,status:'WAIT_BATTLE'}};
}

test('휴식 종료 응답으로 최신 상태가 갱신된 뒤에만 재도전을 허용한다',async()=>{
  const client={state:{generation:1,me:player()},async command(path){
    assert.equal(path,'/v1/game/rest/stop');
    await Promise.resolve();
    this.state={generation:1,me:{...player(),fieldRest:{active:false}}};
  }};
  assert.equal(await prepareStoryRetry(client,'guard'),true);
  client.command=()=>assert.fail('이미 종료한 휴식');
  assert.equal(await prepareStoryRetry(client,'guard'),true);
});

test('회복 전이나 다른 전투에서는 휴식을 종료하지 않는다',async()=>{
  for(const change of [{hp:0},{healthRecoveryPending:true},{lastResult:null}]){
    const client={state:{me:{...player(),...change}},command:()=>assert.fail()};
    assert.equal(await prepareStoryRetry(client,'guard'),false);
  }
});

test('종료 실패, 휴식 유지, 세션 변경 시 재도전 창을 열지 않는다',async()=>{
  const client={state:{generation:1,me:player()},async command(){throw new Error('offline')}};
  await assert.rejects(prepareStoryRetry(client,'guard'),/offline/);
  client.command=async()=>{};
  assert.equal(await prepareStoryRetry(client,'guard'),false);
  client.command=async()=>{client.state={generation:2,me:{...player(),fieldRest:{active:false}}}};
  assert.equal(await prepareStoryRetry(client,'guard'),false);
});

test('야외 휴식 중에는 호위 진행을 막고 전투 준비 화면은 기존 조작을 유지한다',()=>{
  const hero=player();
  assert.equal(mustStopRestForStory(hero),false);
  hero.storyPrologue={status:'WAIT_ACTION',firstEscort:true,stepId:'crawlerTrail'};
  assert.equal(mustStopRestForStory(hero),true);
  hero.fieldRest.active=false;
  assert.equal(mustStopRestForStory(hero),false);
});

test('시작 연출은 404만 기본 장면으로 복구하고 서버 오류와 잘못된 경로는 거절한다', async () => {
  assert.equal((await readStoryOpening(new Response(null, {status: 404}))).hash, 'legacy');
  await assert.rejects(readStoryOpening(new Response(null, {status: 503})));
  await assert.rejects(readStoryOpening(Response.json({frames: [{op: 'show', url: '/other', durationMs: 1}]})));
});

test('새녘 27.04는 성장 포인트 없이 회복 후 준비만 가능하고 휴식 중이면 먼저 종료한다', async () => {
  const scene = '27.04';
  const defeated = {
    ...player(), achievementSeasonId: 'saenyeok', cp: 0, sp: 0, maxHp: 10,
    lastResult: {result: 'LOSE', storySceneId: scene, battleId: 'guard'},
    storyPrologue: {
      sceneId: scene, characterStory: 'saenyeok', status: 'WAIT_INPUT', stage: 'battle',
      requestId: 'retry', options: [{id: 'battle'}],
    },
  };
  for (const fp of [-1, 0, 1]) {
    for (const active of [false, true]) {
      for (const hp of [0, 4, 5]) {
        const me = {...defeated, hp, fp, healthRecoveryPending: hp < 5, fieldRest: {active}};
        const commands = [];
        const client = {
          state: {generation: 1, me},
          async command(path) {
            commands.push(path);
            this.state = {generation: 1, me: {...me, fieldRest: {active: false}}};
          },
        };
        assert.equal(storyRetryAdvice(me), 'journal.saenyeokRetryAdvice');
        assert.deepEqual(storyRetryGuide(me), {
          label: active ? 'journal.storyPrepareRetryAfterRest' : 'journal.storyPrepareRetry',
          warnFp: hp >= 5 && fp <= 0,
        });
        assert.equal(await prepareStoryRetry(client, 'guard'), hp >= 5);
        assert.deepEqual(commands, hp >= 5 && active ? ['/v1/game/rest/stop'] : []);
      }
    }
  }
  assert.equal(storyRetryAdvice(player()), 'journal.storyDefeatReady');
  assert.equal(storyRetryAdvice({...player(), hp: 0}), 'journal.storyDefeatRest');
});

test('새녘의 한영 패배 안내는 성장 선택과 전투 시작을 구분한다', () => {
  for (const [locale, optional, start] of [
    ['ko', '선택 사항', '이야기 창에서 전투 시작'],
    ['en', 'optional', 'choose to start the battle in the story panel'],
  ]) {
    const journal = parse(readFileSync(`src/i18n/locales/${locale}/journal.yaml`, 'utf8'));
    assert.ok(journal.saenyeokRetryAdvice.includes(optional));
    assert.ok(journal.saenyeokRetryAdvice.includes(start));
  }
});
