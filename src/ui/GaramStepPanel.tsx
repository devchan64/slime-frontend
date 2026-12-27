import {openReading, type ReadingPlayback} from '@slime/engine/story';
import {BATTLE_STEP, depotDestination} from './depotLocation';
import {DepotField} from './StoryEventMaze';
import {useEffect, useRef, useState} from 'preact/hooks';
import {garamObjective, outsideStoryRegion, garamScreen, type GaramStep, type StoryReadingBookmark} from '../client/garamStep';
import type {Position} from '../client/types';
import {useTranslation} from '../i18n';
import {StoryScreenPlayer} from './StoryScreenPlayer';
import {STORY_STEP_OPERATION, STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';
const OPENING_SCENE_ID = 'opening';


const LEGACY_RELEASE_END = 'CS-GARAM-SC0033';
const EPILOGUE_END = 'CS-GARAM-SC0413';
const COMPLETED = STORY_PLAYBACK_STATUS.completed;
const MAZE_BOOKMARK = 'slime.maze.reading';

const FINISH_STORY_INSPECTION = 'FINISH_INSPECTION';

const companionRoleLabels = {
  defender: 'journal.escortRole',
  attacker: 'journal.attackRole',
  combatant: 'journal.combatRole',
  guardOnly: 'journal.guardRole',
} as const;

export function GaramStepPanel({entryCell, readingPlayback, preparationControls, needsRecovery=false, resting, step, hero, disabled, failed, submit, position, mapId, resume, storyReadingBookmark, currentPlayerId}:{
  entryCell?:Position;
  readingPlayback?:ReadingPlayback;
  needsRecovery?:boolean;
  preparationControls?:import('preact').ComponentChildren;
  storyReadingBookmark?:StoryReadingBookmark; currentPlayerId:string;
  resting:boolean; step:GaramStep; hero:string; disabled:boolean; failed:boolean; submit:(action:string)=>void;
  position:Position; mapId:string; resume:()=>void;
}) {
  const {t, locale}=useTranslation();
  const [loaded,setLoaded]=useState(false);
  const [broken,setBroken]=useState(false);
  const region=step.region;
  const destination=entryCell ?? region?.position;
  const multipleEntries=(region?.cells?.length ?? 0)>1;
  const inspectionIsComplete = step.action === FINISH_STORY_INSPECTION;
  const inspectionHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if (inspectionIsComplete) inspectionHeadingRef.current?.focus();
  },[inspectionIsComplete,step.requestId]);
  const away=outsideStoryRegion(step,mapId,position);
  const objective=garamObjective(step,away,t);
  const indoorName = depotDestination(step, Boolean(away));
  const opening=step.op===STORY_STEP_OPERATION.show;
  const animate=step.status===STORY_PLAYBACK_STATUS.waitAnimation && !step.readingTurns?.length;
  const fieldCue=animate && step.fieldStage?.pendingDirection && step.fieldStage.mapId===mapId;
  useEffect(()=>{
    if (step.eventMaze?.stage || !animate || !step.action || disabled || failed || away || (opening && !loaded)) return;
    const action=step.action;
    const timer=setTimeout(()=>submit(action),fieldCue ? 0 : step.durationMs ?? 500);
    return ()=>clearTimeout(timer);
  },[step.requestId,disabled,failed,away,loaded,fieldCue,animate]);
  const storyReadingKey = JSON.stringify([currentPlayerId, step.sceneId, step.stepId, step.requestId]);
  const reading = openReading(storyReadingKey, {
    playback: readingPlayback,
    memory: storyReadingBookmark,
    storage: step.eventMaze?.stage ? {key: MAZE_BOOKMARK, open: () => sessionStorage} : undefined,
  });
  // 요청별 첫 렌더에서만 복원한다. 배우 연출로 넘어가도 새 요청에 설정을 이어 저장한다.
  const initialPage = useRef<number | undefined>(undefined);
  const page = initialPage.current ??= reading.restore();
  useEffect(()=>{
    if (readingPlayback && step.requestId) reading.save(page);
  },[readingPlayback, step.requestId]);
  if (step.status === COMPLETED) {
    return <p>{t(step.sceneId === EPILOGUE_END ? 'journal.garamComplete' : 'journal.storyNextScenePending')}</p>;
  }
  if (!step.requestId) return <p role="alert">{t('journal.storyPending')}</p>;
  const base=import.meta.env.VITE_API_BASE_URL || '';
  if (opening) return <section class="story-opening">
    {!broken && <img src={base+step.url} width="960" height="640" style={{width:'100%',height:'auto'}}
      alt={t('journal.openingTitle')} onLoad={()=>setLoaded(true)} onError={()=>setBroken(true)} />}
    {broken && <button onClick={()=>setBroken(false)}>{t('journal.retryImage')}</button>}
    <button disabled={disabled} onClick={()=>submit('SHOWN')}>{t('journal.nextFrame')}</button>
  </section>;
  // 필드 연출의 길이는 서버 승인 후 Phaser에서 한 번만 소비한다.
  if (fieldCue && step.action && !away && !failed)
    return <p role="status">{t('journal.fieldDirection')}</p>;
  const stage=step.eventMaze?.stage && <DepotField maze={step.eventMaze} disabled={disabled || failed || !!away}
    onComplete={()=>{if (animate && step.action) submit(step.action)}}/>;
  if (stage && animate && !failed) return stage;
  const returnToRest = resting && !away && step.op === BATTLE_STEP;
  const battleBlocked = needsRecovery && !away && !returnToRest && step.op === BATTLE_STEP;
  const reward = step.completionReward;
  const closingStoryScene = step.op === STORY_STEP_OPERATION.complete && step.sceneId !== OPENING_SCENE_ID;
  const finalStoryScene = step.releaseEnd ?? (step.sceneId === LEGACY_RELEASE_END);
  const currentActionLabel = inspectionIsComplete ? step.finishLabel : step.label || region?.label;
  const currentInspectionFindings = step.findings ?? {};
  const orderedFindingIds = step.targets
    ? step.targets.map(target=>target.id).filter(id=>Object.hasOwn(currentInspectionFindings,id))
    : Object.keys(currentInspectionFindings);
  const label = closingStoryScene ? t(finalStoryScene ? 'journal.garamFinishStory' : 'journal.garamNextScene')
    : step.sceneId === OPENING_SCENE_ID ? t('journal.meetDoyun')
    : returnToRest ? t('journal.returnToRest')
    : step.op === BATTLE_STEP ? t('journal.garamBattle')
    : currentActionLabel || (step.op === STORY_STEP_OPERATION.arrive ? t('journal.garamArrive') : step.objective || t('journal.nextLine'));
  return <>
    {stage}
    <StoryScreenPlayer currentStoryScreen={garamScreen(away ? {...step, options:[], text:undefined} : step)} heroName={hero} imageBaseUrl={base}
      readingPlayback={readingPlayback}
      initialReadingPage={page}
      onPlaybackChange={readingPlayback ? reading.save : undefined}
      onReadingPageChange={reading.save}
      actionsAreDisabled={disabled} onStoryAction={action=>{
        if (away || returnToRest) resume();
        else if (!battleBlocked) submit(action);
      }}
      allowAutomaticPlayback={!failed && step.op===STORY_STEP_OPERATION.say && !away}
      beforePrimaryAction={preparationControls} showControlsWhileReading
      primaryStoryAction={away ? {id:'RETURN_TO_OBJECTIVE',label:t('journal.storyShowArrival')}
        : step.action && step.op!==STORY_STEP_OPERATION.say ? {id:step.action,label,disabled:battleBlocked} : undefined}>
      {step.fieldPractice && !away && <button disabled={disabled} onClick={resume}>{t("journal.escortPractice")}</button>}
      {closingStoryScene ? <section class="garam-summary">
        <svg class="garam-horizon" aria-hidden="true" viewBox="0 0 480 112" preserveAspectRatio="xMidYMax slice">
          <circle cx="240" cy="50" r="39" fill="#f5dc92" opacity=".06"/>
          <circle cx="240" cy="50" r="27" fill="#f5dc92" opacity=".1"/>
          <circle cx="240" cy="50" r="17" fill="#ffe3a1"/>
          <path fill="#286164" d="M0 26 76 52 128 36 206 63 240 66 314 43 343 51 408 28 480 46V80H0Z"/>
          <path fill="#1a474b" d="M0 72 90 49 145 63 171 58 221 73H276L360 53 388 58 480 34V112H0Z"/>
          <path fill="#13363b" d="M0 43Q118 83 193 81L80 90 207 97 230 112H0ZM480 52Q390 76 286 83L387 90 281 100 248 112H480Z"/>
          <path stroke="#ffdfa0" strokeWidth="2" strokeLinecap="round" opacity=".75"
            d="M217 75h46m-36 6h20m5 0h5m-39 7h24m-10 7h19m-14 7h6"/>
          <path fill="#f4eac5" d="m150 16 1 4 4 1-4 1-1 4-1-4-4-1 4-1zm174 8 1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
        </svg>
        <div class="garam-summary-body">
          <h4>{t('journal.garamWrapUp')}</h4>
          {step.objective && <dl>
            <dt>{t('journal.garamObjective')}</dt>
            <dd>{step.objective}</dd>
          </dl>}
          {reward && <div>
            <strong>{t('journal.garamCompletionReward')}</strong>
            <p>{[reward.cp && `+${reward.cp} CP`, reward.sp && `+${reward.sp} SP`,
              reward.fp && `+${reward.fp} FP`, reward.heal && t('journal.garamRecovery',{percent:reward.heal})]
              .filter(Boolean).join(' · ')}</p>
            {!!reward.fp && <p>{t('journal.garamTravelSupport')}</p>}
          </div>}
          <p>{t(finalStoryScene ? 'journal.garamFinishHint' : 'journal.garamContinueHint')}</p>
        </div>
      </section> : objective && <p><strong>{t('journal.garamObjective')} · </strong>{objective}</p>}
      {!away && !!step.comparisonRecords?.length && <dl class="garam-comparison">
        {step.comparisonRecords.map(record=><div key={record.title}>
          <dt>{record.title}</dt>
          <dd>{record.text}</dd>
        </div>)}
      </dl>}
      {(away || step.op===BATTLE_STEP) && currentActionLabel && currentActionLabel !== objective && <p>{currentActionLabel}</p>}
      {region && destination && !stage && <p>
        <strong>{t('journal.garamDestination')} · </strong>
        {indoorName ? t(indoorName) : <>
          {region.mapNameTranslations?.[locale] ?? region.mapNameTranslations?.ko ?? region.position.mapId}
          {(!multipleEntries || entryCell) && <> ({destination.column}, {destination.row})</>}
          {multipleEntries && <> · {t(entryCell ? (away ? 'journal.garamRouteEntry' : 'journal.garamReachedEntry') : 'journal.garamMultipleEntries')}</>}
        </>}
      </p>}
      {returnToRest && !needsRecovery && <p role="status" class="is-warning">{t('journal.stopRestBeforeBattle')}</p>}
      {!!step.companions?.length && <p>
        <strong>{t('journal.storyCompanions')} · </strong>
        {step.companions.map(member =>
          `${member.nameTranslations[locale] ?? member.nameTranslations.ko} (${t(companionRoleLabels[member.role])})`
        ).join(', ')}
      </p>}
      {step.recommendedPower != null && <div class="story-power">
        <strong>{step.playerPower == null
          ? t('journal.storyRecommendedPower', {recommended:step.recommendedPower})
          : t('journal.storyPower', {recommended:step.recommendedPower, current:step.playerPower})}</strong>
        {step.playerPower != null && step.playerPower < step.recommendedPower &&
          <p>{t('journal.storyPowerHint', {gap:step.recommendedPower - step.playerPower})}</p>}
      </div>}
      {orderedFindingIds.length > 0 && <section class="story-inspection">
        <h4 ref={inspectionHeadingRef} tabIndex={-1}>{t('journal.storyInspectionRecords')}</h4>
        <ul>{orderedFindingIds.map(id=><li key={id}>{currentInspectionFindings[id]}</li>)}</ul>
      </section>}
    </StoryScreenPlayer>
  </>;
}
