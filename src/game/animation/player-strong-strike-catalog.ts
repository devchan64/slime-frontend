// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/strong-strike/strong-strike-main.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":158,"gameBodyHeight":80,"bodyReference":{"frameId":"strong-strike.0","headY":95}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/strong-strike/strong-strike-main.png',import.meta.url).href;
