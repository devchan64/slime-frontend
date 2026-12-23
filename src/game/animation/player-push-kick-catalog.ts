// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/push-kick/push-kick-main.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":157,"gameBodyHeight":80,"bodyReference":{"frameId":"push-kick.0","headY":93}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/push-kick/push-kick-main.png',import.meta.url).href;
