import type Phaser from 'phaser';
import scenery from '../terrain/scenery.asset-list.yaml';
import {DEPOT_ROOM_KIND, depotRoom} from './battleBackgroundSelection.mjs';



type Room = NonNullable<ReturnType<typeof depotRoom>>;
const cargo = [scenery.town_delivery_crates_v1, scenery.town_salt_barrels_v1,
  scenery.town_rope_crates_v1, scenery.town_grain_sacks_v1,
  scenery.town_ore_basket_v1, scenery.town_repair_rack_v1];

const backgrounds: Record<Room,string> = {
  passage: new URL('../../../../slime-assets/assets/backgrounds/battle/depot-passage-main.png',import.meta.url).href,
  corridor: new URL('../../../../slime-assets/assets/backgrounds/battle/depot-corridor-main.png',import.meta.url).href,
};

export function preloadDepot(scene: Phaser.Scene) {
  cargo.forEach((url,i)=>scene.load.image('depot-prop-'+i,url));
  for(const [room,url] of Object.entries(backgrounds)) scene.load.image('depot-'+room,url);
}

export function depotBackdrop(room: Room) {
  return 'depot-'+room;
}

// 전술판의 뒤쪽 두 변을 따라 벽을 세운다. 근접 연출은 별도 정면 삽화를 쓴다.
export function depotTerrain(scene:Phaser.Scene,room:Room,columns:number,rows:number) {
  const key=`depot-floor-${room}-${columns}-${rows}`;
  if(scene.textures.exists(key)) return key;
  const width=(columns+rows+12)*48;
  const height=(columns+rows+16)*24;
  const canvas=scene.textures.createCanvas(key,width,height)!;
  const ctx=canvas.context;
  const warm=room===DEPOT_ROOM_KIND.passage;
  const x=(c:number,r:number)=>width/2+48*(c-r-(columns-rows)/2);
  const y=(c:number,r:number)=>height/2+24*(c+r-(columns+rows)/2);
  ctx.fillStyle=warm?'#513625':'#42383b';
  ctx.fillRect(0,0,width,height);
  ctx.save();
  ctx.transform(48,24,-48,24,x(0,0),y(0,0));
  for(let i=-20;i<columns+20;i++){
    for(let j=-20;j<rows+20;j++){
      ctx.fillStyle=(i+j)%2?'#27151b30':'#ffe2aa09';
      ctx.fillRect(i,j,1,1);
      ctx.fillStyle='#130f1966';
      for(let k=0;k<4;k++)ctx.fillRect(i+k/4,j,.025,1);
      ctx.fillRect(i,j,1,.024);
    }
  }
  // 외곽 바닥과 전투 영역의 경계를 표시한다.
  ctx.strokeStyle='#cb995e';
  ctx.lineWidth=.035;
  ctx.strokeRect(-.025,-.025,columns+.05,rows+.05);
  ctx.restore();
  for(const side of [-1,1]){
    ctx.save();
    ctx.transform(side,.5,0,1,x(-1,-1),y(-1,-1));
    for(let i=0;i*96<width;i++){
      const start=i*96;
      ctx.fillStyle='#241922';
      ctx.fillRect(start,-250,96,250);
      for(let j=0;j<13;j++){
        ctx.fillStyle=warm?(j%2?'#674030':'#714631'):(j%2?'#403642':'#443c4b');
        ctx.fillRect(start,-18*(j+1),96,16);
      }
      ctx.fillStyle='#291d22';
      ctx.fillRect(start,-14,96,14);
      ctx.fillRect(start,-224,14,224);
      ctx.fillStyle='#926344';
      ctx.fillRect(start+2,-224,6,218);
      for(const h of [-34,-108]){
        ctx.fillStyle='#151923';
        ctx.fillRect(start-1,h,16,8);
        ctx.fillStyle='#c59357';
        ctx.fillRect(start+5,h+3,3,3);
      }
      if(i%2===0){
        ctx.fillStyle='#251d24';
        ctx.fillRect(start+26,-94,56,62);
        ctx.fillStyle=warm?'#ffc478':'#80b6d9';
        for(let j=0;j<3;j++)ctx.fillRect(start+31+j*16,-89,13,51);
        const glow=ctx.createRadialGradient(start+54,-60,6,start+54,-60,90);
        glow.addColorStop(0,warm?'#ffbf5566':'#689af766');
        glow.addColorStop(1,'#00000000');
        ctx.fillStyle=glow;
        ctx.fillRect(start-36,-150,180,180);
      }
    }
    ctx.restore();
  }
  // 외곽 소품은 전술판에서 한 칸 떨어진 띠에만 두고 접지점을 맞춘다.
  for(const [index,c,r] of [[0,-.5,1.5],[1,1.5,-.5],[2,columns-1.5,-.5],
    [3,-.5,rows-1.5],[4,columns+1.5,1],[2,1,rows+1.5]]){
    const image=scene.textures.get('depot-prop-'+index).getSourceImage() as HTMLImageElement;
    const scale=Math.min(53/image.width,44/image.height);
    const w=image.width*scale,h=image.height*scale;
    ctx.fillStyle='#120e1666';
    ctx.beginPath();ctx.ellipse(x(c,r),y(c,r),w*.46,7,0,0,Math.PI*2);ctx.fill();
    ctx.drawImage(image,x(c,r)-w/2,y(c,r)-h+5,w,h);
  }
  const shade=ctx.createRadialGradient(width/2,height/2,width*.18,width/2,height/2,width*.54);
  shade.addColorStop(0,'#130f1900');
  shade.addColorStop(1,'#0b0914bb');
  ctx.fillStyle=shade;
  ctx.fillRect(0,0,width,height);
  canvas.refresh();
  return key;
}
