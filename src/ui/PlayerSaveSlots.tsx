import {useEffect, useRef, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {matchesSaveSeason} from '../client/protagonist';
import {LocalizedError, noticeText} from '../client/notice';
import {useTranslation} from '../i18n';

const AUTOMATIC_SAVE_SLOT = 'auto';
const PLAYER_SAVE_SLOTS = [AUTOMATIC_SAVE_SLOT, 'manual1', 'manual2'] as const;
const PLAYER_SAVE_PATH = '/v2/players/me/save-slots';
const RESTORE_REQUEST_SUFFIX = '/restore-requests';
const SAVE_SLOT_ACTION = {save:'save', request:'request'} as const;
const SLOT_NOTICE_KEY = {
  seasonChanged:'app.snapshotSeasonChanged',
  refreshFailed:'app.snapshotRefreshFailed',
  uncertain:'app.snapshotUncertain',
} as const;
type SaveSlotName = typeof PLAYER_SAVE_SLOTS[number];
type PlayerSaveRecord = {slot:SaveSlotName;revision:string;savedAt:number;
  player:{name:string;coins:number;cp:number;sp:number;hp:number;fp:number;attributes:Record<string,number>;
    skills:Record<string,number>;materials:Record<string,number>|null;position:{column:number;row:number};lastMapId:string};
  equipment:string[];storedRewards:number};
type RestoreReviewRecord = {slot:SaveSlotName;revision:string;savedAt:number;requestedAt:number;status:'PENDING'|'APPROVED'|'REJECTED'};
type PlayerSaveCollection = {seasonId?:string;slots:PlayerSaveRecord[];requests:RestoreReviewRecord[]};
type SaveSlotAction = {slot:SaveSlotName;revision:string|null;action:typeof SAVE_SLOT_ACTION[keyof typeof SAVE_SLOT_ACTION]};

export function PlayerSaveSlots({client,seasonId}:{client:Client;seasonId?:string}) {
  const {t,locale}=useTranslation();
  const [savedCollection,setSavedCollection]=useState<PlayerSaveCollection|null>(null);
  const [pendingSlotAction,setPendingSlotAction]=useState<SaveSlotAction|null>(null);
  const [slotActionBusy,setSlotActionBusy]=useState(false);
  const [slotActionError,setSlotActionError]=useState<Error|null>(null);
  const slotActionTrigger = useRef<HTMLButtonElement>(null);
  const initialSlotSession = useRef({
    owner:client.tokens?.user_id, generation:client.state?.generation, playerId:client.state?.me.id,
  });
  const activeSlotPanel = useRef(false);
  const pendingSlotRequest = useRef(false);

  function matchesSlotSession() {
    const originalSlotSession = initialSlotSession.current;
    return activeSlotPanel.current && !!client.state && !!client.tokens
      && originalSlotSession.owner === client.tokens.user_id
      && originalSlotSession.playerId === client.state.me.id
      && originalSlotSession.generation === client.state.generation
      && matchesSaveSeason(seasonId, client.state.me.achievementSeasonId);
  }

  function openSlotConfirmation(currentActionTrigger: HTMLButtonElement, selectedSlotAction: SaveSlotAction) {
    if (pendingSlotRequest.current || !matchesSlotSession()) return;
    slotActionTrigger.current = currentActionTrigger;
    setPendingSlotAction(selectedSlotAction);
  }

  function cancelSlotConfirmation() {
    if (pendingSlotRequest.current) return;
    slotActionTrigger.current?.focus();
    setPendingSlotAction(null);
  }

  const formatSavedTime=(time:number)=>new Date(time*1000).toLocaleString(locale);
  const formatSavedEntries=(values:Record<string,number>|null)=>Object.entries(values??{}).map(([key,value])=>key+' '+value).join(' · ');
  async function sendSlotAction(selectedSlotAction: SaveSlotAction) {
    const selectedSlotPath = PLAYER_SAVE_PATH + '/' + selectedSlotAction.slot;
    const expectedSlotRevision = {expectedRevision:selectedSlotAction.revision};
    const receivedSlotReceipt = selectedSlotAction.action === SAVE_SLOT_ACTION.save
      ? await client.request(selectedSlotPath, expectedSlotRevision, 'PUT')
      : await client.request(selectedSlotPath + RESTORE_REQUEST_SUFFIX, expectedSlotRevision, 'POST');
    if (receivedSlotReceipt?.ok !== true) throw new LocalizedError(SLOT_NOTICE_KEY.uncertain);
  }

  // 변경 결과가 불분명해도 같은 세션에서 목록만 다시 읽는다. 조회 실패로 원래 오류를 덮지 않는다.
  async function runSlotRequest(selectedSlotAction?: SaveSlotAction) {
    if (pendingSlotRequest.current || !matchesSlotSession()) return;
    pendingSlotRequest.current = true;
    setSlotActionBusy(true);
    setSlotActionError(null);
    setPendingSlotAction(null);
    setSavedCollection(null);
    let slotChangeError: Error | null = null;
    try {
      if (selectedSlotAction) {
        try {
          await sendSlotAction(selectedSlotAction);
        } catch (slotRequestError) {
          slotChangeError = slotRequestError as Error;
        }
        if (!matchesSlotSession()) return;
        setSlotActionError(slotChangeError);
      }
      const receivedSlotCollection = await client.request(PLAYER_SAVE_PATH);
      if (!matchesSlotSession()) return;
      if (!matchesSaveSeason(seasonId, receivedSlotCollection.seasonId)) {
        throw new LocalizedError(SLOT_NOTICE_KEY.seasonChanged);
      }
      setSavedCollection(receivedSlotCollection);
    } catch (slotReadError) {
      if (!matchesSlotSession() || slotChangeError) return;
      const confirmedChangeReadFailed = selectedSlotAction && !(slotReadError instanceof LocalizedError);
      setSlotActionError(confirmedChangeReadFailed ? new LocalizedError(SLOT_NOTICE_KEY.refreshFailed) : slotReadError as Error);
    } finally {
      pendingSlotRequest.current = false;
      if (matchesSlotSession()) setSlotActionBusy(false);
    }
  }

  useEffect(() => {
    activeSlotPanel.current = true;
    void runSlotRequest();
    return () => { activeSlotPanel.current = false; };
  }, [client, seasonId]);

  return <section onKeyDown={currentKeyEvent => {
    if (currentKeyEvent.key === 'Escape' && pendingSlotAction) {
      currentKeyEvent.stopPropagation();
      cancelSlotConfirmation();
    }
  }}>
    <p>{t('app.snapshotReviewPolicy')}</p>
    <button class="secondary compact" disabled={slotActionBusy} onClick={()=>void runSlotRequest()}>{t('equipment.refresh')}</button>
    {slotActionError&&<p role="alert">{noticeText(slotActionError,locale,t)}</p>}
    {savedCollection && PLAYER_SAVE_SLOTS.map(slot=>{
      const record=savedCollection.slots.find(entry=>entry.slot===slot);
      const alreadyRequested=record&&savedCollection.requests.some(entry=>entry.revision===record.revision);
      return <section key={slot} class="save-slot-card"><h3>{t('app.snapshot'+slot)}</h3>
        {record ? <><p>{formatSavedTime(record.savedAt)} · {record.player.name}</p>
          <p>CP {record.player.cp} · SP {record.player.sp} · {record.player.coins}P</p>
          <details><summary>{t('app.snapshotDetails')}</summary>
            <p>{record.player.lastMapId} ({record.player.position.column}, {record.player.position.row}) · HP {record.player.hp} · FP {record.player.fp}</p>
            <p>{t('player.attributes')} · {formatSavedEntries(record.player.attributes)}</p>
            <p>{t('player.skills')} · {formatSavedEntries(record.player.skills)}</p>
            <p>{t('app.bagSupplies')} · {formatSavedEntries(record.player.materials)||'—'}</p>
            <p>{t('equipment.title')} · {record.equipment.join(', ')||'—'}</p>
            <p>{t('rewards.title')} · {record.storedRewards}</p>
          </details></>:<p>{t('app.snapshotEmpty')}</p>}
        {slot!==AUTOMATIC_SAVE_SLOT&&<button disabled={slotActionBusy} onClick={event=>openSlotConfirmation(event.currentTarget,{slot,revision:record?.revision??null,action:SAVE_SLOT_ACTION.save})}>{t('app.snapshotSave')}</button>}
        {record&&<button class="secondary" disabled={slotActionBusy||alreadyRequested} onClick={event=>openSlotConfirmation(event.currentTarget,{slot,revision:record.revision,action:SAVE_SLOT_ACTION.request})}>{t('app.snapshotRequest')}</button>}
        {pendingSlotAction?.slot===slot&&<div class="save-slot-confirm"><p>{t(pendingSlotAction.action===SAVE_SLOT_ACTION.request?'app.snapshotReviewPolicy':record?'app.snapshotOverwrite':'app.snapshotSaveConfirm')}</p>
          <div class="ui-button-row">
            <button disabled={slotActionBusy} onClick={()=>void runSlotRequest(pendingSlotAction)}>{t('battle.acknowledge')}</button>
            <button class="secondary" disabled={slotActionBusy} onClick={cancelSlotConfirmation}>{t('battle.cancel')}</button>
          </div>
        </div>}
      </section>;
    })}
    {!!savedCollection?.requests.length&&<section><h3>{t('app.snapshotRequests')}</h3><ul>{savedCollection.requests.map(record=><li key={record.revision}>
      {t('app.snapshot'+record.slot)} · {formatSavedTime(record.savedAt)} · {t('app.snapshot'+record.status)}
    </li>)}</ul></section>}
  </section>;
}
