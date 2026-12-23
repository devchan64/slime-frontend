// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/thrust/thrust-main.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":152,"gameBodyHeight":80,"bodyReference":{"frameId":"thrust.0","headY":51}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/thrust/thrust-main.png',import.meta.url).href;
