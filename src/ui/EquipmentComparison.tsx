import type {Locale, t} from '../i18n';
import {dateInSeoul} from './WorldSeasonNotice';

const CANDIDATE = 'candidate';
export type Preview = {settlementPending:true;choiceSuspended?:boolean} | {
  settlementPending:false;frozenAt:number|null;
  maxWeightG:number;maxItems:number;selectedWeightG:number;excessWeightG:number;excessItems:number;
  usageUnderReview:boolean;usageRecoveredAt?:number;choiceExpired?:boolean;choiceEndsAt?:number;recovery?:boolean;
  sourceSeasonId?:string;targetSeasonId?:string;fitsBag?:boolean;maxAp?:number|null;
  candidates:Array<{
    instanceId:string;nameTranslations:Record<'ko'|'en',string>;completedAt:number;status:string;surveyId?:string;
    weightG:number|null;currentDurability:number;maxDurability:number;
  }>;
};

// 선택 목록과 서버의 합계가 일치해야 초과량을 표시하거나 승계 확정으로 넘어갈 수 있다.
export function matchesInheritanceSelection(preview:Preview, selected:string[]) {
  if (preview.settlementPending === true) return true;
  if (preview.settlementPending !== false || !Array.isArray(preview.candidates) ||
      !Number.isSafeInteger(preview.maxItems) || preview.maxItems < 1 ||
      !Number.isSafeInteger(preview.maxWeightG) || preview.maxWeightG < 1 ||
      typeof preview.usageUnderReview !== 'boolean') return false;
  const selectedInstanceIds = new Set(selected);
  if (selectedInstanceIds.size !== selected.length) return false;
  let selectedWeightGrams = 0;
  for (const candidate of preview.candidates) {
    if (!selectedInstanceIds.has(candidate.instanceId)) continue;
    if (candidate.status !== CANDIDATE || candidate.weightG === null ||
        !Number.isSafeInteger(candidate.weightG) || candidate.weightG <= 0) return false;
    selectedWeightGrams += candidate.weightG;
    selectedInstanceIds.delete(candidate.instanceId);
  }
  return selectedInstanceIds.size === 0 && Number.isSafeInteger(selectedWeightGrams) &&
    selectedWeightGrams === preview.selectedWeightG &&
    preview.excessWeightG === Math.max(0, selectedWeightGrams - preview.maxWeightG) &&
    preview.excessItems === Math.max(0, selected.length - preview.maxItems);
}

type Props = {
  preview:Preview;selected:string[];locked:boolean;compare:(ids:string[])=>void;
  locale:Locale;t:typeof t;confirming?:boolean;
};

export function EquipmentComparison({preview,selected,locked,compare,locale,t,confirming}:Props) {
  if (preview.settlementPending) return <p role="status">{t(preview.choiceSuspended?'player.carrySuspended':'player.carryPending')}</p>;
  return <>
    <p>{preview.frozenAt == null ? t('player.carryEstimate')
      : t('player.carryFrozen',{time:dateInSeoul(preview.frozenAt,locale)})}</p>
    {preview.usageRecoveredAt!=null && <p role="status">{t('player.carryRecovered',{time:dateInSeoul(preview.usageRecoveredAt,locale)})}</p>}
    {preview.choiceExpired && <p role="status">{t('player.carryExpired')}</p>}
    {!preview.choiceExpired && preview.choiceEndsAt!=null && <p role="status">
      {t(preview.recovery?'player.carryRecovery':'player.carryDeadline',{time:dateInSeoul(preview.choiceEndsAt,locale)})}
    </p>}
    {preview.usageUnderReview && <p role="status">{t('player.carryReview')}</p>}
    {!preview.choiceExpired && !preview.usageUnderReview && !preview.candidates.length && <p>{t('player.carryEmpty')}</p>}
    {preview.candidates.map(item=>{
      const checked = selected.includes(item.instanceId);
      const allowed = item.status === CANDIDATE;
      const remainingWeight = Math.max(0, preview.maxWeightG - preview.selectedWeightG);
      const exceedsWeight = !checked && item.weightG !== null && item.weightG > remainingWeight;
      const disabled = locked || !allowed || exceedsWeight || (!checked && item.weightG === null);
      return <div key={item.instanceId}><label>
        <input type="checkbox" checked={checked} disabled={disabled}
          onChange={()=>{
            if (!disabled) compare(checked ? selected.filter(id=>id!==item.instanceId) : [...selected,item.instanceId]);
          }}/>
        {confirming && <strong>{t(checked?'player.carryKeep':'player.carryForfeit')} · </strong>}
        {item.nameTranslations[locale]} · {item.weightG ?? '?'} g · {t('player.carryDurability',
          {current:item.currentDurability,max:item.maxDurability})}
        <small>{t(item.surveyId?'player.carrySurvey':'player.carryBattle',{time:dateInSeoul(item.completedAt,locale)})}</small>
        {allowed && exceedsWeight && !confirming && <small>{t('player.carryRemainingWeight',{grams:remainingWeight})}</small>}
        {!allowed && <small>{t('player.carryReview')}</small>}
      </label></div>;
    })}
    <p role="status">{selected.length}/{preview.maxItems} · {preview.selectedWeightG}/{preview.maxWeightG} g</p>
    {preview.fitsBag===false && <strong>{t("player.carryBag")}</strong>}
    {preview.targetSeasonId && <p>{preview.maxAp==null ? t("player.carrySlots") : t("player.carryAp",{ap:preview.maxAp})}</p>}
    {(preview.excessWeightG>0 || preview.excessItems>0) && <strong>
      {preview.excessItems === 0 ? t('player.carryOverWeight',{grams:preview.excessWeightG})
        : preview.excessWeightG === 0 ? t('player.carryOverCount',{count:preview.excessItems})
        : t('player.carryOver',{grams:preview.excessWeightG,count:preview.excessItems})}
    </strong>}
  </>;
}
