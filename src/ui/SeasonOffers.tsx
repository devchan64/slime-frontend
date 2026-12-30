import {STORY_CHARACTER_TARGET_KEY} from '../client/storyCharacterContract';
import type {Locale,t} from '../i18n';

export type Offer = {
  costumeId:string|null;nameTranslations?:Record<Locale,string>;price:number;quantity:number;
  limit:number;used:number;available:boolean;version:number;
};
export type Shop = {
  worldId:string;seasonId:string;[STORY_CHARACTER_TARGET_KEY]:string;expectedVersion:number;balance:number;offers:Offer[];
};
type Props = {
  shop:Shop;locale:Locale;t:typeof t;locked:boolean;selected?:Offer;
  choose:(offer?:Offer)=>void;buy:()=>void;
};

export function SeasonOffers({shop,locale,t,locked,selected,choose,buy}:Props) {
  return <section>
    <h3>{t('player.availablePoints',{points:shop.balance})}</h3>
    {shop.offers.map(offer=>{
      const left = shop.balance-offer.price;
      const reason = !offer.available ? t('player.shopOwned') : offer.used>=offer.limit ?
        t('player.shopLimit') : left<0 ? t('player.shopShort',{points:-left}) : undefined;
      return <div key={offer.costumeId??offer.quantity}>
        <strong>{offer.nameTranslations?.[locale]??t('player.shopCoins',{amount:offer.quantity})}</strong>
        <p>{t(offer.costumeId?'player.shopAccount':'player.shopCharacter')}</p>
        <p>{t('player.shopPrice',{price:offer.price,used:offer.used,limit:offer.limit})}</p>
        <p>{reason??t('player.shopAfter',{points:left})}</p>
        {!reason && (offer===selected ? <>
          <button disabled={locked} onClick={()=>choose()}>{t('player.shopCancel')}</button>
          <button disabled={locked} onClick={buy}>{t('player.shopConfirm',{points:offer.price})}</button>
        </> : <button disabled={locked||!!selected} onClick={()=>choose(offer)}>{t('player.shopChoose')}</button>)}
      </div>;
    })}
  </section>;
}
