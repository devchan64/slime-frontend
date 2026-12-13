import {GameOptionSwitch} from './GameOptionSwitch';
import {useEffect, useRef, useState} from 'preact/hooks';
import {noticeText, type Notice} from '../client/notice';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';

import {storyDestinationRoute} from './fieldNavigation';
import {fieldMovementEstimate} from './terrainMovementCost';

const openingIllustrationIds = [
  'meadow-first-light-v1',
  'meadow-dewdrop-v1',
  'meadow-slime-crossing-v1',
  'meadow-cart-tracks-v1',
  'iseulon-approach-v1',
  'iseulon-courtyard-v1',
  'iseulon-market-awning-v1',
  'iseulon-doyun-greeting-v1'
];

type StorySceneAction = string;
const STORY_REQUIREMENT_TRANSLATION = {
  dialogue:'journal.storyRequirementDialogue', choice:'journal.storyRequirementChoice',
  inspection:'journal.storyRequirementInspection', arrival:'journal.storyRequirementArrival',
  battle:'journal.storyRequirementBattle', interaction:'journal.storyRequirementInteraction',
} as const;
const STORY_MISSING_TRANSLATION = {
  scene:'journal.storyMissingScene', arrival:'journal.storyMissingArrival', cargo:'journal.storyMissingCargo',
  ridge:'journal.storyMissingRidge', report:'journal.storyMissingReport', battle:'journal.storyMissingBattle',
  retreat:'journal.storyMissingRetreat',
} as const;

function speakerLabel(speaker?: string | null) {
  return speaker && speaker !== '지문' ? <strong>{speaker}</strong> : null;
}

