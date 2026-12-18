// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-ledger.lock.yaml에서 관리한다.
import {sheets} from './ledger.generated';
const selectedSheetMetadata=sheets['assets/characters/default/animations/light-leather/rest/rest-32frames-v1.animation.json'];
const selectedSourceMetadata={"referenceBodyHeight":248.36288659793814,"gameBodyHeight":80,"bodyReference":{"frameId":"down_right.0","headY":3.0391752577319586}};
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/rest/rest-32frames-v1.png',import.meta.url).href;
