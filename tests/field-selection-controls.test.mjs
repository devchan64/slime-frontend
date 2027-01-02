import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { parsePack } from '../src/i18n/catalog.mjs';

const playerMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/player.yaml', 'utf8'), 'player.yaml');
const battleMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/battle.yaml', 'utf8'), 'battle.yaml');
const appMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/app.yaml', 'utf8'), 'app.yaml');
const fieldMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/field.yaml', 'utf8'), 'field.yaml');
const journalMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/journal.yaml', 'utf8'), 'journal.yaml');
const cityMessageCatalog = parsePack(await readFile('src/i18n/locales/ko/city.yaml', 'utf8'), 'city.yaml');
const { outputFiles: fieldBundleOutputs } = await build({
  loader: {'.css':'empty'},
  stdin: {contents:"export * from './src/ui/FieldPanel'; export {FieldSelectionHelp} from './src/ui/FieldMapHelp'",resolveDir:process.cwd()}, bundle: true, write: false, platform: 'node', format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact', external: [pathToFileURL(resolve('src/i18n/catalog.mjs')).href],
  plugins: [{
    name: 'strict-field-translations',
    setup(pluginBuildContext) {
      pluginBuildContext.onResolve({ filter: /^\.\.\/i18n$/ }, () => ({ path: 'translations', namespace: 'field-test' }));
      pluginBuildContext.onLoad({ filter: /.*/, namespace: 'field-test' }, () => ({
        contents: `import {formatMessage} from ${JSON.stringify(pathToFileURL(resolve('src/i18n/catalog.mjs')).href)};
          const journalMessageCatalog = ${JSON.stringify(journalMessageCatalog)};
          const battleMessageCatalog = ${JSON.stringify(battleMessageCatalog)};
          const appMessageCatalog = ${JSON.stringify(appMessageCatalog)};
          const playerMessageCatalog = ${JSON.stringify(playerMessageCatalog)};
          const fieldMessageCatalog = ${JSON.stringify(fieldMessageCatalog)};
          const cityMessageCatalog = ${JSON.stringify(cityMessageCatalog)};
          export const t = (messageKey, messageValues) => formatMessage(messageKey.startsWith('player.')?playerMessageCatalog[messageKey.slice(7)]:messageKey.startsWith('battle.')?battleMessageCatalog[messageKey.slice(7)]:messageKey.startsWith('app.')?appMessageCatalog[messageKey.slice(4)]:messageKey.startsWith('journal.')?journalMessageCatalog[messageKey.slice(8)]:messageKey.startsWith('city.')?cityMessageCatalog[messageKey.slice(5)]:fieldMessageCatalog[messageKey.replace('field.', '')], messageValues);
          export const getLocale = () => 'ko';
          export const useTranslation = () => ({t, locale:getLocale()});`,
        loader: 'js', resolveDir: process.cwd(),
      }));
    },
  }],
});
const { FieldSelectionHelp, FieldPanel, storyFpWait, routeFpWarning, FieldLocationHelp, FieldSelection, useFieldShortcutButtons, hasMonsterSelection, resolveTrackedFieldMonster } = await import(`data:text/javascript;base64,${Buffer.from(fieldBundleOutputs[0].text).toString('base64')}`);

function collectActionButtons(currentRenderedNode) {
  if (!currentRenderedNode || typeof currentRenderedNode !== 'object') return [];
  if (Array.isArray(currentRenderedNode)) return currentRenderedNode.flatMap(collectActionButtons);
  return [
    ...(currentRenderedNode.type === 'button' ? [currentRenderedNode] : []),
    ...collectActionButtons(currentRenderedNode.props?.children),
  ];
}
function createSelectionFixture(currentMonsterEntries = []) {
  return {
    me: { mode: 'FIELD', hp: 25, fp: 100, position: { column: 0, row: 0 } },
    map: {
      name: '초원', columns: 4, rows: 4, blocked: [], connections: [],
      startPoint: { column: 0, row: 0 }, safeRadius: 0,
      terrainRows: ['gggg', 'gggg', 'gggg', 'gggg'], terrainCodes: { g: 'grass' },
      movementCosts: { version: 1, rows: [{ tileId: 'grass', fp: { baseCost: 1, extraChanceBasisPoints: 1000, extraCost: 1 } }] },
    },
    monsters: currentMonsterEntries,
  };
}
test('스토리 연결점은 다음 맵을 제외하고 FP 0에서도 부족량을 표시한다', () => {
  const state = createSelectionFixture();
  state.me.fp = 0;
  const selected = {column:2,row:0};
  state.map.connections = [{...selected,id:'east',target:'next',targetName:'다음 지역'}];
  const render = () => JSON.stringify(FieldSelection({state,selected,disabled:false,now:0,walking:null}));
  assert.match(render(), /현재 맵 연결점까지만/);
  assert.match(render(), /남은 경로 전체에 최소 2 FP 부족/);
  assert.doesNotMatch(render(), /도중에 멈출 수/);
  state.me.fp = 1;
  assert.match(render(), /최소 1 FP 부족으로 도중에 멈출 수/);
  state.me.fp = 0;
  state.me.openWorldOnly = true;
  assert.doesNotMatch(render(), /현재 맵 연결점까지만/);
});

test('스토리 출구 이동은 첫 칸 부족, 도중 소진, 회복 대기와 무료 전환을 구별한다', () => {
  const state = createSelectionFixture();
  const selected = {column:2, row:0};
  state.map.connections = [{...selected, id:'exit', target:'forest', targetName:'숲'}];
  const render = (fp, column, healthRecoveryPending = false) => {
    Object.assign(state.me, {fp, fpNextChargeAt:180, position:{column,row:0}, healthRecoveryPending});
    const panel = FieldSelection({state, selected, disabled:false, now:0, walking:null});
    const button = collectActionButtons(panel).find(node => !node.props['aria-label']);
    return {text:JSON.stringify(panel), disabled:button.props.disabled};
  };
  for (const fp of [-1, 0, 1]) {
    const start = render(fp, 0);
    assert.equal(start.disabled, fp < 1);
    assert.equal(start.text.includes('도중에 멈출 수'), fp === 1);
    assert.doesNotMatch(start.text, /FP가 음수/);
    assert.equal(start.text.includes('0 FP까지'), fp < 0);
    assert.equal(start.text.includes('남은 경로 전체에'), fp < 1);
    const gate = render(fp, 2);
    assert.equal(gate.disabled, fp < 0);
    assert.equal(gate.text.includes('FP가 음수'), fp < 0);
    assert.doesNotMatch(gate.text, /남은 경로 전체에|도중에 멈출 수/);
  }
  const recovery = render(0, 1, true);
  assert.equal(recovery.disabled, true);
  assert.doesNotMatch(recovery.text, /남은 경로 전체에|도중에 멈출 수/);
  assert.equal(render(0, 2, true).disabled, true);
});

test('이야기 이동의 첫 칸이 막히면 재출발 대기를, 걸을 수 있으면 전체 경로 대기를 안내한다', () => {
  const state = createSelectionFixture();
  const selected = {column:3,row:0};
  const view = () => JSON.stringify(FieldSelection({state,selected,disabled:false,now:100,walking:null}));
  Object.assign(state.me, {fp:0, fpNextChargeAt:145});
  assert.match(view(), /다음 한 칸에 필요한 1 FP까지 약 45초/);
  function findWait(node) {
    if (node?.type === 'details' && JSON.stringify(node).includes('전체 경로 대기 시간')) return node;
    for (const child of [node?.props?.children].flat(Infinity)) {
      if (!child?.props) continue;
      const match = findWait(child);
      if (match) return match;
    }
  }
  const notice = findWait(FieldSelection({state,selected,disabled:false,now:100,walking:null}));
  assert.ok(notice && !notice.props.open);
  assert.match(JSON.stringify(notice.props.children[0]), /다음 한 칸/);
  assert.doesNotMatch(JSON.stringify(notice.props.children[0]), /경로 전체의 최소 FP까지/);
  assert.match(JSON.stringify(notice.props.children[1]), /경로 전체의 최소 FP까지 약 6분 45초/);
  state.me.fpMax = 2;
  assert.doesNotMatch(view(), /전체 경로 대기 시간/);
  state.me.fpMax = 1000;
  assert.doesNotMatch(JSON.stringify(FieldSelection({state,selected:{column:1,row:0},disabled:false,now:100,walking:null})), /전체 경로 대기 시간/);
  state.me.fp = 1;
  assert.match(view(), /남은 경로 전체의 최소 FP까지 약 3분 45초/);
  assert.doesNotMatch(view(), /다음 한 칸에 필요한/);
  state.me.fp = -1;
  assert.match(view(), /0 FP까지 45초 · 다음 칸 1 FP까지 3분 45초/);
  state.me.fpNextChargeAt = undefined;
  assert.match(view(), /FP가 음수/);
  state.me.fpNextChargeAt = 145;
  state.me.fp = -2;
  assert.match(view(), /0 FP까지 3분 45초 · 다음 칸 1 FP까지 6분 45초/);
  assert.equal(storyFpWait({base:3},state.me,100,0), '다음 한 칸에 필요한 0 FP까지 약 3분 45초');
  state.me.fpNextChargeAt = 100;
  assert.doesNotMatch(view(), /0 FP까지|다음 한 칸에 필요한/);
  const pending = findWait(FieldSelection({state,selected,disabled:false,now:100,walking:null}));
  assert.match(JSON.stringify(pending.props.children[0]), /회복 확인 중/);
  assert.equal(pending.props.children[1].props.children, null);
  state.me.fpMax = 2;
  assert.doesNotMatch(view(), /전체 경로 대기 시간|회복 확인 중/);
  state.me.fpMax = 1000;
  state.me.fp = 1;
  assert.doesNotMatch(view(), /전체 경로 대기 시간|회복 확인 중/);
  state.me.fp = -1;
  state.me.fpNextChargeAt = 280;
  assert.match(view(), /0 FP까지 3분 0초 · 다음 칸 1 FP까지 6분 0초/);
});

test('스토리 FP 대기는 첫 충전까지 남은 시간과 뒤이은 충전 주기를 구분한다', () => {
  const me = {fp:4,fpNextChargeAt:255};
  assert.match(storyFpWait({base:20},{fp:0,fpNextChargeAt:280},101), /59분 59초/);
  assert.match(storyFpWait({base:20},{fp:0,fpNextChargeAt:280},100), /1시간 0분 0초/);
  assert.match(storyFpWait({base:31},{fp:7,fpNextChargeAt:132},100), /1시간 9분 32초/);
  assert.match(storyFpWait({base:18},me,100), /41분 35초/);
  assert.match(storyFpWait({base:15},{fp:0,fpNextChargeAt:248},100), /44분 28초/);
  assert.match(storyFpWait({base:5},me,254.5), /약 1초/);
  assert.equal(storyFpWait({base:5,max:5},me,196), '남은 경로 전체에 필요한 FP까지 약 59초');
  assert.equal(storyFpWait({base:5,max:5},me,195), '남은 경로 전체에 필요한 FP까지 약 1분 0초');
  assert.match(storyFpWait({base:5,max:6},me,196), /약 59초 · 추가 소모/);
  assert.equal(storyFpWait({base:5},me,255),null);
  assert.equal(storyFpWait({base:4},me,100),null);
  assert.equal(storyFpWait({base:5},{fp:0},100),null);
  assert.equal(storyFpWait({base:5},{...me,fpMax:4},100),null);
});

test('실제 번역 검증과 지형 비용을 사용해 이동 버튼을 렌더링하고 실행한다', () => {
  let movementCommandCount = 0;
  const renderedSelectionTree = FieldSelection({
    state: createSelectionFixture(), selected: { column: 2, row: 0 }, disabled: false, now: 0,
    select() {}, command() {}, walking: null, walk: () => movementCommandCount++, stop() {},
  });
  const movementActionButton = collectActionButtons(renderedSelectionTree).find(currentActionButton => !currentActionButton.props['aria-label']);
  assert.ok(movementActionButton);
  assert.equal(movementActionButton.props.disabled, false);
  movementActionButton.props.onClick();
  assert.equal(movementCommandCount, 1);
});
test('실제 번역 검증과 지형 비용을 사용해 원거리 몬스터 접근 버튼을 실행한다', () => {
  const requestedMonsterIds = [];
  const renderedSelectionTree = FieldSelection({
    state: createSelectionFixture([{ id: 'slime-test', name: '슬라임', state: 'AVAILABLE', disposition: 'PASSIVE', position: { column: 2, row: 0 } }]),
    selected: { column: 2, row: 0 }, disabled: false, now: 0,
    select() {}, command() {}, walking: null, walk() {}, stop() {},
    encounter: currentMonsterId => requestedMonsterIds.push(currentMonsterId),
  });
  const encounterActionButton = collectActionButtons(renderedSelectionTree).find(currentActionButton => !currentActionButton.props['aria-label']);
  assert.equal(encounterActionButton.props.disabled, false);
  encounterActionButton.props.onClick();
  assert.deepEqual(requestedMonsterIds, ['slime-test']);
});

