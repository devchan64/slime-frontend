import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  stdin:{contents:`export {StartMenu} from './src/ui/StartMenu';
    export {EquipmentPreview} from './src/ui/EquipmentPreview';
    export {SeasonPoints} from './src/ui/SeasonPoints';
    export {ApiError} from './src/client/response';`, resolveDir:process.cwd()}, bundle: true, write: false, format: 'esm',
  jsx: 'automatic', jsxImportSource: 'preact',
  plugins: [{name: 'menu-fixtures', setup(builder) {
    builder.onResolve({filter: /^(preact\/hooks|\.\.\/i18n)$/}, ({path}) => ({path, namespace: 'fixture'}));
    builder.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({contents: `
      export const useTranslation = () => ({t: key => key});
      export const useEffect = () => {};
      export const useState = value => globalThis.menuState(value);
    `}));
  }}],
});
const {StartMenu, ApiError, SeasonPoints, EquipmentPreview} = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

function buttons(node) {
  if (Array.isArray(node)) return node.flatMap(buttons);
  if (!node?.props) return [];
  return node.type === 'button' ? [node.props] : buttons(node.props.children);
}

function setup(me = {}, client = {}, resumePlayerSelection = false, openCommunity) {
  const state = [];
  let cursor;
  globalThis.menuState = initial => {
    const index = cursor++;
    return [state[index] ?? initial, value => {state[index] = value;}];
  };
  return () => {
    cursor = 0;
    return StartMenu({me, client, serverNow:client.state?.serverTime, resumePlayerSelection, openCommunity, disabled: false, settings: 'controls', children: 'player'});
  };
}

test('시작 메뉴에서 오픈월드는 잠기고 설정에서 돌아올 수 있다', () => {
  let opened = 0;
  const render = setup({}, {}, false, () => opened++);
  const home = buttons(render());
  assert.equal(home.length, 4);
  assert.equal(home[3].children, 'auth.community');
  home[3].onClick();
  assert.equal(opened, 1);
  assert.equal(home[1].disabled, true);
  assert.equal(home[1].onClick, undefined);
  home[2].onClick();
  assert.match(JSON.stringify(render()), /controls/);
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 4);
});

test('여섯 명 중 가람만 기존 플레이어 화면을 열고 돌아온다', async () => {
  const render = setup({achievementSeasonId: 'initial'});
  buttons(render())[0].onClick();
  const roster = buttons(render());
  assert.equal(roster.length, 7);
  assert.deepEqual(roster.slice(0, 6).map(button => button.children[1]), [
    'player.garamStory', 'app.trace', 'app.saenyeok', 'app.meari', 'app.feinn', 'app.signa',
  ]);
  assert.ok(roster.slice(1, 6).every(button => button.disabled && !button.onClick));
  await roster[0].onClick();
  assert.equal(render().props.children[1], 'player');
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 7);
});

test('전용 캐릭터 선택에서 돌아가면 오픈월드 명단을 다시 연다', () => {
  const me = {openWorldOnly:true, playMode:'WORLD_STORY', worldSeries:{serviceStatus:'OPEN'}};
  const render = setup(me, {}, true);
  const back = buttons(render())[0];
  assert.match(JSON.stringify(back.children), /app.startWorld/);
  back.onClick();
  assert.ok(render().props.children.props.children.some(item=>item?.props?.onWorld));
  assert.doesNotMatch(JSON.stringify(render()), /app.startStories/);
});

test('월드 세션에서 가람 전환에 실패하면 플레이어 화면을 열지 않는다', async () => {
  const calls = [];
  const render = setup({playMode: 'WORLD_STORY'}, {
    async switchStoryCharacter(...args) {calls.push(args); throw new Error();}
  });
  buttons(render())[0].onClick();
  await buttons(render())[0].onClick();
  assert.deepEqual(calls, [['initial', 'SEASON']]);
  assert.match(JSON.stringify(render()), /player.storyError/);
  assert.equal(buttons(render()).length, 7);
});

test('트레이스가 열려도 세 번째 새녘은 잠금 상태를 유지한다', () => {
  const render = setup({traceAvailable: true});
  buttons(render())[0].onClick();
  const [, trace, saenyeok] = buttons(render());
  assert.equal(trace.disabled, false);
  assert.equal(typeof trace.onClick, 'function');
  assert.equal(saenyeok.disabled, true);
  assert.match(JSON.stringify(saenyeok.children), /app.requiresGaram/);
});

