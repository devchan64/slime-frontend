import { formatMessage } from '../src/i18n/catalog.mjs';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { resolve } from 'node:path';
const bundledPanelOutput = await build({entryPoints:['src/ui/BattlePanel.tsx'],bundle:true,resolveExtensions:['.ts','.tsx','.js','.mjs'],write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'battle-render-hooks',setup(bundleBuildContext){
 bundleBuildContext.onResolve({filter:/^\.\/(BattleActionPoints|battleActionPoints)$/},importPathRecord=>({path:resolve('src/ui',importPathRecord.path.endsWith('/BattleActionPoints')?'BattleActionPoints.tsx':'battleActionPoints.ts')}));
 bundleBuildContext.onResolve({filter:/turnPlaque$/},()=>({path:'turnPlaque',namespace:'plaque-test'}));
 bundleBuildContext.onLoad({filter:/.*/,namespace:'plaque-test'},()=>({contents:'export const PLAQUE_HEIGHT=20, turnPlaque=()=>({url:"",width:20});'}));
 bundleBuildContext.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},importPathRecord=>({path:importPathRecord.path,namespace:'render-test'}));
 bundleBuildContext.onLoad({filter:/.*/,namespace:'render-test'},importPathRecord=>({contents:importPathRecord.path==='preact/hooks'?
  'export const useState=(value)=>globalThis.battleMoveRenderFixture?.useState(value) ?? [typeof value==="function"?value():value,()=>{}];export const useRef=(value)=>({current:value});export const useEffect=()=>{};':
  'export const useTranslation=()=>globalThis.battleMoveRenderFixture?.translation ?? ({locale:"ko",t:(key,values)=>key==="battle.wardTargets"?[values.ward,values.leader].join("/"):key==="battle.selectedAttackHint"?[values.target,values.action].join("/"):key==="battle.unitStats"?[values.speed,values.move].join("/"):key==="battle.limitedMoveRoute"||key==="battle.logMove"?key+":"+values.path:key==="battle.moveStopsEarly"||key==="battle.nextTurnAp"||key==="battle.apRecovery"?key+":"+values.count:key==="battle.terrainApPreview"?key+":"+[values.base,values.expected,values.max].join(","):key});',loader:'js'}));
}}]});
const { BattlePanel, BattleTurnOrder, BattleConfirmation } = await import(`data:text/javascript;base64,${Buffer.from(bundledPanelOutput.outputFiles[0].text).toString('base64')}`);
function collectRenderedNodes(currentRenderNode) {
 if (currentRenderNode == null || typeof currentRenderNode === 'boolean') return [];
 if (Array.isArray(currentRenderNode)) return currentRenderNode.flatMap(collectRenderedNodes);
 if (typeof currentRenderNode !== 'object') return [currentRenderNode];
 if (typeof currentRenderNode.type === 'function') return collectRenderedNodes(currentRenderNode.type(currentRenderNode.props));
 return [currentRenderNode,...collectRenderedNodes(currentRenderNode.props.children)];
}
for(const currentMaximumPoints of [0,5])for(const currentPolicyVersion of [undefined,1,2])test('최대 AP '+currentMaximumPoints+' · 회복 정책 '+currentPolicyVersion+'의 소진 AP·회복 안내·턴 종료 렌더링',()=>{
 const battleStateRecord={id:'battle',apRecoveryPolicyVersion:currentPolicyVersion,rulesVersion:'1.4.0',status:'ACTIVE',round:2,turnId:3,version:4,index:0,order:['me'],log:[],
  field:{columns:5,rows:5,cells:[],blocked:[]},tactics:{canAct:true,moves:[],attacks:[]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:currentMaximumPoints===0?0:-1,maxAp:currentMaximumPoints,position:{column:1,row:1}}]};
 const renderedPanelNodes=collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle:battleStateRecord,actor:'me',selected:null,disabled:false,select:()=>{},execute:()=>{}}));
 assert.ok(renderedPanelNodes.includes('battle.apExhausted'));
 assert.ok(renderedPanelNodes.includes(currentMaximumPoints===0?0:-1));
 assert.ok(renderedPanelNodes.includes(currentPolicyVersion===2?'battle.apRulesFloor':'battle.apRules'));
 assert.ok(renderedPanelNodes.includes('battle.apRecovery:'+(currentMaximumPoints===0?0:currentPolicyVersion===2?2:3)));
 const endTurnButtonNode=renderedPanelNodes.find(renderedPanelNode=>renderedPanelNode?.type==='button'&&renderedPanelNode.props.children==='battle.endTurn');
 assert.equal(endTurnButtonNode.props.disabled,false);
 assert.equal(endTurnButtonNode.props['aria-haspopup'],'dialog');
 const selectedCells = [];
 const previewNodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},
   battle:{...battleStateRecord,blocked:[]},actor:'me',selected:{column:2,row:1},disabled:false,
   select:cell=>selectedCells.push(cell),execute:()=>assert.fail('확인 전 행동 실행')}));
 previewNodes.find(node=>node?.type==='button' && node.props.children==='battle.endTurn').props.onClick();
 assert.deepEqual(selectedCells, [], '턴 종료 창을 열 때 기존 대상 선택을 지우지 않는다');

 battleStateRecord.units[0].basicAttackAvailable = false;
 const disabledAttackNodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},
   battle:battleStateRecord,actor:'me',selected:null,disabled:false,select:()=>{},execute:()=>{}}));
 assert.ok(disabledAttackNodes.includes(currentPolicyVersion===2?'battle.movementRulesFloor':'battle.movementRules'));
 assert.ok(!disabledAttackNodes.includes('battle.apRules') && !disabledAttackNodes.includes('battle.apRulesFloor'));
});

