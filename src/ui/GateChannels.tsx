import {useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {State} from '../client/types';
import {CHANNEL_LIST_PATH,channelListingContext} from '../client/channel-contract.mjs';
import {gateChannels,channelSeatRestriction,type ChannelListingEntry} from '../client/channels';
import {useTranslation} from '../i18n';

type Props = {
  client:Client;
  state:State;
  gate:State['map']['connections'][number];
  disabled:boolean;
  travel:(destinationChannelId:string)=>void;
};

export function GateChannels({client,state,gate,disabled,travel}:Props) {
  const {t}=useTranslation();
  const [entries,setEntries]=useState<ChannelListingEntry[]>();
  const [pending,setPending]=useState(false);
  const [failed,setFailed]=useState(false);
  const context=channelListingContext(state);
  const current=()=>channelListingContext(client.state)===context &&
    client.state?.me.position.column===gate.column && client.state.me.position.row===gate.row;
  async function refresh() {
    if (pending || disabled || !current()) return;
    setPending(true);
    setFailed(false);
    try {
      const listing=await client.request(CHANNEL_LIST_PATH);
      if (current()) setEntries(gateChannels(state,gate.target,listing));
    } catch {
      setEntries(undefined);
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return <div aria-busy={pending}>
    <button class="secondary compact" disabled={disabled||pending} onClick={refresh}>
      {t(entries?'channels.refresh':'channels.gateChoose')}
    </button>
    {failed && <p role="alert">{t('channels.gateFailed')}</p>}
    {entries && <>
      <button class="secondary compact" disabled={pending} onClick={()=>setEntries(undefined)}>{t('common.close')}</button>
      <p role="status">{t(entries.length?'channels.populationHelp':'channels.gateEmpty')}</p>
      {entries.map(entry=>{
        const reason=channelSeatRestriction(entry);
        const seats=entry.capacity===undefined ? t('channels.populationUnavailable') :
          t('channels.population',{used:entry.reservedSeats!,capacity:entry.capacity,online:entry.onlineUsers!});
        return <div key={entry.id}>
          <button disabled={disabled||pending||!!reason} onClick={()=>{if(current() && !disabled && !pending && !reason) travel(entry.id)}}>
            {t('channels.gateEnter',{address:entry.address})}
          </button>
          <small>{seats} {reason && t(reason)}</small>
        </div>;
      })}
    </>}
  </div>;
}
