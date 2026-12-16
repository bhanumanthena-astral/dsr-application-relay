import {getAIConfig} from './ai-config.mjs';
import {refreshIntelligence} from './intelligence.mjs';
import {refreshBlockers} from './blockers.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {FileStore} from './store.mjs';
import {PostgresStore} from './postgres-store.mjs';
import {createSuperTokensAuth} from './supertokens-auth.mjs';
import {AppError,need,id,now,passwordHash,verifyPassword,publicUser,scopedWorkspace,applyAction,canCreateTracker,text} from './domain.mjs';
import {parseImport} from './importer.mjs';
import {generateTracker,generateTask} from './ai.mjs';
import {validateWorkspace} from './storage.js';

function importLegacy(db,legacy,companyId,managerId){
 try{validateWorkspace(legacy);}catch{throw new AppError('This is not a valid Relay v1 backup. No data was imported.');}
 need(legacy?.version===1&&Array.isArray(legacy.projects)&&Array.isArray(legacy.items),'Choose a Relay v1 workspace backup.',400);need(!db.projects.some(p=>p.companyId===companyId),'Import into an empty company to avoid duplicates.',409);
 const remapped=new Map();for(const p of legacy.projects){const pid=id(),tid=id();db.projects.push({id:pid,companyId,name:text(p.name,120),description:text(p.description),managerId,members:[managerId],color:'orange',createdAt:now(),due:''});db.trackers.push({id:tid,projectId:pid,companyId,name:'Delivery tracker',description:'Imported from your original tracker',fields:p.fields||[],createdBy:managerId,createdAt:now()});for(const row of legacy.items.filter(i=>i.projectId===p.id)){const item=structuredClone(row);Object.assign(item,{id:id(),projectId:pid,trackerId:tid,companyId,createdBy:managerId,updatedAt:now(),revision:1});item.custom||={};remapped.set(row.id,{itemId:item.id,projectId:pid});db.items.push(item);}}for(const entry of legacy.history){const target=remapped.get(entry.itemId);if(target)db.history.push({...entry,id:id(),...target});}
}
export async function createApp({dataPath=resolve('data/workspace.json'),fetcher=fetch,edge}={}){
 const publicOrigin=process.env.RELAY_PUBLIC_ORIGIN?new URL(process.env.RELAY_PUBLIC_ORIGIN):null;
 if(process.env.NODE_ENV==='production'&&(!process.env.RELAY_DATABASE_URL||!process.env.SUPERTOKENS_CONNECTION_URI||publicOrigin?.protocol!=='https:'))throw new Error('Production requires PostgreSQL, SuperTokens and an HTTPS RELAY_PUBLIC_ORIGIN.');
 const store=edge?.store||(process.env.RELAY_DATABASE_URL?new PostgresStore(process.env.RELAY_DATABASE_URL):new FileStore(dataPath));if(!edge)await store.load();const auth=edge?.auth||createSuperTokensAuth(),sessions=new Map(),attempts=edge?.attempts||new Map(),aiLimits=edge?.aiLimits||new Map();
 const sweep=async()=>{const probe=structuredClone(store.db);if(refreshIntelligence(probe)||refreshBlockers(probe))await store.transact(db=>{refreshIntelligence(db);refreshBlockers(db);});};
 let workflowTimer;
 if(!edge){await sweep();workflowTimer=setInterval(()=>sweep().catch(e=>console.error('Workflow sweep failed:',e.message)),60000);workflowTimer.unref();}
 const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 const cookie=(token,age=28800)=>`relay_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${process.env.RELAY_SECURE_COOKIES==='1'?'; Secure':''}`;
 const sessionKey=token=>createHash('sha256').update(token).digest('hex');
 const authenticate=async(req,res)=>{if(auth){const session=await auth.Session.getSession(auth.wrapRequest(req),auth.wrapResponse(res),{sessionRequired:false,checkDatabase:true});return session?store.db.users.find(u=>u.supertokensId===session.getUserId()&&u.active)||null:null;}const token=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('relay_session='))?.slice(14);const session=token&&sessions.get(sessionKey(token));if(!session||session.expires<Date.now())return null;return store.db.users.find(u=>u.id===session.userId&&u.active)||null;};
 const startSession=async(req,res,user,recipeUserId)=>{if(auth){await auth.Session.createNewSession(auth.wrapRequest(req),auth.wrapResponse(res),'public',recipeUserId);return;}const token=randomBytes(32).toString('hex');sessions.set(sessionKey(token),{userId:user.id,expires:Date.now()+28800000});res.setHeader('Set-Cookie',cookie(token));};
 async function body(req){let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024)throw new AppError('Request too large.',413);chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{throw new AppError('Invalid JSON request.');}}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try{
   const url=new URL(req.url,'http://localhost'),path=url.pathname;
   if(auth&&path.startsWith('/auth/'))return auth.app(req,res);
   if(path.startsWith('/api/')){
    const host=req.headers.host||'';need((publicOrigin&&host===publicOrigin.host)||/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host),'Invalid host.',403);
    if(!['GET','HEAD'].includes(req.method)){need(req.headers['x-relay-request']==='1','Missing request protection header.',403);if(req.headers.origin)need(req.headers.origin===`http://${host}`||req.headers.origin===`https://${host}`,'Cross-origin request rejected.',403);}
    if(path==='/api/status'&&req.method==='GET'){
     const needsSetup=store.needsSetup?await store.needsSetup():!store.db.users.length;
     return json(res,200,{apiRevision:2,needsSetup,aiConfigured:!!getAIConfig().key,authProvider:auth?'supertokens':'local',authFeatures:auth?.features||{}});
    }
    if(edge&&auth&&path==='/api/workspace'&&req.method==='GET'){
     const session=await auth.Session.getSession(auth.wrapRequest(req),auth.wrapResponse(res),{sessionRequired:false,checkDatabase:true});
     need(session,'Sign in to continue.',401);
     const snapshot=await store.readWorkspace(session.getUserId(),url.searchParams.get('since'));
     need(snapshot,'Sign in to continue.',401);
     if(!snapshot.document)return json(res,200,{unchanged:true});
     return json(res,200,{...scopedWorkspace(snapshot.document,snapshot.actor,url.searchParams.get('companyId')),aiConfigured:!!getAIConfig().key});
    }
    await store.refresh?.();
    if(path==='/api/setup'&&req.method==='POST'){
     const b=await body(req);need(!store.db.users.length,'Setup is already complete.',409);const email=text(b.email,200).toLowerCase(),name=text(b.name,100);need(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a name and valid email.',400);const hash=passwordHash(b.password);let identity;if(auth){identity=await auth.EmailPassword.signUp('public',email,b.password);need(identity.status==='OK','This email already exists in SuperTokens. Contact the administrator.',409);}let account;await store.transact(db=>{need(!db.users.length,'Setup is already complete.',409);account={id:id(),name,email,...(auth?{}:{passwordHash:hash}),role:'super_admin',companyId:null,reportsTo:'',department:'Platform',active:true,createdAt:now(),...(identity?{supertokensId:identity.user.id}:{})};db.users.push(account);});await startSession(req,res,account,identity?.recipeUserId);return json(res,201,{user:publicUser(account)});
    }
    if(path==='/api/login'&&req.method==='POST'){
     const b=await body(req),email=text(b.email,200).toLowerCase(),key=req.socket.remoteAddress+'|'+email,entry=attempts.get(key);need(!entry||entry.until<Date.now()||entry.count<8,'Too many attempts. Try again in 15 minutes.',429);const u=store.db.users.find(u=>u.email===email&&u.active);let identity;if(auth&&u?.supertokensId){identity=await auth.EmailPassword.signIn('public',email,b.password);need(identity.status==='OK'&&identity.user.id===u.supertokensId,'Email or password is incorrect.',401);}else if(verifyPassword(b.password,u?.passwordHash||'invalid:00')){if(auth){identity=await auth.EmailPassword.signUp('public',email,b.password);need(identity.status==='OK','This email is already associated with a SuperTokens identity. Contact the administrator.',409);await store.transact(db=>{const current=db.users.find(x=>x.id===u.id);current.supertokensId=identity.user.id;delete current.passwordHash;});}}else{attempts.set(key,{count:entry&&entry.until>Date.now()?entry.count+1:1,until:Date.now()+900000});throw new AppError('Email or password is incorrect.',401);}attempts.delete(key);await startSession(req,res,u,identity?.recipeUserId);return json(res,200,{user:publicUser(u)});
    }
    if(auth&&path==='/api/auth-state'&&req.method==='POST'){
     const session=await auth.Session.getSession(auth.wrapRequest(req),auth.wrapResponse(res),{sessionRequired:false,checkDatabase:true});need(session,'Sign in to continue.',401);
     const member=store.db.users.find(x=>x.supertokensId===session.getUserId()&&x.active);
     if(member)return json(res,200,{status:'approved'});
     const identity=await auth.SuperTokens.getUser(session.getUserId());
     const email=identity?.loginMethods.find(x=>x.verified&&x.email)?.email?.toLowerCase();
     need(email,'A verified email is required before requesting Relay access.',403);
     await store.transact(db=>{db.pendingAuth||=[];if(!db.pendingAuth.some(x=>x.supertokensId===session.getUserId()))db.pendingAuth.push({supertokensId:session.getUserId(),email,status:'pending',createdAt:now()});});
     return json(res,200,{status:'pending',email});
    }
    const u=await authenticate(req,res);need(u,'Sign in to continue.',401);
    if(path==='/api/logout'&&req.method==='POST'){if(auth){const session=await auth.Session.getSession(auth.wrapRequest(req),auth.wrapResponse(res));await session.revokeSession();}else{const token=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('relay_session='))?.slice(14);if(token)sessions.delete(sessionKey(token));res.setHeader('Set-Cookie',cookie('',0));}return json(res,200,{ok:true});}
    if(path==='/api/workspace'&&req.method==='GET'&&url.searchParams.get('since')===String(store.db.revision))return json(res,200,{unchanged:true});
    if(path==='/api/workspace'&&req.method==='GET')return json(res,200,{...scopedWorkspace(store.db,u,url.searchParams.get('companyId')),aiConfigured:!!getAIConfig().key});
    if(path==='/api/action'&&req.method==='POST'){const b=await body(req),result=await store.transact(db=>{
      const actor=db.users.find(person=>person.id===u.id&&person.active);
      need(actor,'Sign in to continue.',401);
      need(typeof b.action==='string'&&b.payload&&typeof b.payload==='object'&&!Array.isArray(b.payload),'Invalid action request.',400);
      if(!b.requestId)return applyAction(db,actor,b.action,b.payload);
      need(typeof b.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(b.requestId),'Invalid save identifier.',400);
      const now=Date.now(),fingerprint=createHash('sha256').update(JSON.stringify([b.action,b.payload])).digest('hex');
      db.recentWrites=(db.recentWrites||[]).filter(entry=>entry.until>now);
      const recent=db.recentWrites.find(entry=>entry.actor===actor.id&&(entry.id===b.requestId||entry.fingerprint===fingerprint&&entry.at+5000>now));
      need(!recent,'This change was already saved.',409);
      const saved=applyAction(db,actor,b.action,b.payload);
      db.recentWrites.push({actor:actor.id,id:b.requestId,fingerprint,at:now,until:now+60000});
      return saved;
     });const workspace=b.action==="blocker.create"&&b.includeWorkspace===true?{...scopedWorkspace(store.db,u,result.companyId),aiConfigured:!!getAIConfig().key}:undefined;return json(res,200,{result,revision:store.db.revision,workspace});}
    if(auth&&path==='/api/auth/approve'&&req.method==='POST'){
     need(u.role==='super_admin');const b=await body(req);
     const result=await store.transact(db=>{const pending=(db.pendingAuth||[]).find(x=>x.supertokensId===b.supertokensId&&x.status==='pending');need(pending,'Pending request not found.',404);need(!db.users.some(x=>x.email===pending.email),'An existing account uses this email. Link it through the account migration flow.',409);const account=applyAction(db,u,'user.create',{name:b.name,email:pending.email,role:b.role,companyId:b.companyId,reportsTo:b.reportsTo,department:b.department,password:randomBytes(32).toString('hex')});db.users.find(x=>x.id===account.id).supertokensId=pending.supertokensId;pending.status='approved';pending.approvedBy=u.id;pending.approvedAt=now();return account;});return json(res,200,{result});
    }
    if(path==='/api/ai/draft'&&req.method==='POST'){const b=await body(req),p=store.db.projects.find(x=>x.id===b.projectId);need(p&&canCreateTracker(u,p));const recent=(aiLimits.get(u.id)||[]).filter(t=>t>Date.now()-3600000);need(recent.length<15,'AI draft limit reached. Try again in an hour.',429);recent.push(Date.now());aiLimits.set(u.id,recent);return json(res,200,await generateTracker(b.prompt,{fetcher}));}
    if(path==='/api/ai/task'&&req.method==='POST'){const b=await body(req),t=store.db.trackers.find(x=>x.id===b.trackerId),p=store.db.projects.find(x=>x.id===t?.projectId);need(p&&canCreateTracker(u,p),'Choose a tracker where you can create tasks.');const recent=(aiLimits.get(u.id)||[]).filter(time=>time>Date.now()-3600000);need(recent.length<15,'AI draft limit reached. Try again in an hour.',429);recent.push(Date.now());aiLimits.set(u.id,recent);return json(res,200,await generateTask(b.prompt,{fetcher}));}
    if(path==='/api/import'&&req.method==='POST'){const b=await body(req),p=store.db.projects.find(x=>x.id===b.projectId);need(p&&canCreateTracker(u,p));return json(res,200,await parseImport(text(b.name,200),Buffer.from(b.data||'','base64'),Number(b.sheet)||0));}
    if(path==='/api/migrate'&&req.method==='POST'){need(u.role==='super_admin');const b=await body(req);need(store.db.companies.some(c=>c.id===b.companyId),'Choose a company.',400);need(store.db.users.some(x=>x.id===b.managerId&&x.companyId===b.companyId&&['manager','scrum_master'].includes(x.role)),'Choose a manager.',400);await store.transact(db=>importLegacy(db,b.workspace,b.companyId,b.managerId));return json(res,200,{ok:true});}
    if(path==='/api/export'&&req.method==='GET'){need(['super_admin','admin'].includes(u.role));return json(res,200,scopedWorkspace(store.db,u,url.searchParams.get('companyId')));}
    throw new AppError('API endpoint not found.',404);
   }
   const routes={'/':'dist/index.html','/index.html':'dist/index.html','/assets/leave-getaway.png':'assets/leave-getaway.png','/assets/timesheet-therapy.png':'assets/timesheet-therapy.png'};
   const file=/^\/assets\/[A-Za-z0-9_.-]+$/.test(path)&&!routes[path]?'dist'+path:routes[path];
   if(!file){res.writeHead(404);return res.end('Not found');}
   const data=await readFile(new URL(file,import.meta.url));
   const type=file.endsWith('.png')?'image/png':file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'text/html';
   res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':file.startsWith('dist/assets/')?'public, max-age=31536000, immutable':'no-store'});
   res.end(data);
  }catch(e){const sessionError=auth&&e instanceof auth.Session.Error;if(!res.headersSent)json(res,sessionError?401:e.status||500,{error:sessionError?'Sign in to continue.':e instanceof AppError?e.message:'The server could not complete this request. Your last saved data is safe.'});else res.end();if(!(e instanceof AppError)&&!sessionError)console.error(e.name+': '+e.message);}
 });server.on('close',()=>{clearInterval(workflowTimer);store.close?.().catch(error=>console.error('Database close failed:',error.message));});return {server,store};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const {server}=await createApp();const port=Number(process.env.PORT)||4173;server.listen(port,'127.0.0.1',()=>console.log(`Relay workspace: http://127.0.0.1:${port}`));}

