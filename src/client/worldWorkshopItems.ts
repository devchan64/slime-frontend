export const WORLD_WORKSHOP_ITEMS = Object.freeze({
  dissectionKnifeItem: 'dissection-knife',
  slimePuddingItem: 'slime-pudding',
  reedBootsItem: 'reed-boots',
  portableCampTarp: 'camp-tarp',
  monsterIncenseItem: 'monster-incense',
  starlightScopeItem: 'starlight-scope',
});

export const worldWorkshopItemIds = new Set<string>(Object.values(WORLD_WORKSHOP_ITEMS));
