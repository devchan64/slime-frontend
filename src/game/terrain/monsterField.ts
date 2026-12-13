import {parse} from "yaml";
import type Phaser from "phaser";
import {resolveMonsterFieldShadow, type MonsterFieldShadow} from "../../../packages/field-renderer/field-renderer.mjs";

// 등록본과 기존 시트는 animationId가 같을 수 있어 실제 선택된 PNG URL로 출처를 연결한다.
const sources = import.meta.glob<string>([
  "../../../../slime-assets/assets/sprites/monsters/standing-v1/*/*.source.yaml",
  "../../../../slime-assets/assets/sprites/monsters/registered/*/idle-*/sheet.source.yaml",
], {eager:true,query:"?raw",import:"default"});
const images = import.meta.glob<string>([
  "../../../../slime-assets/assets/sprites/monsters/standing-v1/*/*.png",
  "../../../../slime-assets/assets/sprites/monsters/registered/*/idle-*/sheet.png",
], {eager:true,query:"?url",import:"default"});
type FieldSource = {referenceBodyHeight:number;fieldShadow:MonsterFieldShadow};
const profiles = new Map<string,FieldSource>();
for (const [path, raw] of Object.entries(sources)) {
  const source = parse(raw);
  const image = images[path.replace(/\.source\.yaml$/, ".png")];
  if (!source?.fieldShadow || !image) continue;
  if (!Number.isFinite(source.referenceBodyHeight) || source.referenceBodyHeight<=0)
    throw new Error("몬스터 원본 기준 높이가 올바르지 않습니다.");
  resolveMonsterFieldShadow(source.fieldShadow,source.gameBodyHeight);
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
