import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAG_DISTANCE, pointerPoint, startsDragging } from '../src/pet-gesture.js';
import { interactionMood } from '../src/pet-motion.js';

test('pequenos movimentos involuntários preservam o clique, acima do limiar começa o arraste',()=>{
  const origin={x:-100,y:200};
  assert.equal(DRAG_DISTANCE,6);
  assert.equal(startsDragging(origin,{x:-97,y:204}),false);
  assert.equal(startsDragging(origin,{x:-100,y:200}),false);
  assert.equal(startsDragging(origin,{x:-94,y:200}),true);
  assert.equal(startsDragging(origin,{x:-105,y:195}),true);
});
test('coordenadas de arraste seguem a tela, sem depender da posição da janela',()=>{
  assert.deepEqual(pointerPoint({screenX:-1060,screenY:300,clientX:10,clientY:20}),{x:-1060,y:300});
});
test('arrastar suprime hover e segredo, preservando o estado de cada bloco',()=>{
  for(const base of ['idle','focus','starting','resuming','overtime','paused','rest','celebrate']){
    assert.equal(interactionMood(base,{interactive:true,pressed:true,hovered:true,dragging:true}),base);
  }
});