test('가람편 완료 후 기존 새녘을 선택하고 시나리오 준비 안내에서 돌아온다', async () => {
  const me = {achievementSeasonId: 'initial', saenyeokAvailable: true};
  const client = {
    state: {me},
    async request() { return {characters: [{seasonId: 'saenyeok'}]}; },
    async switchStoryCharacter(season, mode, nickname) {
      assert.deepEqual([season, mode, nickname], ['saenyeok', 'SEASON', undefined]);
      me.achievementSeasonId = season;
    },
  };
  const render = setup(me, client);
  buttons(render())[0].onClick();
  const roster = buttons(render());
  assert.equal(roster[2].disabled, false);
  for (const story of roster.slice(3, 6)) {
    assert.equal(story.disabled, true);
    assert.match(JSON.stringify(story.children), /app.storyPreparing/);
  }
  await roster[2].onClick();
  assert.equal(buttons(render()).length, 1);
  assert.match(JSON.stringify(render()), /app.storyPreparing/);
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 7);
});

test('새녘이 없으면 별명을 입력한 후에만 생성 요청을 보낸다', async () => {
  const me = {achievementSeasonId: 'trace', saenyeokAvailable: true};
  const calls = [];
  const render = setup(me, {
    state: {me},
    async request() { return {characters: []}; },
    async switchStoryCharacter(...args) { calls.push(args); me.achievementSeasonId = args[0]; },
  });
  buttons(render())[0].onClick();
  await buttons(render())[2].onClick();
  assert.equal(buttons(render())[0].disabled, true);
  const form = render().props.children;
  assert.match(JSON.stringify(form), /app.saenyeokStart/);
  form.props.children[2].props.children[1].props.onInput({currentTarget: {value: ' Dawn '}});
  render().props.children.props.onSubmit({preventDefault() {}});
  assert.deepEqual(calls, [['saenyeok', 'SEASON', 'Dawn']]);
});

test('새녘의 현재 장면에서 서버가 제시한 이동과 단계 ID를 함께 보낸다', async () => {
  const calls = [];
  const step = {
    requestId: 'sample:4', sceneId: '01.02', completed: 1, total: 2, place: 0, destination: 1,
    places: [{name: '마을', exits: [1]}, {name: '언덕', exits: [0]}],
    options: [{id: 'walk:1', label: '언덕', place: 1}], bag: [], party: [], choices: [],
  };
  const me = {achievementSeasonId: 'saenyeok', saenyeokAvailable: true, saenyeokStory: step};
  const render = setup(me, {state: {me}, async command(...args) {calls.push(args);}});
  buttons(render())[0].onClick();
  await buttons(render())[2].onClick();
  const page = render();
  const [walk, back] = buttons(page.type(page.props));
  assert.equal(walk.children[0], '↗ ');
  await walk.onClick();
  assert.deepEqual(calls, [['/v1/game/story/prologue', {action: 'walk:1', stepRequestId: 'sample:4'}]]);
  back.onClick();
  assert.equal(buttons(render()).length, 7);
});

test('전용 필드가 있는 캐릭터는 공통 월드 입장 화면을 연다', async () => {
  const me = {achievementSeasonId:'saenyeok',saenyeokAvailable:true,
    storyPrologue:{characterStory:'saenyeok', status:'WAIT_INPUT', stage:'solve'}};
  const render = setup(me,{state:{me}});
  buttons(render())[0].onClick();
  await buttons(render())[2].onClick();
  assert.equal(render().props.children[1], 'player');
  buttons(render())[0].onClick();
  assert.equal(buttons(render()).length, 7);
});

test('새녘 지역 검수에서만 대본 없이 입장 카드를 열고 복귀 후 대본을 다시 기다린다', () => {
  const me = {achievementSeasonId:'saenyeok', saenyeokAvailable:true, storyPrologue:null};
  const render = setup(me, {state:{me}}, true);
  for (const flag of [undefined, false, 'true', 1]) {
    me.regionReviewActive = flag;
    assert.match(JSON.stringify(render()), /app.storyPreparing/);
  }
  me.regionReviewActive = true;
  assert.equal(render().props.children[1], 'player');
  me.regionReviewActive = false;
  assert.match(JSON.stringify(render()), /app.storyPreparing/);
  me.storyPrologue = {characterStory:'saenyeok', sceneId:'63.11'};
  assert.equal(render().props.children[1], 'player');
});

