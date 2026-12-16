// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-sprites.yaml에서 관리한다.
import selectedSheetMetadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/idle/idle-26frames-v1.animation.json';
import selectedSourceMetadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/idle/idle-26frames-v1.source.json';
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/idle/idle-26frames-v1.png',import.meta.url).href;
