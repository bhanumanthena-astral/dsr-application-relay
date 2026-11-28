import {intelligenceAction,intelligenceScope,refreshIntelligence} from './intelligence.mjs';
import {blockerAction,blockerScope,canViewBlocker} from './blockers.mjs';
import {blocksSignoff} from './metrics.mjs';
import {taskClockAction,taskClockScope} from './task-clock.mjs';
import {workforceAction,workforceScope} from './workforce.mjs';
import {timeEntry,overlapsRecordedWork} from './work-time.js';
import {randomUUID,scryptSync,randomBytes,timingSafeEqual} from 'node:crypto';

export const ROLES=['super_admin','admin','ceo','cto','delivery_manager','leadership','manager','scrum_master','employee'];
export const LEADERS=['ceo','cto','delivery_manager','leadership'];
export const MANAGERS=['manager','scrum_master'];
export const STAGES=['ba','dev','qa','signoff'];
export const STATUSES=['Not recorded','Not started','In progress','Ready for QA','Blocked','Completed'];
export const SIGNOFF=['Not recorded','Pending','Approved','Changes requested'];
export class AppError extends Error{constructor(message,status=400){super(message);this.status=status;}}
export const need=(ok,message='You do not have permission to do that.',status=403)=>{if(!ok)throw new AppError(message,status);};
export const id=()=>randomUUID();
export const now=()=>new Date().toISOString();
const stageChanged=(a,b)=>['owner','status','notes','completedAt'].some(k=>(a?.[k]||'')!==(b?.[k]||''));
export const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
export const text=(v,max=5000)=>String(v??'').trim().slice(0,max);
export function passwordHash(password){need(typeof password==='string'&&password.length>=12&&password.length<=128,'Use a password between 12 and 128 characters.',400);const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex');}
export function verifyPassword(password,hash){if(!hash)return false;const [salt,key]=hash.split(':');try{return timingSafeEqual(scryptSync(String(password).slice(0,128),salt,64),Buffer.from(key,'hex'));}catch{return false;}}
export const publicUser=({passwordHash,...user})=>user;
export const isAdmin=u=>['super_admin','admin'].includes(u.role);
export const isManager=u=>MANAGERS.includes(u.role);
export const isReader=u=>LEADERS.includes(u.role);
export const sameCompany=(u,c)=>u.role==='super_admin'||u.companyId===c;
export const canSeeProject=(u,p)=>sameCompany(u,p.companyId)&&(isAdmin(u)||isReader(u)||p.managerId===u.id||p.members.includes(u.id));
export const canManageProject=(u,p)=>sameCompany(u,p.companyId)&&(isAdmin(u)||p.managerId===u.id);
export const canCreateTracker=(u,p)=>canSeeProject(u,p)&&(!isReader(u)||p.managerId===u.id);
export function scopedWorkspace(db,user,companyId){
 const company=user.role==='super_admin'?(companyId||db.companies[0]?.id):user.companyId;
 const projects=db.projects.filter(p=>(!company||p.companyId===company)&&canSeeProject(user,p));const pids=new Set(projects.map(p=>p.id));
 const items=db.items.filter(i=>pids.has(i.projectId)).map(i=>({...i,openBlockers:(db.blockers||[]).filter(b=>b.kind==='feature'&&b.targetId===i.id&&blocksSignoff(b)&&canViewBlocker(db,user,b)).map(b=>({id:b.id,blockerUserIds:b.blockerUserIds}))}));const visibleItemIds=new Set(items.map(i=>i.id));
 const users=db.users.filter(u=>u.companyId===company||u.id===user.id).map(publicUser);
 return {...taskClockScope(db,user,company,projects),...intelligenceScope(db,user,company,projects),...workforceScope(db,user,company,{isAdmin,isReader,isManager,canSeeProject}),...blockerScope(db,user,company),version:2,revision:db.revision,user:publicUser(user),employeeCardPhoto:(db.employeeCardPhotos||{})[user.id]||'',employeeCardPinned:!!(db.employeeCardPins||{})[user.id],personalEntries:(db.personalEntries||[]).filter(e=>e.ownerId===user.id),companies:db.companies.filter(c=>user.role==='super_admin'||c.id===company),companyId:company,users,pendingAuth:user.role==='super_admin'?(db.pendingAuth||[]).filter(p=>p.status==='pending'):[],projects,trackers:db.trackers.filter(t=>pids.has(t.projectId)),items,history:db.history.filter(h=>(visibleItemIds.has(h.itemId)||pids.has(h.projectId))&&(!h.blockerId||canViewBlocker(db,user,(db.blockers||[]).find(b=>b.id===h.blockerId)||{companyId:'',blockedUserId:'',blockerUserIds:[],historicalBlockerUserIds:[]}))),requests:db.requests.filter(r=>r.companyId===company&&(isAdmin(user)||isReader(user)||r.createdBy===user.id||r.reviewerId===user.id)),feedback:db.feedback.filter(f=>f.companyId===company&&(isAdmin(user)||isReader(user)||f.createdBy===user.id||f.recipientId===user.id)),messages:db.messages.filter(m=>m.companyId===company&&(m.projectId?pids.has(m.projectId):m.to===user.id||m.createdBy===user.id)),audit:db.audit.filter(a=>a.companyId===company&&(isAdmin(user)||isReader(user))).slice(-100)};
}
export function emptyDatabase(){return {version:2,revision:0,companies:[],users:[],pendingAuth:[],projects:[],trackers:[],items:[],history:[],requests:[],feedback:[],messages:[],audit:[],dsrTasks:[],dsrEntries:[],dsrInvites:[],leaves:[],personalEntries:[],blockers:[],blockerEvents:[],blockerSettings:{}};}
function log(db,u,event,companyId){db.audit.push({id:id(),actor:u.id,name:u.name,event,companyId,at:now()});}
export function validateFields(fields){need(Array.isArray(fields)&&fields.length<=30,'Use up to 30 custom fields.',400);const names=new Set(),ids=new Set();return fields.map(f=>{const name=text(f.name,80),key=f.id||id(),type=f.type||'select';need(name&&!names.has(name.toLowerCase())&&!ids.has(key),'Field names and IDs must be unique.',400);need(['select','text','number','date'].includes(type),'Invalid field type.',400);names.add(name.toLowerCase());ids.add(key);const options=[...new Set((Array.isArray(f.options)?f.options:[]).map(v=>text(v,100)).filter(Boolean))];need(type!=='select'||(options.length>0&&options.length<=50),'Dropdown fields need 1–50 options.',400);return {id:key,name,type,options,required:!!f.required};});}
export function validateCustom(fields,custom={}){const result={};for(const f of fields){const value=text(custom[f.id],2000);need(!f.required||value,`${f.name} is required.`,400);need(!value||f.type!=='select'||f.options.includes(value),`Choose an allowed option for ${f.name}.`,400);need(!value||f.type!=='number'||Number.isFinite(Number(value)),`${f.name} must be a number.`,400);need(!value||f.type!=='date'||/^\d{4}-\d{2}-\d{2}$/.test(value),`${f.name} must be a date.`,400);result[f.id]=value;}return result;}
function companyFor(db,user,value){const c=user.role==='super_admin'?value:user.companyId;need(db.companies.some(x=>x.id===c),'Choose a valid company.',400);return c;}
function getProject(db,u,pid){const p=db.projects.find(p=>p.id===pid);need(p&&canSeeProject(u,p),'Project not found.',404);return p;}
export function applyAction(db,u,action,payload){const result=applyActionCore(db,u,action,payload);refreshIntelligence(db);return result;}
function applyActionCore(db,u,action,payload){
 if(action.startsWith('blocker.'))return blockerAction(db,u,action,payload,{need,text});
 if(action==='employee-card.pin'){need(typeof payload?.pinned==='boolean','Choose whether to show the ID card.',400);db.employeeCardPins||={};if(payload.pinned)db.employeeCardPins[u.id]=true;else delete db.employeeCardPins[u.id];return {pinned:payload.pinned};}
 if(action==='employee-card.photo'){const photo=payload?.photo;need(typeof photo==='string'&&(!photo||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)&&photo.length<=400000),'Choose a JPEG, PNG or WebP photo under 300 KB.',400);db.employeeCardPhotos||={};if(photo)db.employeeCardPhotos[u.id]=photo;else delete db.employeeCardPhotos[u.id];return {saved:true};}
 if(action==='personal.save'){
  const b=payload||{};db.personalEntries||=[];const old=b.id?db.personalEntries.find(e=>e.id===b.id&&e.ownerId===u.id):null;need(!b.id||old,'Personal entry not found.',404);const type=old?.type||b.type;need(['todo','note'].includes(type),'Choose a to-do or note.',400);const title=text(b.title,200),body=text(b.body,5000);need(title,'Enter a title.',400);const entry=old||{id:id(),ownerId:u.id,type,createdAt:now()};Object.assign(entry,{title,body,done:type==='todo'&&!!b.done,updatedAt:now()});if(!old)db.personalEntries.push(entry);return entry;
 }
 if(action==='personal.delete'){const entry=(db.personalEntries||[]).find(e=>e.id===payload?.id&&e.ownerId===u.id);need(entry,'Personal entry not found.',404);db.personalEntries.splice(db.personalEntries.indexOf(entry),1);return {id:entry.id};}
 if(action.startsWith('clock.')||action==='task.assign')return taskClockAction(db,u,action,payload||{},{need,text,companyFor,getProject,canSeeProject,now});
 if(action.startsWith('inbox.')||action.startsWith('intelligence.')||action.startsWith('dependency.'))return intelligenceAction(db,u,action,payload||{},{need,companyFor,getProject,canManageProject});
 const b=payload||{};let result={};if(action.startsWith('dsr.')||action.startsWith('leave.'))return workforceAction(db,u,action,b,{need,id,now,day,text,isAdmin,isReader,isManager,companyFor,getProject,canSeeProject});
 if(action==='company.create'){need(u.role==='super_admin');const name=text(b.name,100);need(name,'Company name is required.',400);const c={id:id(),name,createdAt:now()};db.companies.push(c);log(db,u,'Created company '+name,c.id);return c;}
 if(action==='user.create'){
  const c=companyFor(db,u,b.companyId),role=b.role;const allowed=u.role==='super_admin'?ROLES.filter(r=>r!=='super_admin'):u.role==='admin'?['manager','scrum_master','employee',...LEADERS]:isManager(u)?['employee']:[];need(allowed.includes(role));
  const email=text(b.email,200).toLowerCase(),name=text(b.name,100);need(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a name and valid email.',400);need(!db.users.some(x=>x.email===email),'An account with this email already exists.',409);
  const reportsTo=text(b.reportsTo|| (isManager(u)?u.id:''),128);
  if(role==='employee')need(reportsTo,'Choose who this employee reports to.',400);
  if(reportsTo)need(db.users.some(x=>x.id===reportsTo&&x.companyId===c&&x.active),'Choose an active person in this company for Reports to.',400);
  const member={id:id(),companyId:c,name,email,role,reportsTo,department:text(b.department,80),passwordHash:passwordHash(b.password),createdAt:now(),active:true};db.users.push(member);log(db,u,'Created '+role+' account for '+name,c);return publicUser(member);
 }
 if(action==='project.create'){
  need(isAdmin(u)||isManager(u));const c=companyFor(db,u,b.companyId),name=text(b.name,120);need(name,'Project name is required.',400);const managerId=b.managerId||(isManager(u)?u.id:'');need(db.users.some(x=>x.id===managerId&&x.companyId===c&&x.active),'Choose an active project lead from this company.',400);const members=[...new Set([managerId,...(u.companyId===c?[u.id]:[]),...(Array.isArray(b.members)?b.members:[])])];need(members.every(mid=>db.users.some(x=>x.id===mid&&x.companyId===c&&x.active)),'Members must belong to this company.',400);const p={id:id(),companyId:c,name,description:text(b.description),managerId,members,due:text(b.due,10),createdAt:now(),color:['orange','blue','purple','green'][db.projects.length%4]};db.projects.push(p);log(db,u,'Created project '+name,c);return p;
 }
 if(action==='project.members'){
  const p=getProject(db,u,b.projectId);need(canManageProject(u,p));need(Array.isArray(b.members),'Select project members.',400);need(b.members.every(mid=>db.users.some(x=>x.id===mid&&x.companyId===p.companyId&&x.active)),'Invalid member.',400);p.members=[...new Set([p.managerId,...b.members])];log(db,u,'Updated project members for '+p.name,p.companyId);return p;
 }
 if(action==='tracker.publish'){
  const p=getProject(db,u,b.projectId);need(canCreateTracker(u,p));const name=text(b.name,120);need(name,'Tracker name is required.',400);const fields=validateFields(b.fields||[]);const tracker={id:id(),projectId:p.id,companyId:p.companyId,name,description:text(b.description),fields,createdBy:u.id,createdAt:now()};const rows=b.rows||[];need(Array.isArray(rows)&&rows.length<=2000,'Import up to 2,000 rows per tracker.',400);
  const imported=rows.map(row=>makeItem(db,u,p,tracker,row));db.trackers.push(tracker);db.items.push(...imported);log(db,u,'Published tracker '+name+' with '+rows.length+' items',p.companyId);return tracker;
 }
 if(action==='tracker.fields'){
  const t=db.trackers.find(x=>x.id===b.trackerId);need(t,'Tracker not found.',404);const p=getProject(db,u,t.projectId);need(canManageProject(u,p)||t.createdBy===u.id);const fields=validateFields(b.fields);for(const i of db.items.filter(x=>x.trackerId===t.id))validateCustom(fields,i.custom);t.fields=fields;if(b.name!==undefined){need(text(b.name,120),'Tracker name is required.',400);t.name=text(b.name,120);}if(b.description!==undefined)t.description=text(b.description);log(db,u,'Updated fields for '+t.name,p.companyId);return t;
 }
 if(action==='item.log'){
  const item=db.items.find(i=>i.id===b.itemId);need(item,'Work item not found.',404);const p=getProject(db,u,item.projectId);const stage=b.stage;need(STAGES.includes(stage),'Choose a delivery stage.',400);const current=item.stages[stage];need(canManageProject(u,p)||current.owner===u.id||(current.owner===u.name&&p.members.includes(u.id)),'You can log work only for your assigned stages.');need(!isReader(u)||canManageProject(u,p));
  const workDate=text(b.workDate,10),note=text(b.note);need(/^\d{4}-\d{2}-\d{2}$/.test(workDate)&&!Number.isNaN(Date.parse(workDate))&&new Date(workDate).toISOString().slice(0,10)===workDate&&workDate<=day(),'Choose a valid work date, today or earlier.',400);need(note,'Describe the work done on this date.',400);const status=b.status||current.status;need((stage==='signoff'?SIGNOFF:STATUSES).includes(status),'Choose a valid reported status.',400);
  const completionPercent=b.completionPercent===''||b.completionPercent==null?null:Number(b.completionPercent);need(completionPercent===null||Number.isFinite(completionPercent)&&completionPercent>=0&&completionPercent<=100,'Progress must be between 0 and 100.',400);
  let timing;try{timing=timeEntry(b);}catch(e){throw new AppError(e.message,400);}
  const employee=db.users.find(x=>x.id===current.owner||x.name===current.owner),employeeId=employee?.id||u.id,employeeName=employee?.name||u.name;
  if(timing.minutes!==null){need(!(db.clockSessions||[]).some(s=>s.employeeId===employeeId&&s.workDate===workDate&&['Running','Review'].includes(s.state)),'Check out and review your timer before adding manual time for this date.',409);need(!['Completed','Approved'].includes(current.status),'This stage is closed. Reopen it before adding more work.',409);const existing=[...db.history.filter(h=>h.kind==='daily_work'&&h.workDate===workDate&&(h.employeeId||h.actorId)===employeeId),...(db.dsrEntries||[]).filter(e=>e.employeeId===employeeId&&e.workDate===workDate)];need(existing.reduce((n,h)=>n+(h.minutes||0),0)+timing.minutes<=1440,'Total recorded time for this employee exceeds 24 hours on that date.',400);need(!overlapsRecordedWork(existing,workDate,timing.sessions),'This session overlaps time already recorded for this employee on that date.',400);}
  if(b.updateStageStatus){need(Number.isInteger(b.revision)&&b.revision===item.revision,'This feature changed. Close and reopen it before logging work.',409);const t=db.trackers.find(t=>t.id===item.trackerId);const saved=makeItem(db,u,p,t,{...item,stages:{...item.stages,[stage]:{...current,status,notes:note}}},item);if(['Completed','Approved'].includes(status))saved.stages[stage].completedAt=workDate;db.items[db.items.indexOf(item)]=saved;}
  const entry={id:id(),projectId:p.id,itemId:item.id,trackerId:item.trackerId,featureTitle:item.title,module:item.module,actor:u.name,actorId:u.id,at:now(),workDate,kind:'daily_work',completionPercent,...timing,employeeId,employeeName,text:'Daily work · '+workDate+' · '+stage.toUpperCase()+': '+note,stageChanges:[{stage,before:structuredClone(current),after:{...structuredClone(current),status,notes:note}}]};db.history.push(entry);return entry;
 }
 if(action==='item.save'){
  const t=db.trackers.find(x=>x.id===b.trackerId);need(t,'Tracker not found.',404);const p=getProject(db,u,t.projectId);need(!isReader(u)||canManageProject(u,p));const old=db.items.find(x=>x.id===b.id);need(!b.id||old?.trackerId===t.id,'Work item not found.',404);if(!old)need(canCreateTracker(u,p));
  const item=makeItem(db,u,p,t,b,old);if(old){need(Number.isInteger(b.revision)&&b.revision===old.revision,'This feature changed in another session. Close and reopen it before saving.',409);db.items[db.items.indexOf(old)]=item;}else db.items.push(item);
  const changes=[];for(const key of STAGES){if(!old||stageChanged(old.stages[key],item.stages[key]))changes.push(key.toUpperCase()+': '+item.stages[key].status);}for(const key of ['title','module','phase','due','custom'])if(old&&JSON.stringify(old[key])!==JSON.stringify(item[key]))changes.push(key==='custom'?'Updated custom fields':key+': '+item[key]);db.history.push({id:id(),projectId:p.id,itemId:item.id,actor:u.name,actorId:u.id,trackerId:t.id,featureTitle:item.title,module:item.module,stageChanges:STAGES.filter(key=>old&&stageChanged(old.stages[key],item.stages[key])).map(stage=>({stage,before:structuredClone(old.stages[stage]),after:structuredClone(item.stages[stage])})),at:now(),text:old?(changes.join(' · ')||'Saved feature'):'Created '+item.title});return item;
 }
 if(action==='request.create'){
  const c=companyFor(db,u,b.companyId),title=text(b.title,150),description=text(b.description);need(title&&description,'A title and description are required.',400);const reviewerId=b.reviewerId||u.reportsTo;need(db.users.some(x=>x.id===reviewerId&&x.companyId===c&&(isAdmin(x)||isManager(x))),'Choose a manager or admin to review this request.',400);const r={id:id(),companyId:c,title,description,type:text(b.type,50)||'General',createdBy:u.id,reviewerId,status:'Pending',response:'',createdAt:now()};db.requests.push(r);return r;
 }
 if(action==='request.resolve'){
  const r=db.requests.find(x=>x.id===b.id);need(r&&sameCompany(u,r.companyId),'Request not found.',404);need(isAdmin(u)||r.reviewerId===u.id);need(['Approved','Declined','Needs information'].includes(b.status),'Invalid decision.',400);r.status=b.status;r.response=text(b.response);r.resolvedAt=now();log(db,u,'Request '+r.status+': '+r.title,r.companyId);return r;
 }
 if(action==='feedback.create'){
  const c=companyFor(db,u,b.companyId),recipientId=b.recipientId;need(db.users.some(x=>x.id===recipientId&&x.companyId===c),'Choose a recipient in your company.',400);need(text(b.body),'Write your feedback.',400);const f={id:id(),companyId:c,createdBy:u.id,recipientId,category:text(b.category,50),body:text(b.body),status:'Open',response:'',createdAt:now()};db.feedback.push(f);return f;
 }
 if(action==='feedback.resolve'){
  const f=db.feedback.find(x=>x.id===b.id);need(f&&sameCompany(u,f.companyId),'Feedback not found.',404);need(isAdmin(u)||f.recipientId===u.id);need(text(b.response),'Write a response.',400);f.status='Responded';f.response=text(b.response);f.respondedAt=now();return f;
 }
 if(action==='message.create'){
  const c=companyFor(db,u,b.companyId);need(text(b.body),'Write a message.',400);if(b.projectId){const p=getProject(db,u,b.projectId);need(p.companyId===c);}else need(db.users.some(x=>x.id===b.to&&x.companyId===c),'Choose a recipient.',400);const m={id:id(),companyId:c,createdBy:u.id,projectId:b.projectId||'',to:b.to||'',body:text(b.body),createdAt:now()};db.messages.push(m);return m;
 }
 throw new AppError('Unknown action.',404);
}
export function makeItem(db,u,p,t,b,old){
 const title=text(b.title,200),module=text(b.module,120)||'General';need(title,'Every row needs a feature name.',400);const result={id:old?.id||id(),projectId:p.id,trackerId:t.id,companyId:p.companyId,title,module,phase:text(b.phase,80),due:text(b.due,10),custom:validateCustom(t.fields,b.custom||{}),stages:{},createdBy:old?.createdBy||u.id,revision:(old?.revision||0)+1,updatedAt:now()};
 need(!result.due||/^\d{4}-\d{2}-\d{2}$/.test(result.due),'Use an ISO target date.',400);
 if(old&&!canManageProject(u,p)){for(const k of ['title','module','phase','due','custom'])need(old.createdBy===u.id||JSON.stringify(result[k])===JSON.stringify(k==='custom'?validateCustom(t.fields,old.custom):old[k]),'Only the feature creator or project manager can change its details.');}
 for(const key of STAGES){const incoming=b.stages?.[key]||old?.stages[key]||{},previous=old?.stages[key],owner=text(incoming.owner,200),status=incoming.status||(key==='signoff'?'Pending':'Not started'),notes=text(incoming.notes);need((key==='signoff'?SIGNOFF:STATUSES).includes(status),'Invalid '+key+' status.',400);
  const ownerUser=db.users.find(x=>x.id===owner);if(owner!==previous?.owner)need(!owner||ownerUser&&ownerUser.companyId===p.companyId&&p.members.includes(owner),'Stage owners must be project members.',400);
  const changed=previous&&(owner!==previous.owner||status!==previous.status||notes!==previous.notes);if(changed&&!canManageProject(u,p))need(previous.owner===u.id||(previous.owner===u.name&&p.members.includes(u.id))||(!previous.owner&&owner===u.id&&p.members.includes(u.id)),'You can update only your assigned stages, or claim unassigned stages in your own features.');
  if(!old&&!canManageProject(u,p))need(!['Completed','Approved'].includes(status)||owner===u.id,'Only mark your own work complete.');
  result.stages[key]={owner,status,notes,completedAt:['Completed','Approved'].includes(status)?(previous?.status===status?previous.completedAt:day()):''};
 }
 if(result.stages.signoff.status==='Approved')need(!(db.dependencies||[]).some(d=>d.itemId===result.id&&db.items.find(i=>i.id===d.waitsOnId)?.stages.signoff.status!=='Approved'),'Complete waiting-on dependencies before approving this feature.',409);
 if(result.stages.signoff.status==='Approved')need(!(db.blockers||[]).some(b=>b.kind==='feature'&&b.targetId===result.id&&blocksSignoff(b)),'Resolve open blockers before approving this feature.',409);
 need(result.stages.signoff.status!=='Approved'||(result.stages.qa.status==='Completed'&&result.stages.signoff.owner),'QA must be completed and a signoff owner assigned before approval.',400);if(old?.source)result.source=old.source;return result;
}


