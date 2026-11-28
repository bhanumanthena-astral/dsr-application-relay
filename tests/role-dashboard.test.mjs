import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roleOverview} from '../role-dashboard.js';
test('role charts scope personal history and keep undated work out of schedule health',()=>{
 const w={user:{id:'u',name:'A',role:'employee'},users:[],projects:[],items:[],dsrTasks:[{id:'t',employeeId:'u',title:'Review',status:'Pending'}],history:[{actorId:'other',workDate:'2026-11-27'}]};
 const render=()=>roleOverview(w,'2026-11-27','');
 assert.match(render(),/0 recorded updates/);
 assert.match(render(),/No target date<\/span><b>1/);
 for(const [role,label] of [['cto','Engineering handoffs'],['ceo','Delivery priorities'],['scrum_master','Team follow-ups']]){
  w.user.role=role;assert.ok(render().includes(label));assert.match(render(),/1 recorded updates/);
 }
});