for (const currentAutomaticEnabled of [false, true]) for (const currentOwnTurn of [false, true]) test(`자동전투 ${currentAutomaticEnabled} · 본인 턴 ${currentOwnTurn}의 전환과 수동 버튼`, () => {
 const currentBattleState = {id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:currentOwnTurn?0:1,order:['me','enemy'],log:[],
  field:{columns:5,rows:5,cells:[],blocked:[]},tactics:{canAct:currentOwnTurn,moves:[],attacks:[]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,automaticPlay:currentAutomaticEnabled,position:{column:1,row:1}},
    {id:'enemy',name:'슬라임',side:'enemy',hp:5,maxHp:5,position:{column:3,row:3}}]};
 const currentSubmittedCommands = [];
 const currentRenderedNodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle:currentBattleState,actor:'me',selected:null,disabled:false,select:()=>{},execute:(...currentCommandArguments)=>currentSubmittedCommands.push(currentCommandArguments)}));
 const currentToggleButton = currentRenderedNodes.find(currentRenderNode => currentRenderNode?.type === 'button' && currentRenderNode.props.role === 'switch');
 assert.equal(currentToggleButton.props.disabled, false);
 assert.equal(currentToggleButton.props['aria-checked'], currentAutomaticEnabled);
 currentToggleButton.props.onClick();
 assert.deepEqual(currentSubmittedCommands, [['AUTO_PLAY',undefined,undefined,!currentAutomaticEnabled]]);
 for (const currentButtonLabel of ['battle.endTurn','battle.skills']) {
  const currentManualButton = currentRenderedNodes.find(currentRenderNode => currentRenderNode?.type === 'button' && currentRenderNode.props.children === currentButtonLabel);
  assert.equal(currentManualButton.props.disabled, currentAutomaticEnabled || !currentOwnTurn);
 }
 assert.equal(currentRenderedNodes.includes('battle.terrainHelp'),currentOwnTurn && !currentAutomaticEnabled);
 assert.equal(currentRenderedNodes.includes('battle.cameraHelp'),!currentOwnTurn || currentAutomaticEnabled);
 assert.ok(currentRenderedNodes.includes(currentAutomaticEnabled?'battle.automaticActiveHelp':'battle.automaticManualHelp'));
});

for (const ownerAutomaticEnabled of [false, true]) test('동료 자동 턴 안내 · 진행자 자동전투 ' + ownerAutomaticEnabled, () => {
 const currentBattleState = {
  id:'battle', rulesVersion:'1.4.0', status:'ACTIVE', round:1, turnId:2, version:2,
  index:1, order:['me','loan:guest'], log:[], field:{columns:5,rows:5,cells:[],blocked:[]},
  tactics:{canAct:false,moves:[],attacks:[]},
  units:[
   {id:'me',name:'진행자',side:'ally',hp:10,maxHp:10,ap:3,maxAp:4,automaticPlay:ownerAutomaticEnabled,position:{column:1,row:1}},
   {id:'loan:guest',name:'동료',side:'ally',hp:10,maxHp:10,ap:4,maxAp:4,automaticPlay:true,position:{column:2,row:1}},
  ],
 };
 const currentRenderedNodes = collectRenderedNodes(BattlePanel({
  me:{skills:{},battleSkillLoadout:[]},battle:currentBattleState,actor:'me',selected:null,
  disabled:false,select:()=>{},execute:()=>{},
 }));
 assert.ok(currentRenderedNodes.includes('battle.automaticAllyTurn'));
 assert.ok(!currentRenderedNodes.includes('battle.automaticActiveHelp'));
});

test('선택한 물길은 서버가 차단한 경우에만 이동 불가라고 안내한다',()=>{
 const currentWaterPosition={column:2,row:1};
 const currentBattleState={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],log:[],
  field:{columns:5,rows:5,cells:[{...currentWaterPosition,terrain:'water'}]},blocked:[currentWaterPosition],
  tactics:{canAct:true,moves:[{position:{column:1,row:2},path:[{column:1,row:2}],attacks:[]}],attacks:[]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}}]};
 const currentRenderPanel=()=>collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle:currentBattleState,actor:'me',selected:currentWaterPosition,disabled:false,select:()=>{},execute:()=>{}}));
 assert.ok(currentRenderPanel().includes('battle.blockedWater'));
 assert.ok(!currentRenderPanel().includes('battle.moveHint'));
 currentBattleState.field.cells=[];
 const blockedLand = currentRenderPanel();
 assert.ok(blockedLand.some(node => node?.props?.role === 'status' && node.props.children === 'field.blockedTerrain'));
 assert.ok(!blockedLand.includes('battle.moveHint'));
 currentBattleState.field.cells=[{...currentWaterPosition,terrain:'water'}];
 currentBattleState.blocked=[];
 assert.ok(currentRenderPanel().includes('battle.moveHint'));
 assert.ok(!currentRenderPanel().includes('battle.blockedWater'));
});

test('확정 중단 경로는 요청 좌표와 최대 걸음만 안내하고 도착 정보는 숨긴다', () => {
 const requestedBattleCell = {column:3,row:1};
 const currentMoveOption = {position:requestedBattleCell,path:[{column:2,row:1},requestedBattleCell],
  cost:2,maxReachableSteps:1,apCost:2,expectedApCost:6,maximumApCost:6,attacks:[],attackRange:[]};
 const currentBattleState = {id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],log:[],
  field:{columns:5,rows:5,cells:[]},blocked:[],tactics:{canAct:true,moves:[currentMoveOption],attacks:[]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:3,maxAp:5,position:{column:1,row:1}}]};
 const currentRenderedNodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},
  battle:currentBattleState,actor:'me',selected:requestedBattleCell,disabled:false,select:()=>{},execute:()=>{}}));
 assert.ok(currentRenderedNodes.includes('battle.requestedCell'));
 assert.ok(currentRenderedNodes.includes('battle.moveStopsEarly:1'));
 assert.ok(currentRenderedNodes.includes('battle.limitedMoveRoute:(2, 1)'));
 for (const excludedMessageKey of ['battle.arrivalRange','battle.destinationCell','battle.noArrivalTargets','battle.terrainApPreview'])
  assert.ok(!currentRenderedNodes.some(currentRenderedNode => typeof currentRenderedNode === 'string' && currentRenderedNode.includes(excludedMessageKey)));
 assert.equal(currentMoveOption.path.length,2);
});

test('이동 목적지 선택 단계에서 서버의 지형 비용을 안내한다',()=>{
 const currentDestinationPosition={column:2,row:1};
 const currentBattleState={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],log:[],
  field:{columns:5,rows:5,cells:[]},blocked:[],
  tactics:{canAct:true,moves:[{position:currentDestinationPosition,path:[currentDestinationPosition],cost:1,apCost:1,apAfter:4,expectedApCost:1.2,maximumApCost:2,attacks:[]}],attacks:[]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}}]};
 for (const ap of [5,2,1]) {
  currentBattleState.units[0].ap=ap;
  const nodes=collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle:currentBattleState,actor:'me',selected:currentDestinationPosition,disabled:false,select:()=>{},execute:()=>{}}));
  const choice=nodes.find(node=>node?.props?.class==='battle-move-choice');
  const text=collectRenderedNodes(choice).filter(node=>typeof node==='string').join('');
  assert.match(text,/battle.terrainApPreview:1,1.2,2/);
  assert.equal(text.includes('battle.terrainApStopWarning'),ap < 2);
 }
});