test('지역 검수 표시만으로 잠긴 새녘을 선택할 수 없다', () => {
  const render = setup({achievementSeasonId:'initial', regionReviewActive:true, saenyeokAvailable:false});
  buttons(render())[0].onClick();
  const saenyeok = buttons(render())[2];
  assert.equal(saenyeok.disabled, true);
  assert.equal(saenyeok.onClick, undefined);
});

test('새녘 설정에서 복귀하면 스토리를 재선택하지 않고 현재 플레이어 카드가 열린다', () => {
  const renderPlayerSelection = setup({achievementSeasonId:'saenyeok',storyPrologue:{}}, {}, true);
  assert.equal(renderPlayerSelection().props.children[1], 'player');
  buttons(renderPlayerSelection())[0].onClick();
  assert.match(JSON.stringify(renderPlayerSelection()), /app.saenyeok/);
});

test('페인편은 해금과 대본 준비가 확인된 경우에만 별도 캐릭터를 만든다', async () => {
  const me = {achievementSeasonId: 'initial', garamClearedForStories: false, feinnAvailable: false};
  const calls = [];
  const render = setup(me, {
    state: {me},
    async request() { return {characters: []}; },
    async switchStoryCharacter(...args) { calls.push(args); me.achievementSeasonId = args[0]; },
  });
  buttons(render())[0].onClick();
  assert.match(JSON.stringify(buttons(render())[4]), /app.requiresGaram/);
  me.garamClearedForStories = true;
  assert.match(JSON.stringify(buttons(render())[4]), /app.storyPreparing/);
  assert.equal(buttons(render())[4].onClick, undefined);
  me.feinnAvailable = true;
  await buttons(render())[4].onClick();
  const form = render().props.children;
  assert.match(JSON.stringify(form), /app.feinnStart/);
  form.props.children[2].props.children[1].props.onInput({currentTarget: {value: ' Spear '}});
  render().props.children.props.onSubmit({preventDefault() {}});
  await Promise.resolve();
  assert.deepEqual(calls, [['feinn', 'SEASON', 'Spear']]);
  assert.equal(render().props.children[1], 'player');
});

test('준비 중에는 자격을 조회해도 전용 캐릭터를 자동 생성하지 않는다', () => {
  const render = setup({worldSeries:{qualified:true, unlocked:false, serviceStatus:'PREPARING'}});
  const world = buttons(render())[1];
  assert.equal(world.disabled,false);
  world.onClick();
  const view = JSON.stringify(render());
  assert.match(view,/player.seriesPreparing/);
  assert.match(view,/player.seriesQualified/);
  assert.doesNotMatch(view,/player.worldCreate/);
});

test('스토리 미생성 캐릭터도 오픈월드 선택 목록에 표시한다', async () => {
  const worldSeries = {qualified:true, unlocked:true, serviceStatus:'OPEN', worldStartingPoints:{cp:3, sp:3}};
  const me = {id:'owner', worldSeries};
  const client = {state:{me,generation:1}, request:async () => ({
    playerId:me.id, generation:1, characters:[{seasonId:'initial', name:'sample', worldSeries}],
    unplayedWorldCharacters:['trace','saenyeok','feinn'].map(seasonId => ({seasonId, worldSeries}))
  })};
  const render = setup(me,client);
  buttons(render())[1].onClick();
  const selection = () => {
    const node = render().props.children.props.children.find(item => item?.props?.onWorld);
    return node.type(node.props);
  };
  await buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
  const choices = buttons(selection()).filter(button=>'aria-pressed' in button);
  assert.doesNotMatch(JSON.stringify(choices),/sample/);
  assert.deepEqual(choices.map(button => button.children[1].props.children),
    ['player.worldBaseGaram','app.trace','app.saenyeok','app.feinn']);
  for (const choice of choices) {
    assert.equal(choice.disabled,false);
    assert.match(JSON.stringify(choice.children), /player.worldPoints/);
  }
  choices[0].onClick();
  const worldCreationForm = () => selection().props.children.find(item=>item?.props?.children?.some?.(
    child=>child?.type==='form')).props.children.find(child=>child?.type==='form');
  const worldNameInput = () => worldCreationForm().props.children[0].props.children[1].props;
  worldNameInput().onInput({currentTarget:{value:'wanderer'}});
  const selectedWorldChoice = buttons(selection())[0];
  assert.equal(selectedWorldChoice['aria-pressed'],true);
  selectedWorldChoice.onClick();
  assert.equal(worldNameInput().value,'wanderer');
  assert.match(JSON.stringify(worldCreationForm()),/player.worldBaseGaram.*player.worldPoints/);
  buttons(selection())[1].onClick();
  assert.equal(worldNameInput().value,'');
  assert.match(JSON.stringify(worldCreationForm()),/app.trace.*player.worldPoints/);
});