function collectFacilityPanels(currentRenderedNode){
  if(!currentRenderedNode||typeof currentRenderedNode!=='object')return [];
  if(Array.isArray(currentRenderedNode))return currentRenderedNode.flatMap(collectFacilityPanels);
  return [...(currentRenderedNode.type?.name==='GuardCenterDialog'?[currentRenderedNode]:[]),...collectFacilityPanels(currentRenderedNode.props?.children)];
}
test('경비센터는 조우 중 닫히고 종료 후 재생성되며 epoch 변경에 다른 창구 키를 쓴다',()=>{
  const currentGameState=createSelectionFixture();
  Object.assign(currentGameState,{generation:1,epoch:1,location:{id:'channel'}});
  Object.assign(currentGameState.me,{id:'owner',version:1});
  Object.assign(currentGameState.map,{id:'field',safeTown:false,
    connections:[{id:'city-gate',column:0,row:0,target:'city',targetName:'도시',targetSafeTown:true}],
    guardCenters:[{id:'guard',cityId:'city',mapId:'field',connectionId:'city-gate',name:'경비센터',position:{column:0,row:0}}]});
  function renderCurrentFacility(){return collectFacilityPanels(FieldSelection({state:currentGameState,selected:{column:0,row:0},disabled:false,now:0,
    select(){},command(){},walking:null,walk(){},stop(){},gameSessionClient:{state:currentGameState}}));}
  const currentInitialPanels=renderCurrentFacility();assert.equal(currentInitialPanels.length,1);
  currentGameState.me.openWorldOnly=true;assert.equal(renderCurrentFacility().length,0);
  currentGameState.me.openWorldOnly=false;
  currentGameState.reservation={id:'reservation'};assert.equal(renderCurrentFacility().length,0);
  currentGameState.reservation=null;assert.equal(renderCurrentFacility().length,1);
  currentGameState.epoch++;assert.notEqual(renderCurrentFacility()[0].key,currentInitialPanels[0].key);
  currentGameState.battle={id:'battle'};assert.equal(renderCurrentFacility().length,0);
});

function collectParcelPanels(currentRenderedNode){
  if(!currentRenderedNode||typeof currentRenderedNode!=='object')return [];
  if(Array.isArray(currentRenderedNode))return currentRenderedNode.flatMap(collectParcelPanels);
  return [...(currentRenderedNode.type?.name==='ParcelPanel'?[currentRenderedNode]:[]),...collectParcelPanels(currentRenderedNode.props?.children)];
}
test('계정 보관함 통합 후 길드 현장에 소포 창구를 다시 열지 않는다',()=>{
  const currentGameState=createSelectionFixture();
  Object.assign(currentGameState,{generation:1,epoch:1,location:{id:'city-channel'}});
  Object.assign(currentGameState.me,{id:'hero'});
  Object.assign(currentGameState.map,{id:'city',safeTown:true,buildings:[{facilityId:'city-guild',facilityKind:'guild',
    origin:{column:0,row:1},width:1,height:1,entrance:{column:0,row:0}}]});
  function renderCurrentParcels(){return collectParcelPanels(FieldSelection({state:currentGameState,selected:{column:0,row:0},disabled:false,now:0,
    select(){},command(){},walking:null,walk(){},stop(){},gameSessionClient:{state:currentGameState}}));}
  assert.equal(renderCurrentParcels().length,0);
  currentGameState.reservation={id:'reservation'};assert.equal(renderCurrentParcels().length,0);
  currentGameState.reservation=null;assert.equal(renderCurrentParcels().length,0);
  currentGameState.epoch++;assert.equal(renderCurrentParcels().length,0);
  currentGameState.map.id='other-city';assert.equal(renderCurrentParcels().length,0);
  currentGameState.battle={id:'battle'};assert.equal(renderCurrentParcels().length,0);
});


test('관문은 온라인 파티 이동만 막고 대여 편성의 이동은 유지한다',()=>{
  const currentGameState=createSelectionFixture();
  currentGameState.map.connections=[{id:'exit',column:0,row:0,target:'forest',targetName:'숲'}];
  for(const currentPartyIdentifier of ['online-party',null]){
    Object.assign(currentGameState.me,{partyId:currentPartyIdentifier,borrowedPartyLoanIds:['loan']});
    const currentSelectionTree=FieldSelection({state:currentGameState,selected:{column:0,row:0},disabled:false,now:0,
      select(){},command(){},walking:null,walk(){},stop(){}});
    const currentTravelButton=collectActionButtons(currentSelectionTree).find(currentButtonNode=>currentButtonNode.props['aria-describedby']==='field-exit-details');
    assert.ok(currentTravelButton);
    const children=currentTravelButton.props.children;
    assert.equal(children[0],'숲 이동');
    assert.equal(children.at(-1).props['aria-hidden'],'true');
    assert.equal(children.at(-1).props.children,'↗');
    assert.equal(currentTravelButton.props.disabled,Boolean(currentPartyIdentifier));
    assert.equal(currentTravelButton.props.title,currentPartyIdentifier?fieldMessageCatalog.partyTravelBlocked:undefined);
  }
});

test('같은 이름의 몬스터를 선택한 뒤 위치가 바뀌어도 같은 ID로 조우한다', () => {
  const originalMonsterPosition = {column:2,row:0};
  const selectedMonsterEntry = {id:'selected',name:'슬라임',state:'AVAILABLE',position:originalMonsterPosition};
  const otherMonsterEntry = {...selectedMonsterEntry,id:'other',position:{column:3,row:0}};
  const currentSelectionState = createSelectionFixture([selectedMonsterEntry,otherMonsterEntry]);
  let selectedMonsterId;
  const shortcutButtonList = collectActionButtons(useFieldShortcutButtons({
    state:currentSelectionState,selected:null,select(position, monsterId) {selectedMonsterId=monsterId;},
  }));
  shortcutButtonList[0].props.onClick();
  assert.equal(selectedMonsterId,'selected');
  selectedMonsterEntry.position = {column:1,row:0};
  otherMonsterEntry.position = originalMonsterPosition;
  const trackedFieldMonster = resolveTrackedFieldMonster(currentSelectionState.monsters,selectedMonsterId);
  assert.deepEqual(trackedFieldMonster.position,{column:1,row:0});
  let reservedMonsterId;
  const renderedSelectionTree = FieldSelection({
    state:currentSelectionState,chosenFieldTarget:'monster:'+selectedMonsterId,selected:trackedFieldMonster.position,
    disabled:false,walking:null,command(path,body) {reservedMonsterId=body.monsterId;},
  });
  const reserveActionButton = collectActionButtons(renderedSelectionTree).find(button=>button.props.children==='조우 시작');
  reserveActionButton.props.onClick();
  assert.equal(reservedMonsterId,'selected');
  selectedMonsterEntry.state='COOLDOWN';
  assert.equal(resolveTrackedFieldMonster(currentSelectionState.monsters,selectedMonsterId),undefined);
  assert.equal(resolveTrackedFieldMonster([otherMonsterEntry],selectedMonsterId),undefined);
});

test('현재 맵의 스토리 복귀 목표를 주변 몬스터보다 먼저 선택할 수 있다', () => {
  const currentGameState = createSelectionFixture([
    {id:'near', name:'슬라임', state:'AVAILABLE', position:{column:1,row:0}},
  ]);
  currentGameState.map.id = 'meadow';
  currentGameState.me.storyPrologue = {objectiveAction:'RETURN_TO_ENCOUNTER', objectiveLabel:'조우 현장까지 경로 확인',
    destination:{mapId:'meadow', column:3, row:3}};
  let selectedStoryPosition;
  const renderCurrentShortcuts = () => collectActionButtons(useFieldShortcutButtons({state:currentGameState, selected:null,
    select(position) {selectedStoryPosition=position;}}));
  const currentShortcuts = renderCurrentShortcuts();
  assert.match(currentShortcuts[0].props['aria-label'], /조우 현장까지 경로 확인/);
  currentShortcuts[0].props.onClick();
  assert.deepEqual(selectedStoryPosition, {mapId:'meadow', column:3, row:3});
  currentGameState.me.storyPrologue.destination.mapId = 'other';
  assert.doesNotMatch(renderCurrentShortcuts()[0].props['aria-label'], /조우 현장/);
  currentGameState.me.storyPrologue.destination.mapId = 'meadow';
  currentGameState.me.storyPrologue.objectiveAction = 'BEGIN_ENCOUNTER';
  assert.doesNotMatch(renderCurrentShortcuts()[0].props['aria-label'], /조우 현장/);
});

test('복수 장면 진입 칸 바로가기는 실제 경로 목적지의 격자 거리를 표시한다', () => {
  const currentGameState = createSelectionFixture([]);
  currentGameState.map.id = 'broken-quarry';
  currentGameState.me.position = {column:0,row:1};
  currentGameState.me.storyPrologue = {objectiveAction:'RETURN_TO_OBJECTIVE', objectiveLabel:'장면 현장',
    destination:{mapId:'broken-quarry',column:3,row:0}, requiredPositionCells:[{column:3,row:0},{column:3,row:1}]};
  const currentShortcut = collectActionButtons(useFieldShortcutButtons({state:currentGameState,selected:null,select() {}}))[0];
  assert.match(currentShortcut.props['aria-label'], /격자 거리 3칸/);
});

test('파티 동료가 대상에서 4칸 떨어지면 접근을 막고 3칸에서 다시 허용한다', () => {
  const position = {column: 3, row: 2};
  const state = createSelectionFixture([{id:'rabbit', name:'들토끼', state:'AVAILABLE', position}]);
  state.me.id = 'leader';
  state.party = {leader:'leader', members:['leader','guest']};
  state.members = [{id:'guest', name:'동료', mode:'FIELD', position:{column:0,row:1}}];
  const encounterButton = () => collectActionButtons(FieldSelection({
    state, selected:position, disabled:false, now:0, select(){}, command(){}, walking:null,
    walk(){}, stop(){}, encounter(){},
  })).find(button => !button.props['aria-label']);
  assert.equal(encounterButton().props.disabled, true);
  state.members[0].position.row = 2;
  assert.equal(encounterButton().props.disabled, false);
  state.map.startPoint = {column: 0, row: 1};
  state.map.safeRadius = 1;
  assert.equal(encounterButton().props.disabled, true);
  state.members[0].position.column = 1;
  assert.equal(encounterButton().props.disabled, false);
  state.members = [];
  assert.equal(encounterButton().props.disabled, true);
});

test('동료별 안전구간·거리 안내가 함께 표시되고 해결한 동료의 안내만 사라진다', () => {
  const selectedMonsterPosition = {column: 3, row: 2};
  const currentGameState = createSelectionFixture([{id: 'rabbit', name: '들토끼', state: 'AVAILABLE', position: selectedMonsterPosition}]);
  currentGameState.me.id = 'leader';
  currentGameState.map.startPoint = {column: 2, row: 0};
  currentGameState.map.safeRadius = 1;
  currentGameState.party = {leader: 'leader', members: ['leader', 'near', 'far']};
  const safeZoneMember = {id: 'near', name: '예약검수', mode: 'FIELD', position: {column: 2, row: 0}};
  const distantPartyMember = {id: 'far', name: '첫걸음검수', mode: 'FIELD', position: {column: 0, row: 1}};
  currentGameState.members = [safeZoneMember, distantPartyMember];

  function checkEncounterControls(expectedMemberMessages) {
    const renderedSelectionTree = FieldSelection({
      state: currentGameState, selected: selectedMonsterPosition, disabled: false,
      now: 0, select() {}, command() {}, walking: null, encounter() {},
    });
    function collectStatusMessages(currentRenderedNode) {
      if (Array.isArray(currentRenderedNode)) return currentRenderedNode.flatMap(collectStatusMessages);
      if (currentRenderedNode?.props?.role === 'status') {
        return currentRenderedNode.props.children.map(currentStatusLine => currentStatusLine.props.children);
      }
      return currentRenderedNode?.props ? collectStatusMessages(currentRenderedNode.props.children) : [];
    }
    const currentEncounterButton = collectActionButtons(renderedSelectionTree).find(button => !button.props['aria-label']);
    assert.equal(currentEncounterButton.props.disabled, expectedMemberMessages.length > 0);
    assert.deepEqual(collectStatusMessages(renderedSelectionTree), expectedMemberMessages);
  }

  const safeZoneMessage = '예약검수 님이 안전구간 안에 있습니다. 안전구간 밖에서 대상과 3칸 이내로 모여 주세요.';
  const distantMemberMessage = '첫걸음검수의 대상까지 거리 4칸 · 3칸 이내로 모이면 조우할 수 있습니다.';
  checkEncounterControls([safeZoneMessage, distantMemberMessage]);
  safeZoneMember.position = {column: 2, row: 2};
  checkEncounterControls([distantMemberMessage]);
  distantPartyMember.position = {column: 0, row: 2};
  checkEncounterControls([]);
});

