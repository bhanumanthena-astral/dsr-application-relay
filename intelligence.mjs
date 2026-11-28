// Explicit workflow rules. No LLM guesses about effort, medical details, or intent.
import {randomUUID} from 'node:crypto';
import {refreshTaskClocks} from './task-clock.mjs';
const done=i=>i?.stages?.signoff?.status==='Approved';
const today=at=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date(at));
const hour=at=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(new Date(at)));
const elevated=u=>['super_admin','admin','ceo','cto','delivery_manager','leadership'].includes(u.role);
const access=(u,p)=>u&&p&&(u.role==='super_admin'||u.companyId===p.companyId)&&(elevated(u)||p.managerId===u.id||p.members.includes(u.id));
export function teamAvailability(db,companyId){return (db.leaves||[]).filter(l=>l.companyId===companyId&&['Pending','Approved'].includes(l.status)).map(l=>({id:l.id,employeeId:l.employeeId,start:l.start,end:l.end,halfDay:l.halfDay,status:l.status}));}
export function dependencyRisks(db,projects,at=new Date().toISOString()){
 const pids=new Set(projects.map(p=>p.id)),items=db.items.filter(i=>pids.has(i.projectId)),find=id=>items.find(i=>i.id===id),day=today(at),people=db.users;
 const name=id=>people.find(u=>u.id===id)?.name||id||'Unassigned';
 return (db.dependencies||[]).filter(d=>pids.has(d.projectId)&&find(d.itemId)&&find(d.waitsOnId)&&!done(find(d.itemId))&&!done(find(d.waitsOnId))).map(d=>{
  const item=find(d.itemId),upstream=find(d.waitsOnId),stages=Object.entries(upstream.stages),stage=stages.find(([,s])=>['Blocked','Changes requested'].includes(s.status))||stages.find(([,s])=>s.owner&&['In progress','Ready for QA'].includes(s.status))||stages.find(([,s])=>!['Completed','Approved'].includes(s.status)),owner=stage?.[1].owner||'',recent=db.history.filter(h=>h.itemId===upstream.id&&h.stageChanges?.some(c=>c.stage===stage?.[0])).at(-1),changed=recent?.at||upstream.updatedAt||d.createdAt;
  return {...d,title:item.title,waitingOn:upstream.title,owner,ownerName:name(owner),stage:stage?.[0]||'',note:stage?.[1].notes||'No update recorded',waitingDays:Math.max(0,Math.floor((Date.parse(at)-Date.parse(d.createdAt))/86400000)),lastUpdated:changed,ownerAway:(db.leaves||[]).some(l=>l.employeeId===owner&&l.status==='Approved'&&l.start<=day&&l.end>=day)};
 });
}
export function intelligenceScope(db,u,companyId,projects){
 const pids=new Set(projects.map(p=>p.id));
 return {notifications:(db.notifications||[]).filter(n=>n.to===u.id&&n.companyId===companyId&&(!n.projectId||pids.has(n.projectId))).slice(-300).reverse(),reminderPreference:(db.reminderPreferences||[]).find(p=>p.userId===u.id)||{enabled:true,hour:17},dependencies:(db.dependencies||[]).filter(d=>pids.has(d.projectId)),dependencyRisks:dependencyRisks(db,projects),teamAvailability:teamAvailability(db,companyId)};
}
export function intelligenceAction(db,u,action,b,{need,companyFor,getProject,canManageProject}){
 db.notifications??=[];db.reminderPreferences??=[];db.dependencies??=[];
 const c=companyFor(db,u,b.companyId);
 if(action==='inbox.read'||action==='inbox.snooze'){
  const rows=b.all?db.notifications.filter(n=>n.to===u.id&&n.companyId===c):db.notifications.filter(n=>n.id===b.id&&n.to===u.id&&n.companyId===c);need(b.all||rows.length,'Notification not found.',404);
  for(const n of rows)if(action==='inbox.read')n.readAt=new Date().toISOString();else n.snoozedUntil=new Date(Date.now()+3600000).toISOString();return {ok:true};
 }
 if(action==='intelligence.preferences'){
  need(typeof b.enabled==='boolean'&&Number.isInteger(Number(b.hour))&&Number(b.hour)>=0&&Number(b.hour)<=23,'Choose a reminder hour between 0 and 23.',400);
  const value={userId:u.id,enabled:b.enabled,hour:Number(b.hour)},old=db.reminderPreferences.find(p=>p.userId===u.id);if(old)Object.assign(old,value);else db.reminderPreferences.push(value);return value;
 }
 if(action==='dependency.save'){
  const item=db.items.find(i=>i.id===b.itemId);need(item,'Feature not found.',404);const p=getProject(db,u,item.projectId);need(canManageProject(u,p)||item.createdBy===u.id||Object.values(item.stages).some(s=>s.owner===u.id),'Only the project manager, feature creator or assigned member can edit dependencies.');
  need(b.revision===item.revision,'Feature changed. Reopen dependencies.',409);
  need(Array.isArray(b.waitsOn)&&b.waitsOn.length<=100,'Choose up to 100 dependencies.',400);const ids=[...new Set(b.waitsOn)];
  for(const id of ids)need(id!==item.id&&db.items.some(i=>i.id===id&&i.projectId===p.id),'Dependencies must be other features in this project.',400);
  const edges=[...db.dependencies.filter(d=>d.itemId!==item.id),...ids.map(waitsOnId=>({itemId:item.id,waitsOnId}))];
  const reaches=(start,target,seen=new Set())=>{if(start===target)return true;if(seen.has(start))return false;seen.add(start);return edges.filter(e=>e.itemId===start).some(e=>reaches(e.waitsOnId,target,seen));};
  for(const target of ids)need(!reaches(target,item.id),'This would create a circular dependency.',400);
  const old=db.dependencies.filter(d=>d.itemId===item.id);db.dependencies=db.dependencies.filter(d=>d.itemId!==item.id);for(const waitsOnId of ids)db.dependencies.push(old.find(d=>d.waitsOnId===waitsOnId)||{id:randomUUID(),companyId:p.companyId,projectId:p.id,itemId:item.id,waitsOnId,createdBy:u.id,createdAt:new Date().toISOString()});item.revision++;return item;
 }
 need(false,'Unknown workflow action.',404);
}
export function refreshIntelligence(db,at=new Date().toISOString()){
 let changed=refreshTaskClocks(db,at);for(const key of ['notifications','dependencies','reminderPreferences'])if(!db[key]){db[key]=[];changed=true;}
 const day=today(at),date=new Date(day+'T12:00:00Z'),weekday=date.getUTCDay(),projects=db.projects,users=db.users.filter(u=>u.active);
 const emit=(key,to,companyId,kind,title,body,extra={})=>{if(!users.some(u=>u.id===to)||db.notifications.some(n=>n.key===key&&n.to===to))return;db.notifications.push({id:randomUUID(),key,to,companyId,kind,title,body,createdAt:at,...extra});changed=true;};
 const away=id=>(db.leaves||[]).some(l=>l.employeeId===id&&l.status==='Approved'&&l.start<=day&&l.end>=day);
 const remind=u=>{const p=db.reminderPreferences.find(p=>p.userId===u.id);return p?.enabled!==false&&hour(at)>=(p?.hour??17)&&weekday!==0&&weekday!==6&&!away(u.id);};
 const active=(u,c)=>u?.active&&(u.companyId===c||u.role==='super_admin');
 for(const item of db.items){const p=projects.find(p=>p.id===item.projectId);if(!p||done(item))continue;
  for(const [stage,s] of Object.entries(item.stages)){
   const owner=users.find(u=>u.id===s.owner||u.name===s.owner&&u.companyId===p.companyId);if(!owner||!access(owner,p)||['Completed','Approved','Not recorded'].includes(s.status))continue;
   const updated=(db.dailyTaskReviews||[]).some(r=>r.kind==='feature'&&r.targetId===item.id&&r.stage===stage&&r.employeeId===owner.id&&r.state==='Pending')||(db.clockSessions||[]).some(s=>s.kind==='feature'&&s.targetId===item.id&&s.stage===stage&&s.employeeId===owner.id&&['Running','Review'].includes(s.state))||db.history.some(h=>h.itemId===item.id&&(h.kind==='daily_work'?h.workDate:today(h.at))===day&&h.stageChanges?.some(c=>c.stage===stage&&(h.kind==='daily_work'||c.before?.notes!==c.after?.notes||c.before?.status!==c.after?.status)));
   if(remind(owner)&&!updated)emit(`update:${day}:${item.id}:${stage}`,owner.id,p.companyId,'update','A quick update is due',`${item.title} · ${stage.toUpperCase()}: no work/status update recorded today.`,{itemId:item.id,projectId:p.id});
   if(item.due&&item.due<day&&remind(owner))emit(`overdue:${day}:${item.id}:${stage}`,owner.id,p.companyId,'overdue','Past target date',`${item.title} was targeted for ${item.due}. Update progress or discuss a new target.`,{itemId:item.id,projectId:p.id});
  }
 }
 for(const task of db.dsrTasks||[]){const u=users.find(u=>u.id===task.employeeId);if(!active(u,task.companyId)||!remind(u)||!['In progress','Recurring','Blocked'].includes(task.status)||task.startDate>day)continue;const p=projects.find(p=>p.id===task.projectId);if(p&&!access(u,p))continue;if(!(db.dailyTaskReviews||[]).some(r=>r.kind==='dsr'&&r.targetId===task.id&&r.state==='Pending')&&!(db.dsrEntries||[]).some(e=>e.taskId===task.id&&e.workDate===day)&&!(db.clockSessions||[]).some(s=>s.kind==='dsr'&&s.targetId===task.id&&['Running','Review'].includes(s.state)))emit(`dsr:${day}:${task.id}`,u.id,task.companyId,'update','Update your work',`${task.title}: no daily update recorded today.`,{taskId:task.id,projectId:task.projectId});}
 for(const invite of db.dsrInvites||[]){const source=(db.dsrTasks||[]).find(t=>t.id===invite.sourceId),u=users.find(u=>u.id===invite.to),p=source&&projects.find(p=>p.id===source.projectId);if(invite.state==='Pending'&&source&&active(u,invite.companyId)&&(!p||access(u,p)))emit(`invite:${invite.id}`,invite.to,invite.companyId,'shared','A teammate shared a task',`${users.find(u=>u.id===invite.from)?.name||'A teammate'} tagged you in ${source.title}. Add it to your work without copying their hours.`,{inviteId:invite.id,projectId:source.projectId});}
 for(const l of db.leaves||[]){const employee=users.find(u=>u.id===l.employeeId);if(!employee)continue;
  if(l.status==='Pending')emit(`review:${l.id}`,l.reviewerId,l.companyId,'approval','Leave request to review',`${employee.name} requested time away ${l.start} to ${l.end}.`,{leaveId:l.id});
  const coworkers=users.filter(u=>u.companyId===l.companyId&&u.id!==l.employeeId&&projects.some(p=>p.companyId===l.companyId&&(p.members.includes(l.employeeId)||p.managerId===l.employeeId)&&(p.members.includes(u.id)||p.managerId===u.id)));
  if(l.end>=day&&['Pending','Approved','Cancelled'].includes(l.status))for(const u of coworkers)emit(`availability:${l.id}:${l.status}`,u.id,l.companyId,'availability',l.status==='Pending'?'Planned absence · awaiting approval':l.status==='Approved'?'Team availability changed':'Planned absence cancelled',`${employee.name} · ${l.start} to ${l.end}${l.halfDay?' · half day':''} · ${l.status}.`,{leaveId:l.id});
  if(['Approved','Declined','Cancelled'].includes(l.status))emit(`decision:${l.id}:${l.status}`,l.employeeId,l.companyId,'approval',`Leave ${l.status.toLowerCase()}`,`${l.start} to ${l.end}. Check Leave for the decision.`,{leaveId:l.id});
 }
 for(const edge of db.dependencies){const item=db.items.find(i=>i.id===edge.itemId),upstream=db.items.find(i=>i.id===edge.waitsOnId),p=projects.find(p=>p.id===edge.projectId);if(!item||!upstream||!p)continue;const state=done(upstream)?'unblocked':'waiting';if(edge.state!==state){edge.state=state;edge.stateAt=at;edge.stateVersion=(edge.stateVersion||0)+1;changed=true;for(const to of new Set([p.managerId,...Object.values(item.stages).map(s=>s.owner),...Object.values(upstream.stages).map(s=>s.owner)])){const u=users.find(u=>u.id===to);if(!access(u,p))continue;emit(`dep:${edge.id}:${edge.stateVersion}`,to,p.companyId,'dependency',state==='unblocked'?'Dependency completed':'Dependency added',`${item.title} ${state==='unblocked'?'can proceed after completion of':'is waiting on'} ${upstream.title}.`,{itemId:item.id,projectId:p.id});}}
 }
 // Resolved daily prompts disappear from the actionable inbox; their audit record remains.
 for(const n of db.notifications)if(!n.resolvedAt){const leave=(db.leaves||[]).find(l=>l.id===n.leaveId);if(n.kind==='shared'&&(db.dsrInvites||[]).find(i=>i.id===n.inviteId)?.state!=='Pending'||n.kind==='approval'&&n.key.startsWith('review:')&&leave?.status!=='Pending'||n.kind==='availability'&&(!leave||leave.end<day||!n.key.endsWith(':'+leave.status))){n.resolvedAt=at;changed=true;}}
 for(const n of db.notifications)if(!n.resolvedAt&&['update','overdue'].includes(n.kind)){
  const item=db.items.find(i=>i.id===n.itemId),task=(db.dsrTasks||[]).find(t=>t.id===n.taskId),dateKey=n.key.split(':')[1],stage=n.key.split(':').at(-1);
  const recipient=users.find(u=>u.id===n.to),pref=db.reminderPreferences.find(p=>p.userId===n.to);
  const resolved=n.kind==='update'&&(db.dailyTaskReviews||[]).some(r=>r.state==='Pending'&&r.employeeId===n.to&&(n.itemId?r.kind==='feature'&&r.targetId===n.itemId&&r.stage===stage:r.kind==='dsr'&&r.targetId===n.taskId))||!recipient||away(n.to)||pref?.enabled===false||dateKey!==day||n.itemId&&(!item||done(item)||!Object.values(item.stages).some(s=>s.owner===n.to||s.owner===recipient?.name)||n.kind==='overdue'&&(!item.due||item.due>=day)||n.kind==='update'&&(['Completed','Approved'].includes(item.stages[stage]?.status)||db.history.some(h=>h.itemId===item.id&&(h.kind==='daily_work'?h.workDate:today(h.at))===day&&h.stageChanges?.some(c=>c.stage===stage&&(h.kind==='daily_work'||c.before?.notes!==c.after?.notes||c.before?.status!==c.after?.status)))))||task&&(task.status==='Completed'||(db.dsrEntries||[]).some(e=>e.taskId===task.id&&e.workDate===day));
  if(resolved){n.resolvedAt=at;changed=true;}
 }
 return changed;
}