test('이탈한 아군은 턴과 명단에서 빠지고 같은 칸의 적만 상세 정보에 나온다',()=>{
 const selectedEnemyPosition={column:2,row:1};
 const currentBattleState={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:2,turnId:3,version:4,index:0,
  order:['me','fallen','enemy'],log:[],blocked:[],field:{columns:5,rows:5,cells:[]},
  tactics:{canAct:true,moves:[],attacks:[{targetId:'enemy',damage:3}]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}},
   {id:'fallen',name:'라온',side:'ally',hp:0,maxHp:10,position:selectedEnemyPosition},
   {id:'enemy',name:'파기조',side:'enemy',hp:5,maxHp:5,position:selectedEnemyPosition}]};
 const currentPanelProps={battle:currentBattleState,selected:selectedEnemyPosition,disabled:false,select:()=>{}};
 const renderedTurnNodes=collectRenderedNodes(BattleTurnOrder(currentPanelProps));
 assert.equal(renderedTurnNodes.includes('라온'),false);
 assert.equal(renderedTurnNodes.filter(renderedTurnNode=>renderedTurnNode?.props?.['aria-pressed']).length,1);
 const renderedPanelNodes=collectRenderedNodes(BattlePanel({...currentPanelProps,me:{skills:{},battleSkillLoadout:[]},actor:'me',execute:()=>{}}));
 assert.equal(renderedPanelNodes.includes('라온'),false);
 const selectedDetailNode=renderedPanelNodes.find(renderedPanelNode=>renderedPanelNode?.props?.class==='battle-unit-details');
 assert.ok(collectRenderedNodes(selectedDetailNode).includes('파기조'));
});

test('공격 메뉴에 일반 공격과 길바람만 표시하고 대상 없는 동작은 비활성화한다',()=>{
 const currentEnemyPosition={column:2,row:1};
 const currentBattleState={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:2,turnId:3,version:4,index:0,
  order:['me','enemy'],log:[],blocked:[],field:{columns:5,rows:5,cells:[]},
  tactics:{canAct:true,moves:[],attacks:[{targetId:'enemy',damage:11,apCost:3}],skillActions:[
   {name:'베기',skillId:'longsword_technique',actionId:'longsword_cut',apCost:3,targets:[{targetId:'enemy',damage:13}]},
   {name:'큰 궤적 베기',skillId:'longsword_technique',actionId:'longsword_sweep',apCost:6,targets:[]},
   {name:'치유',skillId:'healing_magic',actionId:'healing_mend',apCost:3,targets:[]}]},
  units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:4,maxAp:5,position:{column:1,row:1}},
   {id:'enemy',name:'경계조',side:'enemy',hp:5,maxHp:5,position:currentEnemyPosition}]};
 const renderedAttackNodes=collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:['longsword_technique','healing_magic']},
  battle:currentBattleState,actor:'me',selected:currentEnemyPosition,disabled:false,select:()=>{},execute:()=>assert.fail('선택만으로 공격을 전송하면 안 된다')}));
 const findAttackButton=currentAttackName=>renderedAttackNodes.find(currentRenderNode=>currentRenderNode?.type==='button'&&currentRenderNode.props.children[0]===currentAttackName);
 assert.equal(findAttackButton('battle.basicAttack').props['aria-pressed'],true);
 assert.equal(findAttackButton('베기').props.disabled,false);
 assert.equal(findAttackButton('큰 궤적 베기').props.disabled,true);
 assert.equal(findAttackButton('치유'),undefined);
 findAttackButton('베기').props.onClick();
 currentBattleState.units[0].basicAttackAvailable=false;
 currentBattleState.tactics.attacks=[];
 currentBattleState.tactics.skillActions.splice(1,1);
 const cutTarget = currentBattleState.tactics.skillActions[0].targets[0];
 cutTarget.actualTargetId = cutTarget.targetId;
 const renderCut = () => collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:['longsword_technique']},
  battle:currentBattleState,actor:'me',selected:currentEnemyPosition,disabled:false,select:()=>{},execute:()=>{}}));
 const longswordPanelNodes = renderCut();
 assert.ok(longswordPanelNodes.includes('경계조/베기'), '선택한 대상과 실제 실행 버튼 이름을 안내한다');
 assert.ok(!longswordPanelNodes.includes(' · battle.interceptedBy'));
 currentBattleState.units.push({...currentBattleState.units[1],id:'guard',position:{column:3,row:1}});
 cutTarget.actualTargetId = 'guard';
 assert.ok(renderCut().includes(' · battle.interceptedBy'), '동명이더라도 대신 맞은 호위자는 표시한다');
 assert.equal(longswordPanelNodes.includes('battle.basicAttack'),false);
 assert.ok(longswordPanelNodes.some(currentRenderNode=>currentRenderNode?.type==='button' &&
   currentRenderNode.props.children[0]==='베기' && currentRenderNode.props['aria-pressed']));
});

test('저장 전투 재접속 시 피해량 없는 과거 기록은 대상 이름만 표시한다', () => {
 const resumedBattleState = {
  id:'story', status:'ACTIVE', round:2, turnId:2, version:1, index:0, order:['me','enemy'],
  field:{id:'sample',columns:5,rows:5,cells:[],blocked:[]},
  tactics:{canAct:true,moves:[],attacks:[]},
  units:[{id:'me',name:'가람',side:'ally',hp:10,maxHp:10,position:{column:1,row:1}},
         {id:'enemy',name:'슬라임',side:'enemy',hp:5,maxHp:5,position:{column:2,row:1}}],
  log:[{action:'ATTACK',turnId:1,unitId:'me',targetId:'enemy'}],
 };
 const renderBattleRecords = () => collectRenderedNodes(BattlePanel({
  me:{skills:{},skillDefinitions:{magic:{actions:[{actionId:"healing_weave",name:"상처 엮기"}]}},battleSkillLoadout:[]},battle:resumedBattleState,actor:'me',
  selected:null,disabled:false,select:()=>{},execute:()=>{},
 }));
 assert.ok(renderBattleRecords().includes(' → 슬라임'));
 resumedBattleState.units[1].magicWeakness=3;
 assert.ok(renderBattleRecords().includes('battle.weaknessStatus'));
 delete resumedBattleState.units[1].magicWeakness;
 assert.ok(!renderBattleRecords().includes('battle.weaknessStatus'));
 resumedBattleState.log[0].damage = 0;
 assert.ok(renderBattleRecords().includes('battle.logDamage'));
 assert.ok(!renderBattleRecords().includes(' · battle.logHealing'));
 resumedBattleState.log.push({action:'SKILL',actionId:'healing_weave',turnId:2,unitId:'me',targetId:'me',healing:1});
 assert.ok(renderBattleRecords().includes('상처 엮기'));
 assert.ok(renderBattleRecords().includes(' · battle.logHealing'));
});

