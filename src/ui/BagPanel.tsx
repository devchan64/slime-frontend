import {WORLD_WORKSHOP_ITEMS, worldWorkshopItemIds} from '../client/worldWorkshopItems';
import {materialUseMessage, hasGuildSaleGuide} from '../client/materialUseGuide';
import {WORLD_TRAINING_STAFF} from '../client/worldSeriesContract';
import {BAG_USE_ACTION} from '../client/bag-use-validation.mjs';
import {BAG_ITEM_KIND} from '../client/production-bag-validation.mjs';
import {FIELD_MODE} from '../client/travelContract';
import {inventoryDescription} from '../client/inventoryDescription';
import {GAME_API_PATH} from '../client/gameContract';
import {groupBagSupplies, recentLootByStack} from '../client/bagStacks';
import {RawMaterialProtection} from './RawMaterialProtection';
import type {ProtectionChange} from '../client/rawBatches';
import {BagItemIcon} from './BagItemIcon';
import {brokenEquipmentHint, preferredEquipmentSlot, type BagEquipmentSelection, formatEquipmentDifference, compareEquipment, formatEquipmentItemName} from '../client/equipment';
import {isHealthFull} from '../client/health-state.mjs';
import {PlayerCitizenships} from './PlayerCitizenships';
import {TravelerPermitList} from './TravelerPermitList';
import { EquipmentHistory } from './EquipmentHistory';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { State } from '../client/types';
import type { Client } from '../client/api';
import { assertBagPageContinuity, parseBagInventory, type BagInventoryPage } from '../client/bag';
import { noticeText, type Notice } from '../client/notice';
import { useTranslation } from '../i18n';
const BAG_ITEM_CATEGORY = {
  consumables: 'consumables', materials: 'materials', equipment: 'equipment', permits: 'permits',
} as const;
type BagCategory = keyof typeof BAG_ITEM_CATEGORY;
const BAG_TABS = [
  {id: BAG_ITEM_CATEGORY.consumables, label:'app.bagConsumables', icon:'fallback-consumable', kind:'consumable'},
  {id: BAG_ITEM_CATEGORY.materials, label:'app.bagResources', icon:'iron-ore', kind:'material'},
  {id: BAG_ITEM_CATEGORY.equipment, label:'equipment.title', icon:'fallback-equipment', kind:'equipment'},
  {id: BAG_ITEM_CATEGORY.permits, label:'app.bagPapers', icon:'traveler-permit', kind:'permit'},
] as const;
const BAG_SEARCH_THRESHOLD = 5;

const BAG_SUPPLIES_PAGE_SIZE = 10;
const BAG_REFINING_GRADE_KEYS = {low:'app.refiningGradeLow',medium:'app.refiningGradeMedium',high:'app.refiningGradeHigh'} as const;

const BAG_INVENTORY_PATH = GAME_API_PATH.equipment + '?includeRefining=true&includeTravelerPermits=true';

export type BagMaterialView = {search: string; page: number; recentFirst?: boolean; restoreJournalFocus?: boolean};

