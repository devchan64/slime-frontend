import {parse} from 'yaml';

export type BattleShadowSettings = {width:number;height:number;opacity:number};
export const DEFAULT_BATTLE_SPRITE_SHADOW:BattleShadowSettings = {width:0.48,height:0.1,opacity:0.45};

/** 출처에 기록된 시트별 전투 그림자를 검증한다. */
export function validateBattleShadowSettings(currentShadowSettings: BattleShadowSettings): BattleShadowSettings {
  if (!currentShadowSettings || Object.keys(currentShadowSettings).sort().join(',') !== 'height,opacity,width'
    || !Number.isFinite(currentShadowSettings.width) || currentShadowSettings.width < 0.05 || currentShadowSettings.width > 3
    || !Number.isFinite(currentShadowSettings.height) || currentShadowSettings.height < 0.01 || currentShadowSettings.height > 1.5
    || !Number.isFinite(currentShadowSettings.opacity) || currentShadowSettings.opacity < 0 || currentShadowSettings.opacity > 1)
    throw new Error('전투 그림자 설정이 허용 범위를 벗어났습니다.');
  return currentShadowSettings;
}
const currentShadowSourceFiles = import.meta.glob<string>('../../../../slime-assets/assets/sprites/monsters/registered/*/*/sheet.source.yaml',{eager:true,query:'?raw',import:'default'});
const currentShadowImageFiles = import.meta.glob<string>('../../../../slime-assets/assets/sprites/monsters/registered/*/*/sheet.png',{eager:true,query:'?url',import:'default'});
const currentShadowProfiles = new Map<string,BattleShadowSettings>();
for (const [currentSourcePath,currentSourceText] of Object.entries(currentShadowSourceFiles)) {
  const currentSourceRecord = parse(currentSourceText);
  const currentImageUrl = currentShadowImageFiles[currentSourcePath.replace(/\.source\.yaml$/,'.png')];
  if (currentSourceRecord?.battleShadow && currentImageUrl)
    currentShadowProfiles.set(new URL(currentImageUrl,import.meta.url).href,validateBattleShadowSettings(currentSourceRecord.battleShadow));
}
export function resolveBattleSpriteShadow(currentImageUrl:string):BattleShadowSettings {
  return currentShadowProfiles.get(new URL(currentImageUrl,import.meta.url).href) ?? DEFAULT_BATTLE_SPRITE_SHADOW;
}
