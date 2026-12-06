import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../electron/store.mjs';
import { StudyEngine, initialState, validateBackup } from '../shared/domain.mjs';

test('bancos e backups antigos recuperam o pet com o identificador atual', () => {
  const pets = [
    ['kurisu', 'chris', 'Chris'],
    ['suzuha', 'suzu', 'Suzu'],
    ['okabe', 'oak', 'Oak'],
  ];
  const store = new Store(':memory:');
  try {
    for (const [legacyId, petId, petName] of pets) {
      const previous = initialState();
      Object.assign(previous.settings, { petId: legacyId, petName: 'Nome anterior', sound: false });
      store.write(previous);

      const restored = store.read();
      const expected = { ...initialState().settings, petId, petName, sound: false };
      assert.deepEqual(validateBackup(previous).settings, expected);
      assert.deepEqual(restored.settings, expected);

      store.write(restored);
      assert.deepEqual(store.read().settings, expected);
    }
  } finally {
    store.close();
  }
});

test('banco antigo conserva estudo, sessão pausada e pet ao remover campos antigos da Coleção',()=>{
  const store=new Store(':memory:');
  try{
    let now=1000000;
    const engine=new StudyEngine(store.read(),()=>now,state=>store.write(state));
    engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:20});
    const subjectId=engine.state.subjects[0].id;
    engine.run('timer.start',{subjectId,kind:'study'});
    now+=3600000;
    engine.run('timer.note',{note:'Histórico preservado'});
    engine.run('timer.finish');
    engine.run('note.save',{subjectId,kind:'note',text:'Anotação independente'});
    engine.run('plan.save',{subjectId,date:'2026-12-04',blocks:1});
    engine.run('timer.start',{subjectId,kind:'review'});
    now+=15000;
    const old=engine.checkpoint();
    Object.assign(old.settings,{petId:'lia',petStyle:'lia-outono',hair:'rose',outfit:'sweater'});
    old.rewards={boxes:[{id:'old',subjectId,level:5,earnedAt:now,openedAt:now,rewardId:'style:lia-outono'}],grantedPets:['lia']};
    store.write(old);
    const migrated=store.read();
    for(const key of ['subjects','sessions','notes','plans','lastStudyId'])assert.deepEqual(migrated[key],old[key]);
    assert.deepEqual(migrated.active,{...old.active,running:false});
    assert.equal(migrated.settings.petId,'lia');
    assert.equal(migrated.settings.petName,'Lia');
    assert.equal(Object.hasOwn(migrated,'rewards'),false);
    for(const key of ['petStyle','hair','outfit'])assert.equal(Object.hasOwn(migrated.settings,key),false);
    store.write(migrated);
    assert.deepEqual(store.read(),migrated);
  }finally{store.close();}
});
test('SQLite persiste e reabre matérias, sessões, preferências e anotações',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studyblocks-db-')),file=path.join(dir,'app.sqlite');let store=new Store(file);let now=1000000;const engine=new StudyEngine(store.read(),()=>now,s=>store.write(s));engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:20});const subjectId=engine.state.subjects[0].id;engine.run('timer.start',{subjectId,kind:'review'});engine.run('timer.note',{note:'Revisão de unidades.'});now+=61000;engine.run('timer.finish');engine.run('settings.save',{petName:'Nome personalizado',sound:false,timerDisplay:'bar'});store.close();store=new Store(file);const saved=store.read();assert.equal(saved.subjects[0].name,'Física');assert.equal(saved.sessions[0].seconds,61);assert.equal(saved.sessions[0].targetSeconds,900);assert.equal(saved.sessions[0].note,'Revisão de unidades.');assert.equal(saved.settings.petName,'Chris');assert.equal(saved.settings.sound,false);assert.equal(saved.settings.timerDisplay,'bar');store.close();fs.rmSync(dir,{recursive:true});});
test('SQLite recupera checkpoint pausado e conserva o backup em disco',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studyblocks-db-')),file=path.join(dir,'app.sqlite');let store=new Store(file);let now=1000000;const engine=new StudyEngine(store.read(),()=>now,s=>store.write(s));engine.run('subject.save',{name:'Química',color:'#f0b982',goal:10});engine.run('timer.start',{subjectId:engine.state.subjects[0].id,kind:'study'});now+=15000;engine.persist();store.close();store=new Store(file);const recovered=store.read();assert.equal(recovered.active.running,false);assert.equal(recovered.active.elapsedMs,15000);assert.ok(fs.statSync(file).size>0);store.close();fs.rmSync(dir,{recursive:true});});
