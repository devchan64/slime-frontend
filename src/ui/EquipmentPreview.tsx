import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {dateInSeoul} from './WorldSeasonNotice';

const CANDIDATE = 'candidate';
type Preview = {
  maxWeightG:number;maxItems:number;selectedWeightG:number;excessWeightG:number;excessItems:number;
  usageUnderReview:boolean;
  candidates:Array<{
    instanceId:string;nameTranslations:Record<'ko'|'en',string>;completedAt:number;status:string;
    weightG:number|null;currentDurability:number;maxDurability:number;
  }>;
};

export function EquipmentPreview({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [preview,setPreview] = useState<Preview>();
  const [selected,setSelected] = useState<string[]>([]);
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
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
    <button class="secondary" disabled={locked} aria-expanded={!!preview}
      onClick={()=>preview ? setPreview(undefined) : void compare([])}>{t('player.carryPreview')}</button>
    {failed && <p role="alert">{t('player.carryRetry')}</p>}
    {preview && <>
      <p>{t('player.carryEstimate')}</p>
      {preview.usageUnderReview && <p role="status">{t('player.carryReview')}</p>}
      {!preview.usageUnderReview && !preview.candidates.length && <p>{t('player.carryEmpty')}</p>}
      {preview.candidates.map(item=>{
        const checked = selected.includes(item.instanceId);
        const allowed = item.status === CANDIDATE;
        return <div key={item.instanceId}><label>
          <input type="checkbox" checked={checked} disabled={locked||!allowed}
            onChange={()=>void compare(checked ? selected.filter(id=>id!==item.instanceId) : [...selected,item.instanceId])}/>
          {item.nameTranslations[locale]} · {item.weightG ?? '?'} g · {t('player.carryDurability',
            {current:item.currentDurability,max:item.maxDurability})}
          <small>{t('player.carryBattle',{time:dateInSeoul(item.completedAt,locale)})}</small>
          {!allowed && <small>{t('player.carryReview')}</small>}
        </label></div>;
      })}
      <p role="status">{selected.length}/{preview.maxItems} · {preview.selectedWeightG}/{preview.maxWeightG} g</p>
      {(preview.excessWeightG>0 || preview.excessItems>0) && <strong>
        {t('player.carryOver',{grams:preview.excessWeightG,count:preview.excessItems})}
      </strong>}
    </>}
  </section>;
}
