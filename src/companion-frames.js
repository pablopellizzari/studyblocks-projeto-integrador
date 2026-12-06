import liaUrl from './assets/pet/companions/lia-atlas.png';
import niloUrl from './assets/pet/companions/nilo-atlas.png';
import coraUrl from './assets/pet/companions/cora-atlas.png';
import teoUrl from './assets/pet/companions/teo-atlas.png';
import suzuUrl from './assets/pet/companions/suzu-v1-atlas.png';
import oakUrl from './assets/pet/companions/oak-v1-atlas.png';
import oakDrinkUrl from './assets/pet/companions/oak-drink-atlas.png';
import lia from './assets/pet/companions/lia.json';
import nilo from './assets/pet/companions/nilo.json';
import cora from './assets/pet/companions/cora.json';
import teo from './assets/pet/companions/teo.json';
import suzu from './assets/pet/companions/suzu-v1.json';
import oak from './assets/pet/companions/oak-v1.json';
import oakDrink from './assets/pet/companions/oak-drink.json';
import { composeBlink } from './pet-motion.js';
import { cleanCompanionPixels } from './companion-palette.js';

export const COMPANION_EYES={
  lia:[{x:79,y:99,width:44,height:37},{x:130,y:93,width:51,height:42}],
  nilo:[{x:79,y:103,width:45,height:36},{x:130,y:98,width:50,height:40}],
  cora:[{x:79,y:101,width:45,height:36},{x:130,y:96,width:52,height:40}],
  teo:[{x:79,y:100,width:46,height:39},{x:130,y:94,width:53,height:43}],
  suzu:[{x:80,y:102,width:44,height:44},{x:129,y:96,width:48,height:45}],
  oak:[{x:80,y:105,width:44,height:42},{x:130,y:98,width:49,height:44}],
};
export const COMPANION_EATING=[{x:112,y:129,width:39,height:52}];
export const COMPANION_DRINKING=[{x:58,y:134,width:86,height:91}];
const assets={lia:{url:liaUrl,metadata:lia},nilo:{url:niloUrl,metadata:nilo},cora:{url:coraUrl,metadata:cora},teo:{url:teoUrl,metadata:teo},suzu:{url:suzuUrl,metadata:suzu},oak:{url:oakUrl,metadata:oak},'oak-drink':{url:oakDrinkUrl,metadata:oakDrink}};
const images=new Map(),baseFrames=new Map(),frames=new Map();
const poseIndex={idle:0,sleep:2,starting:3,celebrate:3,focus:4,folded:4,idea:5,scientist:6,eat:7};
function load(id){
  if(!images.has(id))images.set(id,(async()=>{const image=new Image();image.src=assets[id].url;await image.decode();return image;})());
  return images.get(id);
}
function normalized(id,index){
  const key=id+':'+index;
  if(!baseFrames.has(key))baseFrames.set(key,(async()=>{
    const image=await load(id),metadata=assets[id].metadata,frame=metadata.frames[index];
    const source=document.createElement('canvas');source.width=frame.width;source.height=frame.height;
    const sourceContext=source.getContext('2d',{willReadFrequently:true});
    sourceContext.drawImage(image,frame.x,frame.y,frame.width,frame.height,0,0,frame.width,frame.height);
    const pixels=sourceContext.getImageData(0,0,frame.width,frame.height);
    pixels.data.set(cleanCompanionPixels(pixels.data,{preserveOpaqueRed:id.startsWith('oak')}));sourceContext.putImageData(pixels,0,0);
    const output=document.createElement('canvas');output.width=256;output.height=320;
    const context=output.getContext('2d',{willReadFrequently:true});context.imageSmoothingEnabled=false;
    const scale=metadata.characterHeight/frame.height;
    const x=Math.round(128-(frame.anchorX-frame.x)*scale);
    context.drawImage(source,x,18,Math.round(frame.width*scale),292);
    return output;
  })());
  return baseFrames.get(key);
}
function compose(base,frame,regions){
  const output=document.createElement('canvas');output.width=256;output.height=320;
  const context=output.getContext('2d',{willReadFrequently:true});
  const pixels=base.getContext('2d',{willReadFrequently:true}).getImageData(0,0,256,320);
  const source=frame.getContext('2d',{willReadFrequently:true}).getImageData(0,0,256,320);
  pixels.data.set(composeBlink(pixels.data,source.data,256,320,regions));context.putImageData(pixels,0,0);
  return output;
}
export function companionFrameImage(id,pose,index=0){
  const key=id+':'+pose+':'+index;
  if(!frames.has(key))frames.set(key,(async()=>{
    if(id==='oak'&&pose==='eat'){
      const resting=await normalized('oak-drink',0);
      if(index===3)return compose(resting,await normalized(id,1),COMPANION_EYES[id]);
      if(index===0)return resting;
      const sipping=await normalized('oak-drink',1),output=document.createElement('canvas');output.width=256;output.height=320;
      const context=output.getContext('2d');context.drawImage(resting,0,0);
      for(const r of COMPANION_DRINKING){context.clearRect(r.x,r.y,r.width,r.height);context.drawImage(sipping,r.x,r.y,r.width,r.height,r.x,r.y,r.width,r.height);}
      return output;
    }
    const base=await normalized(id,poseIndex[pose]??0);
    if(pose==='eat'){
      const chewed=index?compose(base,await normalized(id,8),COMPANION_EATING):base;
      return index===3?compose(chewed,await normalized(id,1),COMPANION_EYES[id]):chewed;
    }
    if(index===1&&pose!=='sleep')return compose(base,await normalized(id,1),COMPANION_EYES[id]);
    return base;
  })());
  return frames.get(key);
}
