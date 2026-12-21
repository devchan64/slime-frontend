import {useEffect, useRef, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {matchesSaveSeason} from '../client/protagonist';
import {noticeText} from '../client/notice';
import {useTranslation} from '../i18n';

const PLAYER_SAVE_SLOTS = ['auto','manual1','manual2'] as const;
type SaveSlotName = typeof PLAYER_SAVE_SLOTS[number];
type PlayerSaveRecord = {slot:SaveSlotName;revision:string;savedAt:number;
  player:{name:string;coins:number;cp:number;sp:number;hp:number;fp:number;attributes:Record<string,number>;
    skills:Record<string,number>;materials:Record<string,number>|null;position:{column:number;row:number};lastMapId:string};
  equipment:string[];storedRewards:number};
type RestoreReviewRecord = {slot:SaveSlotName;revision:string;savedAt:number;requestedAt:number;status:'PENDING'|'APPROVED'|'REJECTED'};
type PlayerSaveCollection = {seasonId?:string;slots:PlayerSaveRecord[];requests:RestoreReviewRecord[]};
type SaveSlotAction = {slot:SaveSlotName;revision:string|null;action:'save'|'request'};

export function PlayerSaveSlots({client,seasonId}:{client:Client;seasonId?:string}) {
  const {t,locale}=useTranslation();
  const [savedCollection,setSavedCollection]=useState<PlayerSaveCollection|null>(null);
  const [pendingSlotAction,setPendingSlotAction]=useState<SaveSlotAction|null>(null);
  const [slotActionBusy,setSlotActionBusy]=useState(false);
  const [slotActionError,setSlotActionError]=useState<Error|null>(null);
  const [refreshSequence,setRefreshSequence]=useState(0);
  const slotActionTrigger = useRef<HTMLButtonElement>(null);
  function openSlotConfirmation(trigger: HTMLButtonElement, action: SaveSlotAction) {
    slotActionTrigger.current = trigger;
    setPendingSlotAction(action);
  }
  function cancelSlotConfirmation() {
    slotActionTrigger.current?.focus();
    setPendingSlotAction(null);
  }
  const slotApiPath='/v2/players/me/save-slots';
  const formatSavedTime=(time:number)=>new Date(time*1000).toLocaleString(locale);
  const formatSavedEntries=(values:Record<string,number>|null)=>Object.entries(values??{}).map(([key,value])=>key+' '+value).join(' · ');
  async function loadCurrentSlots():Promise<PlayerSaveCollection>{
    const collection=await client.request(slotApiPath);
    if(!matchesSaveSeason(seasonId,collection.seasonId))throw new Error(t('app.snapshotSeasonChanged'));
    return collection;
  }
  useEffect(()=>{
    let active=true;
    setSlotActionError(null);
    setSavedCollection(null);
    setPendingSlotAction(null);
    loadCurrentSlots().then(result=>{if(active)setSavedCollection(result);})
      .catch(error=>{if(active)setSlotActionError(error);});
    return ()=>{active=false;};
  },[client,seasonId,refreshSequence]);
  async function submitSlotAction(selectedAction:SaveSlotAction){
    if(slotActionBusy)return;
    setSlotActionBusy(true);setSlotActionError(null);
    try{
      const saving=selectedAction.action==='save';
      await client.request(slotApiPath+'/'+selectedAction.slot+(saving?'':'/restore-requests'),
        {expectedRevision:selectedAction.revision},saving?'PUT':'POST');
    }catch(error){setSlotActionError(error as Error);}
    finally{
      setPendingSlotAction(null);
      setSavedCollection(null);
      try{setSavedCollection(await loadCurrentSlots());}catch(error){setSlotActionError(error as Error);}
      finally{setSlotActionBusy(false);}
    }
  }
  return <section>
    <p>{t('app.snapshotReviewPolicy')}</p>
    <button class="secondary compact" disabled={slotActionBusy} onClick={()=>{setPendingSlotAction(null);setRefreshSequence(value=>value+1);}}>{t('equipment.refresh')}</button>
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
        {slot!=='auto'&&<button disabled={slotActionBusy} onClick={event=>openSlotConfirmation(event.currentTarget,{slot,revision:record?.revision??null,action:'save'})}>{t('app.snapshotSave')}</button>}
        {record&&<button class="secondary" disabled={slotActionBusy||alreadyRequested} onClick={event=>openSlotConfirmation(event.currentTarget,{slot,revision:record.revision,action:'request'})}>{t('app.snapshotRequest')}</button>}
        {pendingSlotAction?.slot===slot&&<div class="save-slot-confirm"><p>{t(pendingSlotAction.action==='request'?'app.snapshotReviewPolicy':record?'app.snapshotOverwrite':'app.snapshotSaveConfirm')}</p>
          <div class="ui-button-row">
            <button disabled={slotActionBusy} onClick={()=>void submitSlotAction(pendingSlotAction)}>{t('battle.acknowledge')}</button>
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
