import test from 'node:test';
import assert from 'node:assert/strict';
import { StudyEngine, initialState, localDate, validateBackup } from '../shared/domain.mjs';

function setup(time=new Date(2026,9,21,12).getTime()) {
  let now=time;
  const engine=new StudyEngine(initialState(),()=>now);
  engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:10});
  const id=engine.state.subjects[0].id;
  engine.run('settings.save',{studyMinutes:1,reviewMinutes:1});
  const plan=(blocks=1,date=localDate(now),subjectId=id,topic)=>engine.run('plan.save',{subjectId,date,blocks,topic});
  const start=(kind='study',subjectId=id)=>engine.run('timer.start',{kind,subjectId});
  return {engine,id,plan,start,advance:ms=>now+=ms};
}

test('plano ganha progresso na meta, sem depender de encerrar nem contar duas vezes',()=>{
  const {engine,plan,start,advance}=setup();plan(2);start();advance(59000);
  assert.equal(engine.snapshot().plans[0].completedBlocks,0);
  advance(1000);let p=engine.snapshot().plans[0];assert.equal(p.completedBlocks,1);assert.equal(p.done,false);
  engine.tick();advance(60000);engine.tick();engine.run('timer.finish');
  assert.equal(engine.snapshot().plans[0].completedBlocks,1);
  start('review');advance(60000);p=engine.snapshot().plans[0];
  assert.equal(p.completedBlocks,2);assert.equal(p.automaticDone,true);assert.equal(p.done,true);
  assert.equal(engine.state.plans[0].done,false);
});

test('pausas, estudos curtos e descansos não cumprem planos',()=>{
  const {engine,plan,start,advance}=setup();plan();start();advance(30000);engine.run('timer.toggle');advance(600000);
  assert.equal(engine.snapshot().plans[0].done,false);engine.run('timer.finish');
  assert.equal(engine.snapshot().plans[0].completedBlocks,0);
  start('break');advance(600000);engine.run('timer.finish');
  assert.equal(engine.snapshot().plans[0].completedBlocks,0);
});

test('descarte e exclusão desfazem a conclusão automática, preservando a manual',()=>{
  const {engine,plan,start,advance}=setup();plan();start();advance(60000);
  assert.equal(engine.snapshot().plans[0].done,true);engine.run('timer.discard');
  assert.equal(engine.snapshot().plans[0].done,false);
  start();advance(60000);engine.run('timer.finish');const block=engine.state.sessions[0].id;
  assert.equal(engine.snapshot().plans[0].done,true);engine.run('session.delete',{id:block});
  assert.equal(engine.snapshot().plans[0].done,false);
  engine.run('plan.toggle',{id:engine.state.plans[0].id});start();advance(60000);engine.run('timer.discard');
  assert.equal(engine.snapshot().plans[0].done,true);assert.equal(engine.snapshot().plans[0].manualDone,true);
});

test('planos da mesma matéria e data distribuem blocos, sem multiplicar crédito',()=>{
  const {engine,plan,start,advance}=setup();plan(1);plan(2);
  for(let i=0;i<2;i++){start();advance(60000);engine.run('timer.finish');}
  const plans=engine.snapshot().plans;
  assert.deepEqual(plans.map(p=>p.completedBlocks),[1,1]);assert.deepEqual(plans.map(p=>p.done),[true,false]);
  engine.run('session.delete',{id:engine.state.sessions[0].id});
  assert.deepEqual(engine.snapshot().plans.map(p=>p.completedBlocks),[1,0]);
});

test('plano do dia de início tem prioridade, inclusive atravessando meia-noite',()=>{
  const time=new Date(2026,9,21,23,59,30).getTime(),{engine,id,plan,start,advance}=setup(time);
  plan(1,localDate(time));plan(1,localDate(time+86400000));
  engine.run('subject.save',{name:'Química',color:'#f0b982',goal:10});plan(1,localDate(time),engine.state.subjects[1].id);
  start('study',id);advance(60000);engine.run('timer.finish');
  assert.deepEqual(engine.snapshot().plans.map(p=>p.completedBlocks),[1,0,0]);
});

test('estudo de quinta conclui o plano de quarta ao atingir a meta, sem mudar a data do plano',()=>{
  const {engine,id,plan,start,advance}=setup(new Date(2026,10,12,12).getTime());
  plan(1,'2026-11-11');
  const planned=structuredClone(engine.state.plans[0]);
  start();advance(59000);
  assert.equal(engine.snapshot().plans[0].done,false);
  advance(1000);
  assert.equal(engine.snapshot().plans[0].automaticDone,true);
  assert.deepEqual(engine.snapshot().weeklyPending,{});
  engine.run('timer.discard');
  assert.deepEqual(engine.snapshot().weeklyPending,{[id]:1});
  start();advance(60000);engine.run('timer.finish');
  const restored=new StudyEngine(validateBackup(engine.checkpoint()),()=>new Date(2026,10,12,13).getTime());
  assert.deepEqual(restored.state.plans[0],planned);
  assert.equal(restored.snapshot().plans[0].automaticDone,true);
  assert.equal(localDate(restored.state.sessions[0].startedAt),'2026-11-12');
  restored.run('session.delete',{id:restored.state.sessions[0].id});
  assert.equal(restored.snapshot().plans[0].done,false);
  assert.deepEqual(restored.snapshot().weeklyPending,{[id]:1});
});

