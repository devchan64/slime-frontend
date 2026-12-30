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
type RouteReply = {key:string; quote?:Quote};

function routeKey(client:Client, origin:string, target:string) {
  const state=client.state;
  if (!target || origin===target || !state || state.battle || state.me.battleId || state.map.id!==origin) return null;
  const {column,row}=state.me.position;
  return JSON.stringify([state.me.id,state.generation,state.epoch,origin,column,row,target,state.me.worldDestination?.revision]);
}

/** 지도 선과 보행 버튼은 같은 조회 결과를 사용한다. 재접속·전투·목적지 변경 전 응답은 폐기한다. */
export function useWorldRoutes(client:Client,origin:string,target:string) {
  const key=routeKey(client,origin,target);
  const [reply,setReply]=useState<RouteReply>();
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setReply(undefined);
    if (!key) return;
    void client.request(ROUTE_QUERY+encodeURIComponent(target)).then((quote:Quote)=>{
      if (!active || routeKey(client,origin,target)!==key) return;
      const position=client.state!.me.position;
      const valid=quote.origin===origin && quote.destination===target &&
        quote.position?.column===position.column && quote.position?.row===position.row &&
        Array.isArray(quote.options);
      setReply(valid ? {key,quote} : {key});
    }).catch(()=>{if(active)setReply({key})});
    return ()=>{active=false};
  },[client,key,attempt]);
  return {
    quote:reply?.key===key ? reply?.quote : undefined,
    failed:reply?.key===key && !reply?.quote,
    retry:()=>{setReply(undefined);setAttempt(attempt+1)},
    current:()=>!!key && key===routeKey(client,origin,target),
  };
}

/** 지도와 현장 출구가 같은 판본일 때만 경로와 보행을 함께 제공한다. */
export function routeLines(nodes:WorldMapNode[], exits:Exit[], origin:string, target:string, quote?:Quote) {
  const byId=new Map(nodes.map(node=>[node.id,node]));
  if (!quote || quote.origin!==origin || quote.destination!==target) return [];
  const lines:WorldMapNode[][]=[];
  for (const option of quote.options) {
    if (!Array.isArray(option?.maps) || option.maps.at(-1)!==target) return [];
    const exit=exits.find(gate=>gate.id===option.economy?.firstExit && gate.target===option.maps[0]);
    if (!exit || (option.protected && option.protected.firstExit!==exit.id)) return [];
    const line:WorldMapNode[]=[];
    let previous=byId.get(origin);
    for (const id of option.maps) {
      const node=byId.get(id);
      if (!node || !previous?.connections.some(link=>link.target===id)) return [];
      line.push(node);
      previous=node;
    }
    lines.push(line);
  }
  return lines;
}

type Props = {
  routes:ReturnType<typeof useWorldRoutes>; nodes:WorldMapNode[]; exits:Exit[];
  disabled?:boolean; start:(exit:Exit,steps:Position[])=>void;
};

export function WorldRouteComparison({routes,nodes,exits,disabled,start}:Props) {
  const {t,locale}=useTranslation();
  const {quote,failed,retry,current}=routes;
  if(failed || quote?.options.length===0) return <p role="status">
    {t('journal.destinationUnavailable')} <button class="secondary" onClick={retry}>{t('app.routeRetry')}</button>
  </p>;
  if(!quote || !current()) return <p role="status">{t('app.routeCalculating')}</p>;
  const name=(id:string)=>nodes.find(node=>node.id===id)?.nameTranslations[locale]??id;
  const describe=(route:Route, safe:boolean)=>{
    const exit=exits.find(gate=>gate.id===route.firstExit);
    return <div>
      <strong>{t(safe?'app.routeProtected':'app.routeEconomy')}</strong>
      <p>{t('app.routeEstimate',{steps:route.steps,expected:route.expectedFp.toFixed(2),maximum:route.maximumFp})}</p>
      {route.exposedMaps.length>0 && <p class="is-warning">{t('app.routeExposure',{maps:route.exposedMaps.map(name).join(', ')})}</p>}
      {exit && <button class="secondary" disabled={disabled} onClick={()=>{if(current()) start(exit,route.firstWalk)}}>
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
