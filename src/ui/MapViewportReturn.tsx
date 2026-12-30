import {useEffect,useRef,useState} from 'preact/hooks';
import type {RefObject} from 'preact';
import {readMapViewportStatus,subscribeMapViewportStatus} from '../game/mapViewportRendering';
import {useTranslation} from '../i18n';
import {MAP_VIEWPORT_STATUS} from '../game/viewportStatus';

const COMPACT_WORLD_LAYOUT = '(max-width: 1024px)';

// 작은 화면에서 필드만 독립적으로 스크롤하므로 복귀 안내를 스크롤 영역 밖에 둔다.
export function useCompactWorldLayout() {
  const [compact, setCompact] = useState(() => window.matchMedia(COMPACT_WORLD_LAYOUT).matches);
  useEffect(() => {
    const query = window.matchMedia(COMPACT_WORLD_LAYOUT);
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return compact;
}

export function MapViewportReturn({currentMapReference}:{currentMapReference:RefObject<HTMLDivElement>}){
  const {t:translateMapMessage}=useTranslation();
  const [currentViewportStatus,setCurrentViewportStatus]=useState(readMapViewportStatus);
  useEffect(()=>subscribeMapViewportStatus(()=>setCurrentViewportStatus(readMapViewportStatus())),[]);
  const pendingMapFocus=useRef(false);
  useEffect(()=>{if(currentViewportStatus===MAP_VIEWPORT_STATUS.active&&pendingMapFocus.current){pendingMapFocus.current=false;currentMapReference.current?.focus({preventScroll:true});}},[currentViewportStatus]);
  const mapOutsideViewport=currentViewportStatus===MAP_VIEWPORT_STATUS.suspended;
  return mapOutsideViewport?<aside class="map-viewport-notice" aria-label={translateMapMessage('app.mapRenderingSuspended')}><p role="status">{translateMapMessage('app.mapRenderingSuspended')}</p><button class="map-viewport-return secondary" onClick={()=>{
    pendingMapFocus.current=true;
    currentMapReference.current?.scrollIntoView({block:'center',behavior:'instant'});
  }}>{translateMapMessage('app.returnToMap')}</button></aside>:null;
}
