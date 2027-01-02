import {WORLD_WORKSHOP_ITEMS, worldWorkshopItemIds} from './worldWorkshopItems';
import {WORLD_TRAINING_STAFF} from './worldSeriesContract';
import {BAG_ITEM_KIND} from './production-bag-validation.mjs';
import type {EquipmentInstanceEntry} from './equipment';
import type {BagInventoryPage} from './bag';
import {SUPPORTED_INTERFACE_LOCALE} from '../i18n/supportedLocales';


type Supply = BagInventoryPage['bag']['items'][number];
// 생산 배치도 같은 품목의 설명을 사용한다. 새 품목은 원문을 보존한다.
const englishDescriptions = new Map(Object.entries({
  'trail-biscuit': 'A hard-baked biscuit for the road.',
  [WORLD_WORKSHOP_ITEMS.dissectionKnifeItem]: 'With Dissection learned, ordinary kills get +1 effective Dissection level for material quality only. Drop rates are unchanged.',
  [WORLD_WORKSHOP_ITEMS.slimePuddingItem]: 'A soft pudding made from refined gel. Restores 3 HP.',
  [WORLD_WORKSHOP_ITEMS.reedBootsItem]: 'Reduces the extra movement cost in mud and reed beds by 1 FP when it occurs.',
  [WORLD_WORKSHOP_ITEMS.portableCampTarp]: 'Resting outdoors restores 1 additional HP per minute.',
  [WORLD_WORKSHOP_ITEMS.monsterIncenseItem]: 'Place outdoors. Within two tiles of the marker, aggressive monsters can detect you from one tile farther away.',
  [WORLD_WORKSHOP_ITEMS.starlightScopeItem]: 'Extends your scouting range by one tile if you can scout.',
  'gel-ration': 'A grain ration with cooked slime jelly that tastes like pudding.',
  'trail-chalk': 'Chalk for marking a route on stone.',
  'scent-sachet': 'A fragrant pouch of herbs used to mark a trail.',
  'moth-lamp': 'A single-use light marker filled with glowing moth dust.',
  'clean-bandage': 'Clean cloth for first aid.',
  'cooling-wrap': 'A cool, damp wrap for resting.',
  'herb-poultice': 'A single-use poultice made from crushed riverside herbs.',
  'salt-broth': 'A light broth for travelers.',
  'protein-jelly': 'A slime drop that tastes like pudding when cooked.',
  'hide': 'Tough hide used in crafting.',
  'timber': 'Dry wood from an ancient tree giant.',
  'crystal-wing-fiber': 'Wing fibers used to craft crystal wing boots.',
  'sand-chitin': 'Scorpion chitin used to craft a protective vest.',
  'mist-membrane': 'Frog membrane used to craft a mist cloak.',
  'trail-boots': 'Leather boots with ankle support and layered soles.',
  'reed-cloak': 'A gray-green cloak woven from dried reed fibers.',
  'leather-vest': 'A short vest with open shoulders for ease of movement.',
  'training-longsword': 'A round-tipped practice sword for learning footwork and grip.',
  'survey-lens': 'A crystal lens with a metal rim and a folding handle.',
  'iron-longsword': 'A two-handed iron sword with a workshop stamp on the grip.',
  'crystal-wing-boots': 'Boots woven from crystal wing fibers for extra defense.',
  'mist-membrane-cloak': 'A protective cloak made from mist membranes.',
  'sand-chitin-vest': 'A protective vest made from sand chitin.',
}));

export function inventoryDescription(item: Supply | EquipmentInstanceEntry, locale: 'ko' | 'en'): string {
  if (item.definitionId === WORLD_TRAINING_STAFF) {
    return locale === SUPPORTED_INTERFACE_LOCALE.korean
      ? '오픈월드 기본 지급품입니다. 판매·분해·양도하거나 다음 시즌으로 승계할 수 없습니다.'
      : 'Open World starter gear. Cannot be sold, dismantled, transferred or carried into the next season.';
  }
  if (locale === SUPPORTED_INTERFACE_LOCALE.korean) return item.description;
  const id = item.definitionId ?? ('id' in item ? item.id : undefined);
  const translated = id && englishDescriptions.get(id);
  if (translated) return translated;
  if ('kind' in item) {
    if (item.kind === BAG_ITEM_KIND.refined) return 'Refined material for crafting.';
    if (item.kind === BAG_ITEM_KIND.collection) return 'A monster drop that can be processed into crafting materials.';
    if (item.kind === BAG_ITEM_KIND.material) return 'A material used in crafting.';
  }
  return item.description;
}

const workshopKoreanEffects = new Map<string, string>([
  [WORLD_WORKSHOP_ITEMS.dissectionKnifeItem, '해부를 익히고 장착하면 일반 처치 시 재료 보존 판정에 해부 1레벨을 더합니다. 획득률은 그대로입니다.'],
  [WORLD_WORKSHOP_ITEMS.slimePuddingItem, '먹으면 HP를 3 회복합니다.'],
  [WORLD_WORKSHOP_ITEMS.reedBootsItem, '장착하면 진흙과 갈대밭에서 추가 이동 비용이 발생할 때 1 FP 덜 소모합니다.'],
  [WORLD_WORKSHOP_ITEMS.portableCampTarp, '장착하고 야외에서 휴식하면 분당 HP를 1 더 회복합니다.'],
  [WORLD_WORKSHOP_ITEMS.monsterIncenseItem, '야외에 설치합니다. 표식 두 칸 안에서는 선공 몬스터가 한 칸 더 멀리서 나를 감지합니다.'],
  [WORLD_WORKSHOP_ITEMS.starlightScopeItem, '정찰을 사용할 수 있을 때 장착하면 정찰 거리가 1칸 늘어납니다.'],
]);

// 제작 전에는 기본 효과만 안내한다. 완제품의 성능은 제작 레벨에 따라 달라진다.
const consumableEffects = new Map<string, {ko:string;en:string}>([
  ['clean-bandage',{ko:'응급처치에 사용하는 붕대입니다.',en:'Used for First Aid.'}],
  ['gel-ration',{ko:'기본 HP 회복량 3',en:'Base recovery: 3 HP'}],
  ['trail-biscuit',{ko:'기본 HP 회복량 4',en:'Base recovery: 4 HP'}],
  ['salt-broth',{ko:'기본 HP 회복량 2',en:'Base recovery: 2 HP'}],
  ['cooling-wrap',{ko:'기본 HP 회복량 5',en:'Base recovery: 5 HP'}],
  ['herb-poultice',{ko:'기본 HP 회복량 5',en:'Base recovery: 5 HP'}],
  ['trail-chalk',{ko:'개인 경로 표식 · 기본 120초',en:'Personal route marker · 120s base duration'}],
  ['scent-sachet',{ko:'개인 경로 표식 · 기본 180초',en:'Personal route marker · 180s base duration'}],
  ['moth-lamp',{ko:'마을과 야외에서 내 위치를 빛으로 표시 · 기본 60초',en:'Mark your spot with light in town or outdoors · 60s base duration'}],
]);

export function workshopProductEffect(productIdentifier: string, interfaceLocale: 'ko' | 'en') {
  if (!worldWorkshopItemIds.has(productIdentifier)) return consumableEffects.get(productIdentifier)?.[interfaceLocale];
  const productDescriptions = interfaceLocale === SUPPORTED_INTERFACE_LOCALE.korean
    ? workshopKoreanEffects : englishDescriptions;
  return productDescriptions.get(productIdentifier);
}
