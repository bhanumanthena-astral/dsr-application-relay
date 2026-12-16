// Fictional sample workspace, dated relative to the first visit.
import {applyAction,emptyDatabase,id,now,passwordHash} from '../../domain.mjs';
import {clockDay} from '../../task-clock.mjs';
import {DEMO_ACCOUNTS,DEMO_PASSWORD} from './accounts.js';

const dayOffset=days=>clockDay(new Date(Date.now()+days*86400000));
const stage=(owner='',status='Not started',notes='')=>({owner,status,notes});

export function createDemoDatabase(){
 const db=emptyDatabase(),hash=passwordHash(DEMO_PASSWORD),people={};
 const add=(account,companyId,reportsTo='')=>people[account.key]=(db.users.push({id:id(),companyId,name:account.name,email:account.email,role:account.role,reportsTo,department:account.department,passwordHash:hash,createdAt:now(),active:true}),db.users.at(-1));
 const [ownerAccount,...team]=DEMO_ACCOUNTS,owner=add(ownerAccount,null);
 const company=applyAction(db,owner,'company.create',{name:'Northstar Studio'});
 for(const account of team)add(account,company.id,account.role==='employee'?people.manager.id:account.role==='manager'?people.admin.id:'');
 const {manager,employee,ba,qa}=people,act=(user,action,payload)=>applyAction(db,user,action,payload);

 const portal=act(manager,'project.create',{name:'Customer portal',description:'A simpler home for customer onboarding and support.',members:[employee.id,ba.id,qa.id],due:dayOffset(30)});
 const mobile=act(manager,'project.create',{name:'Mobile app',description:'The first release of the companion app for iOS and Android.',members:[employee.id,ba.id,qa.id],due:dayOffset(60)});
 const priority=[{id:'priority',name:'Priority',type:'select',options:['Low','Medium','High']}];
 const row=(title,module,due,level,baStage,devStage,qaStage,signoff)=>({title,module,phase:'Phase 1',due:dayOffset(due),custom:{priority:level},stages:{ba:baStage,dev:devStage,qa:qaStage,signoff}});
 const done=(user,notes)=>stage(user.id,'Completed',notes),todo=user=>stage(user.id);
 act(manager,'tracker.publish',{projectId:portal.id,name:'Delivery tracker',description:'Requirements to QA signoff',fields:priority,rows:[
  row('Account sign-up','Accounts',-6,'High',done(ba,'Acceptance criteria agreed.'),done(employee,'Validation and emails complete.'),done(qa,'All regression checks passed.'),stage(manager.id,'Approved','Ready for release.')),
  row('Password reset','Accounts',-2,'High',done(ba,'Flow approved.'),done(employee,'Built and deployed to QA.'),stage(qa.id,'In progress','Testing expired links.'),stage(manager.id,'Pending')),
  row('Profile settings','Accounts',5,'Medium',done(ba,'Fields confirmed.'),stage(employee.id,'In progress','Form layout complete.'),todo(qa),stage(manager.id,'Pending')),
  row('Support inbox','Support',8,'High',done(ba,'Routing rules documented.'),stage(employee.id,'In progress','Building the conversation view.'),todo(qa),stage(manager.id,'Pending')),
  row('Attach files to a ticket','Support',12,'Medium',stage(ba.id,'In progress','Confirming file size limits.'),todo(employee),todo(qa),stage(manager.id,'Pending')),
  row('Help articles','Support',18,'Low',todo(ba),todo(employee),todo(qa),stage(manager.id,'Pending')),
  row('Invoice history','Billing',15,'Medium',done(ba,'Columns agreed with finance.'),todo(employee),todo(qa),stage(manager.id,'Pending')),
  row('Update payment method','Billing',21,'High',stage(ba.id,'In progress','Reviewing provider requirements.'),todo(employee),todo(qa),stage(manager.id,'Pending'))
 ]});
 act(manager,'tracker.publish',{projectId:mobile.id,name:'Launch checklist',description:'Everything needed for the first release',fields:priority,rows:[
  row('Welcome screens','Onboarding',10,'High',done(ba,'Copy approved.'),stage(employee.id,'In progress','Two of three screens built.'),todo(qa),stage(manager.id,'Pending')),
  row('Push notifications','Notifications',25,'Medium',stage(ba.id,'In progress','Listing notification types.'),todo(employee),todo(qa),stage(manager.id,'Pending')),
  row('App store listing','Release',40,'Low',todo(ba),todo(employee),todo(qa),stage(manager.id,'Pending'))
 ]});

 const item=title=>db.items.find(entry=>entry.title===title);
 const log=(user,title,stageName,days,note,start,end,completionPercent)=>act(user,'item.log',{itemId:item(title).id,stage:stageName,workDate:dayOffset(days),note,completionPercent,sessions:[{start,end}]});
 log(employee,'Profile settings','dev',-3,'Built the form layout.','09:30','12:30',30);
 log(employee,'Profile settings','dev',-2,'Connected validation and error states.','10:00','13:00',55);
 log(employee,'Support inbox','dev',-2,'Set up the conversation list.','14:00','17:00',25);
 log(employee,'Support inbox','dev',-1,'Added replies and unread counts.','09:30','13:00',50);
 log(employee,'Welcome screens','dev',-1,'Finished the second welcome screen.','14:00','16:30',65);
 log(ba,'Attach files to a ticket','ba',-1,'Reviewed file types with the support team.','10:00','12:00',60);
 log(qa,'Password reset','qa',-2,'Tested the main reset flow.','11:00','14:00',40);
 log(qa,'Password reset','qa',-1,'Found an issue with expired links.','10:00','12:30',60);

 act(qa,'blocker.create',{kind:'feature',targetId:item('Password reset').id,blockedUserId:qa.id,blockerUserIds:[employee.id],category:'Waiting on a deliverable/handoff',severity:'high',description:'Please share a build with the expired-link fix.'});
 const task=act(employee,'dsr.task.save',{title:'Release notes for the portal',projectId:portal.id,projectLabel:'Internal Tools',taskType:'Development',workCategory:'Planned',priority:'High',status:'In progress',startDate:dayOffset(-1),estimatedHours:3,tags:[ba.id]});
 act(employee,'dsr.entry.save',{taskId:task.id,workDate:dayOffset(-1),note:'Drafted the first version.',sessions:[{start:'17:00',end:'18:00'}]});
 act(ba,'leave.request',{type:'Annual',start:dayOffset(9),end:dayOffset(10),reason:'Personal plans; handover prepared.',reviewerId:manager.id});
 act(employee,'request.create',{title:'Test devices for the mobile app',description:'We need one iOS and one Android device for release testing.',type:'Resource',reviewerId:manager.id});
 act(qa,'feedback.create',{recipientId:manager.id,category:'Process improvement',body:'Let’s attach acceptance criteria before each QA handoff.'});
 act(manager,'message.create',{projectId:portal.id,body:'Password reset is our priority this week. Please post blockers early.'});
 act(employee,'message.create',{projectId:portal.id,body:'The expired-link fix is in review now.'});
 return db;
}
