import {registeredMonsterSources} from '../animation/monster-source-catalog';
import type Phaser from "phaser";
import {drawMonsterFieldShadow,resolveAirShadowSettings,resolveMonsterFieldShadow, type MonsterFieldShadow} from "../../../packages/field-renderer/field-renderer.mjs";

// 등록본과 기존 시트는 animationId가 같을 수 있어 실제 선택된 PNG URL로 출처를 연결한다.
const images = import.meta.glob<string>([
  "../../../../slime-assets/assets/sprites/monsters/standing-v1/*/*.png",
  "../../../../slime-assets/assets/sprites/monsters/registered/*/idle-*/sheet.png",
], {eager:true,query:"?url",import:"default"});
type FieldSource = {referenceBodyHeight:number;fieldShadow:MonsterFieldShadow};
const profiles = new Map<string,FieldSource>();
const currentFieldSources:Record<string,FieldSource & {gameBodyHeight?:number}> = {};
for (const [currentImagePath,currentSourceRecord] of Object.entries(registeredMonsterSources)){
  if ('fieldShadow' in currentSourceRecord && currentSourceRecord.fieldShadow)
    currentFieldSources['../../../../slime-assets/'+currentImagePath]=currentSourceRecord as FieldSource & {gameBodyHeight?:number};
}
for (const [path,source] of Object.entries(currentFieldSources)) {
  const image = images[path];
  if (!source?.fieldShadow || !image) continue;
  if (!Number.isFinite(source.referenceBodyHeight) || source.referenceBodyHeight<=0)
    throw new Error("몬스터 원본 기준 높이가 올바르지 않습니다.");
  // 신장 비율을 쓰는 인간형은 체급 높이가 없다. 실제 그림자는 그릴 때 표시 높이로 계산한다.
  resolveMonsterFieldShadow(source.fieldShadow,source.gameBodyHeight ?? source.referenceBodyHeight);
  profiles.set(new URL(image,import.meta.url).href,source);
}

// 동작별 전투 시트에 별도 설정이 없을 때 같은 종의 대기 시트를 기준으로 삼는다.
export function airShadowForIdleSheet(url:string) {
  return resolveAirShadowSettings(profiles.get(url)?.fieldShadow);
}

export function attachMonsterShadow(graphics:Phaser.GameObjects.Graphics, image:Phaser.GameObjects.Image,
  url:string, x:number, y:number, height:number, outdoor:boolean) {
  const source=profiles.get(url);
  // 전투판도 등록된 지상·비행 그림자를 사용한다. 야외 전용 배율은 전투 이미지에 적용하지 않는다.
  if (!source) return false;
  if (outdoor) image.setScale(height/source.referenceBodyHeight);
  drawMonsterFieldShadow(graphics,{x,y},source.fieldShadow,height);
  return true;
}
