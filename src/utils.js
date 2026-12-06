import { REACTION_DURATION } from './pet-motion.js';
export const COLORS=['#b49af4','#85cbb6','#f0b982','#83b8e6','#e899b7','#d1cb83'];
export const localDate=(time=Date.now())=>{const d=new Date(time);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
export const clock=seconds=>{const n=Math.max(0,Math.floor(seconds));return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;};
export const duration=seconds=>seconds<3600?`${Math.floor(seconds/60)} min`:`${Math.floor(seconds/3600)}h ${String(Math.floor(seconds%3600/60)).padStart(2,'0')}min`;
export function levelInfo(seconds){let xp=Math.floor(seconds/30),level=1;while(xp>=level*120){xp-=level*120;level++;}return{level,xp,next:level*120,percent:100*xp/(level*120),totalXp:Math.floor(seconds/30)};}
export const subjectSeconds=(state,id)=>state.sessions.filter(x=>x.subjectId===id&&x.kind!=='break').reduce((n,x)=>n+x.seconds,0);
export const names={study:'Foco',break:'Descanso',review:'Revisão de erros'};
export function petMood(state){
  const age=state.event?state.now-state.event.at:Infinity,fresh=age>=0;
  const celebrating=fresh&&age<REACTION_DURATION.celebrate&&['complete','target'].includes(state.event?.type);
  if(state.active){
    if(state.active.notified||Number.isFinite(state.active.targetSeconds)&&state.elapsedMs>=state.active.targetSeconds*1000)return'overtime';
    if(!state.active.running)return'paused';
    if(state.active.kind==='break')return'rest';
    if(fresh&&age<REACTION_DURATION.starting&&state.event?.type==='start')return'starting';
    if(fresh&&age<REACTION_DURATION.resuming&&state.event?.type==='resume')return'resuming';
    return'focus';
  }
  return celebrating?'celebrate':'idle';
}
