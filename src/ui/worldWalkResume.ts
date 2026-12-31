import {cityWalkLayoutChanged} from './cityWalkLayout';
import type {Position,State} from '../client/types';
import type {TravelConnection} from './fieldTravel';
import {sameCell} from './fieldNavigation';
import {remainingWorldWalk,type WorldWalkDisplay} from './worldWalkDisplay';

type Display = NonNullable<WorldWalkDisplay>;
type Context = {state:State|null;tokens:{user_id?:string}|null|undefined};

// 승인된 위치와 실제 전송한 다음 한 칸 이외의 위치로는 건너뛰거나 되감지 않는다.
export function trackWorldWalk(display:Display,client:Context,connection:TravelConnection) {
  const tokens=client.tokens;
  const initialWalkState=client.state;
  const owner=tokens?.user_id;
  const revision=connection.revision;
  const location=client.state?.location.id;
  const interruption=client.state?.me.lastFieldInterruption?.battleId;
  let confirmed=0;
  let sent=false;
  let invalid=false;
  const exit=display.cells[display.cells.length-1];
  function visibleRoute(state:State|null,selection:Position|null) {
    if (invalid || !state?.me.openWorldOnly || cityWalkLayoutChanged(initialWalkState,state) || !connection.online ||
        connection.revision!==revision || client.tokens!==tokens || client.tokens?.user_id!==owner || state.location.id!==location ||
        state.me.lastFieldInterruption?.battleId!==interruption || state.reservation ||
        !sameCell(state.me.position,display.cells[confirmed])) return;
    if (selection && (('id' in selection && selection.id!==display.exit) ||
        ('target' in selection && selection.target!==display.target))) return;
    return remainingWorldWalk(display,state,selection);
  }
  // 새 장면이 준비되는 동안에는 표시만 복원하고 명령은 로딩 종료 후 허용한다.
  function remaining(state:State|null,selection:Position|null) {
    return connection.ready ? visibleRoute(state,selection) : undefined;
  }
  function authorize(state:State,step:Position) {
    const next=remaining(state,exit)?.[0];
    if (sent || !next || !sameCell(next,step)) return false;
    sent=true;
    return true;
  }
  function observe(state:State) {
    if (sent && display.cells[confirmed+1] && sameCell(state.me.position,display.cells[confirmed+1])) {
      confirmed++;
      sent=false;
    }
    if (!visibleRoute(state,exit)) invalid=true;
    return !invalid;
  }
  return {display,exit,visibleRoute,remaining,authorize,observe,
    arrived:()=>confirmed===display.cells.length-1,
    pause:()=>{sent=false;},
    invalidate:()=>{invalid=true;},
  };
}
export type WorldWalk = ReturnType<typeof trackWorldWalk>;

// undefined는 수동 선택, null은 무효화된 안내다. 후자는 일반 경로로 재계산하지 않는다.
export function guidedSteps(walk:WorldWalk|undefined,state:State,selected:Position|null) {
  return walk ? walk.remaining(state,selected) ?? null : undefined;
}
