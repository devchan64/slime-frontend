// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/idle/idle-26frames-v1.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":245.35922330097088,"gameBodyHeight":80,"bodyReference":{"frameId":"down_left.20","headY":3.7475728155339807}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/idle/idle-26frames-v1.png',import.meta.url).href;
