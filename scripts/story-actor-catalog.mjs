import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parse} from 'yaml';

// 잠금 검사를 통과한 시트만 정적 import로 생성한다. Vite와 검수 번들이 같은 시트를 사용한다.
export function storyActorModule(files,root) {
  const sources=new Map(files.map(item=>[item.source_path,item.sha256]));
  const prefixes=new Set();
  for(const path of sources.keys()){
    const match=path.match(/^(assets\/characters\/[a-z][a-z0-9_-]{0,63}\/animations\/field\/field-v1)\.(png|source\.json|animation\.json)$/);
    if(match)prefixes.add(match[1]);
  }
  if(!prefixes.size)throw Error('등록된 필드 배우가 없습니다.');
  const imports=['// prepare:sprite-assets로 생성. 원본은 sprite-assets.lock.yaml에 등록한다.'];
  const entries=[],names=new Set();
  for(const prefix of [...prefixes].sort()){
    const id=prefix.split('/')[2],i=entries.length;
    for(const suffix of ['.png','.animation.json','.source.json']){
      if(!sources.has(prefix+suffix))throw Error('필드 배우 잠금 누락 '+prefix+suffix);
    }
    const read=suffix=>JSON.parse(readFileSync(resolve(root,prefix+suffix),'utf8'));
    const profile=read('.source.json'),animation=read('.animation.json');
    if(profile.actorId!==id||!profile.displayName||names.has(id)||names.has(profile.displayName)||
       profile.sha256!==sources.get(prefix+'.png')||animation.animationId!=='character.'+id+'.field'||
       !['idle','walk'].every(clip=>profile.clips?.[clip]?.fps>0&&profile.clips[clip].bodyHeight>0&&
         animation.frames.some(frame=>frame.frameId.startsWith(clip+'.'))))
      throw Error('필드 배우 시트와 모션 등록 정보를 확인하세요. '+id);
    names.add(id);names.add(profile.displayName);
    const base='../../../slime-assets/'+prefix;
    imports.push("import animation"+i+" from '"+base+".animation.json';","import profile"+i+" from '"+base+".source.json';");
    entries.push("  {meta:{...animation"+i+",...profile"+i+"},transparent:false,url:()=>new URL('"+base+".png',import.meta.url).href},");
  }
  const walk='assets/characters/yuna/animations/walk/walk-v1';
  if([...sources.keys()].some(path=>path.startsWith(walk))){
    const folder='assets/characters/yuna/animations/walk/';
    for(const path of [walk+'.png',walk+'.animation.json',folder+'source.yaml'])if(!sources.has(path))throw Error('유나 걷기 잠금 누락 '+path);
    const profile=parse(readFileSync(resolve(root,folder+'source.yaml'),'utf8'));
    const animation=JSON.parse(readFileSync(resolve(root,walk+'.animation.json'),'utf8'));
    if(profile.sha256!==sources.get(walk+'.png')||animation.animationId!=='character.yuna.walk'||profile.referenceBodyHeight<=0||!animation.frames?.length||animation.fps!==6)throw Error('유나 걷기 등록 정보를 확인하세요.');
    const base='../../../slime-assets/'+walk;
    imports.push("import yunaWalk from '"+base+".animation.json';");
    entries.push("  {meta:{...yunaWalk,actorId:'yuna',displayName:'유나',frames:[{...yunaWalk.frames[0],frameId:'idle.0'},...yunaWalk.frames.map((frame,index)=>({...frame,frameId:'walk.'+index}))],clips:{idle:{fps:1,bodyHeight:"+profile.referenceBodyHeight+"},walk:{fps:6,bodyHeight:"+profile.referenceBodyHeight+"}}},transparent:true,url:()=>new URL('"+base+".png',import.meta.url).href},");
  }
  return [...imports,'export const actors = [',...entries,'];',''].join('\n');
}

export function prepareStoryActorModule(files,root,output,check){
  const source=storyActorModule(files,root);
  let previous;
  try{previous=readFileSync(output,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  if(source===previous)return;
  if(check)throw Error('npm run prepare:sprite-assets로 필드 배우 목록을 갱신하세요.');
  writeFileSync(output,source);
}