test('동행자가 적 뒤에 저장돼도 차례와 명단은 가람, 라온, 돌껍질게 순으로 표시한다', () => {
 const battle = {
  id:'escort', blocked:[], status:'ACTIVE', round:1, turnId:1, version:1, index:0, order:['me','raon','crab'],
  field:{columns:5,rows:5,cells:[],blocked:[]}, tactics:{canAct:true,moves:[],attacks:[]},
  units:[
   {id:'me',name:'가람',side:'ally',hp:10,maxHp:10,position:{column:1,row:1}},
   {id:'crab',name:'stone-crab',appearance:'stone-crab',nameTranslations:{ko:'돌껍질게',en:'Stone Crab'},
    side:'enemy',hp:8,maxHp:8,position:{column:3,row:1}},
   {id:'raon',name:'라온',side:'ally',storyCompanion:'raon',hp:10,maxHp:10,position:{column:2,row:1}},
  ],
  log:[{action:'ATTACK',turnId:1,unitId:'raon',targetId:'crab'}],
 };
 const props = {battle,selected:null,disabled:false,select:()=>{}};
 const turns = collectRenderedNodes(BattleTurnOrder(props)).filter(node=>node.type==='button');
 assert.deepEqual(turns.map(node=>node.props.children.at(-1)),['가람','라온','돌껍질게']);
 assert.ok(collectRenderedNodes(turns[1]).includes('battle.orderNext'));
 assert.deepEqual(turns.map(node=>node.props['aria-label']),[
  'battle.orderCurrent · 1 · battle.ally · 가람',
  'battle.orderNext · 2 · battle.ally · 라온',
  '3 · battle.enemy · 돌껍질게',
 ]);
 const panel = collectRenderedNodes(BattlePanel({...props,me:{skills:{},battleSkillLoadout:[]},actor:'me',execute:()=>{}}));
 const rows = panel.filter(node=>node.props?.class==='secondary unit-row');
 assert.deepEqual(rows.map(row=>collectRenderedNodes(row).find(value=>['가람','라온','돌껍질게'].includes(value))),
  ['가람','라온','돌껍질게']);
 assert.ok(panel.includes(' → 돌껍질게'));
 assert.deepEqual(battle.units.map(unit=>unit.id),['me','crab','raon']);
 const companion=battle.units[2];
 Object.assign(companion,{attack:4,defense:1,range:[1,1]});
 const details=()=>collectRenderedNodes(BattlePanel({...props,selected:companion.position,
   me:{skills:{},battleSkillLoadout:[]},actor:'me',execute:()=>{}}));
 assert.ok(details().includes('—/—'));
 Object.assign(companion,{speed:0,move:3});
 assert.ok(details().includes('0/3'));
});

test('회복 후 예상 잔액이 있으면 이전 응답의 정액 회복 안내를 대체한다', () => {
  const currentBattleRecord = {
    id:'battle', rulesVersion:'1.4.0', status:'ACTIVE', round:2, turnId:3, version:4, index:0, order:['me'], log:[],
    field:{columns:5, rows:5, cells:[], blocked:[]}, tactics:{canAct:true, moves:[], attacks:[], guardApCost:2},
    units:[{id:'me', name:'모험가', side:'ally', hp:25, maxHp:25, ap:-2, maxAp:5, nextTurnAp:-1, position:{column:1,row:1}}],
  };
  const renderedPanelNodes = collectRenderedNodes(BattlePanel({
    me:{skills:{},battleSkillLoadout:[]}, battle:currentBattleRecord, actor:'me', selected:null,
    disabled:false, select:()=>{}, execute:()=>{},
  }));
  assert.ok(renderedPanelNodes.includes('battle.nextTurnAp:-1'));
  assert.ok(!renderedPanelNodes.includes('battle.apRecovery:3'));
});

test('단독 이동은 경로를 한 번만 표시하고 공격의 이동 경로와 AP는 보존한다',()=>{
 const path=[{column:2,row:1},{column:3,row:1}];
 const battle={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],
  field:{columns:5,rows:5,cells:[],blocked:[]},tactics:{canAct:true,moves:[],attacks:[]},
  units:[{id:'me',name:'가람',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}}],
  log:['MOVE','ATTACK','MOVE'].map((action,index)=>({action,turnId:1,unitId:'me',path:index===2?[]:path,apCost:2,apAfter:3}))};
 const nodes=collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle,actor:'me',selected:null,disabled:false,select:()=>{},execute:()=>{}}));
 const list=nodes.find(node=>node?.props?.class==='battle-log');
 const rows=list.props.children.map(row=>collectRenderedNodes(row).filter(value=>typeof value==='string').join(''));
 assert.match(rows[0],/가람 · battle.logMove:\(2, 1\) → \(3, 1\) · battle.apPreview/);
 assert.match(rows[1],/battle.attack · battle.logMove/);
 assert.match(rows[2],/battle.move · battle.apPreview/);
});

