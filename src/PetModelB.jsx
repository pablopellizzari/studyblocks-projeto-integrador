import React, { useEffect, useMemo, useRef, useState } from 'react';
import atlasUrl from './assets/pet/model-b-source.png?inline';
import blinkUrl from './assets/pet/model-b-blink-v2.png?inline';
import sleepUrl from './assets/pet/model-b-sleep-v2.png?inline';
import foldedUrl from './assets/pet/extra/folded.png';
import scientistUrl from './assets/pet/extra/scientist.png';
import ideaUrl from './assets/pet/extra/idea.png';
import eatUrl from './assets/pet/extra/eat.png';
import eatShortUrl from './assets/pet/extra/eat-short.png';
import eatChewUrl from './assets/pet/extra/eat-chew.png';
import extraFrames from './assets/pet/extra/frames.json';
import metadata from './assets/pet/model-b.json';
import { renderPalette, EATING_PROP_REGIONS } from './pet-renderer.js';
import { LOOPS, POSES, EYE_REGIONS, animationStep, composeBlink, composeEating } from './pet-motion.js';
import { usePetInteraction } from './usePetInteraction.js';
import './model-b.css';

const DESCRIPTIONS={idle:'pronta para estudar',starting:'piscando e fazendo um gesto de vitória',resuming:'acenando para retomar o foco',focus:'concentrada de braços cruzados',paused:'dormindo tranquilamente durante a pausa',rest:'comendo macarrão de copo durante o descanso',celebrate:'comemorando com os braços levantados',overtime:'de braços cruzados, esperando você encerrar o bloco',hover:'com o indicador levantado, teve uma ideia',pressed:'fazendo sua pose de cientista'};
const EXTRA_URLS={folded:foldedUrl,scientist:scientistUrl,idea:ideaUrl,eat:eatUrl,'eat-short':eatShortUrl,'eat-chew':eatChewUrl};
const frameCache=new Map();
const sourceCache=new Map();
function loadSource(url=atlasUrl){
  if(!sourceCache.has(url))sourceCache.set(url,(async()=>{const image=new Image();image.src=url;await image.decode();return image;})());
  return sourceCache.get(url);
}

function normalizedFrame(image,frame,protectedRegions=[]) {
  const crop=document.createElement('canvas');crop.width=frame.width;crop.height=frame.height;
  const cropContext=crop.getContext('2d',{willReadFrequently:true});
  cropContext.drawImage(image,frame.x,frame.y,frame.width,frame.height,0,0,frame.width,frame.height);
  const original=cropContext.getImageData(0,0,frame.width,frame.height);
  original.data.set(renderPalette(original.data,frame.width,frame.height,{protectedRegions}));cropContext.putImageData(original,0,0);
  const output=document.createElement('canvas');output.width=metadata.width;output.height=metadata.height;
  const context=output.getContext('2d');context.imageSmoothingEnabled=false;
  const scale=metadata.characterHeight/frame.height;
  const x=metadata.width/2-(frame.anchorX-frame.x)*scale,y=metadata.baseline-metadata.characterHeight;
  context.drawImage(crop,Math.round(x),y,Math.round(frame.width*scale),metadata.characterHeight);
  return output;
}

