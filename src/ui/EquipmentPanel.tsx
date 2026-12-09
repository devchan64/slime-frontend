import { EquipmentHistory } from './EquipmentHistory';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Client } from '../client/api';
import { ApiError } from '../client/response';
import { LocalizedError, noticeText, type Notice } from '../client/notice';
import { formatEquipmentDifference, formatEquipmentItemName, EQUIPMENT_SLOT_NAMES, parseEquipmentInventory, type EquipmentInventoryPage, type EquipmentInstanceEntry, type EquipmentSlotName, type EquipmentLoadoutCommand, type BagEquipmentSelection } from '../client/equipment';
import { useTranslation } from '../i18n';
import './equipment.css';

const EQUIPMENT_SLOT_LABEL_KEYS = {main_hand:'mainHand', off_hand:'offHand', body:'body', back:'back', feet:'feet', tool:'tool'} as const;


export function EquipmentPanel({gameSessionClient, actionsAreDisabled, characterStateVersion, initialBagSelection, returnToBagSelection}: {
  gameSessionClient: Client; actionsAreDisabled: boolean; characterStateVersion: number; initialBagSelection?: BagEquipmentSelection; returnToBagSelection?: () => void;
}) {
  const {t: translateEquipmentText, locale: currentLocaleCode} = useTranslation();
  const [historyInstanceIdentifier,setHistoryInstanceIdentifier] = useState<string | null>(null);
  const [currentInventoryPage, setCurrentInventoryPage] = useState<EquipmentInventoryPage | null>(null);
  const [equipmentPageCursorHistory,setEquipmentPageCursorHistory]=useState<string[]>(initialBagSelection?.pageCursors ?? ['']);
  const [selectedEquipmentSlot, setSelectedEquipmentSlot] = useState<EquipmentSlotName>(initialBagSelection?.slot ?? 'main_hand');
  const [currentEquipmentNotice, setCurrentEquipmentNotice] = useState<Notice>('');
  const [equipmentRequestPending, setEquipmentRequestPending] = useState(false);
  const [unresolvedEquipmentCommand, setUnresolvedEquipmentCommand] = useState<EquipmentLoadoutCommand | null>(null);
  const equipmentPanelActive = useRef(false);
  const equipmentRequestActive = useRef(false);
  const initialSessionIdentity = useRef({owner:gameSessionClient.tokens?.user_id, generation:gameSessionClient.state?.generation, epoch:gameSessionClient.state?.epoch, character:gameSessionClient.state?.me.id});
  function equipmentSessionMatches() {
    return equipmentPanelActive.current && initialSessionIdentity.current.owner === gameSessionClient.tokens?.user_id
      && initialSessionIdentity.current.generation === gameSessionClient.state?.generation
      && initialSessionIdentity.current.epoch === gameSessionClient.state?.epoch
      && initialSessionIdentity.current.character === gameSessionClient.state?.me.id;
  }
  async function refreshEquipmentInventory(requestedEquipmentCursors: string[] = [''], preserveInventoryVersion = false) {
    const afterInstanceIdentifier=requestedEquipmentCursors[requestedEquipmentCursors.length-1];
    if (!equipmentSessionMatches()) return;
    const receivedInventoryPage = parseEquipmentInventory(await gameSessionClient.request('/v1/game/equipment'
      + (afterInstanceIdentifier ? `?after=${encodeURIComponent(afterInstanceIdentifier)}` : '')));
    if (!equipmentSessionMatches()) return;
    try {
      if(preserveInventoryVersion && (!currentInventoryPage || currentInventoryPage.characterVersion!==receivedInventoryPage.characterVersion)) throw new LocalizedError('equipment.inventoryChanged');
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
    if (!currentInventoryPage || characterStateVersion > currentInventoryPage.characterVersion) void loadEquipmentInventory(currentInventoryPage ? undefined : initialBagSelection?.pageCursors);
  }, [characterStateVersion]);
  async function submitEquipmentCommand(currentLoadoutCommand: EquipmentLoadoutCommand) {
    if (equipmentRequestActive.current || actionsAreDisabled || !equipmentSessionMatches()) return;
    equipmentRequestActive.current = true; setEquipmentRequestPending(true); setCurrentEquipmentNotice('');
    let equipmentChangeConfirmed = false;
    try {
      await gameSessionClient.request('/v1/game/equipment/loadout', currentLoadoutCommand);
      if (!equipmentSessionMatches()) return;
      equipmentChangeConfirmed = true; setUnresolvedEquipmentCommand(null);
      await refreshEquipmentInventory();
      if (!equipmentSessionMatches()) return;
      const receivedCharacterState = await gameSessionClient.request('/v1/game/state');
      if (equipmentSessionMatches()) {
        gameSessionClient.accept(receivedCharacterState);
        setCurrentEquipmentNotice({key:'equipment.saved'});
      }
    } catch (currentRequestError) {
      if (!equipmentSessionMatches()) return;
      setCurrentEquipmentNotice(currentRequestError as Error);
      if (!equipmentChangeConfirmed && (!(currentRequestError instanceof ApiError) || currentRequestError.status >= 500)) {
        setUnresolvedEquipmentCommand(currentLoadoutCommand);
      } else {
        setUnresolvedEquipmentCommand(null);
        try {await refreshEquipmentInventory();} catch (currentRefreshError) {if (equipmentSessionMatches()) setCurrentEquipmentNotice(currentRefreshError as Error);}
      }
    } finally {equipmentRequestActive.current = false; if (equipmentSessionMatches()) setEquipmentRequestPending(false);}
  }
  function selectEquipmentInstance(currentInstanceEntry: EquipmentInstanceEntry | null) {
    if (!currentInventoryPage || unresolvedEquipmentCommand) return;
    void submitEquipmentCommand({requestId:crypto.randomUUID(), expectedVersion:currentInventoryPage.characterVersion,
      slot:selectedEquipmentSlot, instanceId:currentInstanceEntry?.instanceId ?? null, expectedInstanceVersion:currentInstanceEntry?.stateVersion ?? null});
  }
  const equipmentActionsLocked = actionsAreDisabled || equipmentRequestPending || !!unresolvedEquipmentCommand;
  const selectedSlotEquipment = currentInventoryPage?.slots[selectedEquipmentSlot];
  const matchingEquipmentItems = currentInventoryPage?.items.filter(currentItemEntry => currentItemEntry.slot === selectedEquipmentSlot) ?? [];
  if (initialBagSelection) matchingEquipmentItems.sort((firstEquipmentEntry, secondEquipmentEntry) =>
    Number(secondEquipmentEntry.instanceId === initialBagSelection.instanceId) - Number(firstEquipmentEntry.instanceId === initialBagSelection.instanceId));
  return <section class="equipment-panel" aria-label={translateEquipmentText('equipment.title')}>
    {returnToBagSelection && <button class="secondary" disabled={equipmentRequestPending || !!unresolvedEquipmentCommand} onClick={returnToBagSelection}>{translateEquipmentText('equipment.returnToBag')}</button>}
    <header><h3>{translateEquipmentText('equipment.title')}</h3><button class="secondary" disabled={equipmentActionsLocked} onClick={() => void loadEquipmentInventory()}>{translateEquipmentText('equipment.refresh')}</button></header>
    {currentEquipmentNotice && <p role={currentEquipmentNotice instanceof Error ? 'alert' : 'status'}>{noticeText(currentEquipmentNotice,currentLocaleCode,translateEquipmentText)}</p>}
    {unresolvedEquipmentCommand && <div role="status"><p>{translateEquipmentText('equipment.uncertain')}</p><button disabled={actionsAreDisabled || equipmentRequestPending} onClick={() => void submitEquipmentCommand(unresolvedEquipmentCommand)}>{translateEquipmentText('equipment.retry')}</button></div>}
    {equipmentRequestPending && <p role="status">{translateEquipmentText('equipment.loading')}</p>}
    {currentInventoryPage && <>
      <p class="growth-help">{translateEquipmentText('equipment.weight', {weight:currentInventoryPage.knownEquipmentWeightG})}</p>
      {currentInventoryPage.actionPoints&&<p>{translateEquipmentText('equipment.actionPoints',{
        base:currentInventoryPage.actionPoints.baseMaxAp,weight:currentInventoryPage.actionPoints.totalWeightG,
        penalty:currentInventoryPage.actionPoints.penaltyAp,maximum:currentInventoryPage.actionPoints.effectiveMaxAp})}</p>}
      {currentInventoryPage.actionPoints?.effectiveMaxAp===0&&<p role="alert">{translateEquipmentText('equipment.zeroActionPoints')}</p>}
      <div class="equipment-slots" role="group" aria-label={translateEquipmentText('equipment.slots')}>
        {EQUIPMENT_SLOT_NAMES.filter(currentSlotName => currentSlotName !== 'off_hand').map(currentSlotName => <button key={currentSlotName} class="secondary" aria-pressed={selectedEquipmentSlot === currentSlotName} onClick={() => setSelectedEquipmentSlot(currentSlotName)}>
          <strong>{translateEquipmentText(`equipment.${EQUIPMENT_SLOT_LABEL_KEYS[currentSlotName]}`)}</strong><span>{currentInventoryPage.slots[currentSlotName]?formatEquipmentItemName(currentInventoryPage.slots[currentSlotName]!,currentLocaleCode):translateEquipmentText('equipment.emptySlot')}</span>
        </button>)}
      </div>
      <div class="equipment-current"><strong>{translateEquipmentText(`equipment.${EQUIPMENT_SLOT_LABEL_KEYS[selectedEquipmentSlot]}`)} · {selectedSlotEquipment?formatEquipmentItemName(selectedSlotEquipment,currentLocaleCode):translateEquipmentText('equipment.emptySlot')}</strong>
        {selectedSlotEquipment && <button class="secondary" disabled={equipmentActionsLocked} onClick={() => selectEquipmentInstance(null)}>{translateEquipmentText('equipment.unequip')}</button>}
      </div>
      {currentInventoryPage.unequipActionPoints?.[selectedEquipmentSlot]&&<p>{translateEquipmentText('equipment.unequipAp',{maximum:currentInventoryPage.unequipActionPoints[selectedEquipmentSlot]!.effectiveMaxAp})}</p>}
      {(equipmentPageCursorHistory.length>1||currentInventoryPage.nextCursor)&&<nav class="record-page-navigation" aria-label={translateEquipmentText('equipment.inventoryPagination')}>
        <button class="secondary" disabled={equipmentActionsLocked||equipmentPageCursorHistory.length===1} onClick={()=>void loadEquipmentInventory(equipmentPageCursorHistory.slice(0,-1),true)}>{translateEquipmentText('equipment.previousPage')}</button>
        <span role="status">{translateEquipmentText('equipment.historyPage',{page:equipmentPageCursorHistory.length})}</span>
        <button class="secondary" disabled={equipmentActionsLocked||!currentInventoryPage.nextCursor} onClick={()=>void loadEquipmentInventory([...equipmentPageCursorHistory,currentInventoryPage.nextCursor!],true)}>{translateEquipmentText('equipment.nextPage')}</button>
      </nav>}
      <p>{translateEquipmentText('equipment.inventoryPageHelp')}</p>
      <ul class="equipment-inventory">{matchingEquipmentItems.map(currentItemEntry => <li key={currentItemEntry.instanceId}>
        <div><h4>{formatEquipmentItemName(currentItemEntry,currentLocaleCode)}</h4><p>{currentItemEntry.description}</p>
          <dl><div><dt>{translateEquipmentText('equipment.durability')}</dt><dd>{currentItemEntry.currentDurability}/{currentItemEntry.maxDurability}</dd></div>
          <div><dt>{translateEquipmentText('equipment.itemWeight')}</dt><dd>{currentItemEntry.weightG} g</dd></div>
          <div><dt>{translateEquipmentText('equipment.attack')}</dt><dd>+{currentItemEntry.statBonus.attackFlat}</dd></div>
          <div><dt>{translateEquipmentText('equipment.defense')}</dt><dd>+{currentItemEntry.statBonus.defenseFlat}</dd></div></dl>
          {!currentItemEntry.equippedSlot&&currentInventoryPage.equipActionPoints?.[currentItemEntry.instanceId]&&<p>{translateEquipmentText('equipment.equipAp',{maximum:currentInventoryPage.equipActionPoints[currentItemEntry.instanceId].effectiveMaxAp})}</p>}
          {!currentItemEntry.equippedSlot && <p>{translateEquipmentText('equipment.comparison', {
            attack:formatEquipmentDifference(currentItemEntry.statBonus.attackFlat - (selectedSlotEquipment?.statBonus.attackFlat ?? 0)),
            defense:formatEquipmentDifference(currentItemEntry.statBonus.defenseFlat - (selectedSlotEquipment?.statBonus.defenseFlat ?? 0)),
          })}</p>}
        </div>
        <div class="equipment-item-actions"><button class="secondary compact" onClick={() => setHistoryInstanceIdentifier(currentItemEntry.instanceId)}>{translateEquipmentText('equipment.history')}</button>
        <button disabled={equipmentActionsLocked || currentItemEntry.reserved || currentItemEntry.currentDurability === 0 || currentItemEntry.equippedSlot !== null}
          onClick={() => selectEquipmentInstance(currentItemEntry)}>{translateEquipmentText(currentItemEntry.reserved ? 'equipment.reserved' : currentItemEntry.equippedSlot ? 'equipment.equipped' : currentItemEntry.currentDurability === 0 ? 'equipment.broken' : 'equipment.equip')}</button></div>
      </li>)}</ul>
      {matchingEquipmentItems.length === 0 && <p>{translateEquipmentText('equipment.noItems')}</p>}
    </>}
    {historyInstanceIdentifier && <EquipmentHistory key={historyInstanceIdentifier} gameSessionClient={gameSessionClient} equipmentInstanceIdentifier={historyInstanceIdentifier} closeEquipmentHistory={() => setHistoryInstanceIdentifier(null)} />}
  </section>;
}
