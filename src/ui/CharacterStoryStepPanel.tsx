import {OpeningImage} from './OpeningImage';
import {openReading, outsideStoryRegion, scheduleStoryAdvance, type ReadingPlayback, type createCharacterStory} from '@slime/engine/story';
import {BATTLE_STEP} from './depotLocation';
import {DepotField} from './StoryEventMaze';
import {useEffect, useRef, useState} from 'preact/hooks';
import {storyScreen, type CharacterStep, type StoryReadingBookmark} from '../client/characterStoryStep';
import {STORY_TRAVEL_ACTION} from '../client/travelContract';
import type {Position} from '../client/types';
import {useTranslation} from '../i18n';
import {StoryScreenPlayer} from './StoryScreenPlayer';
import {STORY_STEP_OPERATION, STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';

const COMPLETED = STORY_PLAYBACK_STATUS.completed;

const FRAME_SHOWN = 'SHOWN';
const FINISH_STORY_INSPECTION = 'FINISH_INSPECTION';

const companionRoleLabels = {
  defender: 'journal.escortRole',
  attacker: 'journal.attackRole',
  combatant: 'journal.combatRole',
  guardOnly: 'journal.guardRole',
} as const;

export interface StoryPanelConfig {
  story: ReturnType<typeof createCharacterStory>;
  openingAction: string;
  completedMessage: string;
  mazeBookmark: string;
  objective: (step:CharacterStep, away:boolean, t:(key:string)=>string)=>string | undefined;
  destination?: (step:CharacterStep, away:boolean)=>string | null;
}

export function CharacterStoryStepPanel({counter, previousOpening, config, brokenLongsword, entryCell, readingPlayback, preparationControls, needsRecovery=false, resting, step, hero, disabled, failed, submit, position, mapId, resume, storyReadingBookmark, currentPlayerId}:{
  counter?: {number:number; total:number};
  previousOpening?: {current:string};
  config:StoryPanelConfig;
  brokenLongsword?:boolean;
  entryCell?:Position;
  readingPlayback?:ReadingPlayback;
  needsRecovery?:boolean;
  preparationControls?:import('preact').ComponentChildren;
  storyReadingBookmark?:StoryReadingBookmark; currentPlayerId:string;
  resting:boolean; step:CharacterStep; hero:string; disabled:boolean; failed:boolean; submit:(action:string)=>void;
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
  const frame = config.story.present(step, currentPlayerId, step.op === STORY_STEP_OPERATION.complete, away);
  const objective = config.objective(step,away,t);
  const indoorName = config.destination?.(step, away);
  const opening=step.op===STORY_STEP_OPERATION.show;
  const animate=step.status===STORY_PLAYBACK_STATUS.waitAnimation && !step.readingTurns?.length;
  const fieldCue=animate && step.fieldStage?.pendingDirection && step.fieldStage.mapId===mapId;
  const canAdvance = !step.eventMaze?.stage && animate && !disabled && !failed && !away && (!opening || loaded);
  useEffect(() => scheduleStoryAdvance(step, canAdvance, !!fieldCue, submit),
    [step.requestId, step.action, step.durationMs, canAdvance, fieldCue]);
  const reading = openReading(frame.readingKey, {
    playback: readingPlayback,
    memory: storyReadingBookmark,
    storage: step.eventMaze?.stage ? {key: config.mazeBookmark, open: () => sessionStorage} : undefined,
  });
  // 요청별 첫 렌더에서만 복원한다. 배우 연출로 넘어가도 새 요청에 설정을 이어 저장한다.
  const initialPage = useRef<number | undefined>(undefined);
  const page = initialPage.current ??= reading.restore();
  useEffect(()=>{
    if (readingPlayback && step.requestId) reading.save(page);
  },[readingPlayback, step.requestId]);
  if (step.status === COMPLETED) {
    return <p>{t(frame.ending ? config.completedMessage : 'journal.storyNextScenePending')}</p>;
  }
  if (!step.requestId) return <p role="alert">{t('journal.storyPending')}</p>;
  const base=import.meta.env.VITE_API_BASE_URL || '';
  if (opening) return <section class="story-opening">
    {!broken && <OpeningImage source={base + step.url} description={t('journal.openingTitle')}
      previous={previousOpening ?? {current:''}} ready={loaded}
      onLoad={()=>setLoaded(true)} onError={()=>setBroken(true)} />}
    {broken && <button onClick={()=>setBroken(false)}>{t('journal.retryImage')}</button>}
    <div class="opening-playback-controls">
      {counter && <span aria-live="polite">{counter.number} / {counter.total}</span>}
      <button disabled={disabled} onClick={()=>submit(FRAME_SHOWN)}>{t('journal.nextFrame')}</button>
    </div>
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
  const {summary: closingStoryScene, final: finalStoryScene, orderedFindingIds} = frame;
  const currentActionLabel = inspectionIsComplete ? step.finishLabel : step.label || region?.label;
  const currentInspectionFindings = step.findings ?? {};
  const label = closingStoryScene ? t(finalStoryScene ? 'journal.garamFinishStory' : 'journal.garamNextScene')
    : frame.opening ? t(config.openingAction)
    : returnToRest ? t('journal.returnToRest')
    : step.op === BATTLE_STEP ? t('journal.garamBattle')
    : currentActionLabel || (step.op === STORY_STEP_OPERATION.arrive ? t('journal.garamArrive') : step.objective || t('journal.nextLine'));
  return <>
    {stage}
    <StoryScreenPlayer currentStoryScreen={storyScreen(step,frame,away)} heroName={hero} imageBaseUrl={base}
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
      primaryStoryAction={away ? {id:STORY_TRAVEL_ACTION.returnToObjective,label:t('journal.storyShowArrival')}
        : step.action && step.op!==STORY_STEP_OPERATION.say ? {id:step.action,label,disabled:battleBlocked} : undefined}>
      {step.fieldPractice && !away && <button disabled={disabled} onClick={resume}>{t("journal.escortPractice")}</button>}
      {closingStoryScene ? <section class="garam-summary">
        {frame.endingImage ? <img class="story-ending-art" src={frame.endingImage} alt="" width="960" height="540"/> :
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
        </svg>}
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
      </section> : objective && <p class="garam-objective"><strong>{t('journal.garamObjective')} · </strong>{objective}</p>}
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
      {brokenLongsword && step.op === BATTLE_STEP &&
        <p role="status" class="is-warning">{t('journal.storyBrokenLongsword')}</p>}
      {orderedFindingIds.length > 0 && <section class="story-inspection">
        <h4 ref={inspectionHeadingRef} tabIndex={-1}>{t('journal.storyInspectionRecords')}</h4>
        <ul>{orderedFindingIds.map(id=><li key={id}>{currentInspectionFindings[id]}</li>)}</ul>
      </section>}
    </StoryScreenPlayer>
  </>;
}
