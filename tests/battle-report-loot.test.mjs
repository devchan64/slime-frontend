import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

// 브라우저 없이 실제 리포트와 자식 컴포넌트를 실행하고 표시 문자열을 검사한다.
const bundle = await build({
  define: {'import.meta.url': JSON.stringify(new URL('../src/ui/BagItemIcon.tsx', import.meta.url).href)},
  entryPoints: ['src/ui/BattleReport.tsx'], bundle: true, write: false, format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'report-fixture', setup(ctx) {
    ctx.onResolve({filter: /^(\.\.\/i18n|preact\/hooks)$/}, args => ({path: args.path, namespace: 'fixture'}));
    ctx.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useTranslation = () => ({locale: globalThis.battleReportTestLocale ?? 'ko', t: (key,values) =>
        key === 'battle.finalHitSummary' ? values.actor + ' → ' + values.target :
        key === 'battle.reportDamage' ? String(values.damage) : values?.count != null ? key + '/' + values.count : key});
      export const useEffect = () => {};
      export const useRef = current => ({current});
      export const useState = value => [value];
    `}));
  }}],
});
const {finalHitUnits, BattleReport, hitNameSource, FinalHitSummary, RecentBattleResult, startReportCountdown} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

function text(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (Array.isArray(node)) return node.map(text).join('');
  if (typeof node !== 'object') return String(node);
  return text(typeof node.type === 'function' ? node.type(node.props) : node.props.children);
}

function report(data) {
  const output = text(BattleReport({result: {result: 'WIN', coins: 0, ...data}, onReturn() {}}));
  assert.match(output, /app.backToMap/);
  return output;
}

test('번역이 없는 저장 전리품과 분실품도 수량과 함께 표시한다', () => {
  const output = report({result:'SURRENDER', materials:[{materialId:'timber', quantity:2}],
    lostMaterials:[{materialId:'old', name:'옛 재료', quantity:1, nameTranslations:null}]});
  assert.match(output, /timber×2/);
  assert.match(output, /옛 재료 ×1/);
});

test('원장 번역을 우선하고 전리품이 없으면 빈 상태를 표시한다', () => {
  assert.match(report({materials:[{materialId:'timber', nameTranslations:{ko:'마른 목질'}, quantity:3}]}), /마른 목질×3/);
  assert.match(report({}), /battle.noLoot/);
});

test('파티 분배의 이전 응답에도 이름 대체 규칙을 적용한다', () => {
  const item = {materialId:'unknown', quantity:1, mineQuantity:1, recipients:[], allocations:[]};
  assert.match(report({rewardDistribution:{materials:[item]}}), /unknown/);
});

test('리포트에 가방과 같은 젤리 아이콘과 자동 복귀 정지 조작을 제공한다', () => {
  const reportView = BattleReport({result:{result:'WIN',coins:0,materials:[{materialId:'protein-jelly',quantity:1}]},onReturn() {}});
  const sources = [];
  function collectImages(node) {
    if (Array.isArray(node)) return node.forEach(collectImages);
    if (!node || typeof node !== 'object') return;
    if (node.type === 'img') sources.push(node.props.src);
    collectImages(typeof node.type === 'function' ? node.type(node.props) : node.props.children);
  }
  collectImages(reportView);
  assert.match(sources[0], /protein-jelly-v1.png$/);
  assert.match(text(reportView), /battle.pauseReturn/);
});

test('결정타는 서버 기록의 행동 ID로만 표시하고 일반 공격을 베기로 바꾸지 않는다',()=>{
  const render = hit => text(BattleReport({
    result:{result:'WIN',coins:0,finalAction:{unitId:'player',damage:10,...hit}},
    units:[{id:'player',name:'검수'},{id:'enemy',name:'출구 경비'}],definitions:{sword:{actions:[{actionId:'longsword_cut',name:'베기'}]}},
    onReturn() {},
  }));
  assert.match(render({action:'SKILL',actionId:'longsword_cut'}),/베기검수10/);
  assert.match(render({action:'SKILL',actionId:'longsword_cut',targetId:'enemy'}),/베기검수 → 출구 경비10/);
  assert.doesNotMatch(render({action:'ATTACK',targetId:'missing'}),/→|missing/);
  assert.match(render({action:'ATTACK'}),/battle.basicAttack/);
  assert.doesNotMatch(render({action:'SKILL',actionId:'unknown'}),/베기/);
});

test('직접 연 리포트는 복귀를 재개할 수 있고 자동으로 열린 리포트는 남은 시간을 표시한다', () => {
  const props = {result: {result: 'WIN', coins: 0}, onReturn() {}};
  const manual = text(BattleReport({...props, initiallyPaused: true}));
  assert.match(manual, /battle.returnPaused/);
  assert.match(manual, /battle.resumeReturn/);
  assert.doesNotMatch(manual, /battle.returnCountdown/);
  assert.match(text(BattleReport(props)), /battle.returnCountdown/);
});

test('현재 전투의 패배 안내가 열리면 맵 복귀를 안내하고 다른 전투에는 적용하지 않는다', () => {
  const props = {result:{battleId:'current',result:'LOSE',coins:0,storySceneId:'scene'}, returnsToStory:true, onReturn() {}};
  const guide = text(BattleReport({...props, defeatGuideBattleId:'current'}));
  assert.match(guide,/app.backToMap/);
  assert.match(guide,/battle.returnCountdown/);
  assert.doesNotMatch(guide,/journal.garamResumeHere|battle.storyReturnCountdown/);
  const other = text(BattleReport({...props, defeatGuideBattleId:'previous'}));
  assert.match(other,/journal.garamResumeHere/);
  assert.match(other,/battle.storyReturnCountdown/);
});

test('스토리로 복귀할 때만 버튼과 남은 시간에 이야기를 안내한다', () => {
  const props = {result: {result:'WIN',coins:0,storySceneId:'scene'},onReturn() {}};
  const story = text(BattleReport({...props,returnsToStory:true}));
  assert.match(story,/journal.garamResumeHere/);
  assert.match(story,/battle.storyReturnCountdown/);
  assert.doesNotMatch(story,/app.backToMap/);
  const field = text(BattleReport(props));
  assert.match(field,/app.backToMap/);
  assert.match(field,/battle.returnCountdown/);
});

test('최근 전투를 펼치면 전리품과 분실품을 복귀 타이머 없이 다시 확인한다', () => {
  const result = {result:'WIN',coins:3,materials:[{materialId:'timber',quantity:2}],
    lostMaterials:[{materialId:'ore',quantity:1}]};
  const view = RecentBattleResult({result});
  assert.equal(view.type,'details');
  assert.equal(view.props.children[0].type,'summary');
  assert.match(text(view),/timber×2/);
  assert.match(text(view),/ore ×1/);
  assert.doesNotMatch(text(view),/battle.returnCountdown|app.backToMap/);
  assert.match(text(RecentBattleResult({result:{result:'WIN',coins:0}})),/battle.noLoot/);
});

test('최근 전투 요약은 개인 획득 수량과 분실 수량을 구분하고 파티 전체를 중복 합산하지 않는다', () => {
  const summary = result => text(RecentBattleResult({result}).props.children[0]);
  const solo = {result:'WIN',coins:0,materials:[{quantity:2},{quantity:3}],lostMaterials:[{quantity:1}]};
  assert.match(summary(solo),/recentLoot\/5.*recentLost\/1/);
  const party = {...solo,rewardDistribution:{materials:[{quantity:7,mineQuantity:2}]}};
  assert.match(summary(party),/recentLoot\/2/);
  assert.doesNotMatch(summary({...party,rewardDistribution:{materials:[]}}),/recentLoot/);
});

test('최근 전투는 결정타의 행동과 피해만 복원하고 유닛 ID를 노출하지 않는다',()=>{
  const definitions={sword:{actions:[{actionId:'longsword_cut',name:'베기'}]}};
  const render=actionId=>text(RecentBattleResult({definitions,result:{result:'WIN',coins:0,
    finalAction:{action:'SKILL',actionId,damage:12,unitId:'private-unit',targetId:'private-target'}}}));
  assert.match(render('longsword_cut'),/베기12/);
  assert.doesNotMatch(render('longsword_cut'),/private-/);
  assert.doesNotMatch(render('unknown'),/battle.reportFinalAction/);
});

test('최근 전투는 같은 전장에서 확인한 결정타의 두 이름만 사용한다',()=>{
  const names={playerId:'hero',battleId:'last',units:[{id:'a',name:'가람'},{id:'b',name:'갈대등벌레'}]};
  const render=(battleId,id='hero')=>text(RecentBattleResult({names,player:{id,name:'주인공'},result:{battleId,result:'WIN',coins:0,
    finalAction:{action:'ATTACK',unitId:'a',targetId:'b',damage:22}}}));
  assert.match(render('last'),/가람.*→.*갈대등벌레.*22/);
  assert.doesNotMatch(render('other'),/가람|갈대등벌레/);
  assert.doesNotMatch(render('last','other-player'),/가람|갈대등벌레/);
  const loss = {battleId:'last',result:'LOSE',coins:0,finalAction:{action:'ATTACK',unitId:'b',targetId:'a',damage:1}};
  assert.match(text(RecentBattleResult({names,player:{id:'hero'},result:loss})),/갈대등벌레.*→.*가람.*1/);
  assert.doesNotMatch(render(undefined),/가람|갈대등벌레/);
});

test('접힌 승리 기록은 같은 캐릭터와 전투에서 확인한 결정타 대상만 표시한다',()=>{
  const names={playerId:'hero',battleId:'last',units:[{id:'b',name:'갈대등벌레'}]};
  const summary=(id,battleId,result)=>text(RecentBattleResult({names,player:{id},result:{
    battleId,result,coins:0,finalAction:{action:'ATTACK',targetId:'b',damage:36},
  }}).props.children[0]);
  assert.match(summary('hero','last','WIN'),/갈대등벌레/);
  assert.doesNotMatch(summary('hero','older','WIN'),/갈대등벌레/);
  assert.doesNotMatch(summary('other','last','WIN'),/갈대등벌레/);
  assert.doesNotMatch(summary('hero','last','LOSE'),/갈대등벌레/);
});

test('최근 전투의 공격자가 현재 캐릭터와 일치할 때만 이름을 복원한다',()=>{
  const player={id:'player',name:'가람검수일'};
  const definitions={sword:{actions:[{actionId:'longsword_cut',name:'베기'}]}};
  const render=unitId=>text(RecentBattleResult({player,definitions,result:{result:'WIN',coins:0,
    finalAction:{action:'SKILL',actionId:'longsword_cut',damage:27,unitId}}}));
  assert.match(render('player'),/베기가람검수일27/);
  assert.doesNotMatch(render('companion'),/가람검수일|companion/);
  assert.doesNotMatch(render(undefined),/가람검수일/);
});

test('최근 전투는 승패를 유지하고 재화의 실제 변동만 표시한다',()=>{
  const summary=coins=>text(RecentBattleResult({result:{result:'WIN',coins}}).props.children[0]);
  assert.match(summary(0),/battle.resultWin/);
  assert.doesNotMatch(summary(0),/0P|app.resultSummary/);
  assert.match(summary(3),/\+3P/);
});

test('리포트 정지와 재개를 반복해도 화면에 올림 표시한 초가 읽기 시간에 더해지지 않는다', context => {
  context.mock.timers.enable({apis:['Date','setInterval']});
  const page = new EventTarget();
  let returns = 0;
  let displayed = 5;
  let remaining = 5;
  const resume = () => startReportCountdown(page, remaining, value => displayed = value, () => returns++);
  for (const elapsed of [800, 700, 900]) {
    const pause = resume();
    context.mock.timers.tick(elapsed);
    remaining = pause();
    context.mock.timers.tick(7000);
    assert.equal(returns, 0);
  }
  assert.equal(displayed, 3);
  assert.equal(remaining, 2.6);
  resume();
  context.mock.timers.tick(2500);
  assert.equal(returns, 0);
  context.mock.timers.tick(100);
  assert.equal(returns, 1);
});

test('리포트 자동 복귀는 탭이 보이는 시간만 세고 수동 정지 후 재시작하지 않는다', context => {
  context.mock.timers.enable({apis: ['Date', 'setInterval']});
  const page = new EventTarget();
  const show = visible => {
    page.hidden = !visible;
    page.dispatchEvent(new Event('visibilitychange'));
  };
  let returns = 0;
  let seconds = 5;
  const start = () => startReportCountdown(page, seconds, value => seconds = value, () => returns++);
  show(false);
  start();
  const tick = ms => context.mock.timers.tick(ms);
  tick(8000);
  show(true);
  tick(2000);
  assert.equal(seconds, 3);
  show(false);
  tick(7000);
  show(true);
  tick(2900);
  assert.equal(returns, 0);
  tick(100);
  assert.equal(returns, 1);
  seconds = 5;
  const stop = start();
  show(false);
  stop();
  show(true);
  tick(6000);
  assert.equal(returns, 1);
});

test('전장 요약은 기록된 결정타를 표시하고 이름이 없는 경우에도 피해를 유지한다', () => {
  const definitions = {sword: {actions: [{actionId: 'longsword_cut', name: '베기'}]}};
  const hit = {action: 'SKILL', actionId: 'longsword_cut', damage: 27, unitId: 'hero', targetId: 'guard'};
  const units = [{id: 'hero', name: '가람'}, {id: 'guard', name: '경비'}];
  assert.equal(text(FinalHitSummary({hit, definitions, units})), '베기 · 가람 → 경비');
  assert.equal(text(FinalHitSummary({hit, definitions, units: []})), '베기 · 27');
  assert.equal(text(FinalHitSummary({hit, units})), '가람 → 경비');
  assert.equal(text(FinalHitSummary({units})), '');
});

test('결정타 요약과 최근 기록은 당시 유닛 ID를 유지하고 다시 열 때의 언어를 따른다', currentTestContext => {
  currentTestContext.after(() => { delete globalThis.battleReportTestLocale; });
  const recordedBattleUnits = [
    {id:'hero', name:'내 이름', owner:'hero', nameTranslations:{ko:'가람', en:'Garam'}},
    {id:'ally', name:'여울', owner:null, storyCompanion:'yeoul', nameTranslations:{ko:'여울', en:'Yeoul'}},
    {id:'front', name:'호위조', owner:null, storyOpponent:true, nameTranslations:{ko:'호위조', en:'Escort Vanguard'}},
    {id:'back', name:'호위조', owner:null, storyOpponent:true, nameTranslations:{ko:'호위조', en:'Escort Rearguard'}},
  ];
  const recordedHitNames = {playerId:'hero', battleId:'last', units:recordedBattleUnits.map(hitNameSource)};
  const recordedFinalHit = {action:'ATTACK', unitId:'ally', targetId:'back', damage:7};
  const recordedBattleResult = {battleId:'last', result:'WIN', coins:0, finalAction:recordedFinalHit};
  for (const [displayLanguageCode, expectedHitText] of [
    ['ko','여울 → 호위조'], ['en','Yeoul → Escort Rearguard'], ['ko','여울 → 호위조'],
  ]) {
    globalThis.battleReportTestLocale = displayLanguageCode;
    assert.equal(text(FinalHitSummary({hit:recordedFinalHit, units:recordedBattleUnits})), 'battle.basicAttack · ' + expectedHitText);
    assert.ok(text(BattleReport({result:recordedBattleResult, units:recordedBattleUnits, onReturn(){}})).includes(expectedHitText));
    assert.ok(text(RecentBattleResult({
      result:recordedBattleResult, player:{id:'hero'}, names:recordedHitNames,
    })).includes(expectedHitText));
  }
  globalThis.battleReportTestLocale = 'en';
  const defeatFinalHit = {...recordedFinalHit, unitId:'front', targetId:'hero'};
  assert.equal(text(FinalHitSummary({hit:defeatFinalHit, units:recordedBattleUnits})), 'battle.basicAttack · Escort Vanguard → 내 이름');
  for (const battleResultCode of ['WIN','LOSE','SURRENDER']) {
    const restoredBattleResult = {...recordedBattleResult, result:battleResultCode};
    assert.doesNotMatch(text(RecentBattleResult({result:restoredBattleResult})), /Yeoul|Escort|여울|호위조/);
  }
});

test('새녘 승리 요약과 최근 기록은 같은 전장의 동명 적만 순번으로 구별한다', context => {
  context.after(() => { delete globalThis.battleReportTestLocale; });
  const enemy = {side:'enemy', storyOpponent:true, name:'벌레', nameTranslations:{ko:'벌레', en:'Bug'}};
  const battle = {id:'current', storySceneId:'41.06', order:['hero','a','b'],
    units:[{id:'hero', name:'A', side:'ally'}, {...enemy, id:'b'}, {...enemy, id:'a'}]};
  const hit = {action:'ATTACK', unitId:'hero', targetId:'b', damage:3,
    presentationHits:[{targetId:'b', targetHealthDepleted:true}]};
  const result = {battleId:battle.id, storySceneId:battle.storySceneId, result:'WIN', finalAction:hit};
  const player = {id:'hero', name:'A'};
  const units = finalHitUnits(battle, result, 'saenyeok');
  const names = {battleId:battle.id, playerId:player.id, units:units.map(hitNameSource)};
  for (const [locale, target] of [['ko','벌레 #3'], ['en','Bug #3']]) {
    globalThis.battleReportTestLocale = locale;
    const summary = text(FinalHitSummary({hit, units, showFinalHitLabel:true}));
    assert.ok(summary.startsWith('battle.reportFinalAction') && summary.endsWith(target));
    const [title, detail] = RecentBattleResult({result, names, player}).props.children;
    for (const part of [title, detail]) assert.equal(text(part).split(target).length, 2);
    assert.ok(!text(RecentBattleResult({result, player})).includes('#'));
  }
  assert.equal(battle.units[1].name, '벌레');
  assert.equal(finalHitUnits(battle, result, 'garam'), battle.units);
  const field={...battle,storySceneId:undefined};
  const victory={...result,storySceneId:undefined};
  assert.deepEqual(finalHitUnits(field,victory,'garam')[1].nameTranslations,{ko:'벌레 #3',en:'Bug #3'});
  assert.equal(finalHitUnits(field,result,'garam'),battle.units);
  assert.equal(finalHitUnits(field,{...victory,battleId:'old'},'garam'),battle.units);
  assert.equal(finalHitUnits(field,{...victory,result:'LOSS'},'garam'),battle.units);
  assert.equal(finalHitUnits({...battle, order:undefined}, result, 'saenyeok'), battle.units);
  assert.equal(finalHitUnits(battle, {...result, battleId:'old'}, 'saenyeok'), battle.units);
});

test('주변의 최근 전투는 본인이 재료를 받았을 때만 가방을 연다',()=>{
  let opened=0;
  const solo={result:'WIN',coins:2,materials:[{materialId:'shell',quantity:2}]};
  const button=result=>RecentBattleResult({result,openMaterials:()=>opened++})
    .props.children[1].props.children.find(node=>node?.type==='button');
  assert.equal(opened,0);
  button(solo).props.onClick();
  assert.equal(opened,1);
  assert.equal(button({...solo,rewardDistribution:{materials:[{quantity:2,mineQuantity:0}]}}),undefined);
  assert.equal(button({...solo,materials:[],lostMaterials:solo.materials}),undefined);
  assert.doesNotMatch(text(RecentBattleResult({result:solo})),/viewBagMaterials/);
});

test('보존 타격은 장착 목록 없이도 결정타에 남고 지급된 원물 등급만 표시한다',()=>{
  const result = {battleId:'one',result:'WIN',coins:0,finalAction:{action:'ATTACK',actionId:'preserve_strike',damage:7},
    materials:[{materialId:'shell',quantity:2,preservationCounts:{normal:1,intact:1}}]};
  for (const view of [BattleReport({result,onReturn(){}}),RecentBattleResult({result})]) {
    const rendered = text(view);
    assert.match(rendered,/battle.reportFinalAction.*battle.preserveStrike.*7/);
    assert.match(rendered,/app.rawNormal ×1.*app.rawIntact ×1/);
    assert.doesNotMatch(rendered,/app.rawDamaged/);
  }
});
