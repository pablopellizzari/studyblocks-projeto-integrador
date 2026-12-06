const dayStart=time=>{
  const day=new Date(time);
  day.setHours(0,0,0,0);
  return day;
};
const dayKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const monthKey=date=>dayKey(date).slice(0,7);

const searchText=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR');

export function blockJournal(sessions,filters,page,pageSize){
  const {subjectId,kind,from,to,minMinutes,maxMinutes,noteStatus,noteQuery,order}=filters;
  const query=searchText(noteQuery.trim());
  const minimum=minMinutes===''?0:Number(minMinutes)*60;
  const maximum=maxMinutes===''?Infinity:Number(maxMinutes)*60;
  const matches=sessions.filter(session=>{
    if(subjectId&&session.subjectId!==subjectId||kind&&session.kind!==kind)return false;
    if(session.seconds<minimum||session.seconds>maximum)return false;
    if(from||to){
      const day=dayKey(new Date(session.startedAt));
      if(from&&day<from||to&&day>to)return false;
    }
    const note=session.note?.trim()??'';
    if(noteStatus==='with'&&!note||noteStatus==='without'&&note)return false;
    return !query||searchText(note).includes(query);
  }).toSorted((a,b)=>order==='oldest'?a.startedAt-b.startedAt:b.startedAt-a.startedAt);
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  const index=Math.min(page,pages-1);
  return {rows:matches.slice(index*pageSize,(index+1)*pageSize),total:matches.length,pages,index};
}

export function historySummary(sessions,{now=Date.now(),period='all',subjectId=''}={}){
  const today=dayStart(now),start=new Date(today);
  if(period!=='all')start.setDate(start.getDate()-(period==='7'?6:29));
  const list=sessions.filter(session=>(!subjectId||session.subjectId===subjectId)&&session.startedAt<=now&&(period==='all'||session.startedAt>=start.getTime()))
    .toSorted((a,b)=>b.startedAt-a.startedAt);
  const studies=list.filter(session=>session.kind!=='break');
  const total=studies.reduce((sum,session)=>sum+session.seconds,0);
  const rest=list.filter(session=>session.kind==='break').reduce((sum,session)=>sum+session.seconds,0);
  if(period==='all'){
    start.setTime(studies.reduce((earliest,session)=>Math.min(earliest,session.startedAt),now));
    start.setHours(0,0,0,0);
    const minimum=new Date(today);minimum.setDate(minimum.getDate()-6);
    if(start>minimum)start.setTime(minimum.getTime());
  }
  const dailyLimit=new Date(today);dailyLimit.setDate(dailyLimit.getDate()-30);
  const monthly=period==='all'&&start<dailyLimit;
  const totals=new Map(),key=monthly?monthKey:dayKey;
  for(const session of studies){
    const bucket=key(new Date(session.startedAt));
    totals.set(bucket,(totals.get(bucket)||0)+session.seconds);
  }
  const buckets=[],cursor=new Date(start);
  if(monthly)cursor.setDate(1);
  const labelFormat=new Intl.DateTimeFormat('pt-BR',monthly?{month:'short',year:'2-digit'}:period==='7'||(today-start)/86400000<7?{weekday:'short'}:{day:'numeric'});
  const titleFormat=new Intl.DateTimeFormat('pt-BR',monthly?{month:'long',year:'numeric'}:{day:'numeric',month:'long',year:'numeric'});
  while(cursor<=today){
    const date=key(cursor);
    buckets.push({date,label:labelFormat.format(cursor).replace('.','').replace(' de ','/'),title:titleFormat.format(cursor),seconds:totals.get(date)||0,current:date===key(today)});
    if(monthly)cursor.setMonth(cursor.getMonth()+1);
    else cursor.setDate(cursor.getDate()+1);
  }
  return {list,studies,total,rest,buckets,monthly,periodLabel:period==='all'?'Todo o período':`Últimos ${period} dias`};
}
