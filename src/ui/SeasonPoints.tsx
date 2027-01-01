import {STORY_CHARACTER_TARGET_KEY} from '../client/storyCharacterContract';
import {SeasonOffers,type Offer,type Shop} from './SeasonOffers';
import {isCommandOutcomeUncertain} from '../client/response';
import {GAME_STATE_PATH} from '../client/travelContract';
import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {PointStatement, type History} from './PointStatement';

const SHOP_REQUEST_NOTICE = {
  unavailable:'player.shopUnavailable',
  uncertain:'player.shopError',
  rejected:'player.shopRejected',
  purchased:'player.shopPurchased',
} as const;

type SeasonShopChoice = {offer:Offer;requestId:string};

function matchesSeasonShopReceipt(receipt:unknown, shop:Shop, choice:SeasonShopChoice) {
  if (!receipt || typeof receipt !== 'object') return false;
  const result = receipt as Record<string,unknown>;
  const {offer,requestId} = choice;
  return result.requestId===requestId && result[STORY_CHARACTER_TARGET_KEY]===shop[STORY_CHARACTER_TARGET_KEY] &&
    result.worldId===shop.worldId && result.seasonId===shop.seasonId &&
    result.costumeId===offer.costumeId && result.version===offer.version &&
    result.quantity===offer.quantity && result.price===offer.price &&
    result.balance===shop.balance-offer.price;
}

export function SeasonPoints({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [history,setHistory] = useState<History>();
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  const [shop,setShop] = useState<Shop>();
  const [choice,setChoice] = useState<SeasonShopChoice>();
  const [shopRequestNotice,setShopRequestNotice] = useState<typeof SHOP_REQUEST_NOTICE[keyof typeof SHOP_REQUEST_NOTICE]>();
  const state = client.state;
  const eligible = state?.me.openWorldOnly && !state.me.worldInheritance;
  async function loadShop(purchase=false) {
    if (!state || !eligible || pending) return;
    if (!purchase && shop) {
      setShop(undefined);
      setChoice(undefined);
      setShopRequestNotice(undefined);
      return;
    }
    const currentSeasonStart = state.me.worldSeason?.startsAt;
    const current = ()=>state.generation===client.state?.generation && state.me.id===client.state?.me.id &&
      currentSeasonStart===client.state?.me.worldSeason?.startsAt;
    let purchaseReceiptReceived=false;
    setPending(true);
    setShopRequestNotice(undefined);
    try {
      if (purchase && shop && choice) {
        const {worldId,seasonId, [STORY_CHARACTER_TARGET_KEY]:playerId,expectedVersion,balance} = shop;
        const {costumeId,price,version} = choice.offer;
        // 응답이 유실돼도 결제가 반영될 수 있어 이전 명세서는 다시 사용하지 않는다.
        setHistory(undefined);
        const receipt:unknown = await client.request(GAME_API_PATH.seasonShop,{worldId,seasonId, [STORY_CHARACTER_TARGET_KEY]:playerId,expectedVersion,balance,
          costumeId,price,productVersion:version,requestId:choice.requestId});
        if (!current()) return;
        if (!matchesSeasonShopReceipt(receipt,shop,choice)) {
          setShopRequestNotice(SHOP_REQUEST_NOTICE.uncertain);
          return;
        }
        // 영수증을 받으면 이후 상태 조회가 실패해도 같은 상품의 결제를 다시 안내하지 않는다.
        purchaseReceiptReceived=true;
        setChoice(undefined);
        setShop(undefined);
        const latest = await client.request(GAME_STATE_PATH);
        if (!current() || latest.me.id!==playerId || latest.generation!==state.generation) return;
        client.accept(latest);
      }
      const next:Shop = await client.request(GAME_API_PATH.seasonShop);
      if (!current() || next[STORY_CHARACTER_TARGET_KEY]!==state.me.id) return;
      setShop(next);
      setChoice(undefined);
    } catch (shopRequestError) {
      if (!current()) return;
      if (purchaseReceiptReceived) {
        setShopRequestNotice(SHOP_REQUEST_NOTICE.purchased);
      } else if (purchase && !isCommandOutcomeUncertain(shopRequestError)) {
        setChoice(undefined);
        setShop(undefined);
        setShopRequestNotice(SHOP_REQUEST_NOTICE.rejected);
      } else {
        setShopRequestNotice(purchase ? SHOP_REQUEST_NOTICE.uncertain : SHOP_REQUEST_NOTICE.unavailable);
      }
    } finally {
      setPending(false);
    }
  }
  async function toggle() {
    if (history) return setHistory(undefined);
    const generation = client.state?.generation;
    setPending(true);
    setFailed(false);
    try {
      const result = await client.request(GAME_API_PATH.seasonPoints);
      if (generation === client.state?.generation) setHistory(result);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return <>
    <button class="secondary" disabled={disabled||pending} aria-expanded={!!history}
      onClick={()=>void toggle()}>{t('player.seasonStatement')}</button>
    {eligible && <button class="secondary" disabled={disabled||pending} aria-expanded={!!shop}
      onClick={()=>void loadShop()}>{t('player.shopOpen')}</button>}
    {eligible && shopRequestNotice && <p role="alert">{t(shopRequestNotice)}</p>}
    {eligible && shop && <SeasonOffers shop={shop} locale={locale} t={t} locked={disabled||pending}
      selected={choice?.offer} choose={offer=>setChoice(offer?{offer,requestId:crypto.randomUUID()}:undefined)}
      buy={()=>void loadShop(true)}/>}
    {failed && <p role="alert">{t('player.statementError')}</p>}
    {history && <PointStatement history={history} locale={locale} t={t}/>}
  </>;
}
