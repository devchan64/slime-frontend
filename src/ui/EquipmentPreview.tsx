import {STORY_CHARACTER_TARGET_KEY} from '../client/storyCharacterContract';
import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {isCommandOutcomeUncertain} from '../client/response';
import {GAME_STATE_PATH} from '../client/travelContract';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {EquipmentComparison, matchesInheritanceSelection, type Preview} from './EquipmentComparison';

export function EquipmentPreview({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [preview,setPreview] = useState<Preview>();
  const [selected,setSelected] = useState<string[]>([]);
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  const [choice,setChoice] = useState<{requestId:string;expectedVersion:number}>();
  const [refreshRequired,setRefreshRequired] = useState(false);
  const state = client.state;
  const inheritance = state?.me.worldInheritance;
  function stillViewingCharacter() {
    return state && client.state?.generation===state.generation && client.state?.me.id===state.me.id &&
      client.state.me.worldSeason?.startsAt===state.me.worldSeason?.startsAt;
  }

  // 확정 응답 또는 명시적 거절 뒤에는 선택을 재전송하지 않고 최신 상태만 요청한다.
  async function refreshInheritanceState() {
    if (!state || !stillViewingCharacter()) return;
    setPending(true);
    setChoice(undefined);
    setPreview(undefined);
    setSelected([]);
    setRefreshRequired(true);
    setFailed(false);
    try {
      const latestGameState = await client.request(GAME_STATE_PATH);
      if (!stillViewingCharacter() || latestGameState.me.id!==state.me.id ||
          latestGameState.generation!==state.generation) return;
      client.accept(latestGameState);
      setRefreshRequired(false);
      setFailed(!!client.state?.me.worldInheritance);
    } catch {
      setRefreshRequired(true);
    } finally {
      setPending(false);
    }
  }

  async function confirmInheritanceChoice() {
    if (!state || !choice || !preview || preview.settlementPending || pending || !stillViewingCharacter()) return;
    setPending(true);
    setFailed(false);
    try {
      await client.request(GAME_API_PATH.inheritance,{...choice,[STORY_CHARACTER_TARGET_KEY]:state.me.id,
        sourceSeasonId:preview.sourceSeasonId,targetSeasonId:preview.targetSeasonId,
        instanceIds:selected,skip:selected.length===0});
    } catch (inheritanceRequestError) {
      if (isCommandOutcomeUncertain(inheritanceRequestError)) {
        setFailed(true);
        setPending(false);
        return;
      }
    }
    await refreshInheritanceState();
  }
  async function compare(instanceIds:string[]) {
    if (!stillViewingCharacter() || pending || choice || disabled) return;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.request(GAME_API_PATH.equipmentPreview,{instanceIds});
      if (!stillViewingCharacter()) return;
      if (!matchesInheritanceSelection(result, instanceIds)) {
        setPreview(undefined);
        setFailed(true);
        return;
      }
      setPreview(result);
      setSelected(instanceIds);
    } catch {
      setPreview(undefined);
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  const locked = disabled || pending;
  if (refreshRequired) return <section aria-busy={pending}>
    <button class="secondary" disabled={locked} onClick={()=>void refreshInheritanceState()}>
      {t('player.carryRefresh')}
    </button>
  </section>;
  return <section aria-busy={pending}>
    {inheritance && <p>{t('player.carryStart')}</p>}
    <button class="secondary" disabled={locked||!!choice} aria-expanded={!!preview}
      onClick={()=>preview ? setPreview(undefined) : void compare([])}>{t('player.carryPreview')}</button>
    {failed && <p role="alert">{t(choice?'player.carryError':'player.carryRetry')}</p>}
    {preview && <EquipmentComparison confirming={!!choice} preview={preview} selected={selected} locked={locked||!!choice}
      compare={compare} locale={locale} t={t}/>}
    {state && inheritance && preview && !preview.settlementPending && preview.targetSeasonId &&
      preview.sourceSeasonId===inheritance.sourceSeasonId && !preview.usageUnderReview &&
      preview.fitsBag === true && preview.excessItems === 0 && preview.excessWeightG === 0 && <>
        <button disabled={locked||!!choice} onClick={()=>setChoice({requestId:crypto.randomUUID(),expectedVersion:state.me.version})}>
          {t(selected.length?'player.carryChoose':'player.carrySkip')}
        </button>
        {choice && <div>
          <p>{t('player.carryWarning')}</p>
          <button disabled={locked} onClick={()=>{setFailed(false);setChoice(undefined)}}>{t('player.carryBack')}</button>
          <button disabled={locked} onClick={()=>void confirmInheritanceChoice()}>{t('player.carryConfirm')}</button>
        </div>}
      </>}
  </section>;
}
