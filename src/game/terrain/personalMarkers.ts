import type Phaser from 'phaser';
import type { PersonalFieldMarker } from '../../client/types';
import {WORLD_WORKSHOP_ITEMS} from '../../client/worldWorkshopItems';

export function isIncense(marker: PersonalFieldMarker) {
  return marker.definitionId === WORLD_WORKSHOP_ITEMS.monsterIncenseItem;
}

export function activeMarkers(markers: PersonalFieldMarker[] | undefined, channel: string, now: number) {
  return (markers ?? []).filter(marker => marker.mapId === channel && marker.createdAt <= now && now < marker.expiresAt);
}
export const LIGHT_MARKER_KIND = 'LIGHT';


const PERSONAL_MARKER_STYLE = {routeColor:0x8ee4cf,lightColor:0xffd77b,lineWidth:3,radius:9,glowRadius:20,glowAlpha:0.16};

export function drawPersonalMarker(currentRenderScene: Phaser.Scene,currentMarkerRecord: PersonalFieldMarker,currentProjectedPosition: {x:number;y:number}) {
  const currentMarkerGraphic = currentRenderScene.add.graphics({x:currentProjectedPosition.x,y:currentProjectedPosition.y});
  if (isIncense(currentMarkerRecord)) {
    currentMarkerGraphic.lineStyle(4,0x341a38,1).strokeCircle(0,0,15);
    currentMarkerGraphic.lineStyle(2,0xffbf64,1).strokeCircle(0,0,15);
    currentMarkerGraphic.fillStyle(0xffbf64,1).fillTriangle(-8,-3,8,-3,0,5);
    for (const x of [-5,0,5]) currentMarkerGraphic.lineBetween(x,-6,x+2,-11);
    return currentMarkerGraphic;
  }
  const currentMarkerColor = currentMarkerRecord.kind === LIGHT_MARKER_KIND ? PERSONAL_MARKER_STYLE.lightColor : PERSONAL_MARKER_STYLE.routeColor;
  currentMarkerGraphic.lineStyle(PERSONAL_MARKER_STYLE.lineWidth,currentMarkerColor,1);
  if (currentMarkerRecord.kind === LIGHT_MARKER_KIND) {
    currentMarkerGraphic.fillStyle(currentMarkerColor,PERSONAL_MARKER_STYLE.glowAlpha);
    currentMarkerGraphic.fillCircle(0,0,PERSONAL_MARKER_STYLE.glowRadius);
    currentMarkerGraphic.strokeCircle(0,0,PERSONAL_MARKER_STYLE.radius);
  } else {
    currentMarkerGraphic.strokeTriangle(0,-PERSONAL_MARKER_STYLE.radius,PERSONAL_MARKER_STYLE.radius,PERSONAL_MARKER_STYLE.radius,
      -PERSONAL_MARKER_STYLE.radius,PERSONAL_MARKER_STYLE.radius);
  }
  return currentMarkerGraphic;
}
