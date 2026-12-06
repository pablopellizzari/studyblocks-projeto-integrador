import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { Store } from '../electron/store.mjs';
import { QUOTES } from '../shared/quotes.mjs';
import { initialState, StudyEngine } from '../shared/domain.mjs';

test('coleção contém 32 citações distintas de seis filósofos, todas com referência',()=>{
  assert.equal(QUOTES.length,32);assert.equal(new Set(QUOTES.map(q=>q.id)).size,32);assert.equal(new Set(QUOTES.map(q=>q.text)).size,32);assert.equal(new Set(QUOTES.map(q=>q.author)).size,6);
  for(const q of QUOTES){assert.ok(q.text.length>10&&q.text.length<180);assert.ok(q.work.length>5);assert.match(q.source,/^https:\/\//);}
});
test('citação fica no SQLite, permanece no mesmo dia e muda nos 32 dias seguintes',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studyblocks-quotes-')),file=path.join(dir,'app.sqlite');let store=new Store(file);
  try{
    const time=new Date(2026,9,20,8).getTime(),first=store.quoteOfDay(time);
    assert.deepEqual(store.quoteOfDay(new Date(2026,9,20,23,59,59).getTime()),first);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM philosopher_quotes').get().n,32);
    store.close();store=new Store(file);assert.deepEqual(store.quoteOfDay(time),first);
    const ids=[];for(let i=0;i<32;i++)ids.push(store.quoteOfDay(new Date(2026,9,20+i,12).getTime()).id);
    assert.equal(new Set(ids).size,32);assert.deepEqual(store.quoteOfDay(time),first);
    assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM quote_calendar').get().n,32);
  }finally{store.close();fs.rmSync(dir,{recursive:true});}
});
test('migração de banco antigo adiciona citações sem regravar o progresso pessoal',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studyblocks-legacy-')),file=path.join(dir,'app.sqlite'),legacy=new DatabaseSync(file);
  legacy.exec('CREATE TABLE app_state (id INTEGER PRIMARY KEY,version INTEGER,body TEXT,updated_at INTEGER)');
  const state=initialState();state.subjects.push({id:'math',name:'Matemática',color:'#b49af4',goal:10,archived:false});const body=JSON.stringify(state);
  legacy.prepare('INSERT INTO app_state VALUES(1,1,?,123)').run(body);legacy.close();const store=new Store(file);
  try{assert.ok(store.quoteOfDay().author);assert.equal(store.db.prepare('SELECT body FROM app_state').get().body,body);assert.deepEqual(store.read(),state);}finally{store.close();fs.rmSync(dir,{recursive:true});}
});
test('data da citação usa meia-noite local, inclusive em virada com horário de verão',()=>{
  const code=`import{quoteDay}from'./shared/quotes.mjs';console.log(JSON.stringify(process.argv.slice(1).map(t=>quoteDay(Date.parse(t)))));`;
  const run=(tz,times)=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code,...times],{cwd:process.cwd(),env:{...process.env,TZ:tz},encoding:'utf8'}));
  const brazil=run('America/Sao_Paulo',['2026-10-21T02:59:59Z','2026-10-21T03:00:00Z']);assert.equal(brazil[0].date,'2026-10-20');assert.equal(brazil[1].date,'2026-10-21');assert.equal(brazil[1].ordinal-brazil[0].ordinal,1);
  const dst=run('America/New_York',['2026-03-08T05:00:00Z','2026-03-09T04:00:00Z']);assert.equal(dst[1].ordinal-dst[0].ordinal,1);
});
test('exclusão persiste e reabre sem recuperar XP ou descansos removidos',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studyblocks-delete-')),file=path.join(dir,'app.sqlite');let store=new Store(file),now=1000000;
  try{
    const engine=new StudyEngine(store.read(),()=>now,s=>store.write(s));engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:10});const subjectId=engine.state.subjects[0].id;
    engine.run('timer.start',{subjectId,kind:'study'});now+=3600000;engine.run('timer.finish');const id=engine.state.lastStudyId;
    engine.run('timer.start',{subjectId,kind:'break'});now+=600000;engine.run('timer.finish');engine.run('session.delete',{id});
    store.close();store=new Store(file);assert.equal(store.read().sessions.length,0);assert.equal(store.read().lastStudyId,null);assert.equal(store.read().subjects.length,1);
  }finally{store.close();fs.rmSync(dir,{recursive:true});}
});
