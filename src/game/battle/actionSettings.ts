const PRESENTATION_DISABLED_VALUE = 'off';
const PRESENTATION_ENABLED_VALUE = 'on';

const BATTLE_PRESENTATION_STORAGE_KEY='slime.battle-action-presentation.v1';
const battleSettingsListeners=new Set<()=>void>();
let currentPresentationEnabled=true;
let currentPresentationBusy=false;
let skippedBattleId:string|undefined;
let currentStorageFailure=false;
let currentSettingsInitialized=false;
export function readBattleActionSettings(){return {skippedBattleId,enabled:currentPresentationEnabled,busy:currentPresentationBusy,storageFailed:currentStorageFailure};}
export function subscribeBattleActionSettings(currentChangeListener:()=>void){battleSettingsListeners.add(currentChangeListener);return ()=>{battleSettingsListeners.delete(currentChangeListener);};}
function publishBattleActionSettings(){battleSettingsListeners.forEach(currentChangeListener=>currentChangeListener());}
export function initializeBattleActionSettings(){
  if(currentSettingsInitialized)return;currentSettingsInitialized=true;
  try{const currentStoredValue=localStorage.getItem(BATTLE_PRESENTATION_STORAGE_KEY);if(currentStoredValue!==null&&![PRESENTATION_ENABLED_VALUE,PRESENTATION_DISABLED_VALUE].includes(currentStoredValue))throw Error('잘못된 전투 연출 설정');currentPresentationEnabled=currentStoredValue!==PRESENTATION_DISABLED_VALUE;}catch{currentStorageFailure=true;}
  publishBattleActionSettings();
}
export function saveBattleActionSettings(currentNextEnabled:boolean){
  skippedBattleId=undefined;
  currentPresentationEnabled=currentNextEnabled;
  try{localStorage.setItem(BATTLE_PRESENTATION_STORAGE_KEY,currentNextEnabled?PRESENTATION_ENABLED_VALUE:PRESENTATION_DISABLED_VALUE);currentStorageFailure=false;}catch{currentStorageFailure=true;}
  publishBattleActionSettings();
}
export function publishBattleActionBusy(currentNextBusy:boolean){if(currentPresentationBusy===currentNextBusy)return;currentPresentationBusy=currentNextBusy;publishBattleActionSettings();}
// 마지막 공격도 대기열에 등록된 뒤에만 idle 상태를 결과 공개 신호로 사용한다.
export function canRevealBattleOutcome(reportId:string|undefined, synchronizedId:string|undefined, busy:boolean){
  return !!reportId && reportId===synchronizedId && !busy;
}
const battleSkipListeners=new Set<()=>void>();
export function subscribeBattleActionSkip(currentSkipListener:()=>void){battleSkipListeners.add(currentSkipListener);return ()=>{battleSkipListeners.delete(currentSkipListener);};}
// 사용자 생략은 이번 전투의 후속 로그에도 적용한다. 영구 재생 설정은 유지한다.
export function skipPendingBattleActions(battleId:string){
  skippedBattleId=battleId;
  battleSkipListeners.forEach(listener=>listener());
  publishBattleActionSettings();
}

export function resumeBattleActions(battleId:string){
  if(skippedBattleId!==battleId)return;
  skippedBattleId=undefined;
  publishBattleActionSettings();
}
