import {SeasonOffers,type Offer,type Shop} from './SeasonOffers';
import {GAME_STATE_PATH} from '../client/travelContract';
import {useState} from 'preact/hooks';
import {useTranslation} from '../i18n';
import {GAME_API_PATH} from '../client/gameContract';
import type {Client} from '../client/api';
import {PointStatement, type History} from './PointStatement';

export function SeasonPoints({client,disabled}:{client:Client;disabled:boolean}) {
  const {locale,t} = useTranslation();
  const [history,setHistory] = useState<History>();
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  const [shop,setShop] = useState<Shop>();
  const [choice,setChoice] = useState<{offer:Offer;requestId:string}>();
  const [shopError,setShopError] = useState(false);
  const state = client.state;
  const eligible = state?.me.openWorldOnly && !state.me.worldInheritance;
  async function loadShop(purchase=false) {
    if (!state || !eligible || pending) return;
    if (!purchase && shop) {
      setShop(undefined);
      setChoice(undefined);
      setShopError(false);
      return;
    }
    const current = ()=>state.generation===client.state?.generation && state.me.id===client.state?.me.id;
    setPending(true);
    setShopError(false);
    try {
      if (purchase && shop && choice) {
        const {worldId,seasonId,characterId,expectedVersion,balance} = shop;
        const {costumeId,price,version} = choice.offer;
        await client.request(GAME_API_PATH.seasonShop,{worldId,seasonId,characterId,expectedVersion,balance,
          costumeId,price,productVersion:version,requestId:choice.requestId});
        if (!current()) return;
        setHistory(undefined);
        const latest = await client.request(GAME_STATE_PATH);
        if (!current() || latest.me.id!==characterId || latest.generation!==state.generation) return;
        client.accept(latest);
      }
      const next:Shop = await client.request(GAME_API_PATH.seasonShop);
      if (!current() || next.characterId!==state.me.id) return;
      setShop(next);
      setChoice(undefined);
    } catch {
      setShopError(true);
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
    {eligible && <button disabled={disabled||pending} aria-expanded={!!shop}
      onClick={()=>void loadShop()}>{t('player.shopOpen')}</button>}
    {eligible && shopError && <p role="alert">{t('player.shopError')}</p>}
    {eligible && shop && <SeasonOffers shop={shop} locale={locale} t={t} locked={disabled||pending}
      selected={choice?.offer} choose={offer=>setChoice(offer?{offer,requestId:crypto.randomUUID()}:undefined)}
      buy={()=>void loadShop(true)}/>}
    {failed && <p role="alert">{t('player.statementError')}</p>}
    {history && <PointStatement history={history} locale={locale} t={t}/>}
  </>;
}