export function BagPanel({initialMaterialView, me, gameSessionClient, actionsAreDisabled = true, submitConsumableUse, submitProtection, openQuestJournal, openEquipmentLoadout, initialBagSelection}: {
  submitProtection?: (change: ProtectionChange, onSuccess: () => void) => void;
  initialBagSelection?: BagEquipmentSelection | null;
  initialMaterialView?: BagMaterialView;
  openQuestJournal?: (view: BagMaterialView) => void;
  openEquipmentLoadout?: (selectedBagEquipment: BagEquipmentSelection) => void;
  me: State['me']; gameSessionClient: Client; actionsAreDisabled?: boolean; submitConsumableUse?: (currentItemIdentifier: string) => unknown;
}) {
  const {t: translateBagText, locale: currentLocaleCode} = useTranslation();
  const [historyInstanceIdentifier,setHistoryInstanceIdentifier] = useState<string | null>(null);
  const [currentInventoryPage,setCurrentInventoryPage] = useState<BagInventoryPage | null>(null);
  const [currentRequestNotice,setCurrentRequestNotice] = useState<Notice>('');
  const [currentRequestPending,setCurrentRequestPending] = useState(false);
  const [selectedCategory,setSelectedCategory] = useState<BagCategory | null>(initialBagSelection ? BAG_ITEM_CATEGORY.equipment : initialMaterialView ? BAG_ITEM_CATEGORY.materials : null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [search,setSearch] = useState(initialMaterialView?.search ?? '');
  const [currentSuppliesPage,setCurrentSuppliesPage] = useState(initialMaterialView?.page ?? 0);
  const [equipmentPageCursorHistory,setEquipmentPageCursorHistory] = useState<string[]>(initialBagSelection?.pageCursors ?? ['']);
  const [protectionResult, setProtectionResult] = useState<{name:string; count:number; protected:boolean} | null>(null);
  const restoredEquipmentDetails = useRef<HTMLDetailsElement>(null);
  const pendingEquipmentFocus = useRef(!!initialBagSelection);
  const pendingJournalFocus = useRef(initialMaterialView?.restoreJournalFocus === true);
  // 재료 목록이 비동기로 도착한 뒤 처음 표시되는 복귀 버튼에만 초점을 준다.
  function restoreJournalFocus(button: HTMLButtonElement | null) {
    if (!button || !pendingJournalFocus.current) return;
    pendingJournalFocus.current = false;
    button.focus();
  }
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
    setSelectedCategory(currentBagCategory);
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
      assertBagPageContinuity(currentInventoryPage, receivedInventoryPage, requestedEquipmentCursors, preserveInventoryVersion);
      setHistoryInstanceIdentifier(previous =>
        previous && receivedInventoryPage.items.some(item => item.instanceId === previous) ? previous : null);
      setCurrentInventoryPage(receivedInventoryPage);
      setEquipmentPageCursorHistory(requestedEquipmentCursors);
    } catch (currentRequestError) {
      if (matchesCurrentRequest()) {
        setHistoryInstanceIdentifier(null);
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
  const supplies = groupBagSupplies(currentBagSummary?.items ?? []);
  const consumables = supplies.filter(({item}) => item.kind === BAG_ITEM_KIND.consumable);
  const materials = supplies.filter(({item}) => item.kind !== BAG_ITEM_KIND.consumable);
  const recentLoot = recentLootByStack(me.lastResult, materials);
  // 최근 전투에서 연 재료 목록만 획득 표시를 앞에 모은다. 각 그룹의 기존 순서는 유지한다.
  if (initialMaterialView?.recentFirst && recentLoot.size) {
    materials.sort((a,b) => Number(recentLoot.has(b.item.id)) - Number(recentLoot.has(a.item.id)));
  }
  const equipment = currentInventoryPage?.items ?? [];
  const hasMoreEquipment = !!currentInventoryPage?.nextCursor || equipmentPageCursorHistory.length > 1;
  const counts = {
    consumables: consumables.length,
    materials: materials.length,
    equipment: equipment.length,
    permits: (me.citizenshipSummary?.records.length ?? 0) + (currentInventoryPage?.travelerPermitSummary?.records.length ?? 0),
  };
  // 첫 진입에만 보유한 분류를 우선하고 사용자가 선택한 빈 분류도 유지한다.
  const currentBagCategory = selectedCategory ?? BAG_TABS.find(tab => counts[tab.id] > 0)?.id ?? BAG_ITEM_CATEGORY.consumables;
  const showingSupplies = currentBagCategory === BAG_ITEM_CATEGORY.consumables || currentBagCategory === BAG_ITEM_CATEGORY.materials;
  const activeSupplies = currentBagCategory === BAG_ITEM_CATEGORY.consumables ? consumables : materials;
  const query = search.trim().toLocaleLowerCase(currentLocaleCode);
  const currentSupplyEntries = activeSupplies.filter(({item}) =>
    !query || item.nameTranslations[currentLocaleCode].toLocaleLowerCase(currentLocaleCode).includes(query)
    || inventoryDescription(item,currentLocaleCode).toLocaleLowerCase(currentLocaleCode).includes(query));
  const supplyQuantity = currentSupplyEntries.reduce((sum, entry) => sum + entry.quantity, 0);
  // 검색된 모든 페이지의 무게가 확정된 경우에만 합계를 표시한다.
  const supplyWeight = currentSupplyEntries.reduce<number | null>((sum, {item, quantity}) =>
    sum === null || item.weightG == null ? null : sum + item.weightG * quantity, 0);
  const supplyCount = translateBagText(query ? 'app.bagMatchedTotal' : 'app.bagSupplyTotal', {
    stacks: currentSupplyEntries.length,
    quantity: supplyQuantity.toLocaleString(currentLocaleCode),
  });
  const supplySummary = supplyWeight === null ? supplyCount
    : supplyCount + ' · ' + supplyWeight.toLocaleString(currentLocaleCode, {style:'unit', unit:'gram'});
  const emptyBag = !supplies.length && !equipment.length && !hasMoreEquipment
    && me.citizenshipSummary?.records.length === 0 && currentInventoryPage?.travelerPermitSummary?.records.length === 0;
  const weight = currentBagSummary?.knownWeightG ?? 0;
  const capacity = currentBagSummary?.capacityG ?? 0;
  const weightPercent = capacity > 0 ? Math.round(weight * 100 / capacity) : null;
  const currentSuppliesPageCount = Math.max(1,Math.ceil(currentSupplyEntries.length/BAG_SUPPLIES_PAGE_SIZE));
  const displayedSuppliesPageIndex = Math.min(currentSuppliesPage,currentSuppliesPageCount-1);
  return <section class="bag-panel" aria-label={translateBagText('app.bag')}>
    <header class="bag-summary">
      {currentBagSummary && <div class="bag-weight" data-over={weight > capacity}>
        <div><span>{translateBagText('app.bagWeight',{weight:weight.toLocaleString(currentLocaleCode),capacity:capacity.toLocaleString(currentLocaleCode)})}</span>
          {weightPercent !== null && <strong>{weightPercent}%</strong>}
        </div>
        {capacity > 0 && <progress aria-label={translateBagText('app.bagLoad')} value={Math.min(weight,capacity)} max={capacity}/>}
      </div>}
      <button class="secondary compact" disabled={currentRequestPending} onClick={() => void loadBagInventory()}>{translateBagText('equipment.refresh')}</button>
    </header>
    {currentRequestPending && <p role="status">{translateBagText('app.bagLoading')}</p>}
    {protectionResult && <p role="status">{translateBagText(
      protectionResult.protected ? 'app.rawLocked' : 'app.rawUnlocked',
      {name: protectionResult.name, count: protectionResult.count})}</p>}
    {currentRequestNotice && <p role="alert">{noticeText(currentRequestNotice,currentLocaleCode,translateBagText)}</p>}
    {currentBagSummary && currentInventoryPage && <>
      {currentBagSummary.unknownWeightQuantity > 0 && <p>{translateBagText('app.bagUnknownWeight',{count:currentBagSummary.unknownWeightQuantity})}</p>}
      <div class="bag-tabs" role="group" aria-label={translateBagText('app.bagCategory')}>
        {BAG_TABS.map(tab => <button class="secondary" key={tab.id} aria-pressed={currentBagCategory===tab.id}
          onClick={() => {
            if (tab.id === currentBagCategory) return;
            setHistoryInstanceIdentifier(null);
            setSelectedCategory(tab.id);
            setSearch('');
            setCurrentSuppliesPage(0);
          }}>
          <BagItemIcon itemId={tab.icon} kind={tab.kind}/>
          <span>{translateBagText(tab.label)}</span>
          <small>{tab.id === BAG_ITEM_CATEGORY.equipment && hasMoreEquipment
            ? translateBagText('app.bagPageCount',{count:counts.equipment}) : counts[tab.id]}</small>
        </button>)}
      </div>
      {showingSupplies && (activeSupplies.length >= BAG_SEARCH_THRESHOLD || search) &&
        <div class="bag-search-row">
        <input ref={searchInput} type="search" class="bag-search" value={search} placeholder={translateBagText('app.bagSearch')}
          aria-label={translateBagText('app.bagSearch')} onInput={event => {
            setSelectedCategory(currentBagCategory);
            setSearch(event.currentTarget.value);
            setCurrentSuppliesPage(0);
          }}/>
        {search && <button type="button" class="secondary" aria-label={translateBagText('app.bagClearSearch')}
          onClick={() => {
            setSearch('');
            setCurrentSuppliesPage(0);
            searchInput.current?.focus();
          }}>×</button>}
        </div>}
      {emptyBag ? <p class="bag-empty">{translateBagText('app.emptyBag')}</p>
        : currentBagCategory !== BAG_ITEM_CATEGORY.permits && !counts[currentBagCategory] &&
          <p class="bag-empty">{translateBagText('app.bagCategoryEmpty')}</p>}
      {showingSupplies && !!query && !!activeSupplies.length && !currentSupplyEntries.length &&
        <p class="bag-empty" role="status">{translateBagText('app.bagNoMatch')}</p>}
      {showingSupplies && !!currentSupplyEntries.length && <>
      <div class="bag-supply-summary">
        <p class="bag-supply-total" role="status">{supplySummary}</p>
        {currentBagCategory === BAG_ITEM_CATEGORY.materials && openQuestJournal &&
          <button ref={restoreJournalFocus} class="secondary compact" aria-haspopup="dialog"
            onClick={() => openQuestJournal({...initialMaterialView, search, page: displayedSuppliesPageIndex, restoreJournalFocus:true})}>{translateBagText('journal.title')}</button>}
      </div>
      {currentSuppliesPageCount>1&&<nav class="record-page-navigation" aria-label={translateBagText('app.bagSuppliesPagination')}>
        <button class="secondary" disabled={currentRequestPending||displayedSuppliesPageIndex===0} onClick={()=>setCurrentSuppliesPage(displayedSuppliesPageIndex-1)}>{translateBagText('app.bagPreviousPage')}</button>
        <span role="status">{translateBagText('app.bagPageNumber',{page:displayedSuppliesPageIndex+1,total:currentSuppliesPageCount})}</span>
        <button class="secondary" disabled={currentRequestPending||displayedSuppliesPageIndex+1>=currentSuppliesPageCount} onClick={()=>setCurrentSuppliesPage(displayedSuppliesPageIndex+1)}>{translateBagText('app.bagNextPage')}</button>
      </nav>}
      <ul class="bag-items bag-supplies">
        {currentSupplyEntries.slice(displayedSuppliesPageIndex*BAG_SUPPLIES_PAGE_SIZE,(displayedSuppliesPageIndex+1)*BAG_SUPPLIES_PAGE_SIZE).map(({item:currentMaterialEntry,quantity,usableItemId}) => {
          const currentDefinitionId = currentMaterialEntry.definitionId ?? currentMaterialEntry.id;
          const incenseInTown = currentDefinitionId === WORLD_WORKSHOP_ITEMS.monsterIncenseItem
            && gameSessionClient.state?.map?.safeTown === true;
          const healingAtFullHealth = currentMaterialEntry.useAction?.type === BAG_USE_ACTION.restoreHp && isHealthFull(me);
          const currentUsageMessage = materialUseMessage(currentDefinitionId,me.openWorldOnly);
          return <li key={currentMaterialEntry.id}>
          <div><BagItemIcon itemId={currentDefinitionId} kind={currentMaterialEntry.kind}/><strong>{currentMaterialEntry.nameTranslations[currentLocaleCode]}{currentMaterialEntry.itemLevel !== undefined ? ` · Lv.${currentMaterialEntry.itemLevel}` : ''}</strong><span>×{quantity}</span></div>
          {recentLoot.has(currentMaterialEntry.id) && <small>
            {translateBagText('battle.lastBattleReceived', {count:recentLoot.get(currentMaterialEntry.id)!})}
          </small>}
          {currentMaterialEntry.kind === BAG_ITEM_KIND.collection && <small>{translateBagText('app.bagCollection')}</small>}
          {currentMaterialEntry.kind === BAG_ITEM_KIND.refined && currentMaterialEntry.grade && <small>{translateBagText('app.bagRefinedMaterial')} · {translateBagText(BAG_REFINING_GRADE_KEYS[currentMaterialEntry.grade])}</small>}
          <p>{inventoryDescription(currentMaterialEntry, currentLocaleCode)}</p>
          {currentUsageMessage && <details>
            <summary>{translateBagText(hasGuildSaleGuide(currentDefinitionId) ? 'workshop.compareUses' : 'workshop.materialUse')}</summary>
            <p>{translateBagText(currentUsageMessage)}</p>
            {hasGuildSaleGuide(currentDefinitionId) && <p>{translateBagText('workshop.saleAtGuild')}</p>}
          </details>}
          {currentMaterialEntry.weightG !== null && <p>{quantity > 1
            ? translateBagText('app.stackWeight', {
                weight:currentMaterialEntry.weightG.toLocaleString(currentLocaleCode),
                total:(currentMaterialEntry.weightG * quantity).toLocaleString(currentLocaleCode),
              })
            : translateBagText('app.itemWeight',{weight:currentMaterialEntry.weightG.toLocaleString(currentLocaleCode)})}</p>}
          {me.openWorldOnly && currentMaterialEntry.rawBatches && submitProtection && <>
            {(me.mode !== FIELD_MODE || me.battleId) && <small>{translateBagText('app.rawField')}</small>}
            {currentInventoryPage.playerVersion !== me.version && <small>{translateBagText('app.bagChanged')}</small>}
            <RawMaterialProtection batches={currentMaterialEntry.rawBatches} materialId={currentMaterialEntry.id}
              name={currentMaterialEntry.nameTranslations[currentLocaleCode]}
              disabled={actionsAreDisabled || currentRequestPending || me.mode !== FIELD_MODE || !!me.battleId
                || currentInventoryPage.playerVersion !== me.version}
              submit={change => {
                if (matchesBagSession() && gameSessionClient.state?.me.version === currentInventoryPage.playerVersion) {
                  setSelectedCategory(currentBagCategory);
                  setProtectionResult(null);
                  submitProtection(change, () => {
                    if (matchesBagSession()) setProtectionResult({name: currentMaterialEntry.nameTranslations[currentLocaleCode],
                      count: change.quantity, protected: change.protected});
                  });
                }
              }}/>
          </>}
          {currentMaterialEntry.useAction && submitConsumableUse && incenseInTown && <small>{translateBagText('app.incenseNeedsOutdoors')}</small>}
          {healingAtFullHealth && submitConsumableUse && <small>{translateBagText('app.healingAlreadyFull')}</small>}
          {currentMaterialEntry.useAction && submitConsumableUse && <button class="secondary compact"
            disabled={actionsAreDisabled || currentRequestPending || me.mode !== FIELD_MODE || !!me.battleId || (me.fp ?? 0) < 0
              || (currentMaterialEntry.useAction.type === BAG_USE_ACTION.restoreHp && (me.hp === undefined || me.maxHp === undefined || isHealthFull(me)))
              || incenseInTown || !usableItemId}
            onClick={() => {
              if (currentDefinitionId === WORLD_WORKSHOP_ITEMS.monsterIncenseItem && gameSessionClient.state?.map?.safeTown) return;
              if (usableItemId) useBagConsumable(usableItemId);
            }}>
            {currentMaterialEntry.useAction.type === BAG_USE_ACTION.restoreHp
              ? translateBagText('app.useHealingItem',{amount:currentMaterialEntry.useAction.restorationHp,count:currentMaterialEntry.useAction.consumedOnSuccess})
              : translateBagText('app.useMarkerItem',{seconds:currentMaterialEntry.useAction.validSeconds,count:currentMaterialEntry.useAction.consumedOnSuccess})}
          </button>}
        </li>;})}
      </ul></>}
      {currentBagCategory===BAG_ITEM_CATEGORY.equipment && (equipmentPageCursorHistory.length>1||currentInventoryPage.nextCursor) && <nav class="record-page-navigation" aria-label={translateBagText('app.bagEquipmentPagination')}>
        <button class="secondary" disabled={currentRequestPending||equipmentPageCursorHistory.length===1} onClick={()=>void loadBagInventory(equipmentPageCursorHistory.slice(0,-1),true)}>{translateBagText('app.bagPreviousPage')}</button>
        <span role="status">{translateBagText('app.bagEquipmentPage',{page:equipmentPageCursorHistory.length})}</span>
        <button class="secondary" disabled={currentRequestPending||!currentInventoryPage.nextCursor} onClick={()=>void loadBagInventory([...equipmentPageCursorHistory,currentInventoryPage.nextCursor!],true)}>{translateBagText('app.bagNextPage')}</button>
      </nav>}
      {currentBagCategory===BAG_ITEM_CATEGORY.equipment && !!currentInventoryPage.items.length && <><ul class="bag-items bag-gear">
        {currentInventoryPage.items.map(currentEquipmentEntry => {
          const repairHint = brokenEquipmentHint(currentEquipmentEntry);
          const currentLoadoutSlot = preferredEquipmentSlot(currentEquipmentEntry, currentInventoryPage.slots);
          return <li key={currentEquipmentEntry.instanceId}>
          <div><BagItemIcon itemId={currentEquipmentEntry.definitionId} kind="equipment"/><strong>{formatEquipmentItemName(currentEquipmentEntry,currentLocaleCode)}</strong><span>{translateBagText(currentEquipmentEntry.reserved ? 'equipment.reserved' : currentEquipmentEntry.equippedSlot ? 'equipment.equipped' : 'equipment.emptySlot')}</span></div>
          <p>{translateBagText('equipment.durability')} {currentEquipmentEntry.currentDurability}/{currentEquipmentEntry.maxDurability} · {currentEquipmentEntry.weightG} g</p>
          {worldWorkshopItemIds.has(currentEquipmentEntry.definitionId) &&
            <p>{inventoryDescription(currentEquipmentEntry, currentLocaleCode)}</p>}
          <progress class="bag-condition" aria-label={translateBagText('equipment.durability')}
            value={currentEquipmentEntry.currentDurability} max={currentEquipmentEntry.maxDurability || 1}/>
          {currentEquipmentEntry.currentDurability === 0 && <small class="bag-broken">{translateBagText('equipment.broken')}</small>}
          {repairHint && <p>{translateBagText(repairHint)}</p>}
          <details ref={currentEquipmentEntry.instanceId === initialBagSelection?.instanceId ? restoredEquipmentDetails : undefined}><summary>{translateBagText(currentEquipmentEntry.currentDurability === 0 ? 'equipment.baseStats' : 'equipment.compareDetails')}</summary>
            {currentEquipmentEntry.definitionId === WORLD_TRAINING_STAFF &&
              <p>{inventoryDescription(currentEquipmentEntry, currentLocaleCode)}</p>}
            {currentEquipmentEntry.currentDurability === 0
              ? <p>{translateBagText('equipment.brokenStats', {
                attack:formatEquipmentDifference(currentEquipmentEntry.statBonus.attackFlat),
                defense:formatEquipmentDifference(currentEquipmentEntry.statBonus.defenseFlat),
              })}</p>
              : <p>{translateBagText('equipment.comparison', compareEquipment(currentEquipmentEntry, currentLoadoutSlot && currentInventoryPage.slots[currentLoadoutSlot]))}</p>}
            {currentEquipmentEntry.weaponSkill && <p>{translateBagText('equipment.weaponSkillLevel', {
              name:currentEquipmentEntry.weaponSkill.nameTranslations[currentLocaleCode],
              level:me.skills[currentEquipmentEntry.weaponSkill.id] ?? 0,
            })}</p>}
          </details>
          <div class="bag-actions">
            {openEquipmentLoadout && currentLoadoutSlot && <button onClick={() => openEquipmentLoadout({
              slot:currentLoadoutSlot, instanceId:currentEquipmentEntry.instanceId, pageCursors:equipmentPageCursorHistory,
            })}>{translateBagText('equipment.manageLoadout')}</button>}
            <button class="secondary" onClick={() => setHistoryInstanceIdentifier(currentEquipmentEntry.instanceId)}>{translateBagText('equipment.history')}</button>
          </div>
        </li>;
        })}
      </ul></>}
      {currentBagCategory===BAG_ITEM_CATEGORY.permits && !emptyBag && <>
        <PlayerCitizenships currentCitizenshipSummary={me.citizenshipSummary} initiallyShowDetails/>
        <TravelerPermitList currentPermitSummary={currentInventoryPage.travelerPermitSummary} currentNickname={me.name ?? me.id}/>
      </>}

    </>}
    {historyInstanceIdentifier && <EquipmentHistory key={historyInstanceIdentifier} gameSessionClient={gameSessionClient} equipmentInstanceIdentifier={historyInstanceIdentifier} closeEquipmentHistory={() => setHistoryInstanceIdentifier(null)} />}
  </section>;
}