async function blinkFrame(base,pose) {
  const image=await loadSource(blinkUrl),closed=document.createElement('canvas');
  closed.width=metadata.width;closed.height=metadata.height;
  const context=closed.getContext('2d',{willReadFrequently:true});context.imageSmoothingEnabled=false;
  context.drawImage(image,pose==='focus'?2:0,0,metadata.width,metadata.height);
  if(EXTRA_URLS[pose]) {
    const source=document.createElement('canvas');source.width=metadata.width;source.height=metadata.height;
    source.getContext('2d').drawImage(closed,0,0);context.clearRect(0,0,metadata.width,metadata.height);context.drawImage(base,0,0);
    const sourceEyes=EYE_REGIONS.idle;
    EYE_REGIONS[pose].forEach((region,i)=>{
      const from=pose==='eat'?sourceEyes[i]:sourceEyes[1];
      context.drawImage(source,from.x,from.y,from.width,from.height,region.x,region.y,region.width,region.height);
    });
  }
  const pixels=context.getImageData(0,0,metadata.width,metadata.height);
  // Standalone eye frames need the same matte cleanup as the base.
  if(!EXTRA_URLS[pose])pixels.data.set(renderPalette(pixels.data,metadata.width,metadata.height));
  const original=base.getContext('2d',{willReadFrequently:true}).getImageData(0,0,metadata.width,metadata.height);
  original.data.set(composeBlink(original.data,pixels.data,metadata.width,metadata.height,EYE_REGIONS[pose]));
  context.putImageData(original,0,0);return closed;
}
export function frameImage(pose,index){
  const key=`${pose}:${index}`;
  if(!frameCache.has(key)) frameCache.set(key,(async()=>{
    if(EYE_REGIONS[pose]&&pose!=='eat'&&index===1)return blinkFrame(await frameImage(pose,0),pose);
    if(pose==='eat'&&index===3)return blinkFrame(await frameImage('eat',2),'eat');
    if(EXTRA_URLS[pose]) {
      const frameName=pose==='eat'&&index>0?(index===1?'eat-short':'eat-chew'):pose;
      const image=await loadSource(EXTRA_URLS[frameName]);
      const output=normalizedFrame(image,extraFrames[frameName],pose==='eat'?EATING_PROP_REGIONS:[]);
      if(pose==='eat'&&index>0) {
        const base=await frameImage('eat',0),context=output.getContext('2d',{willReadFrequently:true});
        const pixels=context.getImageData(0,0,metadata.width,metadata.height);
        const stable=base.getContext('2d',{willReadFrequently:true}).getImageData(0,0,metadata.width,metadata.height);
        pixels.data.set(composeEating(stable.data,pixels.data,metadata.width,metadata.height));context.putImageData(pixels,0,0);
      }
      return output;
    }
    if(pose==='sleep'){
      const image=await loadSource(sleepUrl),box={x:105,y:87,width:961,height:1265};
      const crop=document.createElement('canvas');crop.width=box.width;crop.height=box.height;
      const cropContext=crop.getContext('2d',{willReadFrequently:true});cropContext.drawImage(image,box.x,box.y,box.width,box.height,0,0,box.width,box.height);
      const pixels=cropContext.getImageData(0,0,box.width,box.height);pixels.data.set(renderPalette(pixels.data,box.width,box.height));cropContext.putImageData(pixels,0,0);
      const output=document.createElement('canvas');output.width=metadata.width;output.height=metadata.height;
      const context=output.getContext('2d');context.imageSmoothingEnabled=false;
      const width=Math.round(box.width*metadata.characterHeight/box.height);
      context.drawImage(crop,Math.round((metadata.width-width)/2),metadata.baseline-metadata.characterHeight,width,metadata.characterHeight);return output;
    }
    const image=await loadSource(),frame=metadata.frames[pose][index];
    const crop=document.createElement('canvas');crop.width=frame.width;crop.height=frame.height;
    const cropContext=crop.getContext('2d',{willReadFrequently:true});
    cropContext.drawImage(image,frame.x,frame.y,frame.width,frame.height,0,0,frame.width,frame.height);
    const original=cropContext.getImageData(0,0,frame.width,frame.height);
    original.data.set(renderPalette(original.data,frame.width,frame.height));cropContext.putImageData(original,0,0);
    const output=document.createElement('canvas');output.width=metadata.width;output.height=metadata.height;
    const context=output.getContext('2d');context.imageSmoothingEnabled=false;
    const scale=metadata.characterHeight/frame.height;
    const x=metadata.width/2-(frame.anchorX-frame.x)*scale,y=metadata.baseline-frame.height*scale;
    context.drawImage(crop,Math.round(x),Math.round(y),Math.round(frame.width*scale),metadata.characterHeight);
    return output;
  })());
  return frameCache.get(key);
}