export function StoryProloguePanel({currentCharacterData, currentFieldMap, actionsAreDisabled, advanceStoryScene, openQuestJournal}: {
  currentCharacterData: State['me']; currentFieldMap: State['map']; actionsAreDisabled: boolean;
  openQuestJournal: () => void;
  advanceStoryScene: (currentStoryAction: StorySceneAction) => Promise<unknown>;
}) {
  const {t, locale} = useTranslation();
  const storyQuestionHeading = useRef<HTMLHeadingElement>(null);
  const availableQuestionKeys = Object.keys(currentCharacterData.storyPrologue?.options ?? {}).join(',');
  useEffect(() => {
    if (availableQuestionKeys) storyQuestionHeading.current?.focus();
  }, [availableQuestionKeys]);
  const [currentStoryError, setCurrentStoryError] = useState<Notice>('');
  const [storyCommandPending, setStoryCommandPending] = useState(false);
  async function submitSceneAction(currentStoryAction: StorySceneAction) {
    if (storyCommandPending || actionsAreDisabled) return;
    setCurrentStoryError('');
    setStoryCommandPending(true);
    try {
      await advanceStoryScene(currentStoryAction);
    } catch (currentActionError) {
      setCurrentStoryError(currentActionError as Error);
    } finally {
      setStoryCommandPending(false);
    }
  }
  const [openingFrameIndex, setOpeningFrameIndex] = useState(0);
  const [loadedOpeningFrame, setLoadedOpeningFrame] = useState(-1);
  const [openingAutoplayEnabled, setOpeningAutoplayEnabled] = useState(false);
  const openingAtEnd = openingFrameIndex === openingIllustrationIds.length - 1;
  function selectOpeningFrame(frameIndex: number) {
    setOpeningAutoplayEnabled(false);
    setOpeningFrameIndex(frameIndex);
  }
  const openingIsPending = currentCharacterData.storyProloguePending && !currentCharacterData.storyPrologue;
  useEffect(() => {
    if (!openingIsPending || !openingAutoplayEnabled || loadedOpeningFrame !== openingFrameIndex || openingFrameIndex >= openingIllustrationIds.length - 1) return;
    const openingFrameTimer = window.setTimeout(() => setOpeningFrameIndex(openingFrameIndex + 1), 1500);
    return () => window.clearTimeout(openingFrameTimer);
  }, [openingIsPending, openingAutoplayEnabled, openingFrameIndex, loadedOpeningFrame]);
  const currentSceneProgress = currentCharacterData.storyPrologue;
  const handoverReadingOrder = currentSceneProgress?.sceneChoices?.['MS-SC0016'];
  const destination = currentSceneProgress?.destination;
  const route = destination && destination.mapId === currentFieldMap.id ? storyDestinationRoute(currentCharacterData.position, destination, currentFieldMap, currentSceneProgress?.markerRegion) : null;
  const sceneActionsDisabled = storyCommandPending || actionsAreDisabled || currentCharacterData.mode !== 'FIELD';
  const currentPendingRewards = currentCharacterData.storyPendingRewards ?? [];
  const pendingRewardSection = currentPendingRewards.length > 0 && <section aria-live="polite">
    <p>{t('journal.storyRewardsPending', {count:currentPendingRewards.length, amount:currentPendingRewards.reduce((sum, reward) => sum + reward.moneyP, 0)})}</p>
    <button class="secondary compact" disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('RETRY_STORY_REWARDS')}>{t('journal.storyRewardsRetry')}</button>
  </section>;
  if (openingIsPending) return <section class="story-opening">
    {pendingRewardSection}
    <img key={openingFrameIndex} width="960" height="640" style={{width:'100%',height:'auto',display:'block'}}
      src={(import.meta.env.VITE_API_BASE_URL || '') + '/v1/game/story/illustrations/' + openingIllustrationIds[openingFrameIndex]}
      alt={t(`journal.openingFrame${openingFrameIndex + 1}`)}
      onLoad={() => setLoadedOpeningFrame(openingFrameIndex)} onError={() => setLoadedOpeningFrame(openingFrameIndex)} />
    <div class="opening-playback-controls">
      <span>{openingFrameIndex + 1} / {openingIllustrationIds.length}</span>
      <button class="secondary compact" disabled={openingFrameIndex === 0} onClick={() => selectOpeningFrame(openingFrameIndex - 1)}>{t('journal.previousFrame')}</button>
      {!openingAtEnd && <GameOptionSwitch label={t('journal.openingAutoplay')} checked={openingAutoplayEnabled}
        onToggle={() => setOpeningAutoplayEnabled(enabled => !enabled)}/>}
      {!openingAutoplayEnabled && !openingAtEnd && <button class="secondary compact" onClick={() => selectOpeningFrame(openingFrameIndex + 1)}>{t('journal.nextFrame')}</button>}
      <button class={openingAtEnd ? 'compact' : 'secondary compact'} disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(currentCharacterData.storyScriptVersion === 2 ? 'START_SCRIPT' : 'START')}>
      {t(openingAtEnd ? 'journal.meetDoyun' : 'journal.skipOpening')}
    </button></div>
    {currentStoryError && <p role="alert">{noticeText(currentStoryError, locale, t)}</p>}
  </section>;
  if (currentSceneProgress === undefined) return <>{pendingRewardSection}{currentStoryError && <p role="alert">{noticeText(currentStoryError, locale, t)}</p>}<p>{t('journal.storyPending')}</p></>;
  return <section class="story-scene" aria-live="polite">
    {pendingRewardSection}
    <div class="story-scene-heading">
      <small>{t('journal.storyChapter')}</small>
      <h3>{currentSceneProgress?.title ?? t('journal.sceneTitle')}</h3>
    </div>
    {currentSceneProgress?.illustration && <img src={(import.meta.env.VITE_API_BASE_URL || '') + currentSceneProgress.illustration}
      alt={t(currentSceneProgress.sceneId === 'MS-SC0001' ? 'journal.cargoImage' : 'journal.forkImage')}
      style={{width:'100%', maxHeight:'32vh', objectFit:'contain'}} />}
    <div class="story-scene-meta">
      {currentSceneProgress?.locationLabel && <span>{currentSceneProgress.locationLabel}</span>}
    {currentSceneProgress && currentSceneProgress.sceneId !== 'MS-SC0032' && (currentSceneProgress.fixedCompanion || currentSceneProgress.optionalCompanions.length > 0) &&
      <span>{t('journal.optionalCompanions', {names: [
        ...(currentSceneProgress.fixedCompanion ? [t(currentSceneProgress.fixedCompanion === 'raon' ? 'journal.raon' : 'journal.doyun')] : []),
        ...(currentSceneProgress.mireJoined ? [t('journal.mire')] : []),
        ...currentSceneProgress.optionalCompanions.map(companion => companion.name),
      ].join(', ')})}</span>}
    </div>
    {currentStoryError && <p role="alert">{noticeText(currentStoryError, locale, t)}</p>}
    {currentCharacterData.mode !== 'FIELD' && <p>{t('journal.fieldRequired')}</p>}
    {!currentSceneProgress && <><p>{t('journal.departureParty')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(currentCharacterData.storyScriptVersion === 2 ? 'START_SCRIPT' : 'START')}>{t('journal.startScene')}</button></>}
    {currentSceneProgress?.stage === 'CHOICE' && <><p>{t('journal.cargoOpening')}</p>
      <div class="field-menu-actions">
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('HOLD_CARGO')}>{t('journal.holdCargo')}</button>
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('RETIE_ROPE')}>{t('journal.retieRope')}</button>
      </div></>}
    {currentSceneProgress?.stage === 'RESULT' && <><p>{t(currentSceneProgress.choice === 'HOLD_CARGO' ? 'journal.heldCargo' : 'journal.retiedRope')}</p>
      <p>{t('journal.cargoThanks')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('FINISH')}>{t('journal.finishScene')}</button></>}
    {currentSceneProgress?.stage === 'COMPLETE' && currentSceneProgress.contentVersion === 1 && <>
      <p>{t('journal.departureReady')}</p>
      <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('CONTINUE')}>{t('journal.leaveWithCart')}</button></>}
    {currentSceneProgress?.stage === 'COMPLETE' && currentSceneProgress.contentVersion === 2 && (currentSceneProgress.continuationMissing?.length
      ? <section role="status"><p>{t('journal.storyContinuationMissing')}</p><ul>{currentSceneProgress.continuationMissing.map(currentMissing => <li key={currentMissing}>{t(STORY_MISSING_TRANSLATION[currentMissing])}</li>)}</ul></section>
      : <p>{t(currentSceneProgress.sceneId !== 'MS-SC0033' ? 'journal.storyNextScenePending' : 'journal.escortComplete')}</p>)}
    {(currentSceneProgress?.stage === 'PLAY' || currentSceneProgress?.stage === 'COMPLETE') && currentSceneProgress.lastArrivalReward && <p role="status">{t(currentSceneProgress.lastArrivalReward.status === 'PENDING' ? 'journal.storyArrivalRewardPending' : 'journal.storyArrivalRewardReceived', {objective:currentSceneProgress.lastArrivalReward.objectiveLabel, amount:currentSceneProgress.lastArrivalReward.moneyP})}</p>}
    {currentSceneProgress?.stage === 'PLAY' && <>
      {currentSceneProgress.currentRequirement && <section class="story-requirement" aria-label={t('journal.storyRequirementTitle')}>
        <strong>{t('journal.storyRequirementTitle')}</strong>
        <p>{t(currentSceneProgress.currentRequirement.kind === 'choice' && currentSceneProgress.currentRequirement.needsReturn
          ? 'journal.storyRequirementReturnAction' : currentSceneProgress.currentRequirement.needsConfirmation && !currentSceneProgress.currentRequirement.needsReturn
            ? 'journal.storyRequirementConfirmInspection' : STORY_REQUIREMENT_TRANSLATION[currentSceneProgress.currentRequirement.kind])}</p>
        {currentSceneProgress.currentRequirement.label && <p>{currentSceneProgress.currentRequirement.label}</p>}
        {currentSceneProgress.currentRequirement.kind === 'inspection' && <p>{t('journal.storyRequirementProgress', {
          completed:currentSceneProgress.currentRequirement.completed ?? 0, total:currentSceneProgress.currentRequirement.total ?? 0})}</p>}
        {currentSceneProgress.currentRequirement.needsReturn && currentSceneProgress.currentRequirement.kind !== 'choice' && <p>{t(currentSceneProgress.currentRequirement.kind === 'battle'
          ? 'journal.storyRequirementReturn' : 'journal.storyRequirementReturnAction')}</p>}
        <small>{t('journal.storyRequirementSequence')}</small>
      </section>}
      {currentSceneProgress.propImage && <img class={currentSceneProgress.propImage.kind === 'scene' ? 'story-character-scene' : 'story-prop'} src={(import.meta.env.VITE_API_BASE_URL || '') + currentSceneProgress.propImage.url} alt={currentSceneProgress.propImage.alt} />}
      {currentSceneProgress.line && <div class="story-dialogue-turn"><div class="story-speaker-line">
        {currentSceneProgress.speakerPortrait && <img key={currentSceneProgress.speakerPortrait}
          src={(import.meta.env.VITE_API_BASE_URL || '') + currentSceneProgress.speakerPortrait} alt="" width="80" height="80" />}
        <div>{speakerLabel(currentSceneProgress.speaker)}<p>{currentSceneProgress.line}</p></div>
      </div>
        <button disabled={sceneActionsDisabled} onClick={() => void submitSceneAction('CONTINUE')}>{t('journal.nextLine')}</button></div>}
      {currentSceneProgress.observations?.map(observation => <p key={observation}>{observation}</p>)}
      {currentSceneProgress.handoverComparison && <section class="story-handover-comparison">
        <p>{currentSceneProgress.handoverComparison.mark}</p>
        {handoverReadingOrder === 'READ_HANDOVER' && <p>{t('journal.readSignedRecordFirst')}</p>}
        {handoverReadingOrder === 'READ_MISSING' && <p>{t('journal.readMissingRecordFirst')}</p>}
        <dl>{currentSceneProgress.handoverComparison.records.map(([title, receipt]) =>
          <div key={title}><dt>{title}</dt><dd>{receipt}</dd></div>)}</dl>
        {currentSceneProgress.objectiveAction === 'CONFIRM_REED_CONTACT' && <p>{currentSceneProgress.handoverComparison.contact} · {currentSceneProgress.handoverComparison.missing}</p>}
      </section>}
      {currentSceneProgress.objective && <p>{currentSceneProgress.objective}</p>}
      {currentSceneProgress.arrivalReward && <p>{currentSceneProgress.arrivalReward.alreadyClaimed
        ? t('journal.storyArrivalRewardClaimed') : t('journal.storyArrivalReward', {amount:currentSceneProgress.arrivalReward.moneyP})}</p>}
      {currentSceneProgress.records && <div class="story-handover-comparison"><dl>{currentSceneProgress.records.map(([title, detail]) =>
        <div key={title}><dt>{title}</dt><dd>{detail}</dd></div>)}</dl></div>}
      {availableQuestionKeys && <h4 ref={storyQuestionHeading} tabIndex={-1}>{currentSceneProgress.question ?? t('journal.chooseAction')}</h4>}
      {currentSceneProgress.options && <div class="field-menu-actions">{Object.entries(currentSceneProgress.options).map(([action,label]) =>
        <button key={action} disabled={sceneActionsDisabled} onClick={() => void submitSceneAction(action)}>{label}</button>)}</div>}
      {destination && currentFieldMap.id === destination.mapId && <p>{route ? t('journal.storyRoute', {x:(route.at(-1) ?? currentCharacterData.position).column,y:(route.at(-1) ?? currentCharacterData.position).row,steps:route.length,
        fp:Math.ceil(fieldMovementEstimate(currentFieldMap,route).expected)}) : t('journal.storyReturnToMeadow')}</p>}
      {currentSceneProgress.objectiveAction &&
        <button disabled={sceneActionsDisabled || !!destination && currentFieldMap.id === destination.mapId && !route} onClick={() => void submitSceneAction(currentSceneProgress.objectiveAction!)}>{destination && destination.mapId !== currentFieldMap.id ? t('journal.viewDestination', {place:currentSceneProgress.objectiveLabel ?? t('app.worldMap')}) : currentSceneProgress.objectiveLabel ?? t('journal.startEncounter')}</button>}
      {currentSceneProgress.canSkip && <button class="secondary compact" disabled={sceneActionsDisabled}
        onClick={() => void submitSceneAction('SKIP_DIALOGUE')}>{t('journal.skipDialogue')}</button>}
    </>}
    <footer class="story-resources">
    {currentSceneProgress?.reedContact && <details><summary>{t('journal.handoverNote')}</summary><p>{currentSceneProgress.reedContact.contact} · {currentSceneProgress.reedContact.missing}</p></details>}
    {!!currentSceneProgress?.confirmedRecords && Object.values(currentSceneProgress.confirmedRecords).some(currentSceneRecords => Object.keys(currentSceneRecords).length > 0) &&
      <details><summary>{t('journal.confirmedStoryRecords')}</summary>
        {Object.entries(currentSceneProgress.confirmedRecords).flatMap(([currentSceneId, currentSceneRecords]) =>
          Object.entries(currentSceneRecords).map(([currentBeatId, currentRecords]) => <dl key={`${currentSceneId}:${currentBeatId}`}>
            {currentRecords.map(([currentTitle, currentDetail], currentIndex) => <div key={`${currentIndex}:${currentTitle}`}><dt>{currentTitle}</dt><dd>{currentDetail}</dd></div>)}
          </dl>))}
      </details>}
    {currentSceneProgress && (() => {
      const sceneIds = new Set([...Object.keys(currentSceneProgress.inspectionFindings ?? {}),
        ...Object.keys(currentSceneProgress.sceneFindings ?? {})]);
      const findings = [...sceneIds].sort().flatMap(sceneId => {
        const inspections = currentSceneProgress.inspectionFindings?.[sceneId] ?? {};
        const steps = Object.keys(inspections).sort((a, b) => Number(a) - Number(b));
        return steps.length ? steps.flatMap(step => Object.values(inspections[step]))
          : Object.values(currentSceneProgress.sceneFindings?.[sceneId] ?? {});
      });
      return findings.length > 0 && <details><summary>{t('journal.storyInspectionRecords')}</summary>
        <ul>{findings.map((finding, index) => <li key={index}>{finding}</li>)}</ul></details>;
    })()}
    {!!currentSceneProgress?.readLines?.length && <details key={currentSceneProgress.sceneId}>
      <summary>{t('journal.readDialogue')}</summary>
      {currentSceneProgress.readLines.map(([speaker,line], index) => <p key={index}>{speakerLabel(speaker)} {line}</p>)}
    </details>}
    <button class="secondary compact" onClick={openQuestJournal}>{t('journal.title')}</button>
    </footer>
  </section>;
}
