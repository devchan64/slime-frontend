import {BagItemIcon} from './BagItemIcon';
import {inventoryDescription} from '../client/inventoryDescription';
import {equipmentInventoryPath, EQUIPMENT_LOADOUT_PATH} from '../client/equipment-paths.mjs';
import type {Position} from '../client/types';
import {localWorkshopEntrance} from './cityFacilityServices';
import {isRepairCandidate, validateEquipmentLoadoutReceipt} from '../client/equipment-validation.mjs';
import { EquipmentHistory } from './EquipmentHistory';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Client } from '../client/api';
import {isCommandOutcomeUncertain} from '../client/response';
import { LocalizedError, noticeText, type Notice } from '../client/notice';
import {
  brokenEquipmentHint, equipmentMaximum, type EquipmentActionPointSummary, type AttackWeightLimit,
  canAcceptEquipmentPage, EQUIPMENT_INVENTORY_CHANGED, refreshEquipmentSnapshot, compareEquipment,
  formatEquipmentItemName, LOADOUT_SLOT_NAMES, ACCESSORY_SLOTS, fitsEquipmentSlot, parseEquipmentInventory, type EquipmentInventoryPage,
  type EquipmentInstanceEntry, type EquipmentSlotName, type EquipmentLoadoutCommand, type BagEquipmentSelection,
} from '../client/equipment';
import { useTranslation } from '../i18n';
import './equipment.css';

const EQUIPMENT_SAVED_NOTICE = 'equipment.saved';
const [WEAPON_SLOT, ARMOR_SLOT] = LOADOUT_SLOT_NAMES;

function EmptySlotIcon({slot}: {slot: EquipmentSlotName}) {
  const outline = slot === WEAPON_SLOT
    ? 'M8 13 18 3h3v3L11 16M5 11l8 8M9 15l-6 6M3 18l3 3'
    : slot === ARMOR_SLOT
    ? 'M8 3 3 5l2 6 2-1v11h10V10l2 1 2-6-5-2c0 5-8 5-8 0ZM7 16h10'
    : 'M9 3h6l2 3-5 5-5-5zM7 8a7 7 0 1 0 10 0';
  return <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d={outline}/></svg>;
}

function EquipmentDetails({item}: {item: EquipmentInstanceEntry}) {
  const {t, locale} = useTranslation();
  const broken = item.currentDurability === 0;
  const repairHint = brokenEquipmentHint(item);
  return <>
    <div class="gear-heading">
      <BagItemIcon itemId={item.definitionId} kind="equipment"/>
      <div><h4>{formatEquipmentItemName(item, locale)}</h4><p>{inventoryDescription(item, locale)}</p></div>
    </div>
    {broken && <p class="gear-hint">{t('equipment.inactiveBaseStats')}</p>}
    <dl class="gear-stats">
      <div><dt>{t('equipment.attack')}</dt><dd>+{item.statBonus.attackFlat}</dd></div>
      <div><dt>{t('equipment.defense')}</dt><dd>+{item.statBonus.defenseFlat}</dd></div>
      <div><dt>{t('equipment.itemWeight')}</dt><dd>{item.weightG} g</dd></div>
    </dl>
    <div class="gear-durability" data-broken={broken}>
      <span>{t(broken ? 'equipment.broken' : 'equipment.durability')}</span>
      <progress aria-label={t('equipment.durability')} value={item.currentDurability} max={item.maxDurability || 1}/>
      <span>{item.currentDurability}/{item.maxDurability}</span>
    </div>
    {repairHint && <p class="gear-hint">{t(repairHint)}</p>}
  </>;
}

function AttackBudget({summary}: {summary: EquipmentActionPointSummary}) {
  const {t} = useTranslation();
  const budget = summary.worldAttackBudget;
  if (!budget) return null;
  function requirement(limit: AttackWeightLimit) {
    if (limit.missingBaseHundredths) return t('equipment.baseShort', {amount: limit.missingBaseHundredths / 100});
    if (limit.reduceWeightG) return t('equipment.reduceWeight', {grams:limit.reduceWeightG});
    return t('equipment.apEnough');
  }
  return <div class="gear-hint">
    <div>{t('battle.basicAttack')} · {budget.basic.cost} AP · {requirement(budget.basic)}</div>
    <div>{t('battle.preserveStrike')} · {budget.preserve.cost} AP · {requirement(budget.preserve)}</div>
  </div>;
}