test('결계탑과 인접한 일반 장애물은 이동을 차단하고 각각 다른 안내를 표시한다', () => {
  const state = createSelectionFixture();
  const tower = { column: 1, row: 0 };
  const rock = { column: 2, row: 0 };
  state.map.objects = [{ id: 'tower', kind: 'ward-tower', position: tower }];
  state.map.blocked = [tower, rock];
  for (const [selected, title, help] of [
    [tower, '결계탑', '결계탑에는 진입할 수 없습니다.'],
    [rock, '이동 불가 지형', '바위·수풀·물은 통과할 수 없습니다.'],
  ]) {
    const panel = FieldSelection({ state, selected, disabled: false, now: 0 });
    assert.ok(JSON.stringify(panel).includes(title));
    assert.ok(JSON.stringify(FieldLocationHelp({ state, selected })).includes(help));
    const move = collectActionButtons(panel).find(button => !button.props['aria-label']);
    assert.equal(move.props.disabled, true);
  }
});

test('가람편 현장 바로가기는 현재 맵에서만 첫 번째로 표시하고 목표 좌표를 선택한다',()=>{
  const currentGameState=createSelectionFixture([]);
  currentGameState.map.id='meadow';
  const currentTargetPosition={mapId:'meadow',column:2,row:2};
  currentGameState.me.storyPrologue={status:'WAIT_EVENT',op:'arrive',requestId:'req',
    region:{position:currentTargetPosition,label:'결계탑 휴식처로 간다'}};
  let chosenStoryPosition;
  const renderStoryShortcuts=()=>collectActionButtons(useFieldShortcutButtons({state:currentGameState,selected:null,
    select(position){chosenStoryPosition=position;}}));
  const currentStoryButton=renderStoryShortcuts()[0];
  assert.match(currentStoryButton.props['aria-label'],/결계탑 휴식처/);
  currentStoryButton.props.onClick();
  assert.deepEqual(chosenStoryPosition,currentTargetPosition);
  currentGameState.map.id='other';
  assert.equal(renderStoryShortcuts().length,0);
});

test('도시 출구 선택과 도보 도착은 맵을 전환하지 않고 도착 후 별도 버튼으로만 이동한다',()=>{
  const currentCityState = createSelectionFixture();
  const selectedCityExit = {id:'north',column:2,row:0,target:'forest',targetName:'숲'};
  currentCityState.map.safeTown = true;
  currentCityState.map.connections = [selectedCityExit];
  const requestedFieldActions = [];
  function renderExitAction() {
    const currentSelectionPanel = FieldSelection({
      state:currentCityState,selected:{column:2,row:0},disabled:false,now:0,walking:null,
      walk:()=>requestedFieldActions.push('walk'),
      command:(currentCommandPath,currentCommandBody)=>requestedFieldActions.push([currentCommandPath,currentCommandBody]),
    });
    const currentExitAction = collectActionButtons(currentSelectionPanel).find(currentActionButton =>
      currentActionButton.props['aria-describedby']);
    assert.ok(currentExitAction && !currentExitAction.props.disabled);
    return currentExitAction.props.onClick;
  }
  const walkToExit = renderExitAction();
  assert.deepEqual(requestedFieldActions,[]);
  walkToExit();
  currentCityState.me.position = {column:2,row:0};
  const travelThroughExit = renderExitAction();
  assert.deepEqual(requestedFieldActions,['walk']);
  travelThroughExit();
  assert.deepEqual(requestedFieldActions,['walk',['/v1/maps/transitions',{connectionId:'north'}]]);
});

test('마지막 칸 기본 비용까지 확보한 경로만 도착 후 음수 가능성을 알린다', () => {
  const state = createSelectionFixture();
  const first = {column:1,row:0};
  const last = {column:2,row:0};
  const view = (selected, fp, walking = null) => {
    state.me.fp = fp;
    return JSON.stringify(FieldSelection({state, selected, disabled:false, now:0, walking}));
  };
  assert.match(view(first, 0), /남은 경로 전체에 최소 1 FP 부족/);
  assert.match(view(first, 1), /도착 후 FP가 음수/);
  assert.doesNotMatch(view(first, 2), /도착 후 FP가 음수|도중에 멈출/);
  assert.match(view(last, 2), /도중에 멈출/);
  assert.match(view(last, 3), /도착 후 FP가 음수/);
  assert.doesNotMatch(view(last, 4), /도착 후 FP가 음수|도중에 멈출/);

  const walking = {route:[first,last], completed:1, total:2, stopping:false};
  assert.match(view(last, 1, walking), /도착 후 FP가 음수/);
  assert.doesNotMatch(view(last, 1, {...walking, stopping:true}), /도착 후 FP가 음수/);
  state.map.connections = [{...last,id:'east',target:'next',targetName:'다음 지역'}];
  state.map.terrainRows[0] = 'ggfg';
  state.map.terrainCodes.f = 'free';
  state.map.movementCosts.rows.push({
    tileId:'free', fp:{baseCost:0,extraChanceBasisPoints:0,extraCost:0},
  });
  assert.doesNotMatch(view(last, 1), /도착 후 FP가 음수/);
  state.me.position = last;
  assert.doesNotMatch(view(last, 0), /도착 후 FP가 음수|도중에 멈출/);
  state.map.safeTown = true;
  assert.doesNotMatch(view(first, 0), /도착 후 FP가 음수|도중에 멈출/);
});

test('걷는 동안 남은 경로의 FP 위험을 갱신하고 중지·도착·무료 이동에서는 숨긴다', () => {
  const state = createSelectionFixture();
  const route = [{column:1,row:0},{column:2,row:0}];
  const walking = {route,completed:0,total:2,stopping:false};
  const view = () => JSON.stringify(FieldSelection({state,selected:route[1],disabled:false,now:0,walking}));
  state.me.fp = 1;
  assert.match(view(), /최소 1 FP 부족/);
  state.me.fp = 2;
  assert.match(view(), /추가 소모 시/);
  walking.completed = 1;
  assert.doesNotMatch(view(), /도중에 멈출 수/);
  state.me.fp = 0;
  assert.match(view(), /최소 1 FP 부족/);
  walking.stopping = true;
  assert.doesNotMatch(view(), /도중에 멈출 수/);
  walking.stopping = false;
  walking.completed = 2;
  assert.doesNotMatch(view(), /도중에 멈출 수/);
  walking.completed = 0;
  state.map.safeTown = true;
  state.me.fp = -1;
  assert.doesNotMatch(view(), /도중에 멈출 수/);
});

test('이동 도움말은 선택한 목적지까지 실제로 걷는 우회 경로의 남은 칸을 표시한다', () => {
  const state = createSelectionFixture();
  const selected = {column:2,row:0};
  const route = [{column:0,row:1},{column:1,row:1},{column:2,row:1},selected];
  const blockedState = {...state, map:{...state.map, blocked:[{column:1,row:0}]}};
  const preview = JSON.stringify(FieldLocationHelp({state:blockedState,selected}));
  assert.match(preview, /격자 거리 2칸 · 우회 경로 4칸/);
  assert.doesNotMatch(preview, /계단/);
  const walking = {route,completed:0,total:4,stopping:false};
  const help = () => JSON.stringify(FieldLocationHelp({state,selected,walking}));
  assert.match(help(), /걸어서 4칸/);
  walking.completed = 1;
  state.me.position = route[0];
  assert.match(help(), /걸어서 3칸/);
  state.me.position = {column:0,row:0};
  walking.stopping = true;
  assert.match(help(), /걸어서 2칸/);
});

test('출구 거리 안내는 야외에서는 이동 버튼에, 마을에서는 도움말에 표시한다', () => {
  const state = createSelectionFixture();
  const gate = {id:'north',column:2,row:0,target:'city',targetName:'도시'};
  state.map.connections = [gate];
  const help = () => JSON.stringify(FieldLocationHelp({state, selected:gate}));
  assert.match(help(), /선택한 칸 2,0/);
  state.me.position = {column:1,row:0};
  assert.match(help(), /선택한 칸 2,0/);
  state.me.position = {column:0,row:0};
  assert.match(help(), /도착 후 맵 이동을 선택하세요/);
  assert.doesNotMatch(help(), /2칸/);
  const panel = FieldSelection({state,selected:gate,disabled:false,now:0,walking:null});
  assert.match(JSON.stringify(panel), /2칸/);
  state.map.safeTown = true;
  assert.match(help(), /연결 지점까지 2칸/);
  const walking = {completed:0, total:2, stopping:false, route:[{column:1,row:0},gate]};
  const movingHelp = () => JSON.stringify(FieldLocationHelp({state, selected:gate, walking}));
  assert.match(movingHelp(), /도착 후 맵 이동을 선택하세요/);
  assert.doesNotMatch(movingHelp(), /2칸/);
  assert.match(JSON.stringify(FieldSelection({state,selected:gate,disabled:false,now:0,walking})), /남은 경로 2칸/);
  walking.stopping = true;
  assert.match(movingHelp(), /연결 지점까지 2칸/);
  walking.stopping = false;
  walking.route = [{column:1,row:0}];
  assert.match(movingHelp(), /연결 지점까지 2칸/);
  state.map.safeTown = false;
  state.map.id = "field";
  gate.targetSafeTown = true;
  state.map.guardCenters = [{id:'guard', cityId:gate.target, connectionId:gate.id,
    mapId:state.map.id, name:'경비센터', position:gate}];
  assert.match(help(), /입장 서류/);
  assert.doesNotMatch(help(), /2칸/);
  state.me.openWorldOnly = true;
  assert.doesNotMatch(help(), /입장 서류/);
  assert.match(help(), /도착 후 맵 이동을 선택하세요/);
  state.me.position = {column:gate.column,row:gate.row};
  assert.match(help(), /연결 지점에 도착했습니다/);
});

test('수동 휴식 중 연결 지점 이동을 막고 자동 회복 중에는 허용한다', () => {
  const state = createSelectionFixture();
  const gate = {id:'north',column:2,row:0,target:'city',targetName:'도시',targetSafeTown:true};
  state.map.connections = [gate];
  state.me.fp = 1;
  for (const active of [true,false]) {
    state.me.fieldRest = {active, automatic:!active};
    const exitButton={current:null};
    const panel = FieldSelection({state,selected:gate,exitButton,disabled:false,now:0,walking:null,
      select(){},command(){},walk(){},stop(){}});
    const move = collectActionButtons(panel).find(button => !button.props['aria-label']);
    assert.equal(move.ref,exitButton);
    assert.equal(move.props['aria-describedby'],'field-exit-details');
    assert.equal(move.props.disabled,active);
    assert.equal(JSON.stringify(panel).includes('휴식 스위치'),active);
    assert.match(JSON.stringify(panel), /최소 1 FP 부족/);
    assert.ok(JSON.stringify(panel).includes('연결 지점으로 이동'));
  }
});

test('도시 입구는 해당 도시의 유효 서류와 만료일을 우선 표시한다', () => {
  const state=createSelectionFixture([]);
  const gate={id:'gate',column:0,row:0,target:'city',targetName:'도시',targetSafeTown:true};
  state.map.id='field';
  state.map.connections=[gate];
  state.map.guardCenters=[{id:'guard',cityId:'city',connectionId:'gate',mapId:'field',name:'경비센터',position:state.me.position}];
  const record={cityId:'city',status:'VALID',expiresAt:100};
  const render=(now)=>JSON.stringify(FieldSelection({state,selected:gate,disabled:false,now,walking:null,
    select(){},command(){},walk(){},stop(){}}));
  state.me.citizenshipSummary={records:[{...record,cityId:'other'}]};
  state.me.travelerPermitSummary={records:[record]};
  assert.match(render(99),/여행자증명서로 입장 가능 · 만료/);
  assert.match(render(100),/입장 서류 필요/);
  assert.doesNotMatch(render(100),/맵 이동 가능|도시 이동/);
  assert.doesNotMatch(JSON.stringify(FieldLocationHelp({state,selected:gate})),/다음 맵으로 이동/);
  state.me.citizenshipSummary.records=[record];
  assert.match(render(90),/시민권으로 입장 가능 · 만료/);
  delete state.me.travelerPermitSummary;
  assert.doesNotMatch(render(100),/입장 서류 필요/);
});

