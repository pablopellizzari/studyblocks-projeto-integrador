import test from 'node:test';
import assert from 'node:assert/strict';
import { remainingPercent } from '../src/timer-display.js';

test('a barra começa cheia e diminui junto com a contagem regressiva',()=>{
  assert.equal(remainingPercent(0,600),100);
  assert.equal(remainingPercent(120,600),80);
  assert.equal(remainingPercent(300,600),50);
  assert.equal(remainingPercent(600,600),0);
});
test('tempo excedido mantém a barra vazia em vez de reiniciar ou crescer',()=>{
  assert.equal(remainingPercent(601,600),0);
  assert.equal(remainingPercent(900,600),0);
});
test('limites de tempo não geram preenchimento negativo ou maior que a barra',()=>{
  assert.equal(remainingPercent(-10,600),100);
  assert.equal(remainingPercent(0,0),0);
});
