import React, { useMemo } from 'react';
import { Pet as ModelB, frameImage } from './PetModelB.jsx';
import { companionFrameImage } from './companion-frames.js';
import { LOOPS } from './pet-motion.js';

const OAK_LOOPS={...LOOPS,rest:{frames:[0,1,0,3],durations:[4200,1800,2800,140],repeat:true,jitter:1500}};

export function Pet({petId='chris',...props}){
  const provider=useMemo(()=>petId==='chris'?frameImage:(pose,index)=>companionFrameImage(petId,pose,index),[petId]);
  return <ModelB {...props} frameProvider={provider} model={petId==='chris'?'b':petId} animationLoops={petId==='oak'?OAK_LOOPS:LOOPS} restDescription={petId==='oak'?'tomando Dr Pepper durante o descanso':undefined}/>;
}