test('prioriza o dia exato e usa só o excedente nos planos pendentes mais antigos da mesma matéria',()=>{
  const {engine,plan,start,advance}=setup(new Date(2026,10,12,12).getTime());
  plan(1,'2026-11-13');plan(1,'2026-11-11');plan(1,'2026-11-12');
  for(const expected of [[0,0,1],[0,1,1],[1,1,1]]){
    start();advance(60000);engine.run('timer.finish');
    assert.deepEqual(engine.snapshot().plans.map(p=>p.completedBlocks),expected);
  }
});

test('um bloco iniciado no domingo não marca planos da segunda seguinte nem de outra matéria',()=>{
  const {engine,plan,start,advance}=setup(new Date(2026,10,15,23,59,30).getTime());
  plan(1,'2026-11-11');plan(1,'2026-11-16');
  engine.run('subject.save',{name:'Química',color:'#f0b982',goal:10});
  plan(1,'2026-11-11',engine.state.subjects[1].id);
  start();advance(60000);engine.run('timer.finish');
  start();advance(60000);engine.run('timer.finish');
  assert.deepEqual(engine.snapshot().plans.map(p=>p.completedBlocks),[1,1,0]);
  engine.run('session.delete',{id:engine.state.sessions[1].id});
  assert.deepEqual(engine.snapshot().plans.map(p=>p.completedBlocks),[1,0,0]);
});

test('mudanças de duração não alteram a meta fixada nos blocos realizados',()=>{
  const {engine,plan,start,advance}=setup();plan(2);start();advance(60000);engine.run('timer.finish');
  engine.run('settings.save',{studyMinutes:2});start();advance(60000);engine.run('timer.finish');
  assert.deepEqual(engine.state.sessions.map(s=>s.targetSeconds),[60,120]);
  assert.equal(engine.snapshot().plans[0].completedBlocks,1);
});

test('backup preserva progresso automático sem convertê-lo em marcação manual',()=>{
  const {engine,plan,start,advance}=setup();plan();start();advance(60000);engine.run('timer.finish');
  const raw=engine.checkpoint();assert.equal(raw.plans[0].done,false);
  const restored=new StudyEngine(validateBackup(raw));assert.equal(restored.snapshot().plans[0].done,true);
  restored.run('session.delete',{id:restored.state.sessions[0].id});assert.equal(restored.snapshot().plans[0].done,false);
  raw.sessions[0].targetSeconds='60';assert.throws(()=>validateBackup(raw));
});

test('backups antigos mantêm marcações manuais e não inventam metas de sessões antigas',()=>{
  const {engine,plan,start,advance}=setup();plan();start();advance(60000);engine.run('timer.finish');
  const raw=engine.checkpoint();delete raw.sessions[0].targetSeconds;
  const restored=new StudyEngine(validateBackup(raw));assert.equal(restored.snapshot().plans[0].completedBlocks,0);
  restored.run('plan.toggle',{id:restored.state.plans[0].id});
  assert.equal(new StudyEngine(validateBackup(restored.checkpoint())).snapshot().plans[0].manualDone,true);
});

test('repetição na segunda mantém planos existentes e copia só os faltantes, incluindo assunto',()=>{
  const {engine,plan,advance}=setup(new Date(2026,10,15,23,59,59).getTime());
  plan(2,'2026-11-09',undefined,'Ondas');plan(1,'2026-11-09',undefined,'Óptica');
  plan(3,'2026-11-16',undefined,' ondas ');plan(1,'2026-11-17',undefined,'Mecânica');
  const [source,,existing,extra]=engine.state.plans;
  engine.run('plan.toggle',{id:source.id});engine.run('plan.toggle',{id:existing.id});
  const before=structuredClone(engine.state.plans);let writes=0;engine.save=()=>{writes++;};
  engine.run('plan.repeat',{enabled:true});engine.tick();
  assert.equal(engine.state.plans.length,4);
  advance(1000);assert.equal(engine.tick(),false);
  const [copy]=engine.state.plans.slice(4);
  assert.deepEqual(engine.state.plans.slice(0,4),before);
  assert.deepEqual({...copy,id:null},{id:null,subjectId:source.subjectId,date:'2026-11-16',blocks:1,topic:'Óptica',done:false});
  assert.notEqual(copy.id,source.id);
  assert.ok(engine.state.plans.includes(extra));
  assert.equal(engine.state.routine.week,'2026-11-16');
  engine.tick();assert.equal(engine.state.plans.length,5);assert.equal(writes,2);
});