export function Pet({mood:baseMood='idle',name='Chris',className='',reducedMotion=false,reactionAt,interactive=false,pressEnabled=true,draggable=false,onError,frameProvider=frameImage,model='b',animationLoops=LOOPS,restDescription}){
  const canvas=useRef(null),[ready,setReady]=useState(false),[frame,setFrame]=useState(0),[error,setError]=useState(false);
  const {mood,canPress,pressed,dragging,mode:interaction,handlers}=usePetInteraction({baseMood,interactive,pressEnabled,draggable,onError});
  const [systemReduced,setSystemReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pose=POSES[mood]||'idle',still=reducedMotion||systemReduced;
  const loop=animationLoops[mood]||LOOPS.idle,reactionTime=loop.repeat?undefined:reactionAt;
  const effectOffset=useMemo(()=>`${-Math.max(0,Date.now()-(reactionTime??Date.now()))}ms`,[mood,reactionTime]);
  useEffect(()=>{const media=window.matchMedia('(prefers-reduced-motion: reduce)'),change=()=>setSystemReduced(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
  useEffect(()=>{
    if(!interactive)return;
    const warm=setTimeout(()=>{for(const pose of ['idea','scientist','folded','eat'])frameProvider(pose,0).catch(()=>{});},250);
    return()=>clearTimeout(warm);
  },[interactive,frameProvider]);
  useEffect(()=>{
    let canceled=false,timer;setReady(false);setError(false);
    const restVariation=()=>Math.floor(Math.random()*((loop.jitter||0)+1));
    let origin=reactionTime??Date.now(),extraRest=restVariation();
    const draw=async()=>{
      const age=Date.now()-origin,total=loop.durations.reduce((sum,ms)=>sum+ms,0)+extraRest;
      if(loop.repeat&&age>=total){origin=Date.now();extraRest=restVariation();}
      const step=animationStep(loop,Date.now()-origin,extraRest),index=still?0:step.frame;
      try{
        const image=await frameProvider(pose,index);
        if(canceled||!canvas.current)return;
        const context=canvas.current.getContext('2d');context.clearRect(0,0,metadata.width,metadata.height);context.drawImage(image,0,0);
        setFrame(index);setReady(true);
        if(!still&&step.delay!==null)timer=setTimeout(draw,Math.max(1,step.delay));
      }catch{if(!canceled){setError(true);setReady(false);}}
    };
    draw();return()=>{canceled=true;clearTimeout(timer);};
  },[pose,mood,still,reactionTime,loop,frameProvider]);
  return <div className={`pixel-pet pet-v2 pet-model-b mood-${mood} ${still?'pet-still':''} ${interactive?'pet-interactive':''} ${canPress?'pet-pressable':''} ${draggable?'pet-draggable':''} ${dragging?'pet-dragging':''} ${className}`} style={{'--reaction-offset':effectOffset}} data-model={model} data-pose={mood} data-base-pose={baseMood} data-sprite={pose} data-frame={frame} data-ready={ready} data-motion={still?'reduced':'animated'} data-interaction={interaction} data-dragging={dragging} data-draggable={draggable}
    role={canPress?'button':undefined} tabIndex={canPress?0:undefined} aria-label={canPress?`Interagir com ${name}`:undefined} aria-pressed={canPress?pressed:undefined}
    {...handlers}>
    <div className="sprite-reaction"><canvas ref={canvas} className="pet-body sprite-art" width={metadata.width} height={metadata.height} role="img" aria-label={`${name}, ${mood==='rest'&&restDescription?restDescription:DESCRIPTIONS[mood]||DESCRIPTIONS.idle}`}/></div>
    {mood==='celebrate'?<svg className="model-b-effects sprite-celebration" viewBox="0 0 256 320" shapeRendering="crispEdges" aria-hidden="true"><g fill="#f1d58b"><path d="M24 60h6v10h10v6H30v10h-6V76H14v-6h10zM224 24h5v9h9v5h-9v9h-5v-9h-9v-5h9zM225 180h5v8h8v5h-8v8h-5v-8h-8v-5h8z"/><rect x="49" y="12" width="5" height="5"/></g></svg>:null}
    {mood==='starting'||mood==='resuming'?<svg className="model-b-effects sprite-start-flash" viewBox="0 0 256 320" shapeRendering="crispEdges" aria-hidden="true"><path fill="#f1d58b" d="M26 56h5v9h9v5h-9v9h-5v-9h-9v-5h9z"/></svg>:null}
    {pose==='sleep'?<svg className="model-b-effects sprite-sleep" viewBox="0 0 256 320" shapeRendering="crispEdges" aria-hidden="true"><g fill="#c8b6ed"><path d="M207 54h17v4l-11 12h11v4h-17v-4l11-12h-11zM226 32h13v3l-8 9h8v3h-13v-3l8-9h-8z"/></g></svg>:null}
    {error?<span className="pet-load-error" role="status">Não foi possível carregar o pet.</span>:null}
  </div>;
}