test('정산 보류 응답 뒤에는 삭제 확인을 닫고 명단과 보류 안내를 유지한다', async () => {
  const worldSeries = {qualified:true, unlocked:true, serviceStatus:'OPEN'};
  const me = {id:'owner', worldSeries};
  const client = {state:{me,generation:1}, request:async () => ({
    playerId:me.id, generation:1, characters:[{characterId:'world', dedicated:true, created:true,
      worldBound:true, name:'sample', worldSeries}]
  }), deleteWorldCharacter:async () => {throw new ApiError('WORLD_SETTLEMENT_PENDING','pending',409);}};
  const render = setup(me,client);
  buttons(render())[1].onClick();
  const selection = () => {
    const node = render().props.children.props.children.find(item => item?.props?.onWorld);
    return node.type(node.props);
  };
  await buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
  buttons(selection()).find(b=>b.children==='player.worldDelete').onClick();
  const fieldset = selection().props.children.flat().find(item=>item?.type==='div').props.children
    .find(item=>item?.type==='fieldset');
  fieldset.props.children.find(item=>item?.type==='label').props.children[1].props
    .onInput({currentTarget:{value:'sample'}});
  buttons(selection()).find(b=>b.children==='player.worldDeleteConfirm').onClick();
  await Promise.resolve();
  const view = JSON.stringify(selection());
  assert.match(view,/player.worldSettlementPending/);
  assert.match(view,/sample/);
  assert.doesNotMatch(view,/player.worldDeleteConfirm|player.worldDeleted/);
});

test('장비 미등록과 시즌 종료는 신규 생성만 막고 명단 갱신 시 이전 양식을 닫는다', async ()=>{
  const worldSeries = {qualified:true,unlocked:true,serviceStatus:'OPEN',worldStartingPoints:{cp:3,sp:3}};
  const me = {id:'owner',worldSeries};
  const roster = {playerId:me.id,generation:1,characters:[{seasonId:'initial',name:'hero',worldSeries}],
    worldCreation:{seasonActive:true,equipmentReady:false}};
  const render = setup(me,{state:{me,generation:1},request:async()=>roster});
  buttons(render())[1].onClick();
  const selection = () => {
    const node = render().props.children.props.children.find(item=>item?.props?.onWorld);
    return node.type(node.props);
  };
  const refresh = ()=>buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
  assert.equal(buttons(selection())[0].children, "player.refreshWorldRoster");
  await refresh();
  assert.match(JSON.stringify(selection()),/player.worldEquipmentPending.*player.worldPoints/);
  assert.equal(buttons(selection())[0].disabled,true);
  roster.worldCreation = {seasonActive:true,equipmentReady:true};
  await refresh();
  buttons(selection())[0].onClick();
  assert.match(JSON.stringify(selection()),/player.worldCreate/);
  roster.worldCreation = {seasonActive:false,equipmentReady:false};
  await refresh();
  assert.match(JSON.stringify(selection()),/player.worldCreationClosed/);
  assert.doesNotMatch(JSON.stringify(selection()),/player.worldCreate|player.worldEquipmentPending/);
  roster.characters.push({dedicated:true,worldBound:true,worldSeries,name:'existing'});
  await refresh();
  assert.equal(buttons(selection()).find(button=>button.children==='player.worldEnter').disabled,false);
  assert.doesNotMatch(JSON.stringify(selection()),/player.worldCreationClosed/);
});