test('rotina alcança semanas em que o app ficou fechado sem copiar conclusão nem matéria arquivada',()=>{
  const {engine,plan,id}=setup(new Date(2026,11,21,10).getTime());
  plan(2,'2026-12-21',id,'Ondas');
  engine.run('plan.toggle',{id:engine.state.plans[0].id});
  engine.run('subject.save',{name:'Química',color:'#f0b982',goal:10});const chemistry=engine.state.subjects[1].id;
  plan(1,'2026-12-21',chemistry);engine.run('subject.archive',{id:chemistry});
  engine.run('plan.repeat',{enabled:true});const old=engine.checkpoint();
  let now=new Date(2027,0,4,8).getTime(),saved;
  const reopened=new StudyEngine(validateBackup(old),()=>now,s=>{saved=s;});
  reopened.syncRoutine();
  assert.deepEqual(saved.plans.slice(2).map(p=>[p.date,p.topic,p.done]),[['2026-12-28','Ondas',false],['2027-01-04','Ondas',false]]);
  assert.deepEqual(saved.plans.slice(0,2),old.plans);
  const again=new StudyEngine(validateBackup(saved),()=>now);again.syncRoutine();
  assert.equal(again.state.plans.length,4);
  again.run('plan.repeat',{enabled:false});now=new Date(2027,0,11,8).getTime();again.tick();
  assert.equal(again.state.plans.length,4);
});

test('rotina mantém blocos repetidos da origem sem duplicar correspondências no destino',()=>{
  const {engine,plan,advance}=setup(new Date(2026,10,15,23,59,59).getTime());
  plan(3,'2026-11-15',undefined,'Ondas');plan(2,'2026-11-15',undefined,'Ondas');
  plan(2,'2026-11-22',undefined,'Ondas');
  engine.run('plan.repeat',{enabled:true});advance(1000);engine.tick();
  assert.deepEqual(engine.state.plans.filter(p=>p.date==='2026-11-22').map(p=>p.blocks),[2,3]);
});

test('assunto pode ser editado e limpo; plano legado e sua marcação são preservados',()=>{
  const {engine,id,plan}=setup();plan();const legacy=engine.checkpoint();delete legacy.plans[0].topic;delete legacy.routine;
  legacy.plans[0].done=true;
  const restored=new StudyEngine(validateBackup(legacy)),p=structuredClone(restored.state.plans[0]);
  assert.equal(restored.state.routine,null);
  restored.run('plan.save',{...p,topic:'  Movimento circular  '});
  assert.deepEqual(restored.state.plans,[{...p,topic:'Movimento circular',done:true}]);
  assert.equal(restored.state.plans[0].id,legacy.plans[0].id);
  assert.equal(validateBackup(restored.checkpoint()).plans[0].topic,'Movimento circular');
  assert.throws(()=>restored.run('plan.save',{...p,topic:'a'.repeat(161)}));
  assert.throws(()=>restored.run('plan.save',{...p,topic:'linha\nlinha'}));
  assert.throws(()=>restored.run('plan.save',{subjectId:id,date:'2026-02-31',blocks:1}));
  restored.run('plan.save',{...p,topic:''});assert.equal(restored.state.plans[0].topic,'');
});

test('destaque semanal soma metas, aceita estudo em outro dia da semana e reaparece após exclusão',()=>{
  const {engine,id,plan,start,advance}=setup(new Date(2026,10,11,12).getTime());
  plan(1,'2026-11-09');plan(1,'2026-11-15');plan(1,'2026-11-16');
  assert.deepEqual(engine.snapshot().weeklyPending,{[id]:2});
  start();advance(59000);assert.equal(engine.snapshot().weeklyPending[id],2);
  advance(1000);assert.equal(engine.snapshot().weeklyPending[id],1);
  engine.run('timer.finish');start('review');advance(60000);engine.run('timer.finish');
  assert.deepEqual(engine.snapshot().weeklyPending,{});
  assert.deepEqual(engine.snapshot().plans.map(p=>p.done),[true,true,false]);
  engine.run('session.delete',{id:engine.state.sessions[0].id});
  assert.equal(engine.snapshot().weeklyPending[id],1);
  engine.run('plan.toggle',{id:engine.state.plans[0].id});
  assert.deepEqual(engine.snapshot().weeklyPending,{});
  assert.deepEqual(engine.snapshot().plans.map(p=>[p.manualDone,p.automaticDone]),[[true,false],[false,true],[false,false]]);
});

test('conclusão manual e automática do mesmo plano não dá crédito semanal duplo',()=>{
  const {engine,id,plan,start,advance}=setup(new Date(2026,10,11,12).getTime());
  plan(1);plan(1,'2026-11-15');engine.run('plan.toggle',{id:engine.state.plans[0].id});
  start();advance(60000);engine.run('timer.finish');
  assert.equal(engine.snapshot().weeklyPending[id],1);
  start('break');advance(60000);engine.run('timer.finish');
  assert.equal(engine.snapshot().weeklyPending[id],1);
  engine.run('subject.archive',{id});assert.deepEqual(engine.snapshot().weeklyPending,{});
});
