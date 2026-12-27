import type Phaser from 'phaser';

import {MAP_VIEWPORT_STATUS} from './viewportStatus';

let currentMapViewportStatus: typeof MAP_VIEWPORT_STATUS[keyof typeof MAP_VIEWPORT_STATUS] = MAP_VIEWPORT_STATUS.unmounted;
const viewportStatusListeners=new Set<()=>void>();
export function readMapViewportStatus(){return currentMapViewportStatus;}
export function subscribeMapViewportStatus(currentStatusListener:()=>void){viewportStatusListeners.add(currentStatusListener);return ()=>{viewportStatusListeners.delete(currentStatusListener);};}
function publishMapViewportStatus(currentNextStatus:typeof currentMapViewportStatus){
  if(currentMapViewportStatus===currentNextStatus)return;
  currentMapViewportStatus=currentNextStatus;viewportStatusListeners.forEach(currentStatusListener=>currentStatusListener());
}

/** 맵 전체가 화면 밖이면 GPU 그리기만 생략하고 로더와 상태 업데이트 루프는 유지한다. */
export function observeMapViewportRendering(currentMapElement:HTMLElement,currentGameInstance:Phaser.Game){
  const originalGameStep=currentGameInstance.step;
  let currentViewportVisible=false;
  const currentMapStage=currentMapElement.closest<HTMLElement>('.map-stage')??currentMapElement;
  const originalStageInert=currentMapStage.inert;
  const originalInputEnabled=currentGameInstance.input.enabled;
  function applyViewportVisibility(currentNextVisible:boolean){
    currentViewportVisible=currentNextVisible;
    currentMapElement.dataset.viewportRendering=currentNextVisible?MAP_VIEWPORT_STATUS.active:MAP_VIEWPORT_STATUS.suspended;
    currentMapStage.dataset.viewportRendering=currentNextVisible?MAP_VIEWPORT_STATUS.active:MAP_VIEWPORT_STATUS.suspended;
    currentMapStage.inert=currentNextVisible?originalStageInert:true;
    currentGameInstance.input.enabled=currentNextVisible?originalInputEnabled:false;
    if(!currentNextVisible)currentGameInstance.canvas.dispatchEvent(new Event('pointercancel'));
    publishMapViewportStatus(currentNextVisible?MAP_VIEWPORT_STATUS.active:MAP_VIEWPORT_STATUS.suspended);
  }
  applyViewportVisibility(false);
  const currentViewportObserver=new IntersectionObserver(currentViewportEntries=>{
    // 이 관찰자는 맵 하나만 추적한다. 한 번에 이탈과 복귀가 전달되면 마지막 상태로 그리기를 결정한다.
    const currentMapEntry=currentViewportEntries.at(-1);
    if(!currentMapEntry)return;
    // 복귀 후 첫 최신 프레임이 그려질 때 입력을 다시 연다.
    currentViewportVisible=currentMapEntry.isIntersecting;
    if(!currentViewportVisible)applyViewportVisibility(false);
  },{threshold:0});
  // postBoot에서 설정하므로 Phaser가 아래 함수를 메인 루프에 바인딩한다.
  currentGameInstance.step=function(currentFrameTime:number,currentFrameDelta:number){
    if(currentViewportVisible){originalGameStep.call(currentGameInstance,currentFrameTime,currentFrameDelta);if(currentMapViewportStatus!==MAP_VIEWPORT_STATUS.active)applyViewportVisibility(true);}
    else currentGameInstance.headlessStep(currentFrameTime,currentFrameDelta);
  };
  currentViewportObserver.observe(currentMapElement);
  return ()=>{currentViewportObserver.disconnect();currentGameInstance.step=originalGameStep;delete currentMapElement.dataset.viewportRendering;delete currentMapStage.dataset.viewportRendering;currentMapStage.inert=originalStageInert;currentGameInstance.input.enabled=originalInputEnabled;publishMapViewportStatus(MAP_VIEWPORT_STATUS.unmounted);};
}