test('도시 출발 전 서류가 필요한 경우에만 해당 경비센터 발급료를 안내한다',()=>{
  const state=createSelectionFixture([]);
  const gate={id:'gate',column:2,row:0,target:'city',targetName:'도시',targetSafeTown:true};
  state.map.id='field';
  state.map.connections=[gate];
  state.map.guardCenters=[{id:'guard',cityId:'city',connectionId:'gate',mapId:'field',name:'경비센터',position:gate}];
  const render=()=>JSON.stringify(FieldSelection({state,selected:gate,disabled:false,now:90,walking:null,
    select(){},command(){},walk(){},stop(){}}));
  state.me.citizenshipSummary={records:[]};
  assert.doesNotMatch(render(),/발급료/);
  state.me.travelerPermitSummary={records:[]};
  state.me.travelerPayment={guardCenterId:'other',priceP:9,materials:[]};
  assert.match(render(),/발급료 5P.*현금이나 재료/);
  state.me.travelerPayment.guardCenterId='guard';
  assert.match(render(),/발급료 9P/);
  state.me.travelerPermitSummary.records=[{cityId:'city',status:'VALID',expiresAt:100}];
  assert.doesNotMatch(render(),/발급료/);
  state.me.travelerPermitSummary.records=[];
  state.me.openWorldOnly=true;
  assert.doesNotMatch(render(),/발급료/);
});

test('1-23 보호 지점의 선택 단계에서 도착한 플레이어에게 복귀를 요구하지 않는다',()=>{
  const state=createSelectionFixture([]);
  state.map.id='town';
  state.me.position={column:12,row:12};
  const region={position:{mapId:'town',column:12,row:12}};
  const step={status:'WAIT_CHOICE',op:'choice',requestId:'choice-23',region};
  state.me.storyPrologue=step;
  const label=()=>collectActionButtons(useFieldShortcutButtons({state,selected:null,select(){}}))[0].props['aria-label'];
  assert.match(label(),/다음 행동을 선택하세요.*0칸/);
  assert.doesNotMatch(label(),/돌아간|목적지 확인|이동해/);
  state.me.position={column:11,row:12};
  assert.match(label(),/목적지로 이동해/);
  region.cells=[region.position,state.me.position];
  assert.doesNotMatch(label(),/이동해/);
  step.objective='생존자에게 답한다';
  assert.match(label(),/생존자에게 답한다/);
});

test('입구가 겹쳐도 명시적으로 고른 건물만 열고 사라진 대상은 다른 시설로 대체하지 않는다', () => {
  const currentGameState = createSelectionFixture();
  Object.assign(currentGameState, {generation: 1, epoch: 1, location: {id: 'city'}});
  Object.assign(currentGameState.me, {id: 'hero'});
  const sharedEntrancePosition = {column: 0, row: 0};
  currentGameState.map.buildings = ['first', 'second:branch'].map((currentBuildingId, currentBuildingIndex) => ({
    id: currentBuildingId, facilityKind: 'guild', facilityId: currentBuildingId,
    origin: {column: currentBuildingIndex, row: 1}, width: 1, height: 1, entrance: sharedEntrancePosition,
  }));
  function collectBuildingIdentifiers(currentRenderedNode) {
    if (Array.isArray(currentRenderedNode)) return currentRenderedNode.flatMap(collectBuildingIdentifiers);
    if (!currentRenderedNode?.props) return [];
    if (currentRenderedNode.props.currentBuildingDefinition) return [currentRenderedNode.props.currentBuildingDefinition.id];
    return collectBuildingIdentifiers(currentRenderedNode.props.children);
  }
  function selectedBuildingIdentifiers(chosenFieldTarget) {
    return collectBuildingIdentifiers(FieldSelection({
      state: currentGameState, selected: sharedEntrancePosition, chosenFieldTarget, disabled: false,
      walking: null, gameSessionClient: {state: currentGameState},
    }));
  }
  assert.deepEqual(selectedBuildingIdentifiers(undefined), ['first']);
  assert.deepEqual(selectedBuildingIdentifiers('building:second:branch'), ['second:branch']);
  assert.deepEqual(selectedBuildingIdentifiers('building:missing'), []);
  assert.deepEqual(selectedBuildingIdentifiers('monster:first'), []);
});

test('이야기 목적지에서 주변 목록이나 지도에서 고른 몬스터가 조우 대상으로 우선한다', () => {
  assert.equal(hasMonsterSelection('slime', ''), true);
  assert.equal(hasMonsterSelection(undefined, 'monster:slime'), true);
  assert.equal(hasMonsterSelection(undefined, ''), false);
  assert.equal(hasMonsterSelection(undefined, 'connection:gate'), false);
});

test('출구에 도착해도 서버 연결 대기·휴식·파티 제한 중에는 이동 가능 안내를 숨긴다',()=>{
  const state=createSelectionFixture([]);
  const gate={id:'exit',column:0,row:0,target:'forest',targetName:'숲'};
  state.map.connections=[gate];
  for(const [disabled,active,partyId,available] of [
    [true,false,null,false],[false,true,null,false],[false,false,'party',false],[false,false,null,true],
  ]){
    Object.assign(state.me,{partyId,fieldRest:{active}});
    const panel=FieldSelection({state,selected:gate,disabled,disabledReason:'연결 대기',now:0,walking:null,
      select(){},command(){},walk(){},stop(){}});
    const travel=collectActionButtons(panel).find(button=>button.props['aria-describedby']==='field-exit-details');
    assert.equal(travel.props.disabled,!available);
    assert.equal(JSON.stringify(panel).includes(fieldMessageCatalog.arrivalCompact),available);
  }
  assert.equal(fieldMessageCatalog.destinationArrival,'연결 지점에 도착했습니다.');
});

test('가람편 목표는 우회 경로 길이를 표시하고 진입 칸에 서면 현재 위치로 안내한다',()=>{
  const state=createSelectionFixture();
  state.map.id='quarry';
  state.map.blocked=[{column:1,row:0}];
  const position={mapId:'quarry',column:2,row:0};
  state.me.storyPrologue={status:'WAIT_EVENT',op:'arrive',requestId:'bridge',region:{position,label:'다리'}};
  const shortcut=()=>collectActionButtons(useFieldShortcutButtons({state,selected:position,select(){}}))[0];
  assert.equal(shortcut().props['aria-label'],'다리 · 경로 4칸');
  assert.match(JSON.stringify(shortcut().props.children),/경로 4칸/);
  state.me.position=position;
  assert.equal(shortcut().props['aria-label'],'다리 · 현재 위치');
  state.me.position={column:0,row:0};
  state.map.blocked.push({column:0,row:1});
  assert.equal(shortcut().props['aria-label'],'다리 · 격자 거리 2칸');
});

test('전투 바로가기는 행동명을 우선하고 행동명이 없으면 전체 목표를 유지한다',()=>{
  const state=createSelectionFixture([]);
  state.map.id='quarry';
  const position={mapId:'quarry',column:1,row:0};
  for(const label of ['경계조를 제압한다',undefined]){
    const objective='경계조를 제압한다. 남은 보관함은 불길 밖에 있다.';
    state.me.storyPrologue={status:'WAIT_BATTLE',op:'battle',requestId:'guard',region:{position},objective,label};
    const [shortcut]=collectActionButtons(useFieldShortcutButtons({state,selected:null,select(){}}));
    assert.equal(shortcut.props['aria-label'],(label??objective)+' · 경로 1칸');
  }
});

test("로딩 창이 중지를 맡으면 필드 카드에 중지 버튼을 중복 표시하지 않는다", () => {
  const walkingProgressPanel = FieldSelection({state:createSelectionFixture(), selected:{column:3,row:0},
    disabled:true, now:0, walking:{completed:1,total:3,stopping:false}, walk(){}, select(){}, command(){}});
  assert.equal(collectActionButtons(walkingProgressPanel).length, 0);
});

test('이동 중지 전에도 진행 중인 칸까지 이동함을 알리고 요청 후 중복 입력을 막는다', () => {
  for (const stopping of [false, true]) {
    const panel = FieldSelection({
      state: createSelectionFixture(), selected: { column: 3, row: 0 }, disabled: false, now: 0,
      select() {}, command() {}, walking: { completed: 1, total: 3, stopping }, walk() {}, stop() {},
    });
    const status = panel.props.children.find(child => child?.props?.role === 'status');
    assert.equal(status.props.children.join(''), stopping
      ? '1 / 3칸 이동 · 진행 중인 한 칸을 마치면 멈춥니다.'
      : '1 / 3칸 이동 · 중지를 누르면 이동 중인 칸에서 멈춰요.');
    const [stopButton] = collectActionButtons(panel);
    assert.equal(stopButton.props.disabled, stopping);
  }
});

test('같은 이름과 거리의 몬스터는 좌표로 구별하고 단독 이름은 간결하게 유지한다', () => {
  const slime = {id:'a',name:'슬라임',state:'AVAILABLE',position:{column:2,row:0}};
  const state = createSelectionFixture([slime,{...slime,id:'b',position:{column:0,row:2}}]);
  const labels = () => collectActionButtons(useFieldShortcutButtons({state,selected:null,select(){}}))
    .map(button => button.props['aria-label']);
  assert.deepEqual(labels(), ['슬라임 · 격자 거리 2칸 · (2, 0)', '슬라임 · 격자 거리 2칸 · (0, 2)']);
  state.monsters.pop();
  assert.deepEqual(labels(), ['슬라임 · 격자 거리 2칸']);
  state.monsters[0].disposition = 'AGGRESSIVE';
  assert.deepEqual(labels(), ['슬라임 · 선공 · 격자 거리 2칸']);
});

test('추적 카드에는 실제 접근 대상만 표시하고 대상이 사라지면 이름을 지운다', () => {
  const monster = {id:'tracked',name:'갈대등벌레',state:'AVAILABLE',disposition:'AGGRESSIVE',position:{column:2,row:0}};
  const state = createSelectionFixture([{...monster,id:'other',name:'슬라임'}, monster]);
  const walking = {completed:0,total:1,stopping:false,approachRoute:[{column:1,row:0}],approachMonsterId:monster.id};
  const render = () => JSON.stringify(FieldSelection({state,selected:null,disabled:false,now:0,walking,stop(){}}));
  assert.match(render(), /갈대등벌레 · 선공/);
  state.monsters.pop();
  assert.doesNotMatch(render(), /갈대등벌레|슬라임/);
});

test('추적 중에는 최신 경로 비용을 표시하고 중지 요청 후에는 숨긴다',()=>{
  const approachRoute=[{column:1,row:0},{column:2,row:0}];
  function estimate(stopping, state = createSelectionFixture()) {
    const panel=FieldSelection({state,selected:null,disabled:false,now:0,
      walking:{completed:1,total:3,stopping,approachRoute},stop(){}});
    return panel.props.children.find(child=>child?.type==='small')?.props.children;
  }
  assert.equal(estimate(false),'남은 경로 2칸 · 2~4 FP · 평균 2.2');
  assert.equal(estimate(true),undefined);
  const fixed = createSelectionFixture();
  fixed.map.movementCosts.rows[0].fp.extraCost = 0;
  assert.equal(estimate(false, fixed), '남은 경로 2칸 · 소모 2 FP');
});

test('목표와 슬라임이 같은 칸이면 선택한 바로가기만 강조한다', () => {
  const position = {column:2,row:2};
  const state = createSelectionFixture([{id:'slime',name:'슬라임',state:'AVAILABLE',position}]);
  state.map.id = 'quarry';
  state.me.storyPrologue = {status:'WAIT_EVENT',op:'arrive',requestId:'entry',
    region:{position:{...position,mapId:state.map.id},label:'배수 통로'}};
  const pressed = (selected,selectedMonsterId) => collectActionButtons(
    useFieldShortcutButtons({state,selected,selectedMonsterId,select(){}})
  ).map(button=>button.props['aria-pressed']);
  assert.deepEqual(pressed(null),[false,false]);
  assert.deepEqual(pressed(position),[true,false]);
  assert.deepEqual(pressed(position,'slime'),[false,true]);
  assert.deepEqual(pressed(position,'gone'),[false,false]);
});

