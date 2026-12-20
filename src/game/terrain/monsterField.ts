import {registeredMonsterSources} from '../animation/monster-source-catalog';
import type Phaser from "phaser";
import {resolveMonsterFieldShadow, type MonsterFieldShadow} from "../../../packages/field-renderer/field-renderer.mjs";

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

export function attachMonsterShadow(graphics:Phaser.GameObjects.Graphics, image:Phaser.GameObjects.Image,
  url:string, x:number, y:number, height:number) {
  const source=profiles.get(url);
  if (!source) return false;
  image.setScale(height/source.referenceBodyHeight);
  const shadow=resolveMonsterFieldShadow(source.fieldShadow,height);
  for (const layer of [shadow.outer,shadow.core])
    graphics.fillStyle(shadow.color,layer.alpha).fillEllipse(x,y,layer.width,layer.height);
  return true;
}
