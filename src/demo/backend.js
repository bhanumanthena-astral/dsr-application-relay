// In-browser replacement for enterprise-server.mjs, used only by the demo build.
// It runs the same domain actions and permission rules as the server. Because it
// runs on the visitor's machine, it is for demonstration, not for protecting data.
import {AppError,applyAction,canCreateTracker,need,publicUser,scopedWorkspace,text,verifyPassword} from '../../domain.mjs';
import {refreshIntelligence} from '../../intelligence.mjs';
import {refreshBlockers} from '../../blockers.mjs';

const AI_OFF='AI drafting is turned off in this demo. Create it manually or import a spreadsheet instead.';

export function createDemoBackend({store,session}){
 const workspaceFor=(db,user,companyId)=>({...scopedWorkspace(db,user,companyId),aiConfigured:false,demo:true});
 async function current(){
  // The server does this sweep every minute; here it runs whenever data is read.
  const db=await store.read(),probe=structuredClone(db),intelligence=refreshIntelligence(probe),blockers=refreshBlockers(probe);
  if(!intelligence&&!blockers)return db;
  await store.transact(next=>{refreshIntelligence(next);refreshBlockers(next);});
  return store.read();
 }
 const routes={
  'GET /api/status':async()=>({apiRevision:2,needsSetup:false,aiConfigured:false,authProvider:'local',authFeatures:{}}),
  'POST /api/login':async({body})=>{
   const email=text(body.email,200).toLowerCase(),user=(await store.read()).users.find(person=>person.email===email&&person.active);
   need(user&&verifyPassword(body.password,user.passwordHash),'Email or password is incorrect.',401);
   session.set(user.id);return {user:publicUser(user)};
  },
  'POST /api/demo/reset':async()=>{session.clear();await store.reset();return {ok:true};}
 };
 const signedIn={
  'POST /api/logout':async()=>{session.clear();return {ok:true};},
  'GET /api/workspace':async({db,user,query})=>query.get('since')===String(db.revision)?{unchanged:true}:workspaceFor(db,user,query.get('companyId')),
  'GET /api/export':async({db,user,query})=>{need(['super_admin','admin'].includes(user.role));return scopedWorkspace(db,user,query.get('companyId'));},
  'POST /api/action':async({user,body})=>{
   need(typeof body.action==='string'&&body.payload&&typeof body.payload==='object'&&!Array.isArray(body.payload),'Invalid action request.',400);
   const result=await store.transact(db=>{
    const actor=db.users.find(person=>person.id===user.id&&person.active);need(actor,'Sign in to continue.',401);
    if(body.requestId){
     const at=Date.now();db.recentWrites=(db.recentWrites||[]).filter(entry=>entry.until>at);
     need(!db.recentWrites.some(entry=>entry.actor===actor.id&&entry.id===body.requestId),'This change was already saved.',409);
     db.recentWrites.push({actor:actor.id,id:body.requestId,until:at+60000});
    }
    return applyAction(db,actor,body.action,body.payload);
   });
   const db=await store.read();
   return {result,revision:db.revision,workspace:body.action==='blocker.create'&&body.includeWorkspace===true?workspaceFor(db,user,result.companyId):undefined};
  },
  'POST /api/import':async({db,user,body})=>{
   const project=db.projects.find(entry=>entry.id===body.projectId);need(project&&canCreateTracker(user,project));
   const {parseImport}=await import('../../importer.mjs');
   return parseImport(text(body.name,200),Buffer.from(body.data||'','base64'),Number(body.sheet)||0);
  },
  'POST /api/migrate':async()=>{throw new AppError('Importing an original workspace is not available in this demo.',400);},
  'POST /api/ai/draft':async()=>{throw new AppError(AI_OFF,503);},
  'POST /api/ai/task':async()=>{throw new AppError(AI_OFF,503);}
 };
 return async function handle(path,{method='GET',body}={}){
  try{
   const url=new URL(path,'http://localhost'),key=method+' '+url.pathname,input={query:url.searchParams,body:body?JSON.parse(body):{}};
   if(routes[key])return {status:200,data:await routes[key](input)};
   const db=await current(),user=db.users.find(person=>person.id===session.get()&&person.active);
   need(user,'Sign in to continue.',401);
   need(signedIn[key],'API endpoint not found.',404);
   return {status:200,data:await signedIn[key]({...input,db,user})};
  }catch(error){
   if(error instanceof AppError)return {status:error.status,data:{error:error.message}};
   console.error(error);
   return {status:500,data:{error:error?.name==='QuotaExceededError'?'This browser has run out of storage for the demo.':'The demo could not complete this request. Your last saved data is safe.'}};
  }
 };
}
