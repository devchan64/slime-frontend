import {useEffect, useState} from 'preact/hooks';
import {garamScreen, type GaramStep, type StoryReadingBookmark} from '../client/garamStep';
import type {Position} from '../client/types';
import {useTranslation} from '../i18n';
import {StoryScreenPlayer} from './StoryScreenPlayer';

const companionRoleLabels = {
  defender: 'journal.escortRole',
  attacker: 'journal.attackRole',
  combatant: 'journal.combatRole',
  guardOnly: 'journal.guardRole',
} as const;

export function GaramStepPanel({step, hero, disabled, failed, submit, position, mapId, resume, storyReadingBookmark, currentPlayerId}:{
  storyReadingBookmark?:StoryReadingBookmark; currentPlayerId:string;
  step:GaramStep; hero:string; disabled:boolean; failed:boolean; submit:(action:string)=>void;
  position:Position; mapId:string; resume:()=>void;
}) {
  const {t, locale}=useTranslation();
  const [loaded,setLoaded]=useState(false);
  const [broken,setBroken]=useState(false);
  const region=step.region;
  const away=region && (mapId!==region.position.mapId || !(region.cells ?? [region.position])
    .some(cell=>cell.column===position.column && cell.row===position.row));
  const opening=step.op==='show';
  const animate=step.status==='WAIT_ANIMATION' && !step.readingTurns?.length;
  const fieldCue=animate && step.fieldStage?.pendingDirection && step.fieldStage.mapId===mapId;
  useEffect(()=>{
    if (!animate || !step.action || disabled || failed || away || (opening && !loaded)) return;
    const action=step.action;
    const timer=setTimeout(()=>submit(action),fieldCue ? 0 : step.durationMs ?? 500);
    return ()=>clearTimeout(timer);
  },[step.requestId,disabled,failed,away,loaded,fieldCue,animate]);
  if (step.status==='COMPLETED') return <p>{t('journal.storyNextScenePending')}</p>;
  if (!step.requestId) return <p role="alert">{t('journal.storyPending')}</p>;
  const storyReadingKey = JSON.stringify([currentPlayerId, step.sceneId, step.stepId, step.requestId]);
  const savedReadingPage = storyReadingBookmark?.current?.key === storyReadingKey
    ? storyReadingBookmark.current.page : 0;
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
  const closingStoryScene = step.op === 'complete' && step.sceneId !== 'opening';
  const finalStoryScene = step.releaseEnd ?? (step.sceneId === 'CS-GARAM-SC0033');
  const currentActionLabel = step.label || region?.label || step.finishLabel;
  const label = closingStoryScene ? t(finalStoryScene ? 'journal.garamFinishStory' : 'journal.garamNextScene')
    : step.sceneId === 'opening' ? t('journal.meetDoyun')
    : step.op === 'battle' ? t('journal.garamBattle')
    : currentActionLabel || (step.op === 'arrive' ? t('journal.garamArrive') : step.objective || t('journal.nextLine'));
  return <>
    <StoryScreenPlayer currentStoryScreen={garamScreen(away ? {...step, options:[], text:undefined} : step)} heroName={hero} imageBaseUrl={base}
      initialReadingPage={savedReadingPage}
      onReadingPageChange={nextReadingPage=>{
        if (storyReadingBookmark) storyReadingBookmark.current = {key:storyReadingKey, page:nextReadingPage};
      }}
      actionsAreDisabled={disabled} onStoryAction={action=>away ? resume() : submit(action)}
      allowAutomaticPlayback={!failed && step.op==='say' && !away}
      primaryStoryAction={away ? {id:'RETURN_TO_OBJECTIVE',label:t('journal.storyShowArrival')}
        : step.action && step.op!=='say' ? {id:step.action,label} : undefined}>
      {closingStoryScene && <div class="garam-summary">
        <strong>{t('journal.garamWrapUp')}</strong>
        <p>{t(finalStoryScene ? 'journal.garamFinishHint' : 'journal.garamContinueHint')}</p>
      </div>}
      {step.objective && <p><strong>{t('journal.garamObjective')} · </strong>{step.objective}</p>}
      {(away || step.op==='battle') && currentActionLabel && currentActionLabel !== step.objective && <p>{currentActionLabel}</p>}
      {region && <p><strong>{t('journal.garamDestination')} · </strong>{region.mapNameTranslations?.[locale] ?? region.mapNameTranslations?.ko ?? region.position.mapId} ({region.position.column}, {region.position.row})</p>}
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
      {Object.entries(step.findings ?? {}).map(([id,text])=><p key={id}>{text}</p>)}
    </StoryScreenPlayer>
  </>;
}
