import {useEffect, useRef, useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {noticeText} from '../client/notice';
import {useTranslation} from '../i18n';

const CHARACTER_SAVE_SLOTS = ['auto','manual1','manual2'] as const;
type SaveSlotName = typeof CHARACTER_SAVE_SLOTS[number];
type CharacterSaveRecord = {slot:SaveSlotName;revision:string;savedAt:number;
  character:{name:string;coins:number;cp:number;sp:number;hp:number;fp:number;attributes:Record<string,number>;
    skills:Record<string,number>;materials:Record<string,number>|null;position:{column:number;row:number};lastMapId:string};
  equipment:string[];storedRewards:number};
type RestoreReviewRecord = {slot:SaveSlotName;revision:string;savedAt:number;requestedAt:number;status:'PENDING'|'APPROVED'|'REJECTED'};
type CharacterSaveCollection = {slots:CharacterSaveRecord[];requests:RestoreReviewRecord[]};
type SaveSlotAction = {slot:SaveSlotName;revision:string|null;action:'save'|'request'};

export function CharacterSaveSlots({client}:{client:Client}) {
  const {t,locale}=useTranslation();
  const [savedCollection,setSavedCollection]=useState<CharacterSaveCollection|null>(null);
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
  const slotApiPath='/v1/game/save-slots';
  const formatSavedTime=(time:number)=>new Date(time*1000).toLocaleString(locale);
  const formatSavedEntries=(values:Record<string,number>|null)=>Object.entries(values??{}).map(([key,value])=>key+' '+value).join(' · ');
  useEffect(()=>{
    let active=true;
    setSlotActionError(null);
    client.request(slotApiPath).then(result=>{if(active)setSavedCollection(result);})
      .catch(error=>{if(active)setSlotActionError(error);});
    return ()=>{active=false;};
  },[client,refreshSequence]);
  async function submitSlotAction(selectedAction:SaveSlotAction){
    if(slotActionBusy)return;
    setSlotActionBusy(true);setSlotActionError(null);
    try{
      const saving=selectedAction.action==='save';
      await client.request(slotApiPath+'/'+selectedAction.slot+(saving?'':'/restore-requests'),
        {expectedRevision:selectedAction.revision},saving?'PUT':'POST');
      setPendingSlotAction(null);
    }catch(error){setSlotActionError(error as Error);}
    finally{
      setSlotActionBusy(false);
      try{setSavedCollection(await client.request(slotApiPath));}catch(error){setSlotActionError(error as Error);}
    }
  }
  return <section>
    <p>{t('app.snapshotReviewPolicy')}</p>
    <button class="secondary compact" disabled={slotActionBusy} onClick={()=>{setPendingSlotAction(null);setRefreshSequence(value=>value+1);}}>{t('equipment.refresh')}</button>
    {slotActionError&&<p role="alert">{noticeText(slotActionError,locale,t)}</p>}
    {savedCollection && CHARACTER_SAVE_SLOTS.map(slot=>{
      const record=savedCollection.slots.find(entry=>entry.slot===slot);
      const alreadyRequested=record&&savedCollection.requests.some(entry=>entry.revision===record.revision);
      return <section key={slot} class="save-slot-card"><h3>{t('app.snapshot'+slot)}</h3>
        {record ? <><p>{formatSavedTime(record.savedAt)} · {record.character.name}</p>
          <p>CP {record.character.cp} · SP {record.character.sp} · {record.character.coins}P</p>
          <details><summary>{t('app.snapshotDetails')}</summary>
            <p>{record.character.lastMapId} ({record.character.position.column}, {record.character.position.row}) · HP {record.character.hp} · FP {record.character.fp}</p>
            <p>{t('character.attributes')} · {formatSavedEntries(record.character.attributes)}</p>
            <p>{t('character.skills')} · {formatSavedEntries(record.character.skills)}</p>
            <p>{t('app.bagSupplies')} · {formatSavedEntries(record.character.materials)||'—'}</p>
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
