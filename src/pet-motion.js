export const REACTION_DURATION={starting:1200,resuming:1200,celebrate:1600};
export const POSES={idle:'idle',starting:'starting',resuming:'starting',focus:'focus',paused:'sleep',rest:'eat',celebrate:'celebrate',overtime:'folded',hover:'idea',pressed:'scientist'};
export const LOOPS={
  idle:{frames:[0,1],durations:[6000,140],repeat:true,jitter:1500},
  starting:{frames:[0,1,0],durations:[300,160,220],repeat:false},
  resuming:{frames:[0,1,0],durations:[300,160,220],repeat:false},
  focus:{frames:[0,1],durations:[5200,140],repeat:true,jitter:1500},
  paused:{frames:[0],durations:[0],repeat:false},
  rest:{frames:[0,1,2,3,2],durations:[2200,450,1900,140,1900],repeat:true,jitter:1100},
  celebrate:{frames:[0,1,0],durations:[200,180,320],repeat:false},
  overtime:{frames:[0,1],durations:[6800,140],repeat:true,jitter:1700},
  hover:{frames:[0,1],durations:[6000,140],repeat:true,jitter:1500},
  pressed:{frames:[0,1],durations:[6200,140],repeat:true,jitter:1500},
};

export const interactionLocked=base=>['paused','rest','celebrate'].includes(base);
export const interactionMood=(base,{interactive=false,pressEnabled=true,hovered=false,pressed=false,dragging=false}={})=>interactive&&!interactionLocked(base)&&!dragging?(pressed&&pressEnabled?'pressed':hovered?'hover':base):base;

// Event time follows a reaction across view changes; a finished gesture stays finished.
export function animationStep(loop,elapsed,extraRest=0){
  const durations=loop.durations.map((ms,i)=>ms+(i===0&&loop.repeat?extraRest:0));
  const total=durations.reduce((a,b)=>a+b,0);
  if(!total||!loop.repeat&&elapsed>=total)return {frame:loop.frames.at(-1),delay:null};
  let remaining=Math.max(0,elapsed);
  if(loop.repeat)remaining%=total;
  for(let i=0;i<durations.length;i++){
    if(remaining<durations[i])return {frame:loop.frames[i],delay:durations[i]-remaining};
    remaining-=durations[i];
  }
  return {frame:loop.frames.at(-1),delay:null};
}

export const EYE_REGIONS={
  idle:[{x:84,y:115,width:33,height:28},{x:140,y:104,width:41,height:34}],
  focus:[{x:86,y:115,width:33,height:28},{x:142,y:104,width:41,height:34}],
  folded:[{x:143,y:106,width:41,height:34}],
  scientist:[{x:142,y:102,width:41,height:34}],
  idea:[{x:143,y:106,width:41,height:34}],
  eat:[{x:81,y:111,width:37,height:33},{x:140,y:103,width:41,height:34}],
};

export const EATING_REGIONS=[{x:117,y:139,width:24,height:16},{x:121,y:151,width:18,height:33}];

// Reuse the stable body and replace only the mouth/noodles: no jumping hair or feet.
export function composeEating(base,frame,width,height) {
  return composeBlink(base,frame,width,height,EATING_REGIONS);
}

// Only eye pixels are replaced. Hair, silhouette, feet and every other body pixel stay identical.
export function composeBlink(base,closed,width,height,regions){
  const output=new Uint8ClampedArray(base);
  for(const r of regions)for(let y=r.y;y<Math.min(height,r.y+r.height);y++)for(let x=r.x;x<Math.min(width,r.x+r.width);x++){
    const i=(y*width+x)*4;
    if(!base[i+3]||!closed[i+3])continue;
    const edge=Math.min(x-r.x,r.x+r.width-1-x,y-r.y,r.y+r.height-1-y);
    const weight=Math.min(1,edge/2);
    for(let channel=0;channel<3;channel++)output[i+channel]=Math.round(base[i+channel]*(1-weight)+closed[i+channel]*weight);
  }
  return output;
}
