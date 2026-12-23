// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/rising-slash/rising-slash-main.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":160,"gameBodyHeight":80,"bodyReference":{"frameId":"rising-slash.0","headY":90}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/rising-slash/rising-slash-main.png',import.meta.url).href;
