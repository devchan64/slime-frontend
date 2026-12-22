// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/longsword-slash/slash-v1.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":249,"gameBodyHeight":80,"bodyReference":{"frameId":"slash.0","headY":133}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-slash/slash-v1.png',import.meta.url).href;
