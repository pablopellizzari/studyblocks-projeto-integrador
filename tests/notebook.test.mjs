import test from 'node:test';
import assert from 'node:assert/strict';
import { StudyEngine, initialState, validateBackup, levelInfo } from '../shared/domain.mjs';
import { notebookEntries } from '../shared/notebook.mjs';

function setup() {
  let now=1000000;
  const engine=new StudyEngine(initialState(),()=>now);
  engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:10});
  const subjectId=engine.state.subjects[0].id;
  const start=()=>engine.run('timer.start',{subjectId,kind:'study'});
  return {engine,subjectId,start,advance:ms=>now+=ms};
}

test('caderno inclui notas antigas, avulsas e ativas sem alterar o banco ou confundir IDs',()=>{
  const {engine,subjectId,start,advance}=setup();
  start();engine.run('timer.note',{note:'Ideia antiga.'});advance(60000);engine.run('timer.finish');
  const id=engine.state.sessions[0].id;
  engine.run('note.save',{subjectId,kind:'note',text:'Nota avulsa.'});engine.state.notes[0].id=id;
  engine.run('note.save',{subjectId,kind:'error',text:'Revisar unidades.'});
  start();engine.run('timer.note',{note:'Ideia atual.'});
  const before=engine.checkpoint(),entries=notebookEntries(engine.state);
  assert.equal(entries.length,4);assert.equal(new Set(entries.map(n=>n.entryKey)).size,4);
  assert.equal(entries.find(n=>n.text==='Ideia atual.').active,true);
  assert.equal(entries.find(n=>n.text==='Ideia antiga.').source,'session');
  assert.equal(entries.filter(n=>n.kind==='error').length,1);
  assert.deepEqual(engine.checkpoint(),before);
});

test('editar anotação ativa no caderno acompanha a conclusão e mantém uma única entrada',()=>{
  const {engine,start,advance}=setup();start();const id=engine.state.active.id;
  engine.run('timer.note',{id,note:'Rascunho.'});
  engine.run('session.note',{id,note:'Texto revisado no caderno.'});
  assert.equal(engine.state.active.note,'Texto revisado no caderno.');
  advance(90000);engine.run('timer.finish');
  assert.equal(notebookEntries(engine.state).length,1);
  assert.equal(notebookEntries(engine.state)[0].entryKey,`session:${id}`);
  assert.equal(notebookEntries(engine.state)[0].active,false);
  engine.run('session.note',{id,note:'Edição após encerrar.'});
  assert.equal(notebookEntries(engine.state)[0].text,'Edição após encerrar.');
});

test('apagar anotação do bloco preserva sessão, tempo e XP; texto vazio não vira cartão',()=>{
  const {engine,start,advance}=setup();start();engine.run('timer.note',{note:'   '});
  assert.equal(notebookEntries(engine.state).length,0);
  engine.run('timer.note',{note:'Uma descoberta.'});advance(90000);engine.run('timer.finish');
  const id=engine.state.sessions[0].id;
  engine.run('session.note',{id,note:''});
  assert.equal(notebookEntries(engine.state).length,0);
  assert.equal(engine.state.sessions[0].seconds,90);assert.equal(levelInfo(engine.state.sessions[0].seconds).totalXp,3);
});

test('descarte e exclusão do histórico removem apenas as respectivas notas vinculadas',()=>{
  const {engine,subjectId,start,advance}=setup();
  engine.run('note.save',{subjectId,kind:'note',text:'Manter nota avulsa.'});
  start();engine.run('timer.note',{note:'Descartar.'});engine.run('timer.discard');
  assert.equal(notebookEntries(engine.state).length,1);
  start();engine.run('timer.note',{note:'Excluir junto ao bloco.'});advance(90000);engine.run('timer.finish');
  const id=engine.state.sessions[0].id;engine.run('session.delete',{id});
  assert.deepEqual(notebookEntries(engine.state).map(n=>n.text),['Manter nota avulsa.']);
  assert.throws(()=>engine.run('session.note',{id,note:'Não recriar.'}));
});

test('atualização atrasada de outro bloco não sobrescreve a anotação atual',()=>{
  const {engine,start}=setup();start();const oldId=engine.state.active.id;
  engine.run('timer.discard');start();engine.run('timer.note',{id:engine.state.active.id,note:'Atual.'});
  assert.throws(()=>engine.run('timer.note',{id:oldId,note:'Antiga.'}));
  assert.throws(()=>engine.run('session.note',{id:oldId,note:'Antiga.'}));
  assert.equal(engine.state.active.note,'Atual.');
});

test('backup antigo recupera anotações no caderno e configura o relógio com números',()=>{
  const {engine,start,advance}=setup();start();engine.run('timer.note',{note:'Já estava salva.'});advance(1000);engine.run('timer.finish');
  const old=engine.checkpoint();delete old.settings.timerDisplay;
  const restored=validateBackup(old);
  assert.equal(restored.settings.timerDisplay,'numbers');
  assert.equal(notebookEntries(restored)[0].text,'Já estava salva.');
  engine.run('settings.save',{timerDisplay:'bar'});
  assert.equal(validateBackup(engine.checkpoint()).settings.timerDisplay,'bar');
  assert.throws(()=>engine.run('settings.save',{timerDisplay:'invalid'}));
});