export function EquipmentPanel({takeGrowthSnapshot, previewWorkshop, gameSessionClient, actionsAreDisabled, playerStateVersion, initialBagSelection, returnToBagSelection}: {
  takeGrowthSnapshot?: () => Promise<unknown> | undefined;
  previewWorkshop?: (entrance: Position) => void;
  gameSessionClient: Client; actionsAreDisabled: boolean; playerStateVersion: number; initialBagSelection?: BagEquipmentSelection; returnToBagSelection?: () => void;
}) {
  const {t: translateEquipmentText, locale: currentLocaleCode} = useTranslation();
  const [historyInstanceIdentifier,setHistoryInstanceIdentifier] = useState<string | null>(null);
  const [receivedEquipmentPage, setCurrentInventoryPage] = useState<EquipmentInventoryPage | null>(null);
  const currentInventoryPage = receivedEquipmentPage && receivedEquipmentPage.playerVersion < playerStateVersion ? null : receivedEquipmentPage;
  const requestedPlayerVersion = useRef<number | null>(null);
  const [equipmentPageCursorHistory,setEquipmentPageCursorHistory]=useState<string[]>(initialBagSelection?.pageCursors ?? ['']);
  const [selectedEquipmentSlot, setSelectedEquipmentSlot] = useState<EquipmentSlotName>(initialBagSelection?.slot ?? WEAPON_SLOT);
  const [currentEquipmentNotice, setCurrentEquipmentNotice] = useState<Notice>('');
  const [equipmentRequestPending, setEquipmentRequestPending] = useState(false);
  const [unresolvedEquipmentCommand, setUnresolvedEquipmentCommand] = useState<EquipmentLoadoutCommand | null>(null);
  const pendingSnapshotVersion = useRef<number | null>(null);
  const equipmentPanelActive = useRef(false);
  const equipmentRequestActive = useRef(false);
  const initialSessionIdentity = useRef({owner:gameSessionClient.tokens?.user_id, generation:gameSessionClient.state?.generation, epoch:gameSessionClient.state?.epoch, playerId:gameSessionClient.state?.me.id});
  function equipmentSessionMatches() {
    return equipmentPanelActive.current && initialSessionIdentity.current.owner === gameSessionClient.tokens?.user_id
      && initialSessionIdentity.current.generation === gameSessionClient.state?.generation
      && initialSessionIdentity.current.epoch === gameSessionClient.state?.epoch
      && initialSessionIdentity.current.playerId === gameSessionClient.state?.me.id;
  }
  async function refreshEquipmentInventory(requestedEquipmentCursors: string[] = [''], preserveInventoryVersion = false) {
    const afterInstanceIdentifier=requestedEquipmentCursors[requestedEquipmentCursors.length-1];
    if (!equipmentSessionMatches()) return;
    if (pendingSnapshotVersion.current !== null) {
      const snapshotWasApplied = await refreshEquipmentSnapshot(gameSessionClient, pendingSnapshotVersion.current, equipmentSessionMatches);
      if (!snapshotWasApplied || !equipmentSessionMatches()) return;
      pendingSnapshotVersion.current = null;
    }
    const growthPage = takeGrowthSnapshot && !afterInstanceIdentifier && !preserveInventoryVersion
      ? await takeGrowthSnapshot() : undefined;
    if (!equipmentSessionMatches()) return;
    const receivedInventoryPage = parseEquipmentInventory(growthPage ?? await gameSessionClient.request(equipmentInventoryPath(afterInstanceIdentifier)));
    if (!equipmentSessionMatches()) return;
    try {
      if (receivedInventoryPage.playerVersion < (gameSessionClient.state?.me.version ?? playerStateVersion)
          || !canAcceptEquipmentPage(currentInventoryPage, receivedInventoryPage, requestedEquipmentCursors, preserveInventoryVersion)) {
        throw new LocalizedError(EQUIPMENT_INVENTORY_CHANGED);
      }
      setCurrentInventoryPage(receivedInventoryPage);
      setEquipmentPageCursorHistory(requestedEquipmentCursors);
    } catch (currentInventoryError) {
      setCurrentInventoryPage(null);
      throw currentInventoryError;
    }
  }
  async function loadEquipmentInventory(requestedEquipmentCursors: string[] = [''], preserveInventoryVersion = false) {
    if (equipmentRequestActive.current || !equipmentSessionMatches()) return;
    equipmentRequestActive.current = true; setEquipmentRequestPending(true); setCurrentEquipmentNotice('');
    try { await refreshEquipmentInventory(requestedEquipmentCursors,preserveInventoryVersion); }
    catch (currentRequestError) { if (equipmentSessionMatches()) setCurrentEquipmentNotice(currentRequestError as Error); }
    finally {equipmentRequestActive.current = false; if (equipmentSessionMatches()) setEquipmentRequestPending(false);}
  }
  useEffect(() => {equipmentPanelActive.current = true; return () => {equipmentPanelActive.current = false;};}, []);
  useEffect(() => {
    // 조회 중 성장한 경우 입력 잠금이 풀린 뒤 최신 버전을 한 번만 요청한다.
    if (equipmentRequestPending || equipmentRequestActive.current || requestedPlayerVersion.current === playerStateVersion) return;
    requestedPlayerVersion.current = playerStateVersion;
    if (!currentInventoryPage) void loadEquipmentInventory(receivedEquipmentPage ? undefined : initialBagSelection?.pageCursors);
  }, [playerStateVersion, equipmentRequestPending]);
  async function submitEquipmentCommand(currentLoadoutCommand: EquipmentLoadoutCommand) {
    const originalPlayerState = gameSessionClient.state;
    if (!originalPlayerState || equipmentRequestActive.current || actionsAreDisabled || !equipmentSessionMatches()) return;
    equipmentRequestActive.current = true;
    setEquipmentRequestPending(true);
    setCurrentEquipmentNotice('');
    try {
      let confirmedPlayerVersion: number;
      try {
        const currentCommandResult = await gameSessionClient.request(EQUIPMENT_LOADOUT_PATH, currentLoadoutCommand);
        if (!equipmentSessionMatches()) return;
        confirmedPlayerVersion = validateEquipmentLoadoutReceipt(currentCommandResult, currentLoadoutCommand, originalPlayerState);
      } catch (currentCommandError) {
        if (!equipmentSessionMatches()) return;
        const outcomeIsUncertain = isCommandOutcomeUncertain(currentCommandError);
        setUnresolvedEquipmentCommand(outcomeIsUncertain ? currentLoadoutCommand : null);
        if (!outcomeIsUncertain) await refreshEquipmentInventory();
        throw currentCommandError;
      }

      // 이 시점부터 새로고침은 상태와 목록만 읽는다. 이전 목록에서 새 명령을 만들지 않는다.
      setUnresolvedEquipmentCommand(null);
      setCurrentInventoryPage(null);
      pendingSnapshotVersion.current = confirmedPlayerVersion;
      await refreshEquipmentInventory();
      if (equipmentSessionMatches()) setCurrentEquipmentNotice({key: EQUIPMENT_SAVED_NOTICE});
    } catch (currentRequestError) {
      if (equipmentSessionMatches()) setCurrentEquipmentNotice(currentRequestError as Error);
    } finally {
      equipmentRequestActive.current = false;
      if (equipmentSessionMatches()) setEquipmentRequestPending(false);
    }
  }
  function selectEquipmentInstance(currentInstanceEntry: EquipmentInstanceEntry | null) {
    if (!currentInventoryPage || unresolvedEquipmentCommand) return;
    void submitEquipmentCommand({requestId:crypto.randomUUID(), expectedVersion:currentInventoryPage.playerVersion,
      slot:selectedEquipmentSlot, instanceId:currentInstanceEntry?.instanceId ?? null, expectedInstanceVersion:currentInstanceEntry?.stateVersion ?? null});
  }
  const equipmentActionsLocked = actionsAreDisabled || equipmentRequestPending || !!unresolvedEquipmentCommand;
  const isAccessorySlot = selectedEquipmentSlot !== WEAPON_SLOT && selectedEquipmentSlot !== ARMOR_SLOT;
  const selectedSlotEquipment = currentInventoryPage?.slots[selectedEquipmentSlot];
  const actionPoints = currentInventoryPage?.actionPoints;
  const unequipPreview = currentInventoryPage?.unequipActionPoints?.[selectedEquipmentSlot];
  const matchingEquipmentItems = currentInventoryPage?.items.filter(item =>
    !item.equippedSlot && fitsEquipmentSlot(item.slot, selectedEquipmentSlot)) ?? [];
  const workshop = previewWorkshop && matchingEquipmentItems.some(isRepairCandidate)
    ? localWorkshopEntrance(gameSessionClient.state?.map) : undefined;
  function slotLabel(slot: EquipmentSlotName) {
    if (slot === WEAPON_SLOT) return translateEquipmentText('equipment.mainHand');
    if (slot === ARMOR_SLOT) return translateEquipmentText('equipment.body');
    return translateEquipmentText('equipment.accessory', {number: ACCESSORY_SLOTS.indexOf(slot) + 1});
  }
  if (initialBagSelection) matchingEquipmentItems.sort((firstEquipmentEntry, secondEquipmentEntry) =>
    Number(secondEquipmentEntry.instanceId === initialBagSelection.instanceId) - Number(firstEquipmentEntry.instanceId === initialBagSelection.instanceId));
  return <section class="equipment-panel" aria-label={translateEquipmentText('equipment.title')}>
    {returnToBagSelection && <button class="secondary" disabled={equipmentRequestPending || !!unresolvedEquipmentCommand} onClick={returnToBagSelection}>{translateEquipmentText('equipment.returnToBag')}</button>}
    <header><h3>{translateEquipmentText('equipment.title')}</h3><button class="secondary" disabled={equipmentActionsLocked} onClick={() => void loadEquipmentInventory()}>{translateEquipmentText('equipment.refresh')}</button></header>
    {currentEquipmentNotice && <p role={currentEquipmentNotice instanceof Error ? 'alert' : 'status'}>{noticeText(currentEquipmentNotice,currentLocaleCode,translateEquipmentText)}</p>}
    {unresolvedEquipmentCommand && <div role="status"><p>{translateEquipmentText('equipment.uncertain')}</p><button disabled={actionsAreDisabled || equipmentRequestPending} onClick={() => void submitEquipmentCommand(unresolvedEquipmentCommand)}>{translateEquipmentText('equipment.retry')}</button></div>}
    {equipmentRequestPending && <p role="status">{translateEquipmentText('equipment.loading')}</p>}
    {currentInventoryPage && <>
      {actionPoints ? <div class="gear-overview">
        <div><span>{translateEquipmentText('equipment.wornWeight')}</span><strong>{actionPoints.totalWeightG} g</strong></div>
        <div><span>{translateEquipmentText('equipment.maxAp')}</span><strong>{equipmentMaximum(actionPoints)}</strong></div>
        <details><summary>{translateEquipmentText('equipment.apDetails')}</summary>
          <p>{translateEquipmentText('equipment.weight', {weight:currentInventoryPage.knownEquipmentWeightG})}</p>
          <p>{translateEquipmentText('equipment.actionPoints',{base:actionPoints.worldAttackBudget ? actionPoints.worldAttackBudget.baseHundredths / 100 : actionPoints.baseMaxAp,weight:actionPoints.totalWeightG,
            penalty:actionPoints.penaltyAp,maximum:equipmentMaximum(actionPoints)})}</p>
        </details>
      </div> : <p>{translateEquipmentText('equipment.weight', {weight:currentInventoryPage.knownEquipmentWeightG})}</p>}
      {actionPoints && <AttackBudget summary={actionPoints}/>}
      {actionPoints && equipmentMaximum(actionPoints)===0 && <p role="alert">{translateEquipmentText('equipment.zeroActionPoints')}</p>}
      <div class="equipment-slots" role="group" aria-label={translateEquipmentText('equipment.slots')}>
        {LOADOUT_SLOT_NAMES.map(slot => {
          const item = currentInventoryPage.slots[slot];
          return <button key={slot} class="secondary" aria-pressed={selectedEquipmentSlot === slot}
            onClick={() => {
              if (slot === selectedEquipmentSlot) return;
              setHistoryInstanceIdentifier(null);
              setSelectedEquipmentSlot(slot);
            }}>
            <strong>{slotLabel(slot)}</strong>
            {actionPoints?.worldAttackBudget && item && currentInventoryPage.unequipActionPoints?.[slot] &&
              <span>{translateEquipmentText('equipment.unequipAp', {maximum:equipmentMaximum(currentInventoryPage.unequipActionPoints[slot])})}</span>}
            {item ? <BagItemIcon itemId={item.definitionId} kind="equipment"/> : <EmptySlotIcon slot={slot}/>}
            <span>{item ? formatEquipmentItemName(item,currentLocaleCode) : translateEquipmentText('equipment.emptySlot')}</span>
          </button>;
        })}
      </div>
      {isAccessorySlot &&
        <p class="gear-hint">{translateEquipmentText('equipment.accessoryHelp')}</p>}
      {selectedSlotEquipment && <section class="equipment-current">
        <div class="gear-kicker">{slotLabel(selectedEquipmentSlot)} · {translateEquipmentText('equipment.equipped')}</div>
        <EquipmentDetails item={selectedSlotEquipment}/>
        {unequipPreview && <p class="gear-preview">{translateEquipmentText('equipment.unequipAp',{maximum:equipmentMaximum(unequipPreview)})}</p>}
        {unequipPreview && <AttackBudget summary={unequipPreview}/>}
        <div class="equipment-item-actions">
          <button class="secondary" onClick={() => setHistoryInstanceIdentifier(selectedSlotEquipment.instanceId)}>{translateEquipmentText('equipment.history')}</button>
          <button class="secondary" disabled={equipmentActionsLocked} onClick={() => selectEquipmentInstance(null)}>{translateEquipmentText('equipment.unequip')}</button>
        </div>
      </section>}
      <h4 class="gear-list-title">{slotLabel(selectedEquipmentSlot)} · {translateEquipmentText('equipment.availableItems',{count:matchingEquipmentItems.length})}</h4>
      {(equipmentPageCursorHistory.length>1||currentInventoryPage.nextCursor)&&<nav class="record-page-navigation" aria-label={translateEquipmentText('equipment.inventoryPagination')}>
        <button class="secondary" disabled={equipmentActionsLocked||equipmentPageCursorHistory.length===1} onClick={()=>void loadEquipmentInventory(equipmentPageCursorHistory.slice(0,-1),true)}>{translateEquipmentText('equipment.previousPage')}</button>
        <span role="status">{translateEquipmentText('equipment.historyPage',{page:equipmentPageCursorHistory.length})}</span>
        <button class="secondary" disabled={equipmentActionsLocked||!currentInventoryPage.nextCursor} onClick={()=>void loadEquipmentInventory([...equipmentPageCursorHistory,currentInventoryPage.nextCursor!],true)}>{translateEquipmentText('equipment.nextPage')}</button>
      </nav>}
      {(equipmentPageCursorHistory.length > 1 || currentInventoryPage.nextCursor) && <p class="gear-hint">{translateEquipmentText('equipment.inventoryPageHelp')}</p>}
      {workshop && previewWorkshop && <button type="button" class="secondary compact"
        disabled={equipmentActionsLocked} onClick={() => previewWorkshop(workshop)}>
        {translateEquipmentText('city.showFacilityEntrance',{name:translateEquipmentText('city.workshop')})}
      </button>}
      <ul class="equipment-inventory">{matchingEquipmentItems.map(item => {
        const preview = isAccessorySlot
          ? currentInventoryPage.accessoryActionPoints?.[item.instanceId]?.[selectedEquipmentSlot]
          : currentInventoryPage.equipActionPoints?.[item.instanceId];
        const broken = item.currentDurability === 0;
        return <li key={item.instanceId}>
          <EquipmentDetails item={item}/>
          {!broken && !item.reserved && <div class="gear-comparison">
            <p>{translateEquipmentText('equipment.comparison', compareEquipment(item, selectedSlotEquipment))}</p>
            {preview && <p class="gear-preview" data-zero={equipmentMaximum(preview) === 0}>
              {translateEquipmentText('equipment.equipAp',{maximum:equipmentMaximum(preview)})}
            </p>}
            {preview && <AttackBudget summary={preview}/>}
          </div>}
          <div class="equipment-item-actions">
            <button class="secondary" onClick={() => setHistoryInstanceIdentifier(item.instanceId)}>{translateEquipmentText('equipment.history')}</button>
            <button disabled={equipmentActionsLocked || item.reserved || broken}
              onClick={() => selectEquipmentInstance(item)}>{translateEquipmentText(item.reserved ? 'equipment.reserved' : broken ? 'equipment.broken' : 'equipment.equip')}</button>
          </div>
        </li>;
      })}</ul>
      {!matchingEquipmentItems.length && <p class="gear-empty">{translateEquipmentText('equipment.emptyChoices')}</p>}
    </>}
    {historyInstanceIdentifier && <EquipmentHistory key={historyInstanceIdentifier} gameSessionClient={gameSessionClient} equipmentInstanceIdentifier={historyInstanceIdentifier} closeEquipmentHistory={() => setHistoryInstanceIdentifier(null)} />}
  </section>;
}