test('검술만 장착한 수동 이동 턴에는 공격 메뉴로 안내한다',()=>{
 const battle={id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],log:[],
  field:{columns:5,rows:5,cells:[],blocked:[]},tactics:{canAct:true,moves:[{column:2,row:1}],attacks:[]},
  units:[{id:'me',name:'가람',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}}]};
 const render=loadout=>collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:loadout},battle,actor:'me',selected:null,disabled:false,select:()=>{},execute:()=>{}}));
 battle.tactics.skillActions=[{actionId:'longsword_cut',skillId:'longsword_technique',unavailableReason:'requirements',targets:[]}];
 const unarmed=render(['longsword_technique']);
 assert.ok(!unarmed.some(node=>node?.props?.id==='battle-attack-reason' && node.props.children.includes('battle.swordApproach')));
 assert.ok(!unarmed.includes('battle.swordAttackMenu'));
 assert.ok(unarmed.includes('battle.swordBasicAlternative'));
 assert.ok(unarmed.some(node=>node?.type==='summary' && node.props.children==='battle.swordHelp'));
 assert.ok(unarmed.includes('battle.swordCheck'));
 assert.ok(unarmed.includes('equipment.repairWorkshop'));
 battle.units[0].basicAttackAvailable=false;
 assert.ok(render(['longsword_technique']).includes('battle.swordRequirements'));
 delete battle.units[0].basicAttackAvailable;
 battle.tactics.attackBlocker='INSUFFICIENT_AP';
 assert.ok(!render(['longsword_technique']).includes('battle.swordBasicAlternative'));
 delete battle.tactics.attackBlocker;
 assert.ok(!render(['longsword_technique','healing_magic']).includes('battle.swordBasicAlternative'));
 const unavailableButton=unarmed.find(node=>node?.type==='button' && node.props.children==='battle.skills');
 assert.equal(unavailableButton.props['aria-describedby'],'battle-sword-hint');
 assert.ok(!render(['longsword_technique','healing_magic']).includes('battle.swordRequirements'));
 assert.ok(!render(['longsword_technique','healing_magic']).includes('battle.swordHelp'));
 battle.units[0].automaticPlay=true;
 assert.ok(!render(['longsword_technique']).includes('battle.swordRequirements'));
 battle.units[0].automaticPlay=false;
 delete battle.tactics.skillActions;
 const distant=render(['longsword_technique']);
 assert.ok(distant.some(node=>node?.props?.id==='battle-attack-reason' && node.props.children.includes('battle.swordApproach')));
 assert.ok(!distant.includes('battle.swordAttackMenu'));
 battle.tactics.moves=[];
 assert.ok(!render(['longsword_technique']).some(node=>node?.props?.id==='battle-attack-reason' && node.props.children.includes('battle.swordApproach')));
 battle.tactics.moves=[{column:1,row:2}];
 battle.units.push({id:'enemy',name:'슬라임',side:'enemy',hp:10,maxHp:10,position:{column:2,row:1}});
 battle.tactics.attacks=[{targetId:'enemy',damage:3}];
 const sword=render(['longsword_technique']);
 const button=sword.find(node=>node?.type==='button'&&node.props.children==='battle.skills');
 assert.equal(button.props.disabled,true);
 assert.equal(button.props['aria-describedby'],'battle-sword-hint');
 assert.ok(sword.includes('battle.swordAttackMenu'));
 assert.ok(!render(['longsword_technique','healing_magic']).includes('battle.swordAttackMenu'));
 battle.units[0].automaticPlay=true;
 assert.ok(!render(['longsword_technique']).includes('battle.swordAttackMenu'));
});

test('고정구와 방어 대상이 하나씩일 때만 이름을 안내하고 군집과 파괴 상태를 구분한다',()=>{
 const leader={id:'leader',name:'지휘관',side:'enemy',hp:5,maxHp:5,position:{column:3,row:3}};
 const ward={...leader,id:'ward',name:'고정구',ward:true,position:{column:2,row:3}};
 const battle={id:'battle',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me','leader','ward'],log:[],
   field:{columns:5,rows:5,cells:[],blocked:[]},tactics:{canAct:true,moves:[],attacks:[]},
   units:[{id:'me',name:'모험가',side:'ally',hp:25,maxHp:25,ap:5,maxAp:5,position:{column:1,row:1}},leader,ward]};
 const render=()=>collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle,actor:'me',selected:null,disabled:false,select(){},execute(){}}));
 assert.ok(render().includes('고정구/지휘관'));
 battle.units.push({...leader,id:'other'});
 assert.ok(render().includes('battle.wardActive'));
 battle.units.pop();
 ward.swarm=true;
 assert.ok(render().includes('battle.swarmLinks'));
 ward.hp=0;
 assert.ok(!render().includes('battle.swarmLinks'));
});

test('전투 FP는 서버 잔액과 진행자 부담을 표시하고 음수에서도 턴 종료를 허용한다', () => {
 const battle = {id:'sample', rulesVersion:'1.4.0', status:'ACTIVE', round:1, turnId:1, version:0,
  index:0, order:['me'], log:[], field:{columns:3, rows:3, cells:[], blocked:[]},
  tactics:{canAct:true, moves:[], attacks:[]},
  units:[{id:'me', name:'모험가', side:'ally', hp:10, maxHp:10, ap:2, maxAp:3, position:{column:1,row:1}}]};
 const render = (fp, participants, votes) => collectRenderedNodes(BattlePanel({
  me:{fp, skills:{}, battleSkillLoadout:[]}, battle:{...battle, participants, votes}, actor:'me', selected:null,
  disabled:false, select:()=>{}, execute:()=>{},
 }));
 const leader = render(-7, ['me']);
 assert.ok(leader.includes(-7) && leader.includes('battle.fpOwnTurn') && leader.includes('battle.fpDebt'));
 assert.ok(leader.some(node => node?.type === 'button' && node.props.children === 'battle.endTurn' && !node.props.disabled));
 const member = render(42, ['leader', 'me']);
 assert.ok(member.includes(42) && member.includes('battle.fpMember') && !member.includes('battle.fpDebt'));
 const otherMemberAgreed = render(42, ['leader','me'], ['leader']);
 const ownVoteRecorded = render(42, ['leader','me'], ['me']);
 const surrenderButtonDisabled = renderedBattleNodes => renderedBattleNodes.find(
   currentBattleNode => currentBattleNode?.type === 'button' && currentBattleNode.props.children === 'battle.surrender'
 ).props.disabled;
 assert.ok(otherMemberAgreed.includes('battle.fleeVotePending') && !surrenderButtonDisabled(otherMemberAgreed));
 assert.ok(ownVoteRecorded.includes('battle.fleeVoteRecorded') && surrenderButtonDisabled(ownVoteRecorded));
 assert.ok(!surrenderButtonDisabled(leader) && !surrenderButtonDisabled(member));
});

