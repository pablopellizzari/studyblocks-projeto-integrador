import test from 'node:test';
import assert from 'node:assert/strict';
import { StudyEngine, initialState, elapsed, validateBackup, levelInfo, DEFAULTS, sessionDeletion } from '../shared/domain.mjs';
import { PETS } from '../shared/collection.mjs';
const setup=()=>{let time=1792537200000;const engine=new StudyEngine(initialState(),()=>time);engine.run('subject.save',{name:'Matemática',color:'#b49af4',goal:10});const subjectId=engine.state.subjects[0].id;return{engine,subjectId,advance:ms=>time+=ms};};
test('pausas são descontadas, retomar preserva o tempo e o encerramento registra uma única sessão',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(120000);engine.run('timer.toggle');advance(600000);assert.equal(engine.snapshot().elapsedMs,120000);engine.run('timer.toggle');advance(30000);engine.run('timer.finish');assert.equal(engine.state.sessions[0].seconds,150);assert.equal(engine.state.active,null);assert.throws(()=>engine.run('timer.finish'));assert.equal(engine.state.sessions.length,1);});
test('o aviso acontece uma vez e continua contando após a meta',()=>{const{engine,subjectId,advance}=setup();engine.run('settings.save',{studyMinutes:1});engine.run('timer.start',{subjectId,kind:'study'});advance(60000);assert.equal(engine.tick(),true);const event=engine.event.id;advance(120000);assert.equal(engine.tick(),false);assert.equal(engine.event.id,event);assert.equal(engine.state.active.running,true);assert.equal(engine.snapshot().elapsedMs,180000);});
test('não permite iniciar duas sessões nem trocar a duração de um bloco ativo',()=>{const{engine,subjectId}=setup();engine.run('timer.start',{subjectId,kind:'study'});assert.throws(()=>engine.run('timer.start',{subjectId,kind:'study'}));engine.run('settings.save',{studyMinutes:25});assert.equal(engine.state.active.targetSeconds,3000);});
test('um intervalo pertence ao estudo e não pode ser registrado duas vezes',()=>{const{engine,subjectId,advance}=setup();assert.throws(()=>engine.run('timer.start',{subjectId,kind:'break'}));engine.run('timer.start',{subjectId,kind:'study'});advance(60000);engine.run('timer.finish');const id=engine.state.lastStudyId;engine.run('timer.start',{subjectId,kind:'break'});advance(30000);engine.run('timer.finish');assert.equal(engine.state.sessions[1].parentId,id);assert.equal(engine.state.sessions[1].seconds,30);assert.throws(()=>engine.run('timer.start',{subjectId,kind:'break'}));});
test('fechamento normal salva tempo e nota da sessão em andamento',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});engine.run('timer.note',{note:'Estudei funções.'});advance(90500);engine.shutdown();assert.equal(engine.state.sessions.length,1);assert.equal(engine.state.sessions[0].seconds,90);assert.equal(engine.state.sessions[0].note,'Estudei funções.');});
test('checkpoint e recuperação não contam o tempo com aplicativo fechado',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(17000);const checkpoint=engine.checkpoint();advance(300000);const recovered=new StudyEngine(checkpoint,engine.now);recovered.recover();assert.equal(recovered.state.active.running,false);assert.equal(recovered.snapshot().elapsedMs,17000);recovered.run('timer.toggle');advance(3000);assert.equal(recovered.snapshot().elapsedMs,20000);});
test('XP usa segundos efetivos e limites de nível crescentes',()=>{assert.deepEqual(levelInfo(3599),{level:1,xp:119,next:120,percent:119/120*100,totalXp:119});assert.equal(levelInfo(3600).level,2);assert.equal(levelInfo(10800).level,3);assert.equal(levelInfo(10800).xp,0);});
test('o backup faz uma cópia e remove o timer ativo',()=>{const{engine,subjectId}=setup();engine.run('timer.start',{subjectId,kind:'study'});const restored=validateBackup(engine.checkpoint());assert.equal(restored.active,null);restored.subjects[0].name='Outra';assert.equal(engine.state.subjects[0].name,'Matemática');});
test('rejeita backup corrompido e referências a matérias inexistentes',()=>{assert.throws(()=>validateBackup({version:999}));const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(30000);engine.run('timer.finish');const raw=engine.checkpoint();raw.sessions[0].subjectId='inexistente';assert.throws(()=>validateBackup(raw));});
test('valida durações, nome e preferências sem alterar o estado em erro',()=>{const{engine}=setup();assert.throws(()=>engine.run('settings.save',{studyMinutes:0}));assert.equal(engine.state.settings.studyMinutes,50);assert.throws(()=>engine.run('settings.save',{petId:'invalid'}));assert.throws(()=>engine.run('subject.save',{name:' ',color:'#b49af4',goal:1}));assert.throws(()=>engine.run('subject.save',{name:'Matemática',color:'#b49af4',goal:1}));});
test('todos os pets podem ser selecionados imediatamente e o nome acompanha a escolha',()=>{
  const {engine}=setup();
  assert.equal(engine.state.settings.petName,'Chris');
  assert.deepEqual(PETS.slice(0,2).map(pet=>pet.name),['Lia','Chris']);
  for(const pet of PETS){
    engine.run('settings.save',{petId:pet.id,petName:'Nome antigo'});
    assert.equal(validateBackup(engine.checkpoint()).settings.petName,pet.name);
  }
});
test('preserva histórico ao arquivar, impede arquivar matéria do bloco ativo',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});assert.throws(()=>engine.run('subject.archive',{id:subjectId}));advance(30000);engine.run('timer.finish');engine.run('subject.archive',{id:subjectId});assert.equal(engine.state.subjects[0].archived,true);assert.equal(engine.state.sessions.length,1);assert.throws(()=>engine.run('timer.start',{subjectId,kind:'study'}));});
test('caderno de erros, edição, revisão aprendida e plano sobrevivem ao backup',()=>{const{engine,subjectId}=setup();engine.run('note.save',{subjectId,kind:'error',text:'Revisar logaritmos.'});const id=engine.state.notes[0].id;engine.run('note.resolve',{id});engine.run('note.save',{id,subjectId,kind:'error',text:'Aplicar a propriedade do produto.'});engine.run('plan.save',{subjectId,date:'2026-10-21',blocks:2});const planId=engine.state.plans[0].id;engine.run('plan.toggle',{id:planId});const restored=validateBackup(engine.checkpoint());assert.equal(restored.notes[0].resolved,true);assert.equal(restored.plans[0].done,true);assert.equal(restored.notes[0].text,'Aplicar a propriedade do produto.');});
test('o tempo nunca fica negativo quando o relógio retrocede',()=>{assert.equal(elapsed({elapsedMs:1000,running:true,anchor:10000},9000),1000);});
test('descartar remove tempo e anotação sem criar histórico ou XP, inclusive ao fechar',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});engine.run('timer.note',{note:'Rascunho descartado.'});advance(125000);engine.run('timer.discard');assert.equal(engine.state.active,null);assert.equal(engine.state.sessions.length,0);assert.equal(engine.checkpoint().active,null);engine.shutdown();assert.equal(engine.state.sessions.length,0);assert.equal(levelInfo(engine.state.sessions.reduce((n,s)=>n+s.seconds,0)).totalXp,0);});
test('descartar sessão pausada preserva estudo anterior, caderno e planejamento',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(60000);engine.run('timer.finish');engine.run('note.save',{subjectId,kind:'note',text:'Esta nota deve ficar.'});engine.run('plan.save',{subjectId,date:'2026-10-21',blocks:2});const prior=engine.checkpoint();engine.run('timer.start',{subjectId,kind:'review'});advance(60000);engine.run('timer.toggle');engine.run('timer.discard');assert.deepEqual(engine.state.sessions,prior.sessions);assert.deepEqual(engine.state.notes,prior.notes);assert.deepEqual(engine.state.plans,prior.plans);assert.equal(engine.state.lastStudyId,prior.lastStudyId);});
test('descartar descanso não cria intervalo e permite iniciá-lo novamente',()=>{const{engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(60000);engine.run('timer.finish');engine.run('timer.start',{subjectId,kind:'break'});advance(10000);engine.run('timer.discard');assert.equal(engine.state.sessions.length,1);engine.run('timer.start',{subjectId,kind:'break'});assert.equal(engine.state.active.parentId,engine.state.lastStudyId);});
test('descarte rejeita uma sessão que mudou e não funciona sem bloco ativo',()=>{const{engine,subjectId}=setup();assert.throws(()=>engine.run('timer.discard'));engine.run('timer.start',{subjectId,kind:'study'});const id=engine.state.active.id;assert.throws(()=>engine.run('timer.discard',{id:'outra-sessao'}));assert.equal(engine.state.active.id,id);});
test('preferência do balão aceita backups anteriores e preserva a escolha no backup novo',()=>{const old=initialState();delete old.settings.showPetBubble;assert.equal(validateBackup(old).settings.showPetBubble,true);const{engine}=setup();engine.run('settings.save',{showPetBubble:false});assert.equal(validateBackup(engine.checkpoint()).settings.showPetBubble,false);assert.throws(()=>engine.run('settings.save',{showPetBubble:'false'}));});

test('excluir estudo retira tempo e XP, reduz nível e remove somente seu descanso vinculado',()=>{
  const {engine,subjectId,advance}=setup();
  const finish=(kind,seconds)=>{engine.run('timer.start',{subjectId,kind});advance(seconds*1000);engine.run('timer.finish');return engine.state.sessions.at(-1).id;};
  const study=finish('study',3690),rest=finish('break',60),review=finish('review',90);
  engine.run('note.save',{subjectId,kind:'note',text:'Nota independente.'});engine.run('plan.save',{subjectId,date:'2026-10-20',blocks:2});
  engine.run('subject.save',{name:'Física',color:'#85cbb6',goal:10});const physics=engine.state.subjects.at(-1).id;
  engine.run('timer.start',{subjectId:physics,kind:'study'});advance(60000);engine.run('timer.finish');const prior=engine.checkpoint();
  const impact=sessionDeletion(engine.state,study);assert.equal(impact.xpRemoved,123);assert.equal(impact.beforeLevel,2);assert.equal(impact.afterLevel,1);assert.equal(impact.linkedBreaks,1);
  engine.run('session.delete',{id:study});
  assert.ok(!engine.state.sessions.some(s=>[study,rest].includes(s.id)));assert.ok(engine.state.sessions.some(s=>s.id===review));
  assert.equal(levelInfo(engine.state.sessions.filter(s=>s.subjectId===subjectId&&s.kind!=='break').reduce((n,s)=>n+s.seconds,0)).totalXp,3);
  assert.deepEqual(engine.state.notes,prior.notes);assert.deepEqual(engine.state.plans,prior.plans);assert.equal(engine.state.lastStudyId,prior.lastStudyId);
  assert.doesNotThrow(()=>validateBackup(engine.checkpoint()));
});
test('excluir descanso preserva estudo, XP e permite registrar um novo intervalo',()=>{
  const {engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(90000);engine.run('timer.finish');const study=engine.state.lastStudyId;
  engine.run('timer.start',{subjectId,kind:'break'});advance(60000);engine.run('timer.finish');const rest=engine.state.sessions.at(-1).id;
  assert.equal(sessionDeletion(engine.state,rest).xpRemoved,0);engine.run('session.delete',{id:rest});
  assert.equal(engine.state.sessions[0].id,study);assert.equal(engine.state.lastStudyId,study);assert.equal(levelInfo(engine.state.sessions[0].seconds).totalXp,3);
  engine.run('timer.start',{subjectId,kind:'break'});assert.equal(engine.state.active.parentId,study);
});
test('exclusão do último estudo atualiza a referência e preserva qualquer timer independente',()=>{
  const {engine,subjectId,advance}=setup();const ids=[];
  for(let i=0;i<2;i++){engine.run('timer.start',{subjectId,kind:'study'});advance(60000);engine.run('timer.finish');ids.push(engine.state.lastStudyId);}
  engine.run('timer.start',{subjectId,kind:'review'});advance(12000);const active=structuredClone(engine.state.active),elapsedBefore=engine.snapshot().elapsedMs;
  engine.run('session.delete',{id:ids[1]});assert.equal(engine.state.lastStudyId,ids[0]);assert.deepEqual(engine.state.active,active);assert.equal(engine.snapshot().elapsedMs,elapsedBefore);
  engine.run('session.delete',{id:ids[0]});assert.equal(engine.state.lastStudyId,null);assert.equal(engine.state.sessions.length,0);assert.deepEqual(engine.state.active,active);
});
test('não exclui origem de descanso ativo, bloco em andamento ou ID inexistente',()=>{
  const {engine,subjectId,advance}=setup();engine.run('timer.start',{subjectId,kind:'study'});advance(60000);engine.run('timer.finish');const study=engine.state.lastStudyId;
  engine.run('timer.start',{subjectId,kind:'break'});engine.run('timer.toggle');const before=engine.checkpoint();
  assert.throws(()=>engine.run('session.delete',{id:study}),/descanso em andamento/);
  assert.throws(()=>engine.run('session.delete',{id:engine.state.active.id}),/não encontrado/);
  assert.throws(()=>engine.run('session.delete',{id:'inexistente'}),/não encontrado/);assert.deepEqual(engine.checkpoint(),before);
});
test('XP retirado respeita o arredondamento do total, mesmo em blocos com menos de 30 segundos',()=>{
  const {engine,subjectId,advance}=setup();for(let i=0;i<2;i++){engine.run('timer.start',{subjectId,kind:'study'});advance(20000);engine.run('timer.finish');}
  const id=engine.state.sessions[0].id;assert.equal(sessionDeletion(engine.state,id).xpRemoved,1);engine.run('session.delete',{id});assert.equal(levelInfo(engine.state.sessions[0].seconds).totalXp,0);
  engine.run('session.delete',{id:engine.state.sessions[0].id});assert.equal(engine.state.lastStudyId,null);assert.equal(engine.state.sessions.length,0);
});
