// Isolated review fixture. Never writes to data/workspace.json.
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {createApp} from '../enterprise-server.mjs';
import {id,passwordHash,applyAction,now} from '../domain.mjs';
import {clockDay,refreshTaskClocks} from '../task-clock.mjs';
const folder=await mkdtemp(join(tmpdir(),'relay-preview-'));
const instance=await createApp({dataPath:join(folder,'workspace.json')});
await instance.store.transact(async db=>{
 const root={id:id(),name:'Alex Morgan',email:'review.owner@example.test',passwordHash:passwordHash('Relay-Review-Only-2026'),role:'super_admin',companyId:null,active:true,createdAt:now()};db.users.push(root);
 const company=applyAction(db,root,'company.create',{name:'Northstar Studio'});
 const manager=applyAction(db,root,'user.create',{companyId:company.id,name:'Jordan Lee',email:'review.manager@example.test',password:'Relay-Review-Only-2026',role:'scrum_master',department:'Product & Engineering'});
 applyAction(db,root,'user.create',{companyId:company.id,name:'Casey Chen',email:'review.ceo@example.test',password:'Relay-Review-Only-2026',role:'ceo'});
 const context={window:{}};vm.runInNewContext(await readFile(new URL('../seed.js',import.meta.url),'utf8'),context);const legacy=JSON.parse(JSON.stringify(context.window.RELAY_SEED));
 const employees=[];for(const name of ['Nikhil Sai Varma','Srivani nxtagent','Bhanu Pratap Manthena','Manasa Penumetcha','Prudhvi M'])employees.push(applyAction(db,manager,'user.create',{name,email:'review.'+employees.length+'@example.test',password:'Relay-Review-Only-2026',role:'employee',department:employees.length<2?'Business Analysis':employees.length===2?'Engineering':'Quality Assurance'}));
 const p=applyAction(db,manager,'project.create',{name:'Elite HR',description:'One shared view of product delivery. From the first requirement to the final QA signoff.',members:employees.map(u=>u.id)});
 const t=applyAction(db,manager,'tracker.publish',{projectId:p.id,name:'Phase 1 + 2 delivery',description:'Imported project tracker · 55 features across the product',fields:[{id:'priority',name:'Priority',type:'select',options:['Low','Medium','High']}],rows:[]});
 for(const row of legacy.items){const i=structuredClone(row);Object.assign(i,{id:id(),projectId:p.id,trackerId:t.id,companyId:company.id,createdBy:manager.id,updatedAt:now(),revision:1});for(const key of Object.keys(i.stages)){const s=i.stages[key];if(s.owner.includes('kaswika'))s.owner=employees[3].id;else s.owner=employees.find(u=>u.name===s.owner)?.id||'';}db.items.push(i);}
 for(const [index,stage] of ['ba','dev','qa'].entries()){const item=db.items[index];applyAction(db,manager,'item.save',{...item,stages:{...item.stages,[stage]:{...item.stages[stage],status:stage==='qa'?'Blocked':'In progress',notes:['Reviewed the job posting requirements and clarified acceptance criteria.','Implemented validation and resolved the duplicate submission bug.','Regression testing found an issue with the saved filter; awaiting a fix.'][index]}}});}
 applyAction(db,employees[3],'blocker.create',{kind:'feature',targetId:db.items[2].id,blockedUserId:employees[3].id,blockerUserIds:[employees[2].id],category:'Waiting on a deliverable/handoff',severity:'high',description:'Please share the updated QA build for regression testing.'});
 for(let n=12;n<=19;n++)applyAction(db,manager,'item.log',{itemId:db.items[1].id,stage:'dev',workDate:'2026-10-'+n,note:'Day '+(n-11)+': '+['Reviewed module requirements','Built the form layout','Connected API validation','Added error handling','Resolved integration issues','Prepared QA handoff','Fixed regression feedback','Completed final validation'][n-12],completionPercent:(n-11)*10});
 const p2=applyAction(db,manager,'project.create',{name:'Customer portal',description:'A simpler home for customer onboarding and support.',members:[employees[2].id,employees[3].id]});applyAction(db,manager,'tracker.publish',{projectId:p2.id,name:'Launch checklist',fields:[],rows:[{title:'Account onboarding',module:'Accounts'},{title:'Support inbox',module:'Support'}]});
 applyAction(db,employees[2],'request.create',{title:'QA build for the Jobs module',description:'Please share a stable QA build for the completed job features.',type:'Resource'});
 applyAction(db,employees[3],'feedback.create',{recipientId:manager.id,category:'Process improvement',body:'Let’s attach acceptance criteria to each feature before the QA handoff.'});
 const dsr=applyAction(db,manager,'dsr.task.save',{title:'Regression testing and release handoff',projectId:p.id,projectLabel:'HR Product',subProject:'Hiring Module',appSide:'Admin / Management',taskType:'QA & Testing',workCategory:'Planned',priority:'High',status:'In progress',startDate:'2026-10-01',estimatedHours:8,tags:[employees[0].id]});applyAction(db,manager,'dsr.entry.save',{taskId:dsr.id,workDate:'2026-10-19',note:'Validated account flows and shared findings.',sessions:[{start:'09:00',end:'10:00'}]});applyAction(db,employees[1],'leave.request',{type:'Annual',start:'2026-11-05',end:'2026-11-06',reason:'Personal plans; handover prepared.',reviewerId:manager.id});
 const reviewDay=clockDay(now()), morning=reviewDay+'T09:00:00+05:30';
 for(const [index,title] of ['Manual DSR daily review','Manual DSR missing hours'].entries()){
  const task=applyAction(db,manager,'task.assign',{title,employeeId:employees[4].id,projectId:p.id,entryMode:'manual'});
  Object.assign(task,{status:'In progress',startDate:reviewDay,createdAt:morning,estimatedHours:index?2:1});
  if(!index)db.dsrEntries.push({id:id(),taskId:task.id,companyId:company.id,employeeId:employees[4].id,workDate:reviewDay,minutes:60,sessions:[{start:'09:00',end:'10:00'}],note:'Reviewed the first acceptance criteria.',createdAt:morning,updatedAt:reviewDay+'T10:00:00+05:30',revision:1});
 }
 // Disposable fixture explicitly exercises the daily cutoff without changing the machine clock.
 refreshTaskClocks(db,reviewDay+'T18:01:00+05:30');
 applyAction(db,manager,'message.create',{projectId:p.id,body:'The imported tracker is ready. Keep development completion and QA signoff separate so we can see the handoffs clearly.'});
});
instance.server.listen(4174,'127.0.0.1',()=>console.log('Isolated review fixture: http://127.0.0.1:4174'));
