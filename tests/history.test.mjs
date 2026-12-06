import test from 'node:test';
import assert from 'node:assert/strict';
import { blockJournal, historySummary } from '../shared/history.mjs';

const at=(date,time='12:00:00')=>new Date(date+'T'+time).getTime();
const block=(id,date,seconds=60,kind='study',subjectId='math',time)=>({id,subjectId,startedAt:at(date,time),seconds,kind});
const now=at('2026-11-20');

test('últimos 30 dias incluem hoje e meia-noite do primeiro dia, sem incluir o dia anterior nem datas futuras',()=>{
  const sessions=[
    block('old','2026-10-21',60,'study','math','23:59:59.999'),
    block('edge','2026-10-22',120,'study','math','00:00:00'),
    block('now','2026-11-20',180),
    block('future','2026-11-20',240,'study','math','12:00:00.001')
  ];
  const summary=historySummary(sessions,{now,period:'30'});
  assert.deepEqual(summary.list.map(s=>s.id),['now','edge']);
  assert.equal(summary.total,300);
  assert.equal(summary.buckets.length,30);
  assert.equal(summary.buckets[0].date,'2026-10-22');
  assert.equal(summary.buckets.at(-1).date,'2026-11-20');
  assert.equal(summary.buckets.reduce((sum,b)=>sum+b.seconds,0),summary.total);
});

test('filtros de período e matéria atualizam juntos totais, descanso e gráfico',()=>{
  const sessions=[
    block('ancient','2026-09-01',3600),
    block('month','2026-10-23',120),
    block('week','2026-11-14',180,'review'),
    block('rest','2026-11-14',60,'break'),
    block('physics','2026-11-20',300,'study','physics')
  ];
  const all=historySummary(sessions,{now});
  const month=historySummary(sessions,{now,period:'30'});
  const week=historySummary(sessions,{now,period:'7'});
  const math=historySummary(sessions,{now,period:'30',subjectId:'math'});
  assert.deepEqual([all.total,month.total,week.total,math.total],[4200,600,480,300]);
  assert.deepEqual([all.list.length,month.list.length,week.list.length,math.list.length],[5,4,3,3]);
  for(const summary of [all,month,week,math]){
    assert.equal(summary.rest,60);
    assert.equal(summary.buckets.reduce((sum,b)=>sum+b.seconds,0),summary.total);
  }
  assert.deepEqual(all.buckets.map(b=>[b.date,b.seconds]),[['2026-09',3600],['2026-10',120],['2026-11',480]]);
  assert.equal(week.buckets[0].date,'2026-11-14');
  assert.equal(math.studies.length,2);
});

test('todo o período e 30 dias têm totais iguais quando todas as sessões são recentes',()=>{
  const sessions=[block('a','2026-11-10'),block('b','2026-11-20')];
  const all=historySummary(sessions,{now}),month=historySummary(sessions,{now,period:'30'});
  assert.equal(all.total,month.total);
  assert.deepEqual(all.list,month.list);
  assert.notEqual(all.buckets.length,month.buckets.length);
});

test('agrupamento por mês conserva ano, dias vazios e registros sem alterar a entrada',()=>{
  const sessions=[block('jan','2027-01-01',90),block('dec','2026-12-10',180),block('nov','2026-11-28',60)];
  const before=structuredClone(sessions);
  const summary=historySummary(sessions,{now:at('2027-01-10')});
  assert.deepEqual(summary.buckets.map(b=>b.date),['2026-11','2026-12','2027-01']);
  assert.equal(summary.buckets.at(-1).current,true);
  assert.deepEqual(sessions,before);
  assert.deepEqual(summary.list.map(s=>s.id),['jan','dec','nov']);
  const empty=historySummary([],{now});
  assert.equal(empty.buckets.length,7);
  assert.ok(empty.buckets.every(b=>b.seconds===0));
});

test('últimos 30 dias preservam o calendário local na passagem de fevereiro e ano bissexto',()=>{
  const summary=historySummary([],{now:at('2024-03-01'),period:'30'});
  assert.equal(summary.buckets.length,30);
  assert.equal(summary.buckets[0].date,'2024-02-01');
  assert.ok(summary.buckets.some(b=>b.date==='2024-02-29'));
});

const journalFilters={subjectId:'',kind:'',from:'',to:'',minMinutes:'',maxMinutes:'',noteStatus:'',noteQuery:'',order:'recent'};

test('diário combina limites inclusivos e acha anotações sem distinção de acentos ou caixa',()=>{
  const sessions=[
    {...block('from','2026-11-14',60,'review','math','00:00:00'),note:'Revisão de TRIGONOMETRIA'},
    {...block('to','2026-11-20',120,'review','math','23:59:59'),note:'Revisão de equações'},
    {...block('before','2026-11-13',90,'review'),note:'Revisão'},
    {...block('below','2026-11-18',59,'review'),note:'Revisão'},
    {...block('other','2026-11-18',120,'review','physics'),note:'Revisão'},
    {...block('blank','2026-11-18',120,'study'),note:'   '},
    block('legacy','2026-11-19'),
  ];
  const filters={...journalFilters,subjectId:'math',kind:'review',from:'2026-11-14',to:'2026-11-20',minMinutes:'1',maxMinutes:'2',noteStatus:'with',noteQuery:'  REVISAO ',order:'oldest'};
  assert.deepEqual(blockJournal(sessions,filters,0,20).rows.map(session=>session.id),['from','to']);
  assert.deepEqual(blockJournal(sessions,{...journalFilters,noteStatus:'without'},0,20).rows.map(session=>session.id),['legacy','blank']);
  assert.equal(blockJournal(sessions,{...filters,noteQuery:'trigonometria'},0,20).total,1);
  assert.equal(historySummary(sessions,{now,period:'7',subjectId:'physics'}).list.length,1);
  assert.equal(blockJournal(sessions,journalFilters,0,20).total,sessions.length);
});

test('diário filtra antes de paginar e mantém uma página válida após reduzir os resultados',()=>{
  const sessions=Array.from({length:123},(_,i)=>({...block(String(i),'2026-11-20'),startedAt:now+i,note:i<25?'Distribuição':''}));
  for(const size of [20,40,60]){
    const first=blockJournal(sessions,journalFilters,0,size);
    const last=blockJournal(sessions,journalFilters,first.pages-1,size);
    assert.equal(first.rows.length,size);
    assert.equal(first.rows[0].id,'122');
    assert.equal(last.rows.at(-1).id,'0');
    assert.equal(last.rows.length,3);
  }
  const filtered=blockJournal(sessions,{...journalFilters,noteQuery:'distribuicao'},6,20);
  assert.deepEqual([filtered.total,filtered.pages,filtered.index,filtered.rows.length],[25,2,1,5]);
  assert.deepEqual(blockJournal(sessions,{...journalFilters,noteQuery:'ausente'},6,20),{rows:[],total:0,pages:1,index:0});
});
