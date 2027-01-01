import {PRESERVATION_LABEL} from '../client/rawBatches';
import {GAME_API_PATH} from '../client/gameContract';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';
import {ConfirmationButton} from './ConfirmationButton';

type Board = NonNullable<NonNullable<State['me']['worldGuild']>['delivery']>;
type Props = {board:Board; disabled:boolean; blockReason?:string; command:(path:string,body:Record<string,unknown>)=>void};
const qualities = {intact:PRESERVATION_LABEL.intact, normal:PRESERVATION_LABEL.normal} as const;
type Quality = keyof typeof qualities;

export function deliveryOrder(board:Board, materialId:string, preservation:Quality) {
  const {day,worldId,worldSeasonId} = board;
  return {day,worldId,worldSeasonId,materialId,preservation};
}

export function WorldDelivery({board,disabled,blockReason,command}:Props) {
  const {t,locale} = useTranslation();
  if (!board.active) return null;
  return <section>
    <h3>{t('guild.delivery')} · {board.day}</h3>
    <p>{t('guild.deliveryRule')}</p>
    <p>{t('guild.deliveryProgress',{count:board.completedDays,goal:board.weeklyGoal})}</p>
    {!board.delivered && disabled && blockReason && <p role="status">{t(blockReason)}</p>}
    {board.delivered ? <strong style={{display:"inline-block",marginInlineEnd:"0.75rem",marginBlockEnd:"0.5rem"}}>{t('guild.deliveryDone')}</strong>
      : !board.opened ? <button disabled={disabled} onClick={()=>command(GAME_API_PATH.deliveryOpen,{})}>
        {t('guild.deliveryOpen')}</button>
      : !board.choices.length ? <p>{t('guild.deliveryClosed')}</p>
      : board.choices.map(item=><section key={item.materialId}>
        <h4>{item.nameTranslations[locale]}</h4>
        {(Object.keys(qualities) as Quality[]).map(quality=>{
          const cost = board.costs[quality];
          const count = item.available[quality];
          const amountLabel = t('guild.deliveryAmount',{quality:t(qualities[quality]),cost,count});
          const label = count < cost ? amountLabel + ' · ' + t('guild.deliveryShort',{missing:cost-count}) : amountLabel;
          // 열어 둔 확인창이 다음 날이나 변경된 재고의 납품으로 이어지지 않도록 한다.
          const pendingDeliveryOrder = deliveryOrder(board,item.materialId,quality);
          const deliveryConfirmationKey = JSON.stringify([pendingDeliveryOrder,cost,count]);
          return <ConfirmationButton key={deliveryConfirmationKey} class="secondary" disabled={disabled || count < cost}
            label={label} description={t('guild.deliveryConfirm',{name:item.nameTranslations[locale],
              quality:t(qualities[quality]),cost})}
            onConfirm={()=>command(GAME_API_PATH.deliverySubmit,pendingDeliveryOrder)}/>;
        })}
      </section>)}
    {board.opened && <button disabled={disabled} onClick={()=>command(GAME_API_PATH.deliveryOpen,{})}>{t('guild.deliveryRefresh')}</button>}
  </section>;
}
