import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles: restControlOutputs } = await build({
 loader:{'.css':'empty'},
 stdin:{contents:"export * from './src/ui/FieldRestControls'; export * from './src/ui/FieldPoints'; export {FieldMapHelp} from './src/ui/FieldMapHelp';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{
 name:'rest-control-translations', setup(pluginBuildContext) {
  pluginBuildContext.onResolve({filter:/^\.\.\/i18n$/}, () => ({path:'translations',namespace:'rest-control-test'}));
  pluginBuildContext.onLoad({filter:/.*/,namespace:'rest-control-test'}, () => ({contents:`
    export const t = (messageKey, values) => values ? messageKey + JSON.stringify(values) : messageKey;
    export const getLocale = () => 'ko';
    export const useTranslation = () => ({t, locale:getLocale()});
  `,loader:'js'}));
 },
}]});
const { FieldRestControls, FieldRestHint, FieldPoints, FieldMapHelp } = await import(`data:text/javascript;base64,${Buffer.from(restControlOutputs[0].text).toString('base64')}`);
function createRestControls(currentPlayerState, actionsAreDisabled=false) {
 const submittedCommandPaths = [];
 const currentRestSwitch = FieldRestControls({currentPlayerState,actionsAreDisabled,submitRestCommand: commandPathValue => submittedCommandPaths.push(commandPathValue)});
 const renderedControlTree = currentRestSwitch && currentRestSwitch.type(currentRestSwitch.props);
 return {renderedControlTree,submittedCommandPaths};
}
const initialRestState = {mode:'FIELD',hp:0,fp:0,fieldRest:{active:false,startedAt:null,nextRecoveryAt:null,recoveryPerMinute:3}};
test('HP 0과 FP 0에서도 휴식 시작 버튼이 활성화되어 시작 API를 호출한다', () => {
 const {renderedControlTree,submittedCommandPaths} = createRestControls(initialRestState);
 const restActionButton = renderedControlTree;
 assert.equal(restActionButton.props.role,'switch');
 assert.equal(restActionButton.props['aria-checked'],false);
 assert.equal(restActionButton.props.disabled,false);
 restActionButton.props.onClick();
 assert.deepEqual(submittedCommandPaths,['/v1/game/rest/start']);
});
test('음수 FP는 시작만 막고 진행 중인 휴식 종료는 허용한다', () => {
 assert.equal(createRestControls({...initialRestState,fp:-1}).renderedControlTree.props.disabled,true);
 const {renderedControlTree,submittedCommandPaths} = createRestControls({...initialRestState,fp:-1,fieldRest:{active:true,startedAt:60,nextRecoveryAt:120,recoveryPerMinute:3}});
 assert.equal(renderedControlTree.props['aria-checked'],true);
 assert.equal(renderedControlTree.props.disabled,false);
 renderedControlTree.props.onClick();
 assert.deepEqual(submittedCommandPaths,['/v1/game/rest/stop']);
});
test('전투·준비 중이거나 명령 대기 중이면 휴식을 잠그고 구버전 응답에는 노출하지 않는다', () => {
 for (const currentModeValue of ['IN_BATTLE','RESERVED','AWAY']) {
  assert.equal(createRestControls({...initialRestState,mode:currentModeValue}).renderedControlTree.props.disabled,true);
 }
 assert.equal(createRestControls(initialRestState,true).renderedControlTree.props.disabled,true);
 assert.equal(createRestControls({mode:'FIELD'}).renderedControlTree,null);
});

test('마을에서 서 있을 때 앉기 스위치는 꺼져 있고 HP 회복까지 남은 초가 보인다', () => {
 const townRecoveryState = {...initialRestState.fieldRest,automatic:true,nextRecoveryAt:160,recoveryPerMinute:6};
 const {renderedControlTree} = createRestControls({...initialRestState,fieldRest:townRecoveryState});
 assert.equal(renderedControlTree.props['aria-checked'],false);
 const fieldResourceDisplay = FieldPoints({fieldRest:townRecoveryState,hp:10,maxHp:20,now:150});
 const recoveryProgressLabel = fieldResourceDisplay.props.children.find(currentFieldEntry => currentFieldEntry?.props?.class === 'field-rest-progress');
 assert.equal(recoveryProgressLabel.props.children,'field.townRecoveryCompact{"amount":6,"seconds":10}');
});

test('마을 회복 설명은 분당 회복량과 최대 체력까지 실제로 채울 양을 구분한다', () => {
  const fieldRest = {automatic:true, nextRecoveryAt:160, recoveryPerMinute:26};
  const display = FieldPoints({fieldRest, hp:66, maxHp:70, now:155});
  const hint = display.props.children.find(entry => entry?.props?.class === 'field-rest-progress');
  assert.equal(hint.props.title,'field.townRecoveryProgress{"amount":26,"seconds":5,"nextAmount":4}');
  assert.equal(hint.props.children,'field.townRecoveryCompact{"amount":4,"seconds":5}');
});

test('야외 휴식은 소수 회복량을 유지하고 구버전 응답에 없는 양은 표시하지 않는다', () => {
 for (const recoveryPerMinute of [3.25, undefined]) {
  const fieldRest = {active:true, nextRecoveryAt:160, recoveryPerMinute};
  const display = FieldPoints({fieldRest, hp:8, maxHp:20, now:150});
  const progress = display.props.children.find(entry => entry?.props?.class === 'field-rest-progress');
  assert.equal(progress?.props.children, recoveryPerMinute == null ? undefined : 'field.restCompactProgress{"amount":3.25,"seconds":10}');
 }
});

