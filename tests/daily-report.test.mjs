import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyReport,recordedDay} from '../daily-report.js';
import {applyAction,emptyDatabase,isReader,scopedWorkspace} from '../domain.mjs';
test('daily brief uses immutable snapshots, IST dates, project scope and current-only check-ins',()=>{
 const w={projects:[{id:'p'},{id:'other'}],items:[{id:'i',projectId:'p',stages:{dev:{owner:'dev',status:'In progress'},ba:{owner:'ba',status:'Completed'}}}],history:[{id:'h',projectId:'p',itemId:'i',at:'2026-10-18T20:00:00Z',featureTitle:'Login',actor:'Developer',stageChanges:[{stage:'dev',before:{status:'In progress'},after:{status:'Completed',notes:'Fixed login'}}]},{projectId:'other',at:'2026-10-18T20:00:00Z',stageChanges:[]},{projectId:'p',at:'2026-10-18T20:00:00Z',text:'Old entry'}]};
 assert.equal(recordedDay(w.history[0].at),'2026-10-19');
 const r=dailyReport(w,'2026-10-19','p','','2026-10-19');assert.equal(r.features,1);assert.equal(r.entries[0].after.notes,'Fixed login');assert.equal(r.missing.length,0);assert.equal(r.legacy.length,1);
 assert.equal(dailyReport(w,'2026-10-18','p','','2026-10-19').missing.length,0);
 assert.equal(dailyReport(w,'2026-10-19','p','qa','2026-10-19').entries.length,0);
 w.history=[];assert.equal(dailyReport(w,'2026-10-19','p','','2026-10-19').missing.length,1);
});
test('saved stages retain author, old and new notes; delivery managers have company-scoped leadership access',()=>{
 const db=emptyDatabase(),u={id:'admin',role:'admin',companyId:'c',name:'Admin',active:true};db.companies.push({id:'c'});db.users.push(u);const p=applyAction(db,u,'project.create',{name:'Project',managerId:u.id});const t=applyAction(db,u,'tracker.publish',{projectId:p.id,name:'Tracker',rows:[{title:'Feature',module:'Core'}]});let i=db.items[0];i.stages.ba.importedProgress='100%';delete i.stages.ba.completedAt;i=applyAction(db,u,'item.save',{...i,stages:{...i.stages,dev:{...i.stages.dev,notes:'First update',status:'In progress'}}});applyAction(db,u,'item.save',{...i,stages:{...i.stages,dev:{...i.stages.dev,notes:'Later update'}}});assert.equal(db.history[0].stageChanges[0].after.notes,'First update');assert.equal(db.history[1].stageChanges[0].before.notes,'First update');assert.equal(db.history[0].actorId,u.id);assert.equal(db.history[0].stageChanges.length,1);
 const delivery=applyAction(db,u,'user.create',{name:'Delivery',role:'delivery_manager',email:'delivery@example.test',password:'test-password-long'});assert.ok(isReader(delivery));assert.equal(scopedWorkspace(db,delivery).projects.length,1);assert.equal(scopedWorkspace(db,{...delivery,companyId:'foreign'}).projects.length,0);assert.throws(()=>applyAction(db,delivery,'item.save',{...db.items[0]}));
});
