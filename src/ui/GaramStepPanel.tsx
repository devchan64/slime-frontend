import {useEffect, useState} from 'preact/hooks';
import {garamScreen, type GaramStep} from '../client/garamStep';
import type {Position} from '../client/types';
import {useTranslation} from '../i18n';
import {StoryScreenPlayer} from './StoryScreenPlayer';

export function GaramStepPanel({step, hero, disabled, failed, submit, position, mapId, resume}:{
  step:GaramStep; hero:string; disabled:boolean; failed:boolean; submit:(action:string)=>void;
  position:Position; mapId:string; resume:()=>void;
}) {
  const {t}=useTranslation();
  const [loaded,setLoaded]=useState(false);
  const [broken,setBroken]=useState(false);
  const region=step.region;
  const away=region && (mapId!==region.position.mapId || !(region.cells ?? [region.position])
    .some(cell=>cell.column===position.column && cell.row===position.row));
  const opening=step.op==='show';
  const animate=step.status==='WAIT_ANIMATION' && !step.readingTurns?.length;
  useEffect(()=>{
    if (!animate || !step.action || disabled || failed || away || (opening && !loaded)) return;
    const action=step.action;
    const timer=setTimeout(()=>submit(action),step.durationMs ?? 500);
    return ()=>clearTimeout(timer);
  },[step.requestId,disabled,failed,away,loaded]);
  if (step.status==='COMPLETED') return <p>{t('journal.storyNextScenePending')}</p>;
  if (!step.requestId) return <p role="alert">{t('journal.storyPending')}</p>;
  const base=import.meta.env.VITE_API_BASE_URL || '';
  if (opening) return <section class="story-opening">
    {!broken && <img src={base+step.url} width="960" height="640" style={{width:'100%',height:'auto'}}
      alt={t('journal.openingTitle')} onLoad={()=>setLoaded(true)} onError={()=>setBroken(true)} />}
    {broken && <button onClick={()=>setBroken(false)}>{t('journal.retryImage')}</button>}
    <button disabled={disabled} onClick={()=>submit('SHOWN')}>{t('journal.nextFrame')}</button>
  </section>;
  const label=step.label || region?.label || step.objective || (step.sceneId==='opening'
    ? t('journal.meetDoyun') : step.op==='battle' ? t('journal.storyRequirementBattle') : t('journal.nextLine'));
  return <>
    {Object.entries(step.findings ?? {}).map(([id,text])=><p key={id}>{text}</p>)}
    <StoryScreenPlayer currentStoryScreen={garamScreen(away ? {...step, options:[], text:undefined} : step)} heroName={hero} imageBaseUrl={base}
      actionsAreDisabled={disabled} onStoryAction={action=>away ? resume() : submit(action)}
      allowAutomaticPlayback={!failed && step.op==='say'}
      primaryStoryAction={away ? {id:'RETURN_TO_OBJECTIVE',label:t('journal.storyRequirementReturnAction') + ' ('+region.position.column+', '+region.position.row+')'}
        : step.action && step.op!=='say' ? {id:step.action,label} : undefined}/>
  </>;
}
