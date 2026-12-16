import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {parse} from 'yaml';
import {readAsset} from '../scripts/animation-ledger.mjs';

const root=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
const lock=parse(readFileSync(new URL('../sprite-assets.lock.yaml',import.meta.url),'utf8'));
const hashes=new Map(lock.files.map(file=>[file.source_path,file.sha256]));
export function lockedAnimation(path){
  return JSON.parse(readAsset(root,path,hashes.get(path)));
}
export function actorDocument(name){
  return parse(readFileSync(new URL('../../slime-assets/ledger/actors/'+name+'.yaml',import.meta.url),'utf8'));
}
