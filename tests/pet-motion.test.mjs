import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOPS, POSES, EYE_REGIONS, EATING_REGIONS, animationStep, composeBlink, composeEating, interactionMood } from '../src/pet-motion.js';
import { petMood } from '../src/utils.js';

test('piscadas esperam pelo menos o dobro sem alongar o fechamento dos olhos',()=>{
  for(const [mood,before] of [['idle',3000],['focus',2600]]){
    const loop=LOOPS[mood];assert.equal(loop.durations[0],before*2);
    assert.equal(animationStep(loop,before*2-1).frame,0);
    assert.equal(animationStep(loop,before*2).frame,1);
    assert.equal(animationStep(loop,before*2+140).frame,0);
    assert.equal(animationStep(loop,before*2,1500).frame,0);
  }
});
test('play, retomada e comemoração concluem uma única sequência e ficam parados',()=>{
  for(const mood of ['starting','resuming','celebrate']){
    const loop=LOOPS[mood],total=loop.durations.reduce((a,b)=>a+b,0);
    assert.equal(loop.repeat,false);
    assert.equal(animationStep(loop,0).frame,0);
    assert.equal(animationStep(loop,loop.durations[0]).frame,1);
    for(const elapsed of [total,total+100,10000])assert.deepEqual(animationStep(loop,elapsed),{frame:0,delay:null});
  }
});
test('pausa dorme e descanso segue um ciclo lento de comer, mastigar e piscar',()=>{
  assert.equal(POSES.paused,'sleep');assert.deepEqual(animationStep(LOOPS.paused,100000),{frame:0,delay:null});
  assert.equal(POSES.rest,'eat');assert.equal(LOOPS.rest.repeat,true);
  assert.deepEqual(LOOPS.rest.frames,[0,1,2,3,2]);
  assert.ok(LOOPS.rest.durations.reduce((a,b)=>a+b,0)>=6000);
  assert.equal(LOOPS.rest.durations[3],140);
});
test('piscada conserva cada pixel fora dos olhos, inclusive transparência e paleta',()=>{
  const width=256,height=320,base=new Uint8ClampedArray(width*height*4),closed=new Uint8ClampedArray(base.length);
  for(let i=0;i<base.length;i++)base[i]=i%256;
  closed.fill(255);
  for(const regions of Object.values(EYE_REGIONS)){
    const result=composeBlink(base,closed,width,height,regions);let changes=0;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const offset=(y*width+x)*4,inside=regions.some(r=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height);
      assert.equal(result[offset+3],base[offset+3]);
      if(!inside)assert.deepEqual(result.slice(offset,offset+4),base.slice(offset,offset+4));
      else if(result[offset]!==base[offset])changes++;
    }
    assert.ok(changes>100);assert.equal(base[0],0);
  }
});
test('meta atingida mantém braços cruzados até finalizar, inclusive após retomar ou pausar',()=>{
  const state={active:{running:true,kind:'study',notified:true},event:{type:'target',at:1000},now:1100};
  assert.equal(petMood(state),'overtime');assert.equal(POSES.overtime,'folded');
  assert.equal(petMood({...state,now:999999}),'overtime');
  assert.equal(petMood({...state,event:{type:'resume',at:1000}}),'overtime');
  assert.equal(petMood({...state,active:{...state.active,running:false}}),'overtime');
  assert.equal(petMood({...state,active:{running:true,kind:'break',targetSeconds:60},elapsedMs:60000}),'overtime');
});

test('clique pressionado prevalece sobre hover e soltar restaura a reação ou o estado base',()=>{
  for(const base of ['idle','focus','overtime']){
    assert.equal(interactionMood(base,{interactive:true,hovered:true}),'hover');
    assert.equal(interactionMood(base,{interactive:true,hovered:true,pressed:true}),'pressed');
    assert.equal(interactionMood(base,{interactive:true,hovered:false,pressed:true}),'pressed');
    assert.equal(interactionMood(base,{interactive:true}),base);
    assert.equal(interactionMood(base,{interactive:false,hovered:true,pressed:true}),base);
  }
});

test('sono, alimentação e comemoração não são interrompidos nem por interações já ativas',()=>{
  for(const base of ['paused','rest','celebrate'])for(const pressEnabled of [true,false]){
    for(const hovered of [true,false])for(const pressed of [true,false])assert.equal(interactionMood(base,{interactive:true,pressEnabled,hovered,pressed}),base);
  }
});

test('visualizações sem clique preservam hover e nunca entram na pose de cientista',()=>{
  for(const base of ['idle','focus','overtime']){
    assert.equal(interactionMood(base,{interactive:true,pressEnabled:false,hovered:true,pressed:true}),'hover');
    assert.equal(interactionMood(base,{interactive:true,pressEnabled:false,hovered:false,pressed:true}),base);
  }
});

test('quadros de comer conservam cada pixel fora da boca e dos fios de macarrão',()=>{
  const width=256,height=320,base=new Uint8ClampedArray(width*height*4),next=new Uint8ClampedArray(base.length);
  base.fill(180);next.fill(230);
  const result=composeEating(base,next,width,height);let changed=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const offset=(y*width+x)*4,inside=EATING_REGIONS.some(r=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height);
    assert.equal(result[offset+3],base[offset+3]);
    if(!inside)assert.equal(result[offset],base[offset]);else if(result[offset]!==base[offset])changed++;
  }
  assert.ok(changed>100);
});
