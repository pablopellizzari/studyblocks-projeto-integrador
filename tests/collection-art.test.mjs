import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { cleanCompanionPixels } from '../src/companion-palette.js';
test('arquivos originais dos seis atlas correspondem aos índices, com nove poses completas',()=>{
  for(const id of ['lia','nilo','cora','teo','suzu','oak']){
    const base=new URL('../src/assets/pet/companions/',import.meta.url);
    const sourceId=id==='suzu'||id==='oak'?id+'-v1':id;
    const metadata=JSON.parse(fs.readFileSync(new URL(sourceId+'.json',base),'utf8')),image=fs.readFileSync(new URL(sourceId+'-atlas.png',base));
    assert.equal(metadata.sha256,createHash('sha256').update(image).digest('hex'));
    assert.equal(metadata.frames.length,9);
    for(const frame of metadata.frames){
      assert.ok(frame.height>200&&frame.width>100);
      assert.ok(frame.x>=0&&frame.y>=0&&frame.x+frame.width<=metadata.sourceWidth&&frame.y+frame.height<=metadata.sourceHeight);
    }
    assert.equal(metadata.baseline,310);assert.equal(metadata.characterHeight,292);
  }
});

test('Dr Pepper tem duas poses próprias indexadas, sem substituir a prancha anterior do Oak',()=>{
  const base=new URL('../src/assets/pet/companions/',import.meta.url);
  const metadata=JSON.parse(fs.readFileSync(new URL('oak-drink.json',base),'utf8'));
  assert.equal(metadata.frames.length,2);assert.equal(metadata.characterHeight,292);assert.equal(metadata.baseline,310);
  assert.equal(metadata.sha256,createHash('sha256').update(fs.readFileSync(new URL('oak-drink-atlas.png',base))).digest('hex'));
});
test('limpeza do fundo residual conserva cores normais da pele e da roupa',()=>{
  const pixels=new Uint8ClampedArray([255,0,0,255,120,70,40,255,180,100,60,255,90,100,60,40]);
  const result=cleanCompanionPixels(pixels);
  assert.equal(result[3],0);
  assert.deepEqual([...result.slice(4,12)],[120,70,40,255,180,100,60,255]);
  assert.equal(result[15],0);
});

test('Dr Pepper e caneta do Oak mantêm os vermelhos opacos sem preservar o fundo semitransparente',()=>{
  const source=new Uint8ClampedArray([200,35,40,255,255,0,0,30,120,40,45,255]);
  const cleaned=cleanCompanionPixels(source,{preserveOpaqueRed:true});
  assert.deepEqual([...cleaned.slice(0,4)],[200,35,40,255]);assert.equal(cleaned[7],0);
  assert.deepEqual([...cleaned.slice(8,12)],[120,40,45,255]);
});