test('시즌 전환 대기 중에는 장비 보류를 구분하고 갱신 후 같은 캐릭터에 입장한다',async()=>{
  const worldSeries = {qualified:true,unlocked:true,serviceStatus:'OPEN'};
  const me = {id:'owner',worldSeries};
  const access = {...worldSeries,unlocked:false,transitionPending:true,equipmentPending:true};
  const client = {state:{me,generation:1},request:async()=>({playerId:me.id,generation:1,
    characters:[{dedicated:true,worldBound:true,worldSeries:{...access},name:'traveler'}]})};
  const render = setup(me,client);
  buttons(render())[1].onClick();
  const selection = () => {
    const node = render().props.children.props.children.find(item=>item?.props?.onWorld);
    return node.type(node.props);
  };
  const refresh = ()=>buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
  assert.equal(buttons(selection())[0].children, "player.refreshWorldRoster");
  const enter = ()=>buttons(selection()).find(button=>button.children==='player.worldEnter');
  await refresh();
  assert.equal(enter().disabled,true);
  assert.match(JSON.stringify(selection()),/player.worldBound.*traveler.*player.seasonEquipmentPending/);
  assert.equal(buttons(selection())[0].children,'player.worldEnter');
  assert.doesNotMatch(JSON.stringify(selection()),/player.worldChooseBase|player.worldCreate|player.worldBaseGaram/);
  access.equipmentPending=false;
  await refresh();
  assert.equal(enter().disabled,true);
  assert.match(JSON.stringify(selection()),/player.seasonTransitionPending/);
  Object.assign(access,{transitionPending:false,unlocked:true});
  await refresh();
  assert.equal(enter().disabled,false);
  assert.doesNotMatch(JSON.stringify(selection()),/player.seasonTransitionPending|player.seasonEquipmentPending/);
});

test('시즌 상점은 거절·응답 유실·구매 후 조회 실패를 구분한다', async () => {
  for (const expectedShopNotice of ['player.shopRejected','player.shopError','player.shopPurchased']) {
    const shopHookValues = [];
    let shopHookCursor = 0;
    globalThis.menuState = initialHookValue => {
      const currentHookIndex = shopHookCursor++;
      return [shopHookValues[currentHookIndex] ?? initialHookValue,
        nextHookValue => {shopHookValues[currentHookIndex] = nextHookValue;}];
    };
    const submittedRequestIds = [];
    const selectedCoinOffer = {costumeId:null,price:20,quantity:10,version:1};
    const gameSessionClient = {
      state:{generation:1,me:{id:'world',openWorldOnly:true}},
      async request(requestedGamePath,submittedShopOrder) {
        if (submittedShopOrder) {
          submittedRequestIds.push(submittedShopOrder.requestId);
          if (expectedShopNotice==='player.shopRejected') throw new ApiError('STATE_CHANGED','changed',409);
          const receipt = {...submittedShopOrder,...selectedCoinOffer,balance:80};
          if (expectedShopNotice==='player.shopError') {
            if (submittedRequestIds.length===1) throw new Error('응답 유실');
            if (submittedRequestIds.length===2) return {...receipt,requestId:'other'};
            if (submittedRequestIds.length===3) return {...receipt,balance:60};
          }
          return receipt;
        }
        if (requestedGamePath==='/v1/game/state') throw new Error('상태 조회 실패');
        if (requestedGamePath==='/v1/world/season-points') return {balance:100,awards:[]};
        return {worldId:'sample',seasonId:'first',characterId:'world',balance:100,offers:[selectedCoinOffer]};
      },
    };
    const renderSeasonShop = () => {
      shopHookCursor = 0;
      return SeasonPoints({client:gameSessionClient,disabled:false});
    };
    const currentOfferPanel = () => renderSeasonShop().props.children.find(currentChildNode=>currentChildNode?.props?.shop);
    const waitForResponse = () => new Promise(resolveShopRequest=>setImmediate(resolveShopRequest));
    assert.equal(buttons(renderSeasonShop())[1].class,"secondary");
    assert.equal(buttons(renderSeasonShop())[1]["aria-expanded"],false);
    buttons(renderSeasonShop())[1].onClick();
    await waitForResponse();
    buttons(renderSeasonShop())[0].onClick();
    await waitForResponse();
    assert.equal(buttons(renderSeasonShop())[0]['aria-expanded'],true);
    assert.equal(buttons(renderSeasonShop())[1]["aria-expanded"],true);
    currentOfferPanel().props.choose(selectedCoinOffer);
    currentOfferPanel().props.buy();
    await waitForResponse();
    assert.ok(JSON.stringify(renderSeasonShop()).includes(expectedShopNotice));
    assert.equal(submittedRequestIds.length,1);
    assert.equal(buttons(renderSeasonShop())[0]['aria-expanded'],false);
    if (expectedShopNotice==='player.shopError') {
      currentOfferPanel().props.buy();
      await waitForResponse();
      assert.ok(JSON.stringify(renderSeasonShop()).includes('player.shopError'));
      currentOfferPanel().props.buy();
      await waitForResponse();
      assert.ok(JSON.stringify(renderSeasonShop()).includes('player.shopError'));
      currentOfferPanel().props.buy();
      await waitForResponse();
      assert.deepEqual(submittedRequestIds,Array(4).fill(submittedRequestIds[0]));
      assert.ok(JSON.stringify(renderSeasonShop()).includes('player.shopPurchased'));
      assert.equal(currentOfferPanel(),undefined);
    } else {
      assert.equal(currentOfferPanel(),undefined);
      buttons(renderSeasonShop())[1].onClick();
      await waitForResponse();
      assert.equal(currentOfferPanel().props.selected,undefined);
    }
  }
});

