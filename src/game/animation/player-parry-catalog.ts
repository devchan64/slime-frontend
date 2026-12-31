// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/garam/animations/light-leather/parry/parry-main.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":220,"gameBodyHeight":80,"bodyReference":{"frameId":"parry.0","headY":151}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/garam/animations/light-leather/parry/parry-main.png',import.meta.url).href;
