import test from 'node:test';
import assert from 'node:assert/strict';
import { petMood } from '../src/utils.js';
const state=(type,age=0,active={running:true,kind:'study',notified:false})=>({now:10000+age,event:{type,at:10000},active});
test('início e retomada têm reações próprias antes da pose de foco',()=>{assert.equal(petMood(state('start',100)),'starting');assert.equal(petMood(state('start',2900)),'focus');assert.equal(petMood(state('resume',100)),'resuming');assert.equal(petMood(state('resume',2100)),'focus');});
test('pausa antes da meta dorme e descanso em andamento come',()=>{assert.equal(petMood(state('pause',100,{running:false,kind:'study',notified:false})),'paused');assert.equal(petMood(state('rest',100,{running:true,kind:'break',notified:false})),'rest');});
test('conclusão comemora por alguns segundos, descarte volta à espera',()=>{assert.equal(petMood(state('complete',100,null)),'celebrate');assert.equal(petMood(state('complete',5600,null)),'idle');assert.equal(petMood(state('discard',100,null)),'idle');});