test('긴 이동 경로는 도착 비용과 공격 가능 안내 뒤에서 펼치며 AP 0도 표시한다',()=>{
 const nodes=collectRenderedNodes(BattleConfirmation({title:'이동',summary:'도착 비용',
  movement:{route:'전체 좌표',count:13,ap:0,targetSummary:'공격 안내'}}));
 const details=nodes.find(node=>node.type==='details');
 assert.ok(details && !details.props.open);
 assert.ok(collectRenderedNodes(details).includes('전체 좌표'));
 assert.ok(nodes.includes('battle.remainingAp') && nodes.includes(0));
 assert.ok(nodes.includes('도착 비용') && nodes.indexOf('도착 비용')<nodes.indexOf('공격 안내'));
 assert.ok(nodes.indexOf('공격 안내')<nodes.indexOf(details));
});

test('새녘 수동 턴만 기본 공격 제한을 구분하고 파손과 즉시 공격을 우선한다',()=>{
 const hero={id:'me',side:'ally',hp:10,maxHp:10,ap:2,maxAp:4,nextTurnAp:4,position:{column:1,row:1}};
 const enemy={id:'enemy',name:'적',side:'enemy',hp:5,maxHp:5,position:{column:3,row:1}};
 const tactics={canAct:true,moves:[],attacks:[],attackRange:[{column:2,row:1}],attackBlocker:'INSUFFICIENT_AP',basicAttackApCost:3};
 const battle={id:'battle',apRecoveryPolicyVersion:2,rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me','enemy'],log:[],
   field:{columns:5,rows:5,cells:[],blocked:[]},units:[hero,enemy],tactics};
 function labels(achievementSeasonId='saenyeok',brokenLongsword=false){
   return collectRenderedNodes(BattlePanel({me:{achievementSeasonId,skills:{},battleSkillLoadout:[]},battle,brokenLongsword,
    actor:'me',selected:null,disabled:false,select:()=>{},execute:()=>assert.fail()})).filter(v=>typeof v==='string'&&v.startsWith('battle.saenyeok'));
 }
 assert.ok(labels().includes('battle.saenyeokRangeAndAp'));
 assert.ok(labels().includes('battle.saenyeokCarry'));
 for(const other of ['garam','trace','feinn']) assert.deepEqual(labels(other),[]);
 hero.automaticPlay=true;
 assert.deepEqual(labels(),[]);
 hero.automaticPlay=false;
 enemy.position={column:2,row:1};
 assert.ok(labels().includes('battle.saenyeokLowAp'));
 delete tactics.attackBlocker;
 hero.basicAttackAvailable=false;
 assert.deepEqual(labels(),[], '정상 롱소드 자체의 기본 공격 제한을 AP 부족으로 해석하지 않는다');
 assert.deepEqual(labels('saenyeok',true),['battle.saenyeokBrokenSword']);
 hero.basicAttackAvailable=true;
 hero.ap=4;
 tactics.attacks=[{targetId:'enemy',damage:2,apCost:3}];
 assert.deepEqual(labels(),['battle.saenyeokCarry']);
});

