// prepare:sprite-assets로 생성. sprite-assets.lock.yaml과 actor-sprites.yaml에서 관리한다.
import selectedSheetMetadata from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/ready-v1.animation.json';
import {parse} from 'yaml';
import selectedSourceText from '../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/source.yaml?raw';
const selectedSourceMetadata=parse(selectedSourceText);
export {selectedSheetMetadata,selectedSourceMetadata};
export const selectedSheetUrl=new URL('../../../../slime-assets/assets/characters/default/animations/light-leather/longsword-ready/ready-v1.png',import.meta.url).href;
