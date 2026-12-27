import {BAG_USE_ACTION} from '../client/bag-use-validation.mjs';
import {BAG_ITEM_KIND} from '../client/production-bag-validation.mjs';
import {FIELD_MODE} from '../client/travelContract';
import {inventoryDescription} from '../client/inventoryDescription';
import {GAME_API_PATH} from '../client/gameContract';
import {groupBagSupplies} from '../client/bagStacks';
import {BagItemIcon} from './BagItemIcon';
import {LOADOUT_SLOT_NAMES, type BagEquipmentSelection, compareEquipment, formatEquipmentItemName} from '../client/equipment';
import {isHealthFull} from '../client/health-state.mjs';
import {PlayerCitizenships} from './PlayerCitizenships';
import {TravelerPermitList} from './TravelerPermitList';
import { EquipmentHistory } from './EquipmentHistory';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { State } from '../client/types';
import type { Client } from '../client/api';
import { parseBagInventory, type BagInventoryPage } from '../client/bag';
import { LocalizedError, noticeText, type Notice } from '../client/notice';
import { useTranslation } from '../i18n';

const BAG_SUPPLIES_PAGE_SIZE = 10;
const BAG_REFINING_GRADE_KEYS = {low:'app.refiningGradeLow',medium:'app.refiningGradeMedium',high:'app.refiningGradeHigh'} as const;

const BAG_INVENTORY_PATH = GAME_API_PATH.equipment + '?includeRefining=true&includeTravelerPermits=true';

// 다음 페이지를 표시하기 전에 같은 버전인지, 직전 페이지와 장비가 겹치지 않는지 확인한다.
function assertBagPageContinuity(previousInventoryPage: BagInventoryPage | null, receivedInventoryPage: BagInventoryPage) {
  if (!previousInventoryPage || receivedInventoryPage.playerVersion !== previousInventoryPage.playerVersion)
    throw new LocalizedError('app.bagChanged');
  const previousInstanceIdentifiers = new Set(previousInventoryPage.items.map(currentItemEntry => currentItemEntry.instanceId));
  if (receivedInventoryPage.items.some(currentItemEntry => previousInstanceIdentifiers.has(currentItemEntry.instanceId)))
    throw new LocalizedError('app.bagChanged');
}

