import type { BattleMaterial } from './types';

/** 이전 전투 응답에는 번역이나 이름 없이 재료 ID와 수량만 남아 있을 수 있다. */
export function battleMaterialName(material: BattleMaterial, locale: 'ko' | 'en'): string {
  const names = material.nameTranslations;
  const candidates = [names?.[locale], material.name, names?.ko, names?.en];
  return candidates.find(value => typeof value === 'string' && value.trim()) ?? material.materialId;
}
