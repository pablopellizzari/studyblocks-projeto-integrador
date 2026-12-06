const dayKey=time=>{
  const d=new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

export const PLAN_TOPIC_MAX=160;
export const MAX_PLANS=100000;
export function addDays(date,days){
  const d=new Date(`${date}T12:00:00`);
  d.setDate(d.getDate()+days);
  return dayKey(d);
}
export const validPlanDate=date=>typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&addDays(date,0)===date;
export function weekStart(date){
  const day=new Date(`${date}T12:00:00`).getDay();
  return addDays(date,-((day+6)%7));
}

function* qualifyingBlocks(state,now){
  for(const block of state.sessions){
    if(block.kind!=='break'&&Number.isFinite(block.targetSeconds)&&block.seconds>=block.targetSeconds)yield block;
  }
  const active=state.active;
  if(active&&active.kind!=='break'){
    const ms=active.elapsedMs+(active.running?Math.max(0,now-active.anchor):0);
    if(ms>=active.targetSeconds*1000)yield active;
  }
}

// Completion is derived from real blocks, so discards/deletions undo automatic credit.
// The persisted `done` flag remains the user's independent manual check mark.
export function planningProgress(state,now=Date.now()) {
  const byDay=new Map(),overflow=new Map(),weeks=new Map();
  const weekKey=(subjectId,date)=>{
    if(!weeks.has(date))weeks.set(date,weekStart(date));
    return `${subjectId}:${weeks.get(date)}`;
  };
  for(const block of qualifyingBlocks(state,now)){
    const date=dayKey(block.startedAt),key=`${block.subjectId}:${date}`;
    if(!byDay.has(key))byDay.set(key,{count:0,subjectId:block.subjectId,date});
    byDay.get(key).count++;
  }
  // First, reserve each day's credit for plans on that day, as before.
  const progress=state.plans.map(plan=>{
    const credit=byDay.get(`${plan.subjectId}:${plan.date}`);
    const completedBlocks=Math.min(plan.blocks,credit?.count||0);
    if(credit)credit.count-=completedBlocks;
    return {...plan,completedBlocks};
  });
  for(const {count,subjectId,date} of byDay.values()){
    if(!count)continue;
    const key=weekKey(subjectId,date);
    overflow.set(key,(overflow.get(key)||0)+count);
  }
  // Only unused blocks can make up for another day. Apply them to the
  // earliest open plans in the week, leaving manual completions intact.
  if(overflow.size){
    const open=progress.filter(plan=>!plan.done&&plan.completedBlocks<plan.blocks);
    open.sort((a,b)=>a.date.localeCompare(b.date));
    for(const plan of open){
      const key=weekKey(plan.subjectId,plan.date),credit=overflow.get(key)||0;
      if(!credit)continue;
      const count=Math.min(plan.blocks-plan.completedBlocks,credit);
      plan.completedBlocks+=count;
      if(count===credit)overflow.delete(key);
      else overflow.set(key,credit-count);
      if(!overflow.size)break;
    }
  }
  return progress.map(plan=>{
    const {completedBlocks}=plan;
    const automaticDone=completedBlocks>=plan.blocks;
    return {...plan,completedBlocks,automaticDone,manualDone:plan.done,done:plan.done||automaticDone};
  });
}

export function weeklyPending(state,plans,now){
  const start=weekStart(dayKey(now)),end=addDays(start,7);
  const activeSubjects=new Set(state.subjects.filter(s=>!s.archived).map(s=>s.id));
  const remaining=new Map();
  for(const p of plans){
    if(p.done||p.date<start||p.date>=end||!activeSubjects.has(p.subjectId))continue;
    remaining.set(p.subjectId,(remaining.get(p.subjectId)||0)+p.blocks-p.completedBlocks);
  }
  return Object.fromEntries(remaining);
}

const identity=(plan,date)=>JSON.stringify([date,plan.subjectId,(plan.topic||'').trim().toLocaleLowerCase('pt-BR')]);
export function repeatRoutine(state,today,newId){
  const current=weekStart(today);
  if(!state.routine||state.routine.week>=current)return false;
  const subjects=new Set(state.subjects.filter(s=>!s.archived).map(s=>s.id));
  const byWeek=new Map();
  for(const plan of state.plans){
    if(plan.date<state.routine.week||!subjects.has(plan.subjectId)||!validPlanDate(plan.date))continue;
    const week=weekStart(plan.date);
    if(week>current)continue;
    if(!byWeek.has(week))byWeek.set(week,[]);
    byWeek.get(week).push(plan);
  }
  for(let week=state.routine.week;week<current&&state.plans.length<MAX_PLANS;week=addDays(week,7)){
    const source=byWeek.get(week);
    if(!source?.length)continue;
    const next=addDays(week,7),destination=byWeek.get(next)||[],existing=new Map(),exact=new Map();
    for(const plan of destination){
      const key=identity(plan,plan.date);
      existing.set(key,(existing.get(key)||0)+1);
      const quantityKey=JSON.stringify([key,plan.blocks]);
      exact.set(quantityKey,(exact.get(quantityKey)||0)+1);
    }
    const unmatched=[];
    for(const plan of source){
      const date=addDays(plan.date,7),key=identity(plan,date);
      const quantityKey=JSON.stringify([key,plan.blocks]),same=exact.get(quantityKey)||0;
      if(same){
        exact.set(quantityKey,same-1);
        existing.set(key,existing.get(key)-1);
      }else unmatched.push({plan,date,key});
    }
    for(const {plan,date,key} of unmatched){
      const matches=existing.get(key)||0;
      if(matches){existing.set(key,matches-1);continue;}
      if(state.plans.length>=MAX_PLANS)break;
      const copy={id:newId(),date,subjectId:plan.subjectId,blocks:plan.blocks,topic:plan.topic||'',done:false};
      destination.push(copy);
      state.plans.push(copy);
    }
    byWeek.set(next,destination);
  }
  state.routine={week:current};
  return true;
}