function renderManualMovePreview(
  ap,
  extra = {},
  auto = false,
  units,
  scene = '404',
  version = '1.4.0',
  policy = 2,
) {
  const dest = { column: 3, row: 1 };
  const move = {
    position: dest,
    path: [{ column: 2, row: 1 }, dest],
    cost: 2,
    apCost: 2,
    minimumApCost: 2,
    maximumApCost: 4,
    expectedApCost: 2.2,
    attacks: [],
    attackRange: [],
    ...extra,
  };
  const team = units ?? [
    {
      id: 'me',
      side: 'ally',
      name: 'hero',
      maxHp: 10,
      hp: 10,
      ap,
      maxAp: 7,
      position: { column: 1, row: 1 },
      automaticPlay: auto,
    },
  ];
  const actor = team[0].id;
  const battle = {
    id: 'b',
    storySceneId: scene,
    apRecoveryPolicyVersion: policy,
    rulesVersion: version,
    status: 'ACTIVE',
    round: 1,
    turnId: 1,
    version: 1,
    index: 0,
    order: [actor],
    log: [],
    field: { columns: 15, rows: 15, cells: [] },
    blocked: [],
    units: team,
    tactics: { canAct: true, basicAttackApCost: 3, moves: [move], attacks: [] },
  };
  const state = [];
  let cursor;
  battleMoveRenderFixture.useState = (v) => {
    const i = cursor++;
    if (!(i in state)) state[i] = typeof v === 'function' ? v() : v;
    return [state[i], (x) => (state[i] = x)];
  };
  function render() {
    cursor = 0;
    return collectRenderedNodes(
      BattlePanel({
        me: { skills: {}, battleSkillLoadout: [] },
        battle,
        actor,
        selected: move.position,
        disabled: false,
        select() {},
        execute() {
          assert.fail();
        },
      }),
    );
  }
  const choice = render().find((n) => n?.props?.class === 'battle-move-choice');
  if (auto) {
    assert(!choice);
    return '';
  }
  assert(choice);
  const nodes = collectRenderedNodes(choice);
  const text = nodes.find((n) => n?.props?.role === 'status').props.children.join('');
  nodes
    .filter((n) => n?.type === 'button')
    .at(-1)
    .props.onClick();
  const confirmed = render();
  const dialog = confirmed.find((n) => n?.props?.id === 'battle-confirm-description');
  assert.equal(dialog?.props.children, text);
  if (move.conditionalAttacks?.length) {
    assert(nodes.some((x) => typeof x === 'string' && x.includes(globalThis.battleMoveRenderFixture.conditional)));
    assert(
      confirmed.some(
        (n) =>
          n?.props?.class === 'battle-move-targets' &&
          JSON.stringify(n.props.children).includes(globalThis.battleMoveRenderFixture.conditional),
      ),
    );
  }
  return text;
}
for (const lang of ['ko', 'en'])
  test(lang + ' 이동 조작부와 확인창의 잔여 AP', async (context) => {
    globalThis.battleMoveRenderFixture = {};
    const labels = parse(readFileSync('src/i18n/locales/' + lang + '/battle.yaml', 'utf8'));
    globalThis.battleMoveRenderFixture.translation = {
      locale: lang,
      t: (key, o) => (labels[key.slice(7)] || key).replace(/\{(\w+)\}/g, (_, x) => o?.[x] ?? x),
    };
    context.after(() => {
      delete globalThis.battleMoveRenderFixture;
    });
    const tag = labels.arrivalAp.split('{')[0];
    await context.test('도착 좌표 옆에 경로 길이를 표시한다', () => {
      const preview = renderManualMovePreview(7);
      assert(preview.includes(lang === 'ko' ? '도착 (3, 1) · 2칸' : 'Destination (3, 1) · Tiles 2'));
    });
    await context.test('AP 7에서 비용 2~4와 추가 비용 확정 시 고정값을 구분한다', () => {
      assert(renderManualMovePreview(7).includes(tag + (lang === 'ko' ? '3 ~ 5 AP' : '3 to 5 AP')));
      assert(
        renderManualMovePreview(7, { minimumApCost: 4, expectedApCost: 4, apAfter: 3 }).includes(
          tag + '3 AP',
        ),
      );
    });
    await context.test('구 응답과 모순된 비용, 자동 전투에서는 잔여량을 단정하지 않는다', () => {
      for (const extra of [
        { minimumApCost: undefined },
        { minimumApCost: 1 },
        { maximumApCost: 2 },
        { minimumApCost: 2.1 },
        { expectedApCost: NaN },
        { apAfter: 2 },
        { maxReachableSteps: 1 },
      ])
        assert(!renderManualMovePreview(7, extra).includes(tag));
      assert(!renderManualMovePreview(7, {}, true).includes(tag));
      assert(!renderManualMovePreview(7, {}, false, undefined, 'other', '1.3.0').includes(tag));
      for (const n of [-1, 0, 3]) {
        const text = renderManualMovePreview(n);
        assert(!text.includes(tag));
        assert(text.includes(labels.terrainApStopWarning));
      }
    });
    globalThis.battleMoveRenderFixture.conditional = labels.conditionalTargetNames.split('{')[0];
    const dest = { column: 2, row: 1 };
    const step = {
      position: dest,
      path: [dest],
      cost: 1,
      apCost: 1,
      minimumApCost: 1,
      expectedApCost: 1.35,
      maximumApCost: 2,
    };
    await context.test('AP 1로 인접 칸 이동 시 확률 및 확정 초과 지출과 다음 턴 영향을 표시한다', () => {
      for (const [move, expected] of [
        [step, lang === 'ko' ? '-1 ~ 0' : '-1 to 0'],
        [{ ...step, minimumApCost: 2, expectedApCost: 2, apAfter: -1 }, '-1'],
      ]) {
        const text = renderManualMovePreview(1, move);
        assert(text.includes(tag + expected + ' AP'));
        assert(text.includes(labels.arrivalDebt));
        assert(!text.includes(labels.terrainApStopWarning));
      }
    });
    await context.test(
      '기본 비용 부족이나 경로 불일치 및 이전 회복 규칙에서는 초과 지출을 예고하지 않는다',
      () => {
        for (const move of [
          { ...step, apCost: 2, minimumApCost: 2, expectedApCost: 2 },
          { ...step, minimumApCost: undefined },
          { ...step, cost: 2 },
          { ...step, path: [] },
        ]) {
          const text = renderManualMovePreview(1, move);
          assert(!text.includes(tag));
          assert(text.includes(labels.terrainApStopWarning));
        }
        assert(!renderManualMovePreview(1, step, false, undefined, 'other', '1.4.0', 1).includes(tag));
      },
    );
    await context.test('추가 비용에 따라 달라지는 공격 대상도 두 화면에서 보존한다', () => {
      const conditional = { ...step, conditionalAttacks: [{ targetId: 'enemy', damage: 1, apCost: 3 }] };
      const team = [
        {
          id: 'me',
          side: 'ally',
          name: 'hero',
          maxHp: 10,
          hp: 10,
          ap: 4,
          maxAp: 4,
          position: { column: 1, row: 1 },
        },
        { id: 'enemy', side: 'enemy', name: 'enemy', hp: 4, maxHp: 4, position: { column: 3, row: 1 } },
      ];
      assert(
        renderManualMovePreview(4, conditional, false, team).includes(
          tag + (lang === 'ko' ? '2 ~ 3 AP' : '2 to 3 AP'),
        ),
      );
    });
  });

for (const locale of ['ko', 'en']) {
  test(locale + ' 새녘 첫 턴과 이동 예상 위치에서 사거리 안내를 실제 번역으로 표시한다', (context) => {
    const labels = parse(readFileSync('src/i18n/locales/' + locale + '/battle.yaml', 'utf8'));
    const messages = [];
    globalThis.battleMoveRenderFixture = {
      useState() { return undefined; },
      translation: {
        locale,
        t(key, values) {
          if (!key.startsWith('battle.saenyeok')) return key;
          const message = formatMessage(labels[key.slice(7)], values);
          messages.push(message);
          return message;
        },
      },
    };
    context.after(() => { delete globalThis.battleMoveRenderFixture; });
    const selected = {column: 2, row: 1};
    const move = {position: selected, path: [selected], cost: 1, apCost: 1, attacks: [],
      attackRange: [{column: 3, row: 1}]};
    const battle = {
      id: 'battle', storySceneId: '10.11', rulesVersion: '1.4.0', apRecoveryPolicyVersion: 2,
      status: 'ACTIVE', round: 1, turnId: 1, version: 0, index: 0, order: ['me', 'enemy'], log: [],
      field: {columns: 5, rows: 5, cells: []}, blocked: [],
      units: [
        {id: 'me', side: 'ally', hp: 10, maxHp: 10, ap: 4, maxAp: 4, position: {column: 1, row: 1}},
        {id: 'enemy', side: 'enemy', hp: 5, maxHp: 5, position: {column: 4, row: 1}},
      ],
      tactics: {canAct: true, basicAttackApCost: 3, attackRange: [selected], moves: [move], attacks: []},
    };
    const render = () => collectRenderedNodes(BattlePanel({
      me: {achievementSeasonId: 'saenyeok', skills: {}, battleSkillLoadout: []},
      battle, actor: 'me', selected, disabled: false, select() {}, execute() { assert.fail(); },
    }));
    assert.ok(render().includes(labels.saenyeokOutOfRange));
    assert.ok(messages.includes(formatMessage(labels.saenyeokArrival, {reason: labels.saenyeokOutOfRange})));
    battle.units[0].ap = 2;
    assert.ok(render().includes(formatMessage(labels.saenyeokRangeAndAp, {cost: 3})));
  });
}

