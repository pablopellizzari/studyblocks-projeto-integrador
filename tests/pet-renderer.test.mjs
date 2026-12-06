import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { renderPalette, EATING_PROP_REGIONS } from '../src/pet-renderer.js';
import { LOOPS, POSES } from '../src/pet-motion.js';

const sample=(color,x=0,y=0,options={})=>{const pixels=new Uint8ClampedArray(100*100*4);pixels.set(color,(y*100+x)*4);return [...renderPalette(pixels,100,100,options).slice((y*100+x)*4,(y*100+x)*4+4)];};
test('a arte do modelo B mantém suas cores e limpa transparência parcial',()=>{assert.deepEqual(sample([146,76,39,253]),[146,76,39,255]);assert.equal(sample([255,0,0,253])[3],0);assert.equal(sample([255,210,20,253])[3],0);assert.equal(sample([146,76,39,80])[3],0);});
test('gravata e fivela preservam cores mesmo próximas das cores do fundo residual',()=>{assert.deepEqual(sample([230,20,20,253],50,55),[230,20,20,255]);assert.deepEqual(sample([235,190,55,253],50,70),[235,190,55,255]);});
test('copo, garfo e macarrão preservam as cores durante a limpeza do fundo',()=>{
  const options={protectedRegions:EATING_PROP_REGIONS};
  assert.deepEqual(sample([235,190,55,253],50,56,options),[235,190,55,255]);
  assert.deepEqual(sample([240,238,235,253],45,50,options),[240,238,235,255]);
  assert.deepEqual(sample([245,240,215,253],48,55,options),[245,240,215,255]);
  assert.deepEqual(sample([240,238,235,253],20,60,options),[240,238,235,255]);
});
test('o atlas aprovado contém 15 quadros válidos e corresponde ao índice usado pelo aplicativo',()=>{const metadata=JSON.parse(fs.readFileSync(new URL('../src/assets/pet/model-b.json',import.meta.url),'utf8'));const source=fs.readFileSync(new URL('../src/assets/pet/model-b-source.png',import.meta.url));assert.equal(createHash('sha256').update(source).digest('hex'),metadata.sourceSha256);assert.equal(metadata.model,'B');assert.equal(Object.keys(metadata.frames).length,5);for(const frames of Object.values(metadata.frames)){assert.equal(frames.length,3);for(const f of frames){assert.ok(f.width>150&&f.height>250);assert.ok(f.x>=0&&f.y>=0&&f.x+f.width<=metadata.sourceWidth&&f.y+f.height<=metadata.sourceHeight);assert.ok(f.anchorX>f.x&&f.anchorX<f.x+f.width);}}});
test('todas as reações usam quadros existentes e intervalos limitados',()=>{for(const [mood,loop] of Object.entries(LOOPS)){assert.ok(POSES[mood]);assert.equal(loop.frames.length,loop.durations.length);assert.ok(loop.frames.every(n=>n>=0&&n<(mood==='rest'?4:3)));assert.ok(loop.durations.every(ms=>ms>=0&&ms<=7500));}});
