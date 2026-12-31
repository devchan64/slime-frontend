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
  'export const useState=(value)=>[typeof value==="function"?value():value,()=>{}];export const useRef=(value)=>({current:value});export const useEffect=()=>{};':
  'export const useTranslation=()=>({locale:"ko",t:(key,values)=>key==="battle.wardTargets"?[values.ward,values.leader].join("/"):key==="battle.selectedAttackHint"?[values.target,values.action].join("/"):key==="battle.unitStats"?[values.speed,values.move].join("/"):key==="battle.limitedMoveRoute"||key==="battle.logMove"?key+":"+values.path:key==="battle.moveStopsEarly"||key==="battle.nextTurnAp"||key==="battle.apRecovery"?key+":"+values.count:key==="battle.terrainApPreview"?key+":"+[values.base,values.expected,values.max].join(","):key});',loader:'js'}));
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
 currentBattleState.blocked=[];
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

test('공격 메뉴에 일반 공격과 롱소드 검술만 표시하고 대상 없는 동작은 비활성화한다',()=>{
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
  me:{skills:{},battleSkillLoadout:[]},battle:resumedBattleState,actor:'me',
  selected:null,disabled:false,select:()=>{},execute:()=>{},
 }));
 assert.ok(renderBattleRecords().includes(' → 슬라임'));
 resumedBattleState.log[0].damage = 0;
 assert.ok(renderBattleRecords().includes('battle.logDamage'));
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
 assert.ok(unarmed.includes('battle.swordRequirements'));
 const unavailableButton=unarmed.find(node=>node?.type==='button' && node.props.children==='battle.skills');
 assert.equal(unavailableButton.props['aria-describedby'],'battle-sword-hint');
 assert.ok(!render(['longsword_technique','healing_magic']).includes('battle.swordRequirements'));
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
 const render = (fp, participants) => collectRenderedNodes(BattlePanel({
  me:{fp, skills:{}, battleSkillLoadout:[]}, battle:{...battle, participants}, actor:'me', selected:null,
  disabled:false, select:()=>{}, execute:()=>{},
 }));
 const leader = render(-7, ['me']);
 assert.ok(leader.includes(-7) && leader.includes('battle.fpOwnTurn') && leader.includes('battle.fpDebt'));
 assert.ok(leader.some(node => node?.type === 'button' && node.props.children === 'battle.endTurn' && !node.props.disabled));
 const member = render(42, ['leader', 'me']);
 assert.ok(member.includes(42) && member.includes('battle.fpMember') && !member.includes('battle.fpDebt'));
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