test('복귀 후 필요 체력과 남은 HP를 휴식 상태에 맞춰 표시한다',()=>{
  for (const [fieldRest,fp,expected] of [
    [{active:false},10,'journal.startBattleRecovery'],
    [{active:true},10,'journal.continueBattleRecovery'],
    [{active:false,automatic:true},10,'field.automaticRecoveryGoal'],
    [{active:false},-1,'field.offlineRecoveryGoal'],
  ]) {
    const display=FieldPoints({hp:5,maxHp:30,fp,healthRecoveryPending:true,fieldRest,now:100});
    const notice=display.props.children.find(child=>child?.props?.role==='status');
    assert.equal(notice.props.children,expected+JSON.stringify({requiredHp:15,remainingHp:10}));
  }
});

test('FP 회복 시각이 지나도 잔액을 예측하지 않고 서버 확인 중으로 표시한다',()=>{
  for (const [now,nextChargeAt,expected] of [
    [0,180,'field.nextMinutes{"minutes":3,"seconds":0}'],
    [10,180,'field.nextMinutes{"minutes":2,"seconds":50}'],
    [120,180,'field.nextMinutes{"minutes":1,"seconds":0}'],
    [121,180,'field.next{"seconds":59}'],
    [159.1,160,'field.next{"seconds":1}'],
    [160,160,'field.chargePending'],
    [171,160,'field.chargePending'],
    [180,null,undefined],
  ]) {
    const display=FieldPoints({hp:69,maxHp:70,fp:979,max:1000,nextChargeAt,now});
    const timer=display.props.children.find(child=>child?.props?.class==='field-fp-progress');
    assert.equal(timer?.props.children.at(-1),expected);
    const balance=display.props.children[0].props.children[1];
    assert.ok(balance.props['aria-label'].startsWith('FP 979 / 1000 · '));
  }
});

test('회복 시각 이후에는 서버 HP를 기다리고 최대 HP에서는 다음 회복을 예고하지 않는다', () => {
  function progress(hp, active, now) {
    const fieldRest = {active,automatic:!active,nextRecoveryAt:160,recoveryPerMinute:13};
    const display = FieldPoints({fieldRest,hp,maxHp:70,now});
    return display.props.children.find(entry => entry?.props?.class === 'field-rest-progress')?.props.children;
  }
  assert.equal(progress(64,true,99.9),'field.restCompactProgress{"amount":6,"seconds":60}');
  assert.equal(progress(64,true,159),'field.restCompactProgress{"amount":6,"seconds":1}');
  assert.equal(progress(64,false,159),'field.townRecoveryCompact{"amount":6,"seconds":1}');
  const fieldRest = {active:true,nextRecoveryAt:160,recoveryPerMinute:13};
  const display = FieldPoints({fieldRest,hp:60,maxHp:70,now:150});
  const hint = display.props.children.find(entry => entry?.props?.class === 'field-rest-progress');
  assert.equal(hint.props.title,'field.restProgress{"amount":13,"seconds":10,"nextAmount":10}');
  assert.equal(hint.props.children,'field.restCompactProgress{"amount":10,"seconds":10}');
  assert.equal(progress(64,true,160),'field.restSync');
  assert.equal(progress(64,false,161),'field.restSync');
  assert.equal(progress(70,true,150),'field.restFull');
  assert.equal(progress(70,false,150),undefined);
});

test('서버 연결 중단 동안 이전 휴식과 마을 회복 예고를 숨기고 연결 후 다시 표시한다', () => {
  for (const active of [true, false]) {
    const fieldRest = {active, automatic:!active, nextRecoveryAt:160, recoveryPerMinute:13};
    const display = connected => FieldPoints({connected, fieldRest, hp:33, maxHp:70, now:148});
    const hasProgress = connected => display(connected).props.children.some(child => child?.props?.class === 'field-rest-progress');
    assert.equal(hasProgress(false), false);
    assert.equal(hasProgress(true), true);
  }
});

test('필드 위치는 수동 휴식과 자동 회복을 구분하고 이동 상태를 우선한다', () => {
 const positionLabel = (fieldRest, walking=null) => {
  const currentFieldState = {map:{safeTown:false},me:{...initialRestState, fieldRest, position:{column:15,row:15}}};
  const help = FieldMapHelp({currentFieldState, walking});
  return help.props.children.at(-1).props.children;
 };
 assert.match(positionLabel({active:true}), /field\.resting/);
 assert.match(positionLabel({active:false,automatic:true}), /app\.exploring/);
 assert.match(positionLabel(undefined), /app\.exploring/);
 assert.match(positionLabel({active:true},{completed:0,total:1}), /field\.walkedOne\{/);
 assert.match(positionLabel({active:true},{completed:1,total:2}), /field\.walked\{/);
 assert.match(positionLabel({active:true},{stopping:true}), /field\.stopRequested/);
});

test('야외 휴식 전에는 부족한 HP만 예고하고 실제 완충 후에만 이동 방법을 알린다',()=>{
 const player={...initialRestState,hp:69,maxHp:70};
 const hint=changes=>FieldRestHint({player:{...player,...changes}})?.props.children;
 assert.equal(hint({}),'field.restFirstMinute{"amount":1}');
 assert.equal(hint({hp:20}),'field.restFirstMinute{"amount":3}');
 for(const change of [{fp:-1},{hp:70},{healthRecoveryPending:true},{fieldRest:{automatic:true,active:true}},{fieldRest:undefined}])
   assert.equal(hint(change),undefined);
 const fieldRest={...player.fieldRest,active:true};
 assert.equal(hint({fieldRest}),undefined);
 assert.equal(hint({fieldRest,hp:70,healthFull:false}),undefined);
 assert.equal(hint({fieldRest,hp:70,healthFull:true}),'field.restReadyToMove');
});