export function BagPanel({me, gameSessionClient, actionsAreDisabled = true, submitConsumableUse, openEquipmentLoadout, initialBagSelection}: {
  initialBagSelection?: BagEquipmentSelection | null;
  openEquipmentLoadout?: (selectedBagEquipment: BagEquipmentSelection) => void;
  me: State['me']; gameSessionClient: Client; actionsAreDisabled?: boolean; submitConsumableUse?: (currentItemIdentifier: string) => unknown;
}) {
  const {t: translateBagText, locale: currentLocaleCode} = useTranslation();
  const [historyInstanceIdentifier,setHistoryInstanceIdentifier] = useState<string | null>(null);
  const [currentInventoryPage,setCurrentInventoryPage] = useState<BagInventoryPage | null>(null);
  const [currentRequestNotice,setCurrentRequestNotice] = useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending] = useState(false);
  const [currentBagCategory,setCurrentBagCategory] = useState<'supplies'|'equipment'|'permits'>(initialBagSelection ? 'equipment' : 'supplies');
  const [currentSuppliesPage,setCurrentSuppliesPage] = useState(0);
  const [equipmentPageCursorHistory,setEquipmentPageCursorHistory] = useState<string[]>(initialBagSelection?.pageCursors ?? ['']);
  const restoredEquipmentDetails = useRef<HTMLDetailsElement>(null);
  const pendingEquipmentFocus = useRef(!!initialBagSelection);
  const activeRequestSequence = useRef(0);
  const activePanelReference = useRef(false);
  const initialSessionReference = useRef({owner:gameSessionClient.tokens?.user_id,
    generation:gameSessionClient.state?.generation,playerId:me.id});
  function matchesBagSession() {
    return activePanelReference.current
      && gameSessionClient.tokens?.user_id === initialSessionReference.current.owner
      && gameSessionClient.state?.generation === initialSessionReference.current.generation
      && gameSessionClient.state?.me.id === initialSessionReference.current.playerId;
  }
  function useBagConsumable(currentItemIdentifier: string) {
    if (!matchesBagSession() || actionsAreDisabled || currentRequestPending) return;
    submitConsumableUse?.(currentItemIdentifier);
  }
  async function loadBagInventory(requestedEquipmentCursors: string[] = [''], preserveInventoryVersion = false) {
    if (!matchesBagSession()) return;
    const afterInstanceIdentifier = requestedEquipmentCursors[requestedEquipmentCursors.length-1];
    const currentRequestSequence = ++activeRequestSequence.current;
    const currentSessionGeneration = gameSessionClient.state?.generation;
    const currentPlayerIdentifier = me.id;
    const currentAccountIdentifier = gameSessionClient.tokens?.user_id;
    const matchesCurrentRequest = () => activeRequestSequence.current === currentRequestSequence
      && gameSessionClient.state?.generation === currentSessionGeneration
      && gameSessionClient.state?.me.id === currentPlayerIdentifier
      && gameSessionClient.tokens?.user_id === currentAccountIdentifier;
    setCurrentRequestPending(true); setCurrentRequestNotice('');
    try {
      const receivedInventoryPage = parseBagInventory(await gameSessionClient.request(BAG_INVENTORY_PATH
        + (afterInstanceIdentifier ? `&after=${encodeURIComponent(afterInstanceIdentifier)}` : '')), currentPlayerIdentifier);
      if (!matchesCurrentRequest()) return;
      if (preserveInventoryVersion) assertBagPageContinuity(currentInventoryPage, receivedInventoryPage);
      const receivedSuppliesPageCount = Math.max(1,Math.ceil(groupBagSupplies(receivedInventoryPage.bag.items).length/BAG_SUPPLIES_PAGE_SIZE));
      setCurrentSuppliesPage(previousSuppliesPageIndex=>Math.min(previousSuppliesPageIndex,receivedSuppliesPageCount-1));
      setCurrentInventoryPage(receivedInventoryPage);
      setEquipmentPageCursorHistory(requestedEquipmentCursors);
    } catch (currentRequestError) {
      if (matchesCurrentRequest()) {
        setCurrentInventoryPage(null); setCurrentRequestNotice(currentRequestError as Error);
      }
    } finally {
      if (matchesCurrentRequest()) setCurrentRequestPending(false);
    }
  }
  useEffect(() => {
    activePanelReference.current = true;
    setCurrentInventoryPage(null);
    void loadBagInventory(equipmentPageCursorHistory);
    return () => {activePanelReference.current = false;activeRequestSequence.current++;};
  }, [me.id, me.version, gameSessionClient]);
  useEffect(() => {
    if (pendingEquipmentFocus.current && restoredEquipmentDetails.current) {
      pendingEquipmentFocus.current = false;
      restoredEquipmentDetails.current.open = true;
      restoredEquipmentDetails.current.querySelector('summary')?.focus();
    }
  }, [currentInventoryPage]);
  const currentBagSummary = currentInventoryPage?.bag;
  const currentSupplyEntries = groupBagSupplies(currentBagSummary?.items ?? []);
  const currentSuppliesPageCount = Math.max(1,Math.ceil(currentSupplyEntries.length/BAG_SUPPLIES_PAGE_SIZE));
  const displayedSuppliesPageIndex = Math.min(currentSuppliesPage,currentSuppliesPageCount-1);
  return <section class="bag-panel" aria-label={translateBagText('app.bag')}>
    <button class="secondary compact" disabled={currentRequestPending} onClick={() => void loadBagInventory()}>{translateBagText('equipment.refresh')}</button>
    {currentRequestPending && <p role="status">{translateBagText('app.bagLoading')}</p>}
    {currentRequestNotice && <p role="alert">{noticeText(currentRequestNotice,currentLocaleCode,translateBagText)}</p>}
    {currentBagSummary && currentInventoryPage && <>
      <p class="bag-weight">{translateBagText('app.bagWeight',{weight:currentBagSummary.knownWeightG.toLocaleString(currentLocaleCode),capacity:currentBagSummary.capacityG.toLocaleString(currentLocaleCode)})}</p>
      {currentBagSummary.unknownWeightQuantity > 0 && <p>{translateBagText('app.bagUnknownWeight',{count:currentBagSummary.unknownWeightQuantity})}</p>}
      {!currentBagSummary.items.length && !currentInventoryPage.items.length && !currentInventoryPage.nextCursor && me.citizenshipSummary?.records.length === 0 && currentInventoryPage.travelerPermitSummary?.records.length === 0 && <p>{translateBagText('app.emptyBag')}</p>}
      <div class="growth-categories" role="group" aria-label={translateBagText('app.bagCategory')}>
        {(['supplies','equipment','permits'] as const).map(currentCategoryValue=><button class="secondary" key={currentCategoryValue} aria-pressed={currentBagCategory===currentCategoryValue} onClick={()=>setCurrentBagCategory(currentCategoryValue)}>
          {translateBagText(currentCategoryValue==='supplies'?'app.bagSupplies':currentCategoryValue==='equipment'?'equipment.title':'citizenship.bagDocuments')}
        </button>)}
      </div>
      {currentBagCategory==='supplies'&&!currentSupplyEntries.length&&<p>{translateBagText('app.bagCategoryEmpty')}</p>}
      {currentBagCategory==='equipment'&&!currentInventoryPage.items.length&&<p>{translateBagText('app.bagCategoryEmpty')}</p>}
      {currentBagCategory==='supplies' && !!currentSupplyEntries.length && <><h3>{translateBagText('app.bagSupplies')}</h3>
      {currentSuppliesPageCount>1&&<nav class="record-page-navigation" aria-label={translateBagText('app.bagSuppliesPagination')}>
        <button class="secondary" disabled={currentRequestPending||displayedSuppliesPageIndex===0} onClick={()=>setCurrentSuppliesPage(displayedSuppliesPageIndex-1)}>{translateBagText('app.bagPreviousPage')}</button>
        <span role="status">{translateBagText('app.bagPageNumber',{page:displayedSuppliesPageIndex+1,total:currentSuppliesPageCount})}</span>
        <button class="secondary" disabled={currentRequestPending||displayedSuppliesPageIndex+1>=currentSuppliesPageCount} onClick={()=>setCurrentSuppliesPage(displayedSuppliesPageIndex+1)}>{translateBagText('app.bagNextPage')}</button>
      </nav>}
      <ul class="bag-items">
        {currentSupplyEntries.slice(displayedSuppliesPageIndex*BAG_SUPPLIES_PAGE_SIZE,(displayedSuppliesPageIndex+1)*BAG_SUPPLIES_PAGE_SIZE).map(({item:currentMaterialEntry,quantity,usableItemId}) => <li key={currentMaterialEntry.id}>
          <div><BagItemIcon itemId={currentMaterialEntry.definitionId ?? currentMaterialEntry.id} kind={currentMaterialEntry.kind}/><strong>{currentMaterialEntry.nameTranslations[currentLocaleCode]}{currentMaterialEntry.itemLevel !== undefined ? ` · Lv.${currentMaterialEntry.itemLevel}` : ''}</strong><span>×{quantity}</span></div>
          {currentMaterialEntry.kind === BAG_ITEM_KIND.collection && <small>{translateBagText('app.bagCollection')}</small>}
          {currentMaterialEntry.kind === BAG_ITEM_KIND.refined && currentMaterialEntry.grade && <small>{translateBagText('app.bagRefinedMaterial')} · {translateBagText(BAG_REFINING_GRADE_KEYS[currentMaterialEntry.grade])}</small>}
          <p>{inventoryDescription(currentMaterialEntry, currentLocaleCode)}</p>
          {currentMaterialEntry.weightG !== null && <p>{translateBagText('app.itemWeight',{weight:currentMaterialEntry.weightG})}</p>}
          {currentMaterialEntry.useAction && submitConsumableUse && <button class="secondary compact"
            disabled={actionsAreDisabled || currentRequestPending || me.mode !== FIELD_MODE || !!me.battleId || (me.fp ?? 0) < 0
              || (currentMaterialEntry.useAction.type === BAG_USE_ACTION.restoreHp && (me.hp === undefined || me.maxHp === undefined || isHealthFull(me)))
              || !usableItemId}
            onClick={() => usableItemId && useBagConsumable(usableItemId)}>
            {currentMaterialEntry.useAction.type === BAG_USE_ACTION.restoreHp
              ? translateBagText('app.useHealingItem',{amount:currentMaterialEntry.useAction.restorationHp,count:currentMaterialEntry.useAction.consumedOnSuccess})
              : translateBagText('app.useMarkerItem',{seconds:currentMaterialEntry.useAction.validSeconds,count:currentMaterialEntry.useAction.consumedOnSuccess})}
          </button>}
        </li>)}
      </ul></>}
      {currentBagCategory==='equipment' && (equipmentPageCursorHistory.length>1||currentInventoryPage.nextCursor) && <nav class="record-page-navigation" aria-label={translateBagText('app.bagEquipmentPagination')}>
        <button class="secondary" disabled={currentRequestPending||equipmentPageCursorHistory.length===1} onClick={()=>void loadBagInventory(equipmentPageCursorHistory.slice(0,-1),true)}>{translateBagText('app.bagPreviousPage')}</button>
        <span role="status">{translateBagText('app.bagEquipmentPage',{page:equipmentPageCursorHistory.length})}</span>
        <button class="secondary" disabled={currentRequestPending||!currentInventoryPage.nextCursor} onClick={()=>void loadBagInventory([...equipmentPageCursorHistory,currentInventoryPage.nextCursor!],true)}>{translateBagText('app.bagNextPage')}</button>
      </nav>}
      {currentBagCategory==='equipment' && !!currentInventoryPage.items.length && <><h3>{translateBagText('equipment.title')}</h3><ul class="bag-items">
        {currentInventoryPage.items.map(currentEquipmentEntry => {
          const currentLoadoutSlot = LOADOUT_SLOT_NAMES.find(currentSlotName => currentSlotName === currentEquipmentEntry.slot);
          return <li key={currentEquipmentEntry.instanceId}>
          <div><BagItemIcon itemId={currentEquipmentEntry.definitionId} kind="equipment"/><strong>{formatEquipmentItemName(currentEquipmentEntry,currentLocaleCode)}</strong><span>{translateBagText(currentEquipmentEntry.reserved ? 'equipment.reserved' : currentEquipmentEntry.equippedSlot ? 'equipment.equipped' : 'equipment.emptySlot')}</span></div>
          <p>{translateBagText('equipment.durability')} {currentEquipmentEntry.currentDurability}/{currentEquipmentEntry.maxDurability} · {currentEquipmentEntry.weightG} g</p>
          <details ref={currentEquipmentEntry.instanceId === initialBagSelection?.instanceId ? restoredEquipmentDetails : undefined}><summary>{translateBagText('equipment.compareDetails')}</summary>
            <p>{translateBagText('equipment.comparison', compareEquipment(currentEquipmentEntry, currentInventoryPage.slots[currentEquipmentEntry.slot]))}</p>
            {currentEquipmentEntry.weaponSkill && <p>{translateBagText('equipment.weaponSkillLevel', {
              name:currentEquipmentEntry.weaponSkill.nameTranslations[currentLocaleCode],
              level:me.skills[currentEquipmentEntry.weaponSkill.id] ?? 0,
            })}</p>}
            {openEquipmentLoadout && currentLoadoutSlot && <button class="secondary compact" onClick={() => openEquipmentLoadout({
              slot:currentLoadoutSlot, instanceId:currentEquipmentEntry.instanceId, pageCursors:equipmentPageCursorHistory,
            })}>{translateBagText('equipment.manageLoadout')}</button>}
          </details>
          <button class="secondary compact" onClick={() => setHistoryInstanceIdentifier(currentEquipmentEntry.instanceId)}>{translateBagText('equipment.history')}</button>
          {currentEquipmentEntry.currentDurability === 0 && <p>{translateBagText('equipment.broken')}</p>}
        </li>;
        })}
      </ul></>}
      {currentBagCategory==='permits' && <>
        <PlayerCitizenships currentCitizenshipSummary={me.citizenshipSummary} initiallyShowDetails/>
        <TravelerPermitList currentPermitSummary={currentInventoryPage.travelerPermitSummary} currentNickname={me.name ?? me.id}/>
      </>}

    </>}
    {historyInstanceIdentifier && <EquipmentHistory key={historyInstanceIdentifier} gameSessionClient={gameSessionClient} equipmentInstanceIdentifier={historyInstanceIdentifier} closeEquipmentHistory={() => setHistoryInstanceIdentifier(null)} />}
  </section>;
}
