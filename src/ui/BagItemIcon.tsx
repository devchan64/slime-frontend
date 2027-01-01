import {worldWorkshopItemIds} from '../client/worldWorkshopItems';
import {itemThumbnails} from './itemThumbnails';
import type { State } from '../client/types';
const TRAVELER_PERMIT_ICON = 'traveler-permit';

type SupplyKind = NonNullable<State['me']['bag']>['items'][number]['kind'];
type BagIconKind = SupplyKind | 'equipment' | 'permit';

const fallbackByKind: Record<BagIconKind, string> = {
  collection: 'fallback-raw', refined_material: 'fallback-refined', material: 'fallback-component',
  consumable: 'fallback-consumable', equipment: 'fallback-equipment', permit: 'traveler-permit',
};

const bagIconKeys = new Map<string, string>([
  ['boar-bristle', 'boar-bristle'],
  ['clean-water', 'clean-water'],
  ['crab-shell', 'crab-shell'],
  ['crystal-grit', 'crystal-grit'],
  ['ember-ash', 'ember-ash'],
  ['grain', 'grain'],
  ['herb', 'herb'],
  ['hide', 'hide'],
  ['iron-ore', 'iron-ore'],
  ['moth-dust', 'moth-dust'],
  ['protein-jelly', 'protein-jelly'],
  ['rabbit-fiber', 'rabbit-fiber'],
  ['reed-fiber', 'reed-fiber'],
  ['salt', 'salt'],
  ['timber', 'timber'],
  ['moss-shell', 'moss-shell'],
  ['mist-membrane', 'mist-membrane'],
  ['sand-chitin', 'sand-chitin'],
  ['ember-spine', 'ember-spine'],
  ['crystal-wing-fiber', 'crystal-wing-fiber'],
  ['gelatin-low', 'gelatin'],
  ['rabbit-thread-low', 'rabbit-thread'],
  ['reed-thread-low', 'reed-thread'],
  ['moth-pigment-low', 'moth-pigment'],
  ['moth-pigment-medium', 'moth-pigment'],
  ['bristle-thread-low', 'bristle-thread'],
  ['bristle-thread-medium', 'bristle-thread'],
  ['shell-plate-low', 'shell-plate'],
  ['shell-plate-medium', 'shell-plate'],
  ['ash-pigment-low', 'ash-pigment'],
  ['ash-pigment-medium', 'ash-pigment'],
  ['tanned-leather-low', 'tanned-leather'],
  ['tanned-leather-medium', 'tanned-leather'],
  ['tanned-leather-high', 'tanned-leather'],
  ['processed-lumber-low', 'processed-lumber'],
  ['processed-lumber-medium', 'processed-lumber'],
  ['processed-lumber-high', 'processed-lumber'],
  ['refined-crystal-low', 'refined-crystal'],
  ['refined-crystal-medium', 'refined-crystal'],
  ['refined-crystal-high', 'refined-crystal'],
  ['moss-plate-low', 'moss-plate'],
  ['water-essence-low', 'water-essence'],
  ['chitin-plate-low', 'chitin-plate'],
  ['fire-essence-low', 'fire-essence'],
  ['crystal-essence-low', 'crystal-essence'],
  ['iron-ingot-low', 'iron-ingot'],
  ['grain-flour-low', 'grain-flour'],
  ['herb-extract-low', 'herb-extract'],
  ['purified-salt-low', 'purified-salt'],
  ['woven-cloth', 'woven-cloth'],
  ['fiber-cord', 'fiber-cord'],
  ['leather-cord', 'leather-cord'],
  ['clean-bandage', 'clean-bandage'],
  ['cooling-wrap', 'cooling-wrap'],
  ['gel-ration', 'gel-ration'],
  ['herb-poultice', 'herb-poultice'],
  ['salt-broth', 'salt-broth'],
  ['trail-biscuit', 'trail-biscuit'],
  ['trail-chalk', 'trail-chalk'],
  ['scent-sachet', 'scent-sachet'],
  ['moth-lamp', 'moth-lamp'],
  ['iron-longsword', 'iron-sword'],
  ['iron-sword', 'iron-sword'],
  ['leather-vest', 'leather-vest'],
  ['reed-cloak', 'reed-cloak'],
  ['survey-lens', 'survey-lens'],
  ['trail-boots', 'trail-boots'],
  ['training-longsword', 'training-sword'],
  ['training-sword', 'training-sword'],
  ['mist-membrane-cloak', 'mist-membrane-cloak'],
  ['sand-chitin-vest', 'sand-chitin-vest'],
  ['crystal-wing-boots', 'crystal-wing-boots'],
  ['city-citizenship', 'city-citizenship'],
  ['traveler-permit', 'traveler-permit'],
]);

function bagIconUrl(key: string) {
  if (key === TRAVELER_PERMIT_ICON) return new URL('../../../slime-assets/assets/ui/bag-icons/active/traveler-permit-v1.png', import.meta.url).href;
  return new URL(`../../../slime-assets/assets/ui/bag-icons/active/${key}-v1.png`, import.meta.url).href;
}

export function BagItemIcon({itemId, kind}: {itemId: string; kind: BagIconKind}) {
  const fallbackUrl = bagIconUrl(fallbackByKind[kind]);
  const iconKey = bagIconKeys.get(itemId);
  const workshopIconUrl = worldWorkshopItemIds.has(itemId)
    ? new URL(`../../../slime-assets/assets/ui/bag-icons/active/${itemId}-main.png`, import.meta.url).href
    : undefined;
  return <img class="bag-item-icon" width={48} height={48} alt=""
    src={workshopIconUrl ?? itemThumbnails.get(itemId) ?? (iconKey ? bagIconUrl(iconKey) : fallbackUrl)}
    onError={event => {
      if (event.currentTarget.src !== fallbackUrl) event.currentTarget.src = fallbackUrl;
    }} />;
}
