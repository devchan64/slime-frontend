import {visibleTracks} from '../client/worldTracks';
import {useState} from 'preact/hooks';
import {GAME_API_PATH, type FieldCommandHandler, type TrackReceipt} from '../client/gameContract';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';

const kinds = {grass:'field.tornGrass', footprint:'field.footprint', slime:'field.slimeTrace'} as const;
const directions = {column_positive:'→',column_negative:'←',row_positive:'↓',row_negative:'↑'} as const;
const bands = {1:'1',2:'2–3',4:'4+'} as const;

type Props = {
  state:State; now:number; disabled:boolean;
  command:(path:string, body:Record<string,unknown>, handle:FieldCommandHandler)=>unknown;
};

export function WorldTracks({state, now, disabled, command}:Props) {
  const {t,locale} = useTranslation();
  const [last,setLast] = useState<TrackReceipt>();
  const offers = visibleTracks(state.me.nearbyTracks, now);
  if (!offers?.length) return null;
  return <section>
    <h3>{t('field.tracks')}</h3>
    <small>{t('field.trackExpiry')}</small>
    {offers.map(item=>{
      const receipt = last?.trackId === item.trackId ? last : undefined;
      const inspect = (precise:boolean,toolInstanceId?:string) => command(GAME_API_PATH.track,
        {trackId:item.trackId,precise,...(toolInstanceId?{toolInstanceId}:{})},
        result=>setLast(result.tracking));
      const unavailable = (cost:number) => disabled || (state.me.fp ?? 0)<cost;
      return <div key={item.trackId}>
        <strong>{t(kinds[item.traceKind])} ({item.position.column}, {item.position.row})</strong>
        {' · '}{t(item.freshness)} · {t('field.trackTime',{seconds:item.seconds})}
        <div class="actions">
          <button class="secondary" disabled={unavailable(item.quickCost)} onClick={()=>inspect(false)}>
            {t('field.trackQuick',{cost:item.quickCost})}
          </button>
          <button disabled={unavailable(item.preciseCost)} onClick={()=>inspect(true)}>
            {t('field.trackPrecise',{cost:item.preciseCost})}
          </button>
          {item.surveyLenses?.map(lens=><button key={lens.instanceId} class="secondary"
            disabled={unavailable(item.preciseCost)} onClick={()=>inspect(true,lens.instanceId)}>
            {t('field.trackLens',{slot:lens.slotNumber,cost:item.preciseCost})}
          </button>)}
        </div>
        {receipt && <p role="status">
          {receipt.toolInstanceId && <strong>{t('field.trackLensUsed')} · </strong>}
          {t(receipt.fixed?'field.habitatDirection':'field.moveDirection')} {directions[receipt.direction]}
          {' · '}{t('field.trackAge',{seconds:Math.max(0,Math.floor(now-receipt.createdAt))})}
          {receipt.groupMinimum && <> · {receipt.nameTranslations?.[locale] ?? receipt.speciesId}
            {' · '}{t('field.trackGroup',{count:bands[receipt.groupMinimum]})}</>}
        </p>}
      </div>;
    })}
  </section>;
}