test('승계 경합과 상태 조회 실패는 조회만 재시도하고 응답 유실은 같은 요청으로 복구한다', async () => {
  for (const initialRequestFailure of [new ApiError('STATE_CHANGED','changed',409),new Error('응답 유실'),null]) {
    const previewHookValues = [];
    let previewHookCursor = 0;
    globalThis.menuState = initialHookValue => {
      const currentHookIndex = previewHookCursor++;
      return [previewHookValues[currentHookIndex] ?? initialHookValue,
        nextHookValue => {previewHookValues[currentHookIndex] = nextHookValue;}];
    };
    const submittedInheritanceOrders = [];
    let stateRequestCount = 0;
    const gameSessionClient = {
      state:{generation:1,me:{id:'world',version:7,worldInheritance:{sourceSeasonId:'first'}}},
      accept(nextGameState) {this.state=nextGameState;},
      async request(requestedGamePath,submittedRequestBody) {
        if (requestedGamePath==='/v1/world/equipment-preview') {
          return {settlementPending:false,sourceSeasonId:'first',targetSeasonId:'second',fitsBag:true,
            maxWeightG:3000,maxItems:3,candidates:[],selectedWeightG:0,excessWeightG:0,excessItems:0,usageUnderReview:false};
        }
        if (requestedGamePath==='/v1/world/inheritance') {
          submittedInheritanceOrders.push(submittedRequestBody);
          if (initialRequestFailure && submittedInheritanceOrders.length===1) throw initialRequestFailure;
          return {instanceIds:[]};
        }
        assert.equal(requestedGamePath,'/v1/game/state');
        if (++stateRequestCount===1) throw new Error('상태 응답 유실');
        return {generation:1,me:{id:'world',version:8}};
      },
    };
    const renderEquipmentPreview = () => {
      previewHookCursor=0;
      return EquipmentPreview({client:gameSessionClient,disabled:false});
    };
    const clickPreviewButton = async buttonTranslationKey => {
      buttons(renderEquipmentPreview()).find(currentButtonProps=>currentButtonProps.children===buttonTranslationKey).onClick();
      await new Promise(resolvePreviewRequest=>setImmediate(resolvePreviewRequest));
    };
    await clickPreviewButton('player.carryPreview');
    await clickPreviewButton('player.carrySkip');
    await clickPreviewButton('player.carryConfirm');
    if (initialRequestFailure && !(initialRequestFailure instanceof ApiError)) {
      assert.equal(stateRequestCount,0);
      await clickPreviewButton('player.carryConfirm');
      assert.deepEqual(submittedInheritanceOrders[1],submittedInheritanceOrders[0]);
    }
    assert.equal(stateRequestCount,1);
    assert.equal(buttons(renderEquipmentPreview()).length,1);
    await clickPreviewButton('player.carryRefresh');
    assert.equal(stateRequestCount,2);
    assert.equal(submittedInheritanceOrders.length,initialRequestFailure?.constructor===Error ? 2 : 1);
    assert.equal(gameSessionClient.state.me.worldInheritance,undefined);
    assert.equal(buttons(renderEquipmentPreview()).length,1);
  }
});