test('슬라임의 거리 순위가 바뀌어도 누른 칸은 유지하고 사라진 대상만 교체한다', () => {
  const slime = {id:'a',name:'슬라임',state:'AVAILABLE',position:{column:2,row:0}};
  const state = createSelectionFixture([slime,{...slime,id:'b',position:{column:0,row:3}}]);
  const slots = {ids:[]};
  const buttons = () => collectActionButtons(useFieldShortcutButtons({state,selected:null,selectedMonsterId:'a',select(){}},slots));
  assert.equal(buttons()[0].props['aria-pressed'],true);
  state.monsters[1].position.row = 1;
  const moved = buttons();
  assert.equal(moved[0].props['aria-pressed'],true);
  assert.match(moved[1].props['aria-label'],/1칸/);
  state.monsters[0].id = 'c';
  assert.equal(buttons()[0].props['aria-pressed'],false);
  assert.match(buttons()[1].props['aria-label'],/1칸/);
});

test('경로 이동 중에는 중지 버튼이 초점을 받고 중지 요청 중에는 재입력을 막는다', () => {
  const stopButton = {current:null};
  for (const stopping of [false,true]) {
    const panel = FieldSelection({state:createSelectionFixture(),selected:null,disabled:true,now:0,
      walking:{completed:0,total:1,stopping,route:[{column:1,row:0}]},stopButton,stop(){}});
    const stop = collectActionButtons(panel).find(button=>button.ref===stopButton);
    assert.equal(stop.props.disabled,stopping);
  }
});

test('일반 이동은 완료된 칸을 빼고 남은 FP를 표시하며 중지 후에는 비용을 숨긴다',()=>{
  const route=[{column:1,row:0},{column:2,row:0}];
  function heading(completed,stopping=false) {
    const panel=FieldSelection({state:createSelectionFixture(),selected:null,disabled:false,now:0,
      walking:{completed,total:route.length,stopping,route},stop(){}});
    return panel.props.children[0].props.children[0].props.children[1].props.children;
  }
  assert.equal(heading(0),'남은 경로 2칸 · 2~4 FP · 평균 2.2');
  assert.equal(heading(1),'남은 경로 1칸 · 1~2 FP · 평균 1.1');
  assert.doesNotMatch(heading(1,true),/FP/);
  assert.doesNotMatch(heading(2),/FP/);
});

test('출구 이동 중에는 선택 변경과 관계없이 실제 경로 끝의 지역명을 유지한다', () => {
  const state = createSelectionFixture();
  const exit = {id:'east',target:'orchard',targetName:'과수원',column:2,row:0};
  state.map.connections = [exit];
  const first = {column:1,row:0};
  function caption(route, selected) {
    const panel = FieldSelection({state,selected,disabled:true,now:0,
      walking:{completed:1,total:route.length,route,stopping:false},stop(){}});
    return panel.props.children[0].props.children[0].props.children[0].props.children;
  }
  assert.equal(caption([first,exit],first),'과수원 연결 지점으로 이동 중');
  assert.equal(caption([first],exit),'이동 중');
});

test('가까운 몬스터가 세 마리여도 선택한 먼 출구를 표시하고 해제하면 복원한다', () => {
  const state = createSelectionFixture([1,2,3].map(column => ({
    id:String(column), name:'슬라임', state:'AVAILABLE', position:{column,row:0},
  })));
  const gate = {id:'city-gate', column:0, row:15, target:'city', targetName:'곡온벌', targetSafeTown:true};
  state.map.connections = [gate];
  const slots = {ids:[]};
  const buttons = selected => collectActionButtons(useFieldShortcutButtons({state, selected, select(){}}, slots));
  assert.equal(buttons(null).length, 3);
  const selected = buttons(gate);
  assert.equal(selected.length, 3);
  assert.match(selected[2].props['aria-label'], /곡온벌.*15칸/);
  assert.equal(selected[2].props['aria-pressed'], true);
  assert.match(JSON.stringify(selected[2].props.children), /격자 거리 15칸/);
  assert.ok(buttons(null).every(button => button.props['aria-label'].includes('슬라임')));
});

test('경로 기본 비용 부족과 추가 소모 위험을 구분하고 최대 비용을 충족하면 경고하지 않는다', () => {
  const route = {base:15, max:25};
  assert.match(routeFpWarning(route,15), /추가 소모/);
  assert.match(routeFpWarning(route,16), /보유 16 FP.*추가 소모.*멈출 수 있습니다/);
  assert.equal(routeFpWarning(route,25),null);
  assert.match(routeFpWarning({base:20,max:25},11), /보유 11 FP.*최소 9 FP 부족.*멈출 수 있습니다/);
  assert.equal(routeFpWarning({base:20,max:20},20),null);
  assert.equal(routeFpWarning({base:0,max:0},0),null);
  assert.equal(routeFpWarning(route,undefined),null);
});

test('주변 탐색은 같은 칸의 몬스터와 인접한 몬스터를 구분한다',()=>{
  const state=createSelectionFixture([0,1].map(column=>({
    id:String(column),name:'슬라임',position:{column,row:0},state:'AVAILABLE',disposition:'PASSIVE',
  })));
  const [here,adjacent]=collectActionButtons(FieldPanel({state,select:()=>{}}));
  assert.match(JSON.stringify(here.props.children),/현재 위치/);
  assert.doesNotMatch(JSON.stringify(here.props.children),/인접/);
  assert.match(JSON.stringify(adjacent.props.children),/인접/);
});

test('주변 탐색에서 동명 몬스터를 좌표로 구분하고 선택한 개체를 지도에 표시한다',()=>{
  const state=createSelectionFixture([3,1].map(column=>({
    id:String(column),name:'슬라임',position:{column,row:0},state:'AVAILABLE',disposition:'PASSIVE',
  })));
  let picked;
  const buttons=collectActionButtons(FieldPanel({state,selectedMonsterId:'3',select:(...args)=>{picked=args;}}));
  assert.match(JSON.stringify(buttons[0].props.children),/\(1, 0\)/);
  assert.match(JSON.stringify(buttons[1].props.children),/\(3, 0\)/);
  assert.equal(buttons[1].props['aria-pressed'],true);
  buttons[0].props.onClick();
  assert.deepEqual(picked,[{column:1,row:0},'1']);
});

test('오픈월드 현장 이동은 다음 지역 유형과 현재 출구까지의 남은 칸과 비용을 표시한다',()=>{
  for (const [targetSafeTown,kind] of [[true,'마을필드'],[false,'야외필드']]) {
    const state=createSelectionFixture();
    state.me.openWorldOnly=true;
    state.me.worldDestination={mapId:'far',revision:1};
    const gate={id:'east',target:'next',targetName:'별우물',targetSafeTown,column:2,row:0};
    state.map.connections=[gate];
    const label=`별우물 (${kind})`;
    const render=(selected,walking=null)=>FieldSelection({state,selected,walking,disabled:false,now:0,
      select(){},command(){},walk(){},stop(){}});
    const preview=JSON.stringify(render(gate));
    assert.ok(preview.includes(label+' 방면 출구까지 걷기'));
    assert.match(preview,/현재 출구까지 · 2~4 FP · 평균 2.2/);
    assert.doesNotMatch(preview,/104.75|최종 목적지/);
    const walk={completed:1,total:2,stopping:false,route:[{column:1,row:0},gate]};
    const moving=JSON.stringify(render(null,walk));
    assert.ok(moving.includes(label+' 연결 지점으로 이동 중'));
    assert.match(moving,/현재 출구까지 1칸 남음 · 1~2 FP · 평균 1.1/);
    const stopped=JSON.stringify(render(null,{...walk,stopping:true}));
    assert.doesNotMatch(stopped,/별우물|현재 출구까지/);
    state.me.position={column:2,row:0};
    const arrival=JSON.stringify(render(gate));
    assert.ok(arrival.includes(label+' 이동'));
    assert.doesNotMatch(arrival,/현재 출구까지/);
    assert.equal(render(null),null);
    state.me.openWorldOnly=false;
    assert.ok(JSON.stringify(render(gate)).includes('별우물 이동'));
  }
});

test('오픈월드 무료 도시를 지나 유료 출구에서 FP가 부족할 때만 재출발 방법을 안내한다',()=>{
  const state=createSelectionFixture();
  Object.assign(state.me,{openWorldOnly:true,fp:0});
  const gate={id:'east',column:2,row:0,target:'next',targetName:'바람 구릉',targetSafeTown:false};
  state.map.connections=[gate];
  for(const [safeTown,fp,blocked] of [[true,0,false],[false,0,true],[false,1,false]]){
    state.map.safeTown=safeTown;
    state.me.fp=fp;
    const panel=FieldSelection({state,selected:gate,disabled:false,now:0,walking:null,
      select(){},command(){},walk(){},stop(){}});
    const move=collectActionButtons(panel).find(button=>!button.props['aria-label']);
    assert.equal(move.props.disabled,blocked);
    assert.equal(JSON.stringify(panel).includes('현재 위치에서 출발하세요'),blocked);
    if(blocked) assert.match(JSON.stringify(panel),/3분마다 1 FP.*바람 구릉.*출구까지 걷기/);
  }
});

function renderWorldWalk(fp, configure = () => {}) {
  const state = createSelectionFixture([{id:'m',name:'나방',position:{column:2,row:2},state:'AVAILABLE',disposition:'AGGRESSIVE'}]);
  Object.assign(state.me,{openWorldOnly:true,fp,fpNextChargeAt:160});
  const gate = {id:'east',column:2,row:0,target:'next',targetName:'별우물',targetSafeTown:true};
  state.map.connections=[gate];
  configure(state);
  const panel = FieldSelection({state,selected:gate,disabled:false,now:100,walking:null,
    select(){},command(){},walk(){},stop(){}});
  const move = collectActionButtons(panel).find(button => !button.props['aria-label']);
  return {text:JSON.stringify(panel),disabled:move.props.disabled};
}

test('오픈월드는 0 FP 회복과 다음 유료 한 칸을 구분한다',()=>{
  for(const fp of [-2,-1,0,1]){
    const {text,disabled}=renderWorldWalk(fp);
    assert.equal(disabled,fp<1);
    assert.equal(text.includes('FP가 음수'),fp<0);
    assert.equal(text.includes('현재 위치에서 출발하세요'),fp===0);
    assert.equal(text.includes('0 FP까지'),fp<0);
    if(fp<0) assert.ok(text.includes(`0 FP까지 ${1+(-fp-1)*3}분 0초`));
    if(fp<1) assert.ok(text.includes(`다음 칸 1 FP까지 ${1-fp*3}분 0초`));
    else assert.doesNotMatch(text,/다음 칸 1 FP까지/);
    const town=renderWorldWalk(fp,s=>{s.map.safeTown=true;});
    assert.equal(town.disabled,fp<0);
    assert.doesNotMatch(town.text,/다음 칸 1 FP까지|선공을 받으면/);
  }
  const costly=renderWorldWalk(1,s=>{s.map.movementCosts.rows[0].fp.baseCost=2;});
  assert.match(costly.text,/다음 칸 2 FP까지 1분 0초/);
  assert.equal(costly.disabled,true);
  for(const at of [null,90]){
    const {text}=renderWorldWalk(-1,s=>{s.me.fpNextChargeAt=at;});
    assert.match(text,/다음 칸은 1 FP부터/);
    assert.doesNotMatch(text,/0 FP까지/);
  }
});

test('현재 경로에 가까운 선공 몬스터가 있을 때만 조건부 턴 비용을 안내한다',()=>{
  assert.match(renderWorldWalk(1).text,/선공을 받으면 이동 비용과 별도로 내 턴마다 1 FP/);
  for(const configure of [
    s=>{s.me.openWorldOnly=false;},s=>{s.me.partyId='party';},s=>{s.map.safeRadius=2;},
    s=>{s.monsters=[];},s=>{s.monsters[0].position.row=3;},
    s=>{s.monsters[0].state='COOLDOWN';},s=>{s.monsters[0].disposition='PASSIVE';},
    s=>{s.map.bridges=[{start:{column:1,row:1},end:{column:3,row:1}}];},
    ...['road','dirt-road','stone-road'].map(tile=>s=>{
      s.map.terrainRows[1]='ggrg';
      s.map.terrainCodes.r=tile;
      s.map.movementCosts.rows.push({...s.map.movementCosts.rows[0],tileId:tile});
    }),
  ]) assert.doesNotMatch(renderWorldWalk(1,configure).text,/선공을 받으면/,String(configure));
});

