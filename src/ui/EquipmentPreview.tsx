import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_STATE_PATH} from '../client/travelContract';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {EquipmentComparison, type Preview} from './EquipmentComparison';

export function EquipmentPreview({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [preview,setPreview] = useState<Preview>();
  const [selected,setSelected] = useState<string[]>([]);
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  const [choice,setChoice] = useState<{requestId:string;expectedVersion:number}>();
  const state = client.state;
  const inheritance = state?.me.worldInheritance;
  async function confirm() {
    if (!state || !choice || !preview || preview.settlementPending || pending) return;
    setPending(true);
    setFailed(false);
    try {
      await client.request(GAME_API_PATH.inheritance,{...choice,characterId:state.me.id,
        sourceSeasonId:preview.sourceSeasonId,targetSeasonId:preview.targetSeasonId,
        instanceIds:selected,skip:selected.length===0});
      const latest = await client.request(GAME_STATE_PATH);
      if (client.state?.generation!==state.generation || client.state?.me.id!==state.me.id) return;
      if (latest.me.id!==state.me.id || latest.generation!==state.generation || latest.me.worldInheritance) throw new Error();
      client.accept(latest);
      setChoice(undefined);
      setPreview(undefined);
      setSelected([]);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  async function compare(instanceIds:string[]) {
    const generation = client.state?.generation;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.request(GAME_API_PATH.equipmentPreview,{instanceIds});
      if (generation !== client.state?.generation) return;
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
  return <section aria-busy={pending}>
    {inheritance && <p>{t('player.carryStart')}</p>}
    <button class="secondary" disabled={locked||!!choice} aria-expanded={!!preview}
      onClick={()=>preview ? setPreview(undefined) : void compare([])}>{t('player.carryPreview')}</button>
    {failed && <p role="alert">{t(choice?'player.carryError':'player.carryRetry')}</p>}
    {preview && <EquipmentComparison confirming={!!choice} preview={preview} selected={selected} locked={locked||!!choice}
      compare={compare} locale={locale} t={t}/>}
    {state && inheritance && preview && !preview.settlementPending && preview.targetSeasonId &&
      preview.sourceSeasonId===inheritance.sourceSeasonId && !preview.usageUnderReview &&
      preview.fitsBag && !preview.excessItems && !preview.excessWeightG && <>
        <button disabled={locked||!!choice} onClick={()=>setChoice({requestId:crypto.randomUUID(),expectedVersion:state.me.version})}>
          {t(selected.length?'player.carryChoose':'player.carrySkip')}
        </button>
        {choice && <div>
          <p>{t('player.carryWarning')}</p>
          <button disabled={locked} onClick={()=>{setFailed(false);setChoice(undefined)}}>{t('player.carryBack')}</button>
          <button disabled={locked} onClick={()=>void confirm()}>{t('player.carryConfirm')}</button>
        </div>}
      </>}
  </section>;
}
