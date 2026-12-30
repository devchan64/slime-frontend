import {useEffect,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {Position,State} from '../client/types';
import type {WorldMapNode} from '../client/worldMap';
import {useTranslation} from '../i18n';

const ROUTE_QUERY='/v1/maps/route?destination=';
type Route = {firstExit:string;firstWalk:Position[];expectedFp:number;maximumFp:number;steps:number;exposedMaps:string[]};
type Option = {protected:Route|null;economy:Route;partial:boolean;maps:string[]};
type Quote = {origin:string;position:Position;destination:string;options:Option[]};
type Exit = State['map']['connections'][number];
type Props = {
  client:Client; origin:string; target:string; nodes:WorldMapNode[]; exits:Exit[];
  disabled?:boolean; start:(exit:Exit,steps:Position[])=>void;
};

export function WorldRouteComparison({client,origin,target,nodes,exits,disabled,start}:Props) {
  const {t,locale}=useTranslation();
  const [quote,setQuote]=useState<Quote>();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const position=client.state?.me.position;
  const x=position?.column;
  const y=position?.row;
  useEffect(()=>{
    let active=true;
    setQuote(undefined);
    setFailed(false);
    void client.request(ROUTE_QUERY+encodeURIComponent(target)).then((reply:Quote)=>{
      if(!active) return;
      if(reply.origin!==origin || reply.destination!==target || reply.position?.column!==x ||
         reply.position?.row!==y || !Array.isArray(reply.options)) {
        setFailed(true);
        return;
      }
      setQuote(reply);
    }).catch(()=>{if(active)setFailed(true)});
    return ()=>{active=false};
  },[client,origin,target,x,y,attempt]);
  if(failed || quote?.options.length===0) return <p role="status">
    {t('journal.destinationUnavailable')} <button class="secondary" onClick={()=>setAttempt(attempt+1)}>{t('app.routeRetry')}</button>
  </p>;
  if(!quote || quote.origin!==origin || quote.destination!==target || quote.position.column!==x || quote.position.row!==y)
    return <p role="status">{t('app.routeCalculating')}</p>;
  const name=(id:string)=>nodes.find(node=>node.id===id)?.nameTranslations[locale]??id;
  const describe=(route:Route, safe:boolean)=>{
    const exit=exits.find(gate=>gate.id===route.firstExit);
    return <div>
      <strong>{t(safe?'app.routeProtected':'app.routeEconomy')}</strong>
      <p>{t('app.routeEstimate',{steps:route.steps,expected:route.expectedFp.toFixed(2),maximum:route.maximumFp})}</p>
      {route.exposedMaps.length>0 && <p class="is-warning">{t('app.routeExposure',{maps:route.exposedMaps.map(name).join(', ')})}</p>}
      {exit && <button class="secondary" disabled={disabled} onClick={()=>start(exit,route.firstWalk)}>
        {t(route.steps && route.firstWalk.length?'app.routeWalk':'app.worldMapSelectExit',{place:name(exit.target)})}
      </button>}
    </div>;
  };
  return <section aria-live="polite">
    {quote.options.map(option=><div key={option.economy.firstExit}>
      <h4>{option.maps.map(name).join(' → ')}</h4>
      {option.partial && <p>{t('app.routePartial')}</p>}
      {option.protected ? describe(option.protected,true) : <p>{t('app.routeNoProtection')}</p>}
      {describe(option.economy,false)}
    </div>)}
  </section>;
}