test('도착한 출구 경고는 현재 칸에만 붙고 기본 선택 도움말을 유지한다',()=>{
  const state=createSelectionFixture();
  state.me.openWorldOnly=true;
  const gate={id:'exit',target:'plain',column:0,row:0,roadProtection:{here:false,arrival:true}};
  state.map.connections=[gate];
  const render=()=>JSON.stringify(FieldSelectionHelp({currentFieldState:state,selectedFieldPosition:null}));
  assert.ok(render().includes(appMessageCatalog.fieldPickHint));
  assert.equal(render().split(appMessageCatalog.routeStartOutside).length,2);
  state.me.position={column:1,row:0};
  assert.ok(!render().includes(appMessageCatalog.routeStartOutside));
  state.me.position={column:0,row:0};
  state.me.openWorldOnly=false;
  assert.ok(!render().includes(appMessageCatalog.routeStartOutside));
  state.me.openWorldOnly=true;
  delete gate.roadProtection;
  assert.ok(!render().includes(appMessageCatalog.routeStartOutside));
});

test('건너편 도로 안내가 휴식·파티·동기화 제한 사유를 가리거나 전환을 허용하지 않는다',()=>{
  const state=createSelectionFixture();
  state.me.openWorldOnly=true;
  const gate={id:'exit',target:'plain',column:0,row:0,roadProtection:{here:true,arrival:false}};
  state.map.connections=[gate];
  function display(disabled=false){
    return FieldSelection({state,selected:state.me.position,disabled,disabledReason:'동기화 중',walking:null,now:0});
  }
  assert.ok(JSON.stringify(display()).includes(fieldMessageCatalog.arrivalOutsideRoad));
  for(const [values,disabled,reason] of [
    [{partyId:'party'},false,fieldMessageCatalog.partyTravelBlocked],
    [{fieldRest:{active:true}},false,fieldMessageCatalog.stopRestToMove],
    [{},true,'동기화 중'],
  ]){
    Object.assign(state.me,{partyId:null,fieldRest:null},values);
    const view=display(disabled);
    const button=collectActionButtons(view).find(node=>node.props['aria-describedby']);
    assert.ok(button.props.disabled);
    assert.equal(button.props.title,reason);
    assert.ok(!JSON.stringify(view).includes(fieldMessageCatalog.arrivalOutsideRoad));
  }
  delete gate.roadProtection;
  assert.ok(JSON.stringify(display()).includes(fieldMessageCatalog.arrivalCompact));
});

test('주변 출구에서 최소 부족량과 추가 소모 위험을 구분하고 현재 위치와 무료 경로는 제외한다', () => {
  const state = createSelectionFixture();
  state.map.connections = [
    {id:'here',column:0,row:0,target:'home'},
    {id:'far',column:2,row:0,target:'lake'},
  ];
  const exits = () => collectActionButtons(FieldPanel({state,select:()=>{}})).map(button => JSON.stringify(button));
  state.me.fp = 1;
  const [here, far] = exits();
  assert.doesNotMatch(here, /부족/);
  assert.match(far, /최소 1 FP 부족/);
  state.me.fp = 2;
  assert.match(exits()[1], /추가 소모 시 FP 부족 가능/);
  state.me.fp = 4;
  assert.doesNotMatch(exits()[1], /부족/);
  state.me.fp = undefined;
  assert.doesNotMatch(exits()[1], /부족/);
  state.me.fp = -1;
  state.map.safeTown = true;
  assert.doesNotMatch(exits()[1], /부족/);
});

test('야외 탐색 대상이 없을 때만 연결된 출구를 펼치고 거리순 설명을 생략한다',()=>{
  const state=createSelectionFixture();
  const render=()=>FieldPanel({state,select(){}});
  const exits=()=>render().props.children.find(node=>node?.type==='details' && node.props.class==='field-details');
  state.map.connections=[{column:1,row:0,id:'gate',target:'map',targetName:'지역'}];
  assert.equal(exits().props.open,true);
  assert.match(JSON.stringify(render()),/표시할 몬스터가 없습니다/);
  assert.doesNotMatch(JSON.stringify(render()),/격자 거리순/);
  state.map.safeTown=true;
  assert.equal(exits().props.open,false);
  state.map.safeTown=false;
  state.monsters=[{id:'1',name:'슬라임',position:{column:1,row:0},state:'AVAILABLE',disposition:'PASSIVE'}];
  assert.equal(exits().props.open,false);
  assert.match(JSON.stringify(render()),/격자 거리순/);
  state.monsters=[];
  state.map.connections=[];
  assert.equal(exits().props.open,false);
});

test('주변 출구는 현재 칸부터 가까운 순으로 보여 주고 동거리 순서와 원본을 유지한다',()=>{
  const state = createSelectionFixture();
  state.map.connections = [[3,3],[1,0],[0,1],[0,0]].map(([column,row],i)=>({
    column,row,id:'gate'+i,target:'map'+i,targetName:'지역'+i,
  }));
  let picked;
  const buttons = collectActionButtons(FieldPanel({state,select:gate=>{picked=gate;}}));
  assert.deepEqual(buttons.map(button=>button.key),['gate3','gate1','gate2','gate0']);
  buttons[0].props.onClick();
  assert.equal(picked.id,'gate3');
  assert.equal(state.map.connections[0].id,'gate0');
});

test('도시 시설은 현 위치와 실제 도보 거리 순으로 표시하고 도달할 수 없는 입구는 마지막에 둔다',()=>{
  const state = createSelectionFixture();
  state.map.safeTown = true;
  state.map.connections = [];
  state.map.blocked = [{column:1,row:0}];
  state.map.buildings = [[1,0],[2,0],[0,3],[1,2],[0,0]].map(([column,row],index)=>({
    id:'site'+index, facilityKind:'guild', facilityId:'guild', entrance:{column,row},
  }));
  let picked;
  const buttons = () => collectActionButtons(FieldPanel({state,select:cell=>{picked=cell;}}));
  const sorted = buttons();
  assert.deepEqual(sorted.map(button=>button.key),['site4','site2','site3','site1','site0']);
  sorted[1].props.onClick();
  assert.deepEqual(picked,{column:0,row:3});
  state.map.safeTown = false;
  assert.deepEqual(buttons().map(button=>button.key),['site0','site1','site2','site3','site4']);
});

test('도시 출구 선택은 실제 우회 거리와 무료 이동을 표시하고 도착 후 숨긴다',()=>{
  const state=createSelectionFixture();
  const gate={column:2,row:0,id:'exit',target:'field',targetName:'초원'};
  state.map.safeTown=true;
  state.map.connections=[gate];
  state.map.blocked=[{column:1,row:0}];
  const render=()=>JSON.stringify(FieldSelection({state,selected:gate,disabled:false,walking:null}));
  assert.match(render(),/경로 4칸 · 소모 0 FP/);
  state.me.openWorldOnly=true;
  assert.match(render(),/현재 출구까지 · 경로 4칸 · 소모 0 FP/);
  state.me.position=gate;
  assert.doesNotMatch(render(),/경로 4칸|소모 0 FP/);
});

test('마을 건물은 우회한 출입구 경로와 무료 이동을 표시하고 도착하면 경로를 숨긴다',()=>{
  const state = createSelectionFixture();
  const entrance = {column:2,row:0};
  state.map.safeTown = true;
  state.map.blocked = [{column:1,row:0}];
  state.map.buildings = [{id:'guild',facilityKind:'guild',facilityId:'guild',
    origin:{column:2,row:2},width:1,height:1,entrance}];
  const facilityArrival = {current:null};
  const render = () => JSON.stringify(FieldSelection({state,selected:entrance,disabled:false,walking:null,facilityArrival}),
    (key,value)=>value===facilityArrival ? 'arrivalFocus' : value);
  assert.doesNotMatch(render(), /arrivalFocus/);
  assert.match(render(), /경로 4칸 · 소모 0 FP/);
  state.me.position = entrance;
  assert.match(render(), /출입구에 도착했습니다/);
  assert.match(render(), /arrivalFocus/);
  assert.doesNotMatch(render(), /경로 4칸/);
});

test('건물 이동 안내는 선택한 입구가 실제 경로 끝과 일치할 때만 표시한다',()=>{
  const state = createSelectionFixture();
  const entrance = {column:1,row:0};
  state.map.buildings = [{id:'guild',name:'길드 회관',facilityKind:'guild',facilityId:'guild',
    origin:{column:1,row:1},width:1,height:1,entrance}];
  const render = end => JSON.stringify(FieldSelection({state,selected:entrance,disabled:false,
    walking:{completed:0,total:1,stopping:false,route:[end]}}));
  assert.match(render(entrance), /길드 회관 · 이동 중/);
  assert.doesNotMatch(render({column:0,row:1}), /길드 회관/);
});

test('오픈월드 조우는 회복과 휴식 종료를 기다리고 이전 캐릭터의 선택을 재사용하지 않는다', () => {
  for (const column of [1,3]) {
    const position={column,row:1};
    const state=createSelectionFixture([{id:'slime',name:'슬라임',state:'AVAILABLE',position}]);
    Object.assign(state,{generation:1,epoch:2,location:{id:'meadow'}});
    Object.assign(state.me,{id:'hero',openWorldOnly:true,position:{column:0,row:1},hp:1,maxHp:25});
    const client={state};
    const calls=[];
    const render=()=>FieldSelection({
      state:client.state, selected:position, gameSessionClient:client, disabled:false, walking:null,
      command:(path,body)=>calls.push([path,body.monsterId]), encounter:id=>calls.push(['approach',id]),
    });
    const action=()=>collectActionButtons(render()).find(button=>!button.props['aria-label']).props;
    const before=action();
    assert.equal(before.disabled,false);
    for (const [active,healthRecoveryPending] of [[true,true],[false,true],[true,false]]) {
      client.state={...state,me:{...state.me,fieldRest:{active},healthRecoveryPending}};
      assert.equal(action().disabled,true);
      if (healthRecoveryPending) assert.match(JSON.stringify(render()),/13/);
      else assert.ok(JSON.stringify(render()).includes(fieldMessageCatalog.stopRestToEncounter));
      before.onClick();
      action().onClick();
    }
    for (const latest of [null,{...state,generation:2},{...state,me:{...state.me,id:'other'}},
      {...state,me:{...state.me,mode:'RESERVED'}}]) {
      client.state=latest;
      before.onClick();
    }
    assert.deepEqual(calls,[]);
    client.state=state;
    action().onClick();
    assert.deepEqual(calls,[[column===1?'/v1/game/encounters/reserve':'approach','slime']]);
  }
});

test('도시 주변 목록은 출입구와 출구까지 우회한 경로를 표시하고 현재 위치는 구분한다',()=>{
  const state=createSelectionFixture();
  const entrance={column:2,row:0};
  Object.assign(state.map,{safeTown:true,blocked:[{column:1,row:0}],
    buildings:[{id:'guild',facilityKind:'guild',facilityId:'guild',name:'길드',entrance,
      origin:{column:2,row:2},width:1,height:1}],
    connections:[{id:'exit',column:3,row:0,target:'field',targetName:'초원'}]});
  const list=()=>collectActionButtons(FieldPanel({state,select(){}}));
  const label=key=>JSON.stringify(list().find(button=>button.key===key).props.children);
  assert.match(label('guild'),/경로 4칸 · 소모 0 FP/);
  assert.match(label('exit'),/경로 5칸 · 소모 0 FP/);
  state.me.position=entrance;
  assert.match(label('guild'),/현재 위치/);
  assert.equal(list().find(button=>button.key==='guild').props['aria-current'],'location');
  state.me.position={column:0,row:0};
  state.map.blocked.push({column:0,row:1});
  assert.match(label('guild'),/접근 가능한 경로가 없습니다/);
});

test('출구를 선택한 뒤에도 격자 거리보다 긴 우회 경로를 구분한다',()=>{
  const state=createSelectionFixture();
  const selected={column:2,row:0};
  state.map.connections=[{...selected,id:'exit',target:'town',targetName:'마을'}];
  const panel=()=>JSON.stringify(FieldSelection({state,selected,disabled:false,now:0,walking:null}));
  state.map.blocked=[{column:1,row:0}];
  assert.match(panel(),/격자 거리 2칸 · 우회 경로 4칸/);
  state.me.openWorldOnly=true;
  assert.match(panel(),/격자 거리 2칸 · 우회 경로 4칸/);
  state.map.blocked=[];
  assert.doesNotMatch(panel(),/우회 경로/);
  state.me.position=selected;
  assert.doesNotMatch(panel(),/우회 경로/);
});

