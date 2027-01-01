import {isHealthFull} from '../client/health-state.mjs';
import type { State } from '../client/types';
import { useTranslation } from '../i18n';
import {FIELD_MODE} from '../client/travelContract';
const CONSUMABLE_ITEM_KIND = 'consumable';

export function FieldFirstAid({ currentGameState, actionsAreDisabled, submitFirstAidCommand }: {
  currentGameState: State; actionsAreDisabled: boolean; submitFirstAidCommand: (currentBatchIdentifier?:string) => unknown;
}) {
  const { t: translateFirstAid } = useTranslation();
  const currentPlayerState = currentGameState.me;
  const currentFirstAidPolicy = currentPlayerState.firstAid;
  if (!currentFirstAidPolicy) return null;
  const currentBandageCount = currentPlayerState.bag?.items.find(currentItemEntry => currentItemEntry.kind === CONSUMABLE_ITEM_KIND
    && currentItemEntry.id === currentFirstAidPolicy.consumableId)?.quantity ?? 0;
  const currentSafeDistance = Math.abs(currentPlayerState.position.column-currentGameState.map.startPoint.column)
    + Math.abs(currentPlayerState.position.row-currentGameState.map.startPoint.row);
  const currentCommonDisabled = actionsAreDisabled || currentPlayerState.mode !== FIELD_MODE || !!currentPlayerState.battleId
    || !!currentGameState.map.safeTown || !!currentPlayerState.fieldRest?.active
    || currentSafeDistance <= currentGameState.map.safeRadius || (currentPlayerState.fp ?? 0) < 0
    || currentPlayerState.hp === undefined || currentPlayerState.maxHp === undefined
    || isHealthFull(currentPlayerState)
    || (currentPlayerState.skills.first_aid ?? 0) < currentFirstAidPolicy.minimumUseLevel
    || (currentPlayerState.skills.literacy ?? 0) < currentFirstAidPolicy.literacyRequired;
  const hint = translateFirstAid('field.firstAidHint', {
    amount:currentFirstAidPolicy.restorationHp, count:currentFirstAidPolicy.consumedOnSuccess,
    literacy:currentFirstAidPolicy.literacyRequired, level:currentFirstAidPolicy.minimumUseLevel,
  });
  const currentLegacyButton = <button class="secondary compact" disabled={currentCommonDisabled || currentBandageCount < currentFirstAidPolicy.consumedOnSuccess} onClick={()=>submitFirstAidCommand()}
    title={hint}>
    {translateFirstAid('field.firstAidButton',{count:currentBandageCount})}
  </button>;
  const currentBatchEntries=currentPlayerState.bag?.items.filter(currentItemEntry=>currentItemEntry.kind===CONSUMABLE_ITEM_KIND
    &&currentItemEntry.definitionId===currentFirstAidPolicy.consumableId&&currentItemEntry.batchId!==undefined)??[];
  if(!currentBatchEntries.length)return currentLegacyButton;
  return <>{currentBandageCount > 0 ? currentLegacyButton : null}{currentBatchEntries.map((currentBatchEntry,currentBatchIndex)=><button key={currentBatchEntry.id} class="secondary compact" title={hint}
    disabled={currentCommonDisabled||currentBatchEntry.quantity<currentFirstAidPolicy.consumedOnSuccess}
    onClick={()=>submitFirstAidCommand(currentBatchEntry.batchId)}>
    {translateFirstAid('field.firstAidButton',{count:currentBatchEntry.quantity})} · Lv.{currentBatchEntry.itemLevel} · #{currentBatchIndex+1}
  </button>)}</>;
}