test('이동 AP 여유와 경로 기호의 접근성 이름을 구분하고 할증이 없으면 지형 비용만 안내한다', () => {
  const position = {column:2,row:1};
  const battle = {
    id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,order:['me'],log:[],
    field:{columns:5,rows:5,cells:[]},blocked:[],
    tactics:{canAct:true,moves:[{position,path:[position],cost:1,attacks:[],apReserve:'both'}],attacks:[]},
    units:[{id:'me',name:'가람',side:'ally',hp:25,maxHp:25,ap:10,maxAp:18,position:{column:1,row:1}}],
  };
  for (const [movedSteps,nextMoveExtra,expected] of [[0,0,'battle.movementBasePace'],[5,1,'battle.movementPace']]) {
    Object.assign(battle.tactics,{movedSteps,nextMoveExtra});
    const nodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle,actor:'me',
      selected:null,disabled:false,select:()=>{},execute:()=>{}}));
    const legends = nodes.filter(n => n?.props?.class === 'battle-range-legend');
    assert.deepEqual(legends.map(n => n.props['aria-label']), ['battle.moveBudgetLegend','battle.movementLegend']);
    assert.ok(collectRenderedNodes(legends[0]).includes(expected));
  }
});

test('같은 이름의 두 슬라임을 선택하면 참가자 버튼과 상세 설명이 같은 행동 순번을 표시한다', () => {
  const hero = {id:'me',name:'가람',side:'ally',hp:25,maxHp:25,ap:18,maxAp:18,position:{column:1,row:1}};
  const first = {id:'first',name:'슬라임',side:'enemy',hp:5,maxHp:5,position:{column:2,row:1}};
  const second = {...first,id:'second',position:{column:1,row:2}};
  const battle = {id:'battle',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,
    order:['me','second','first'],units:[hero,first,second],log:[],blocked:[],field:{columns:5,rows:5,cells:[]},
    tactics:{canAct:true,moves:[],attacks:[]}};
  for (const [unit,label] of [[first,'슬라임 #3'],[second,'슬라임 #2']]) {
    const nodes = collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[]},battle,actor:'me',
      selected:unit.position,disabled:false,select:()=>{},execute:()=>{}}));
    for (const kind of ['battle-unit-details','secondary unit-row']) {
      const rows = nodes.filter(node => node?.props?.class === kind);
      assert.equal(rows.filter(row => collectRenderedNodes(row).includes(label)).length,1);
    }
  }
});

test('액션 대상과 확인창에서 동명 적의 행동 순번을 유지한다', context => {
  const state=[];
  let cursor=0;
  globalThis.battleMoveRenderFixture={translation:{locale:'ko',t:(key,values)=>key==='battle.interceptedBy'?values.name:key},
    useState(initial) {
    const index=cursor++;
    if (!(index in state)) state[index]=typeof initial==='function'?initial():initial;
    return [state[index],value=>{state[index]=value;}];
  }};
  context.after(()=>{delete globalThis.battleMoveRenderFixture;});
  const first={id:'a',side:'enemy',name:'슬라임',hp:10,maxHp:10,position:{column:2,row:1}};
  const second={...first,id:'b',position:{column:1,row:2}};
  const hero={...first,id:'me',name:'가람',side:'ally',position:{column:1,row:1},ap:9,maxAp:9};
  const action={actionId:'test-skill',skillId:'test',name:'시험 동작',apCost:3,
    targets:[{targetId:'a',actualTargetId:'b',damage:3},{targetId:'b',damage:3}]};
  const battle={id:'field',rulesVersion:'1.4.0',status:'ACTIVE',round:1,turnId:1,version:1,index:0,
    order:['me','b','a'],units:[hero,first,second],log:[],blocked:[],field:{columns:5,rows:5,cells:[]},
    tactics:{canAct:true,moves:[],attacks:[],skillActions:[action]}};
  let selected=null;
  function render(){
    cursor=0;
    return collectRenderedNodes(BattlePanel({me:{skills:{},battleSkillLoadout:[],battleActionLoadout:[action.actionId]},
      battle,actor:'me',selected,disabled:false,select:point=>{selected=point;},execute:()=>assert.fail()}));
  }
  function click(label){
    const button=render().find(node=>node?.type==='button'&&collectRenderedNodes(node).includes(label));
    assert.ok(button,label);
    button.props.onClick();
  }
  click('battle.skills');
  click('시험 동작');
  const targets=render().find(node=>node?.props?.class==='attack-candidates');
  assert.deepEqual(targets.props.children.map(button=>button.props.children[0].props.children),['슬라임 #3','슬라임 #2']);
  targets.props.children[0].props.onClick();
  assert.deepEqual(selected,first.position);
  click('battle.useSkillAction');
  assert.ok(render().some(node=>typeof node==='string'&&node.startsWith('슬라임 #3 · 슬라임 #2 ·')));
});

test('이동 확인은 다음 걸음의 추가 AP가 있을 때만 총비용에 포함됨을 설명한다',()=>{
  const movement={route:'좌표',count:4,ap:14,targetSummary:'공격 안내',movedSteps:4,nextMoveExtra:1};
  for(const [override,shown] of [[{},true],[{nextMoveExtra:0},false],[{movedSteps:undefined},false],[{nextMoveExtra:undefined},false],[{count:0},false]]){
    const nodes=collectRenderedNodes(BattleConfirmation({title:'이동',summary:'도착 비용',movement:{...movement,...override}}));
    assert.equal(nodes.includes('battle.moveSurchargeIncluded'),shown);
  }
});

test('첫 걸음 추가 비용이 없어도 여러 칸의 누진 견적에는 이번 턴 걸음 범위를 설명한다',()=>{
  const movement={route:'좌표',count:7,ap:18,targetSummary:'공격 안내',movedSteps:0,nextMoveExtra:0};
  for(const [override,shown] of [[{},true],[{count:1},false],[{movedSteps:undefined},false],[{nextMoveExtra:undefined},false]]){
    const nodes=collectRenderedNodes(BattleConfirmation({title:'이동',summary:'도착 비용',movement:{...movement,...override}}));
    assert.equal(nodes.includes('battle.moveProgressiveRange'),shown);
  }
});