test('야외 출구는 격자 거리와 실제 우회 경로의 지형 FP를 구분한다',()=>{
  const state=createSelectionFixture();
  state.map.blocked=[{column:1,row:0}];
  state.map.connections=[{id:'exit',column:2,row:0,target:'town',targetName:'마을'}];
  const label=()=>JSON.stringify(collectActionButtons(FieldPanel({state,select(){}}))[0].props.children);
  assert.match(label(),/격자 거리 2칸/);
  assert.match(label(),/우회 경로 4칸 · 4~8 FP · 평균 4.4/);
  state.map.blocked=[];
  assert.match(label(),/경로 2칸/);
  assert.doesNotMatch(label(),/우회/);
  state.me.position={column:2,row:0};
  assert.match(label(),/현재 위치/);
  assert.doesNotMatch(label(),/FP/);
});

test('도시 출구는 도보 거리 우선, 같은 길이는 기존 격자 거리 순이며 야외 정렬은 유지한다',()=>{
  const state=createSelectionFixture();
  state.map.blocked=[{column:1,row:0}];
  state.map.connections=[[1,0],[2,2],[2,0],[0,3],[1,2],[0,0]].map(([column,row],i)=>({
    column,row,id:'exit'+i,target:'field'+i,targetName:'야외'+i,
  }));
  const order=()=>collectActionButtons(FieldPanel({state,select(){}})).map(button=>button.key);
  state.map.safeTown=true;
  assert.deepEqual(order(),['exit5','exit3','exit4','exit2','exit1','exit0']);
  state.map.safeTown=false;
  assert.deepEqual(order(),['exit5','exit0','exit2','exit3','exit4','exit1']);
  assert.equal(state.map.connections[0].id,'exit0');
});

test('정찰 미습득 시 FP가 없어도 선택한 몬스터에서 보관함만 열 수 있다',()=>{
  const position={column:2,row:0};
  const state=createSelectionFixture([{id:'rabbit',name:'들토끼',position,state:'AVAILABLE'}]);
  state.location={id:'channel'};
  Object.assign(state.me,{fp:0,skills:{},scouting:{minimumUseLevel:1}});
  let opened=0;
  const selection=()=>FieldSelection({state,selected:position,disabled:false,walking:null,
    gameSessionClient:{state},onOpenCardStorage:()=>{opened++;},command:()=>assert.fail('명령 전송')});
  assert.match(JSON.stringify(selection()),/정찰·탐색 배우기/);
  const buttons=()=>collectActionButtons(selection())
    .filter(button=>button.props.children==='지식 카드 보관함 열기');
  assert.equal(buttons().length,1);
  const shortcut=buttons()[0];
  assert.equal(shortcut.props['aria-haspopup'],'dialog');
  shortcut.props.onClick();
  assert.equal(opened,1);
  state.me.skills.scouting=1;
  assert.doesNotMatch(JSON.stringify(selection()),/정찰·탐색 배우기/);
  assert.equal(buttons().length,0);
});

test('선택한 몬스터는 인접 칸까지만 부족량을 계산하고 첫 칸이 막힌 경우 충전 시각을 안내한다',()=>{
  const monster={id:'rabbit',name:'들토끼',position:{column:3,row:0},state:'AVAILABLE'};
  const state=createSelectionFixture([monster]);
  Object.assign(state.me,{fp:1,fpNextChargeAt:180});
  const render=()=>JSON.stringify(FieldSelection({state,selected:monster.position,now:60,disabled:false,walking:null,encounter(){}}));
  assert.match(render(),/최소 1 FP 부족으로 도중에 멈출 수/);
  state.me.fp=0;
  assert.match(render(),/남은 경로 전체에 최소 2 FP 부족/);
  assert.match(render(),/다음 한 칸에 필요한 1 FP까지 약 2분 0초/);
  monster.spectatableBattleId='battle';
  assert.doesNotMatch(render(),/FP 부족|이동할 FP|다음 한 칸/);
  delete monster.spectatableBattleId;
  monster.position={column:1,row:0};
  assert.doesNotMatch(render(),/FP 부족|이동할 FP|다음 한 칸/);
});

test('주변 몬스터는 인접 칸까지의 FP 부족과 추가 비용 위험을 구분하고 지도 선택을 허용한다',()=>{
  const monster={id:'one',name:'슬라임',position:{column:3,row:0},state:'AVAILABLE'};
  const state=createSelectionFixture([monster]);
  let picked;
  const button=()=>collectActionButtons(FieldPanel({state,select:(_,id)=>{picked=id;}}))[0];
  const label=()=>JSON.stringify(button().props.children);
  state.me.fp=0;
  assert.match(label(),/최소 2 FP 부족/);
  button().props.onClick();
  assert.equal(picked,monster.id);
  state.me.fp=2;
  assert.match(label(),/추가 소모 시 FP 부족 가능/);
  state.me.fp=4;
  assert.doesNotMatch(label(),/부족/);
  state.me.fp=0;
  monster.spectatableBattleId='battle';
  assert.doesNotMatch(label(),/부족|경로/);
  delete monster.spectatableBattleId;
  monster.position={column:1,row:0};
  assert.doesNotMatch(label(),/부족/);
});

test('주변 몬스터의 선공 경고와 비선공 표시는 조우 불가 상태와 구분한다',()=>{
  const monster={id:'one',name:'슬라임',position:{column:1,row:0},state:'AVAILABLE',disposition:'AGGRESSIVE'};
  const state=createSelectionFixture([monster]);
  const label=()=>JSON.stringify(collectActionButtons(FieldPanel({state,select(){}}))[0].props.children);
  assert.match(label(),/선공 · 접근 주의/);
  assert.equal(label().match(/선공/g).length,1);
  monster.disposition='PASSIVE';
  assert.match(label(),/비선공/);
  monster.disposition='UNKNOWN';
  assert.doesNotMatch(label(),/비선공/);
  monster.state='ENGAGED';
  monster.disposition='AGGRESSIVE';
  assert.match(label(),/슬라임 · 선공/);
  assert.match(label(),/조우 불가/);
});

test('추적 중지 초점은 겹친 몬스터 중 선택된 개체의 조우 버튼에만 연결한다',()=>{
  const selected={column:2,row:0};
  const state=createSelectionFixture(['one','two'].map(id=>({id,name:'슬라임',state:'AVAILABLE',position:selected})));
  const encounterButton={current:null};
  const focused=chosenFieldTarget=>collectActionButtons(FieldSelection({
    state,selected,chosenFieldTarget,encounterButton,disabled:false,walking:null,encounter(){},
  })).filter(button=>button.ref===encounterButton).map(button=>button.props['data-monster-id']);
  assert.deepEqual(focused(undefined),[]);
  assert.deepEqual(focused('monster:two'),['two']);
  state.monsters[1].state='COOLDOWN';
  assert.deepEqual(focused('monster:two'),[]);
});

test('몬스터 인접 칸까지 직행할 수 없을 때만 주변 목록과 선택 카드에 우회를 표시한다',()=>{
  const selected={column:3,row:0};
  const state=createSelectionFixture([{id:'one',name:'슬라임',position:selected,state:'AVAILABLE',disposition:'PASSIVE'}]);
  const labels=()=>[JSON.stringify(FieldPanel({state,select(){}})),
    JSON.stringify(FieldSelection({state,selected,disabled:false,walking:null,encounter(){}}))];
  for(const label of labels()) assert.doesNotMatch(label,/우회 경로/);
  state.map.blocked=[{column:1,row:0}];
  for(const label of labels()) assert.match(label,/우회 경로 4칸 · 4~8 FP/);
});

test('출구에서 HP가 가득 차도 직접 휴식을 해제할 때까지 이동 버튼과 안내를 유지한다',()=>{
  const state=createSelectionFixture();
  state.me.fieldRest={active:true};
  state.map.connections=[{id:'exit',target:'plain',targetName:'초원',column:0,row:0}];
  // 표시 HP와 최대 HP가 같아도 서버가 보낸 완전 회복 여부를 우선한다.
  for(const [maxHp,healthFull,reason] of [
    [undefined,undefined,fieldMessageCatalog.stopRestToMove],
    [30,undefined,fieldMessageCatalog.stopRestToMove],
    [25,undefined,fieldMessageCatalog.stopRestAfterRecovery],
    [25,false,fieldMessageCatalog.stopRestToMove],
    [25,true,fieldMessageCatalog.stopRestAfterRecovery],
  ]){
    state.me.maxHp=maxHp;
    state.me.healthFull=healthFull;
    const view=FieldSelection({state,selected:state.me.position,disabled:false,walking:null,now:0});
    const button=collectActionButtons(view).find(node=>node.props.title===reason);
    assert.ok(button?.props.disabled);
    assert.ok(JSON.stringify(view).includes(reason));
  }
});

test('파티 예약은 본인 준비 여부와 서버 마감 시각을 확인하고 취소를 보존한다',()=>{
  const currentFieldState=createSelectionFixture();
  Object.assign(currentFieldState.me,{mode:'RESERVED',id:'peer'});
  currentFieldState.location={id:'field',roomReady:true};
  currentFieldState.reservation={id:'reservation',ready:['leader'],members:['leader','peer'],deadline:115};
  const currentSessionClient={state:currentFieldState};
  const sentReservationCommands=[];
  function renderReservationActions(now,disabled=false){
    const panel=FieldPanel({state:currentFieldState,gameSessionClient:currentSessionClient,disabled,now,
      command:(...args)=>sentReservationCommands.push(args)});
    return collectActionButtons(panel).slice(0,2).map(button=>button.props);
  }
  const [readyBeforeExpiry]=renderReservationActions(100);
  assert.ok(!readyBeforeExpiry.disabled);
  for (const changed of [
    {location:{id:'field',roomReady:false}},
    {location:{id:'other',roomReady:true}},
    {me:{...currentFieldState.me,mode:'FIELD'}},
    {reservation:{...currentFieldState.reservation,members:['leader','other']}},
  ]) {
    currentSessionClient.state={...currentFieldState,...changed};
    readyBeforeExpiry.onClick();
    renderReservationActions(100)[1].onClick();
  }
  assert.equal(sentReservationCommands.length,0);
  currentSessionClient.state=currentFieldState;
  readyBeforeExpiry.onClick();
  currentFieldState.serverTime=115;
  readyBeforeExpiry.onClick();
  const [expiredReadyButton,expiredCancelButton]=renderReservationActions(115);
  assert.ok(expiredReadyButton.disabled);
  expiredReadyButton.onClick();
  expiredCancelButton.onClick();
  assert.ok(renderReservationActions(100,true).every(button=>button.disabled));
  currentFieldState.me.id='leader';
  assert.ok(renderReservationActions(100)[0].disabled);
  currentFieldState.me.id='outsider';
  assert.ok(renderReservationActions(100).every(button=>button.disabled));
  currentSessionClient.state={...currentFieldState,reservation:null};
  expiredCancelButton.onClick();
  assert.deepEqual(sentReservationCommands,[
    ['/v1/game/encounters/ready',{reservationId:'reservation'}],
    ['/v1/game/encounters/cancel',{reservationId:'reservation'}],
  ]);
});

test('일반 칸 이동과 동일 몬스터 추적은 탐색 펼침만 유지하고 요청과 결과는 새 칸에 묶는다',()=>{
  function explorationKeysForTarget(column,id,epoch=1,gate=false) {
    const selected={column,row:1};
    const state=createSelectionFixture(id ? [{id,name:'슬라임',state:'AVAILABLE',position:selected}] : []);
    Object.assign(state,{epoch,location:{id:'field'}});
    state.me.exploration={};
    if(gate)state.map.connections=[{...selected,id:'exit',target:'other',targetName:'출구'}];
    const selection=FieldSelection({state,selected,chosenFieldTarget:id && 'monster:'+id,
      gameSessionClient:{state},disabled:false,walking:null});
    const disclosure=selection.props.children.props.children.flat(Infinity)
      .find(node=>node?.props?.class==='field-exploration-options');
    const controls=disclosure.props.children.find(node=>node.props.currentTargetPosition);
    assert.deepEqual(controls.props.currentTargetPosition,selected);
    return {menu:disclosure.key,controls:controls.key};
  }
  const before=explorationKeysForTarget(1,'first');
  const after=explorationKeysForTarget(2,'first');
  assert.equal(before.menu,after.menu);
  assert.notEqual(before.controls,after.controls);
  assert.notEqual(after.menu,explorationKeysForTarget(2,'second').menu);
  assert.notEqual(after.menu,explorationKeysForTarget(2,'first',2).menu);
  const firstTile=explorationKeysForTarget(1);
  const nextTile=explorationKeysForTarget(2);
  assert.equal(firstTile.menu,nextTile.menu);
  assert.notEqual(firstTile.controls,nextTile.controls);
  assert.notEqual(nextTile.menu,after.menu);
  assert.notEqual(nextTile.menu,explorationKeysForTarget(2,undefined,2).menu);
  assert.notEqual(nextTile.menu,explorationKeysForTarget(2,undefined,1,true).menu);
});