test('월드 생성 응답 유실 뒤 바뀐 세대의 명단만 표시하고 생성은 재전송하지 않는다', async () => {
  for (const stale of [false,true]) {
    const worldSeries = {qualified:true, unlocked:true, serviceStatus:'OPEN'};
    const me = {id:'owner', worldSeries};
    let writes = 0;
    const client = {
      state:{me,generation:1},
      request:async () => client.state.generation === 1
        ? {playerId:'owner',generation:1,characters:[{seasonId:'initial',worldSeries}]}
        : {playerId:'world',generation:stale?1:2,characters:[{dedicated:true,worldBound:true,
            selected:true,name:'wanderer',worldSeries}]},
      async switchStoryCharacter() {
        writes++;
        client.state = {me:{id:'world',openWorldOnly:true},generation:2};
        throw new Error('응답 유실');
      },
    };
    const render = setup(me,client);
    buttons(render())[1].onClick();
    const selection = () => {
      const node = render().props.children.props.children.find(item => item?.props?.onWorld);
      return node.type(node.props);
    };
    await buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
    buttons(selection())[0].onClick();
    const form = () => selection().props.children.find(item=>item?.props?.children?.some?.(
      child=>child?.type==='form')).props.children.find(child=>child?.type==='form');
    form().props.children[0].props.children[1].props.onInput({currentTarget:{value:'wanderer'}});
    form().props.onSubmit({preventDefault(){}});
    await new Promise(resolve=>setImmediate(resolve));
    const view = JSON.stringify(selection());
    assert.equal(writes,1);
    assert.doesNotMatch(view,/player.worldCreate/);
    assert.equal(view.includes('player.worldEnter'),!stale);
    assert.equal(view.includes('player.storyError'),stale);
  }
});

test('삭제 응답 유실 뒤 대상 ID와 선택 명단을 대조하고 삭제 요청을 반복하지 않는다', async () => {
  for (const outcome of ['deleted','returned','busy','stale','missing','confirmed','refreshFailed']) {
    const worldSeries = {qualified:true,unlocked:true,serviceStatus:'OPEN'};
    const me = {id:outcome==='returned'?'world':'owner',worldSeries};
    const owner = {characterId:'owner',selected:true,seasonId:'initial',worldSeries};
    const world = {characterId:'world',dedicated:true,created:true,worldBound:true,name:'sample',worldSeries};
    const deletionRequests = [];
    const client = {
      state:{me,generation:1},
      async request() {
        if (!deletionRequests.length) return {playerId:me.id,generation:1,characters:[world]};
        if (outcome==='missing'||outcome==='refreshFailed') throw new Error('조회 실패');
        return {playerId:'owner',generation:outcome==='stale'?0:this.state.generation,
          characters:outcome==='busy'?[owner,world]:[owner]};
      },
      async deleteWorldCharacter(id,name) {
        deletionRequests.push([id,name]);
        if (outcome==='confirmed'||outcome==='refreshFailed') return;
        if (outcome==='returned') this.state={me:{id:'owner'},generation:2};
        if (outcome==='busy') throw new ApiError('INVALID_STATE','busy',409);
        throw new Error('응답 유실');
      },
    };
    const render = setup(me,client);
    buttons(render())[1].onClick();
    const selection = () => {
      const node = render().props.children.props.children.find(item => item?.props?.onWorld);
      return node.type(node.props);
    };
    await buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
    buttons(selection()).find(b=>b.children==='player.worldDelete').onClick();
    const fieldset = selection().props.children.flat().find(item=>item?.type==='div').props.children
      .find(item=>item?.type==='fieldset');
    fieldset.props.children.find(item=>item?.type==='label').props.children[1].props
      .onInput({currentTarget:{value:'sample'}});
    buttons(selection()).find(b=>b.children==='player.worldDeleteConfirm').onClick();
    await new Promise(resolve=>setImmediate(resolve));
    const view = JSON.stringify(selection());
    const deleted = ['deleted','returned','confirmed','refreshFailed'].includes(outcome);
    if (outcome==='confirmed') assert.match(view,/player.worldBaseGaram/);
    if (outcome==='refreshFailed') assert.match(view,/player.storyError/);
    assert.deepEqual(deletionRequests,[['world','sample']]);
    assert.equal(view.includes('player.worldDeleted'),deleted,outcome);
    assert.equal(view.includes('player.worldDeleteError'),!deleted,outcome);
    assert.equal(view.includes('sample'),outcome==='busy',outcome);
    assert.doesNotMatch(view,/player.worldDeleteConfirm/);
  }
});