test('절벽 조우는 출발점이 아닌 실제 접근 끝점의 높이 차를 표시한다',()=>{
  const selected = {column:2,row:0};
  const monster = {id:'high',name:'슬라임',state:'AVAILABLE',position:selected};
  const state = createSelectionFixture([monster]);
  state.map.terrainMovementVersion = 2;
  state.map.elevations = [[1,0,5,5],[0,0,5,5],[0,0,5,5],[0,0,5,5]];
  const render = () => JSON.stringify(FieldSelection({state,selected,disabled:false,now:0,walking:null}));
  assert.match(render(), /높이 차 5단/);
  state.me.position = {column:1,row:0};
  assert.match(render(), /높이 차 5단/);
  state.me.position = {column:3,row:0};
  assert.doesNotMatch(render(), /높이 차/);
  state.me.position = {column:1,row:0};
  monster.state = 'ENGAGED';
  assert.doesNotMatch(render(), /높이 차/);
});

test('오픈월드 도시의 주민 바로가기는 현재 입구를 선택하고 이동하지 않는다',()=>{
  const state=createSelectionFixture();
  const entrance={column:1,row:2};
  state.me.openWorldOnly=true;
  Object.assign(state.map,{safeTown:true,connections:[],buildings:[
    {id:'site',facilityKind:'market',facilityId:'market',entrance,npcs:[{id:'seller',name:'모라'}]},
  ]});
  let selectedTownEntrance;
  const residentSelectionButton=()=>collectActionButtons(FieldPanel({state,select:cell=>{selectedTownEntrance=cell;},
    command:()=>assert.fail()})).find(button=>button.key==='seller');
  residentSelectionButton().props.onClick();
  assert.deepEqual(selectedTownEntrance,entrance);
  state.me.openWorldOnly=false;
  assert.equal(residentSelectionButton(),undefined);
});

test('월드 복귀 시 서 있는 시설만 열고 이동이나 예약 중에는 바로가기를 숨긴다',()=>{
  const state=createSelectionFixture();
  const entrance={...state.me.position};
  Object.assign(state.me,{openWorldOnly:true,mode:'FIELD'});
  Object.assign(state.map,{safeTown:true,buildings:[{name:'길드',facilityKind:'guild',entrance}]});
  let selectedTownPosition;
  const entranceButtons=(walking=null)=>collectActionButtons(FieldSelectionHelp({
    currentFieldState:state,selectedFieldPosition:null,walking,onOpenEntrance:cell=>{selectedTownPosition=cell;}
  }));
  entranceButtons()[0].props.onClick();
  assert.deepEqual(selectedTownPosition,entrance);
  assert.equal(entranceButtons({}).length,0);
  state.reservation={};
  assert.equal(entranceButtons().length,0);
  state.reservation=null;
  state.me.position={...entrance,row:entrance.row+1};
  assert.equal(entranceButtons().length,0);
});

test('공방 방문 전 새 계약 제한을 알리면서 기존 계약 수령을 위한 이동을 허용한다',()=>{
  const state=createSelectionFixture();
  const entrance={column:1,row:0};
  Object.assign(state.map,{id:'town',safeTown:true,buildings:[{
    id:'smith',name:'공방',facilityId:'smith',facilityKind:'workshop',entrance,
    origin:{column:1,row:1},width:1,height:1,
  }]});
  state.serverTime=50;
  const list=()=>FieldPanel({state,select(){}});
  const selected=()=>FieldSelection({state,selected:entrance,disabled:false,walking:null,walk(){}});
  const warning=/새 제작·수리는 현지 시민권 필요 · 기존 계약은 수령 가능/;
  const record={cityId:'town',status:'VALID',startsAt:1,expiresAt:51};
  state.me.travelerPermitSummary={records:[record]};
  delete state.me.citizenshipSummary;
  assert.doesNotMatch(JSON.stringify(list()),warning);
  state.me.citizenshipSummary={records:[{...record,cityId:'other'}]};
  for(const view of [list,selected])assert.match(JSON.stringify(view()),warning);
  assert.ok(!collectActionButtons(selected()).find(node=>node.props.children==='출입구로 이동').props.disabled);
  state.me.citizenshipSummary.records=[record];
  for(const view of [list,selected])assert.doesNotMatch(JSON.stringify(view()),warning);
  state.serverTime=51;
  assert.match(JSON.stringify(selected()),warning);
  state.map.buildings[0].facilityKind='guild';
  assert.doesNotMatch(JSON.stringify(list()),warning);
});

test('서점 방문 전 현지 시민권이 없는 경우에만 지식 카드 목록 조건을 알린다',()=>{
  const state=createSelectionFixture();
  const entrance={column:1,row:0};
  Object.assign(state.map,{id:'town',safeTown:true,buildings:[{
    id:'books',name:'서점',facilityId:'books',facilityKind:'bookshop',entrance,
    origin:{column:1,row:1},width:1,height:1,
  }]});
  state.serverTime=50;
  state.me.citizenshipSummary={records:[]};
  const list=()=>FieldPanel({state,select(){}});
  const selected=()=>FieldSelection({state,selected:entrance,disabled:false,walking:null,walk(){}});
  for(const view of [list,selected])assert.match(JSON.stringify(view()),/지식 카드 목록은 현지 시민권 필요/);
  state.me.citizenshipSummary.records=[{cityId:'town',status:'VALID',startsAt:1,expiresAt:51}];
  for(const view of [list,selected])assert.doesNotMatch(JSON.stringify(view()),/지식 카드 목록은 현지 시민권 필요/);
});

test('메뉴에서 선택한 시설 입구와 일치할 때만 이동 버튼에 한 번 초점을 준다', () => {
  const state = createSelectionFixture();
  const entrance = {column:1,row:0};
  Object.assign(state.map,{safeTown:true, buildings:[{
    id:'smith',name:'공방',facilityId:'smith',facilityKind:'workshop',entrance,
    origin:{column:1,row:1},width:1,height:1,
  }]});
  for (const target of [entrance,{column:2,row:0}]) {
    const pendingGuildFocus = {current:target};
    const view = FieldSelection({state,selected:entrance,pendingGuildFocus,disabled:false,
      walking:null,walk:()=>assert.fail('초점 이동으로 출발하지 않는다')});
    const button = collectActionButtons(view).find(node=>node.props.children==='출입구로 이동');
    let calls = 0;
    const element = {focus:()=>calls++};
    button.ref(element);
    button.ref(element);
    assert.equal(calls,target===entrance ? 1 : 0);
    assert.equal(pendingGuildFocus.current,null);
  }
});

test('시설 선택 해제 후 이동 없이 주변 버튼에 초점을 돌려준다',()=>{
  const state = createSelectionFixture();
  const entrance = {column:1,row:0};
  Object.assign(state.map,{safeTown:true, buildings:[{
    id:'smith',name:'공방',facilityId:'smith',facilityKind:'workshop',entrance,
    origin:{column:1,row:1},width:1,height:1,
  }]});
  const actions = [];
  const view = FieldSelection({state,selected:entrance,disabled:false,walking:null,
    select:point=>actions.push(point),walk:()=>assert.fail('해제 시 이동 금지'),
    nearbyButton:{current:{focus:()=>actions.push('focus')}}});
  collectActionButtons(view).find(node=>node.props.children==='해제').props.onClick();
  assert.deepEqual(actions,[null,'focus']);
});

test('조우 전 장착 순서와 롱소드 조건을 표시하고 관전이나 빈 슬롯은 제외한다',()=>{
  const position = {column:1,row:0};
  const monster = {id:'target',name:'슬라임',state:'AVAILABLE',position};
  const state = createSelectionFixture([monster]);
  const skill = {id:'longsword_technique',actions:[
    {actionId:'cut',name:'베기',requiredLevel:1},{actionId:'guard',name:'방어',requiredLevel:1}]};
  Object.assign(state.me,{skills:{[skill.id]:1},skillDefinitions:{[skill.id]:skill},battleActionLoadout:['guard','cut']});
  const render = ()=>JSON.stringify(FieldSelection({state,selected:position,disabled:false,walking:null}));
  assert.match(render(),/방어, 베기/);
  assert.ok(render().includes(playerMessageCatalog.slottedSwordRequirement));
  state.me.longswordEquipped = true;
  assert.ok(!render().includes(playerMessageCatalog.slottedSwordRequirement));
  monster.spectatableBattleId = 'spectate';
  assert.ok(!render().includes(playerMessageCatalog.battleSlots));
  delete monster.spectatableBattleId;
  state.me.battleActionLoadout = [];
  assert.ok(!render().includes(playerMessageCatalog.battleSlots));
});

test('동명 몬스터 선택은 해당 개체의 설명에만 초점을 연결하고 해제 시 주변으로 복귀한다',()=>{
  const position={column:1,row:0};
  const state=createSelectionFixture(['one','two'].map(id=>({id,name:'슬라임',state:'AVAILABLE',position})));
  const actions=[];
  const ref={current:null};
  const render=chosenFieldTarget=>FieldSelection({state,selected:position,chosenFieldTarget,disabled:false,walking:null,
    nearbyMonsterSummary:ref,nearbyButton:{current:{focus:()=>actions.push('focus')}},
    select:point=>actions.push(point),command:()=>assert.fail('조우하지 않는다')});
  function targets(node){
    if(Array.isArray(node))return node.flatMap(targets);
    if(!node?.props)return [];
    return node.ref===ref?[node.props['data-monster-id']]:targets(node.props.children);
  }
  assert.deepEqual(targets(render(undefined)),[]);
  const view=render('monster:two');
  assert.deepEqual(targets(view),['two']);
  collectActionButtons(view).find(node=>node.props.children==='해제').props.onClick();
  assert.deepEqual(actions,[null,'focus']);
});

test('주변 출구와 건물은 각 미리보기로 연결하고 출구 해제 시 주변으로 복귀한다',()=>{
  const state=createSelectionFixture();
  const entrance={column:1,row:0};
  const gate={id:'exit',column:2,row:0,target:'field',targetName:'초원'};
  Object.assign(state.map,{safeTown:true,connections:[gate],buildings:[{id:'guild',facilityKind:'guild',
    facilityId:'guild',name:'길드',entrance,origin:{column:1,row:2},width:1,height:1}]});
  const calls=[];
  const buttons=collectActionButtons(FieldPanel({state,select:()=>assert.fail('일반 선택 경로'),
    previewExit:exit=>calls.push(exit.id),previewFacility:point=>calls.push(point)}));
  for(const key of ['guild','exit'])buttons.find(node=>node.key===key).props.onClick();
  const panel=FieldSelection({state,selected:gate,disabled:false,walking:null,
    select:point=>calls.push(point),nearbyButton:{current:{focus:()=>calls.push('focus')}},
    walk:()=>assert.fail('이동 금지')});
  collectActionButtons(panel).find(node=>node.props.children==='해제').props.onClick();
  assert.deepEqual(calls,[entrance,'exit',null,'focus']);
});

test('맵 전환 거절 사유는 도착한 해당 출구에서만 표시한다',()=>{
  const state=createSelectionFixture();
  const gate={id:'exit',column:0,row:0,target:'forest',targetName:'숲'};
  state.map.connections=[gate];
  const message='현재 위치를 확인하세요.';
  for(const [connectionId,selected,visible] of [['exit',gate,true],['other',gate,false],['exit',{column:1,row:0},false]]){
    const panel=FieldSelection({state,selected,disabled:false,now:0,walking:null,exitFailure:{connectionId,message},
      select(){},command(){assert.fail()},walk(){},stop(){}});
    assert.equal(JSON.stringify(panel).includes(message),visible);
  }
});

test('도시 둘러보기는 주민과 길드 판매 안내를 각각 실제 시설에 맞춘다',()=>{
  const state=createSelectionFixture();
  state.me.openWorldOnly=true;
  const building={id:'market',facilityKind:'market',facilityId:'market',name:'장터',
    origin:{column:1,row:1},width:1,height:1,entrance:{column:1,row:0}};
  Object.assign(state.map,{id:'a90',safeTown:true,buildings:[building]});
  const render=()=>JSON.stringify(FieldPanel({state,select(){}}));
  for(const guild of [false,true])for(const residents of [false,true]){
    building.facilityKind=guild?'guild':'market';
    building.npcs=residents?[{id:'resident',name:'주민'}]:[];
    const view=render();
    assert.equal(view.includes('도시 둘러보기'),guild||residents);
    assert.equal(view.includes('주민 찾기'),residents);
    assert.equal(view.includes('주민을 선택하면'),residents);
    assert.equal(view.includes('방문자도 길드에서'),guild);
    assert.match(view,/장터/);
  }
});