test('승계 미리보기는 무게와 개수를 따로 검사하고 조회만으로 장비를 받지 않는다', async () => {
  for (const [weights,grams,items,valid] of [
    [[1400,1200,400],0,0,true], [[1400,1200,401],1,0,true],
    [[900,900,900,200],0,1,true], [[800,800,800,800],200,1,true],
    [[800,800,800,800],0,0,false], [[1200],undefined,0,false],
  ]) {
    const values = [];
    let cursor = 0;
    globalThis.menuState = initial => {
      const index = cursor++;
      return [values[index] ?? initial, next => {values[index]=next;}];
    };
    const paths = [];
    const candidates = weights.map((weightG,index)=>({instanceId:String(index),weightG,status:'candidate'}));
    const client = {
      state:{generation:1,me:{id:'world',version:7,worldInheritance:{sourceSeasonId:'first'}}},
      async request(path,{instanceIds}) {
        paths.push(path);
        return {settlementPending:false,sourceSeasonId:'first',targetSeasonId:'second',fitsBag:true,
          maxItems:3,maxWeightG:3000,candidates,usageUnderReview:false,
          selectedWeightG:instanceIds.reduce((sum,id)=>sum+weights[id],0),
          excessWeightG:instanceIds.length?grams:0,excessItems:instanceIds.length?items:0};
      },
    };
    const render = () => {
      cursor=0;
      return EquipmentPreview({client,disabled:false});
    };
    buttons(render())[0].onClick();
    await new Promise(resolve=>setImmediate(resolve));
    const comparison = () => render().props.children.find(child=>child?.props?.compare);
    await comparison().props.compare(candidates.map(item=>item.instanceId));
    assert.deepEqual(paths,['/v1/world/equipment-preview','/v1/world/equipment-preview']);
    assert.equal(!!comparison(),valid);
    assert.equal(buttons(render()).some(button=>button.children==='player.carryChoose'),valid&&!grams&&!items);
    assert.equal(JSON.stringify(render()).includes('player.carryRetry'),!valid);
  }
});

test('월드 명단은 생성 전에 시즌 일정을 표시하고 마감 정각에 열린 생성 양식을 닫는다', async () => {
  const worldSeries = {qualified:true,unlocked:true,serviceStatus:'OPEN'};
  const me = {id:'owner',worldSeries};
  const worldSeason = {startsAt:100,endsAt:100+112*86400,policyVersion:1,startYear:2026,annualNumber:2};
  const client = {state:{me,generation:1,serverTime:worldSeason.endsAt-1},request:async()=>({
    playerId:me.id,generation:1,worldSeason,worldCreation:{seasonActive:true,equipmentReady:true},
    characters:[{seasonId:'initial',name:'sample',worldSeries}],
  })};
  const render = setup(me,client);
  buttons(render())[1].onClick();
  const selection = () => {
    const node = render().props.children.props.children.find(item=>item?.props?.onWorld);
    return node.type(node.props);
  };
  await buttons(selection()).find(button=>button.children==='player.refreshWorldRoster').onClick();
  const notice = () => selection().props.children.find(item=>item?.props?.season);
  assert.deepEqual(notice().props.season,worldSeason);
  assert.equal(notice().props.now,worldSeason.endsAt-1);
  buttons(selection())[0].onClick();
  assert.match(JSON.stringify(selection()),/player.worldCreate/);
  client.state.serverTime=worldSeason.endsAt;
  assert.equal(notice().props.now,worldSeason.endsAt);
  assert.equal(buttons(selection())[0].disabled,true);
  assert.match(JSON.stringify(selection()),/player.worldCreationClosed/);
  assert.doesNotMatch(JSON.stringify(selection()),/player.worldCreate"/);
});
