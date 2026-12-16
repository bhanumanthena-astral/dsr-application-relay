import test from 'node:test';
import assert from 'node:assert/strict';
import {createDemoBackend} from '../src/demo/backend.js';
import {createDemoDatabase} from '../src/demo/seed.js';
import {DEMO_ACCOUNTS,DEMO_NAME,DEMO_PASSWORD,hasFormerNames,renameFormerPeople} from '../src/demo/accounts.js';

function fixture(){
 let db=createDemoDatabase(),userId=null;
 const store={read:async()=>structuredClone(db),transact:async change=>{const next=structuredClone(db),result=change(next);next.revision++;db=next;return result;},reset:async()=>{db=createDemoDatabase();}};
 const handle=createDemoBackend({store,session:{get:()=>userId,set:value=>{userId=value;},clear:()=>{userId=null;}}});
 const post=(path,body)=>handle(path,{method:'POST',body:JSON.stringify(body)});
 return {handle,post,login:key=>post('/api/login',{email:DEMO_ACCOUNTS.find(a=>a.key===key).email,password:DEMO_PASSWORD})};
}
test('demo requires sign-in and rejects wrong passwords',async()=>{
 const f=fixture();
 assert.equal((await f.handle('/api/workspace')).status,401);
 assert.equal((await f.post('/api/login',{email:'owner@relay.demo',password:'wrong'})).status,401);
 assert.equal((await f.handle('/api/workspace')).status,401);
});
test('every demo account signs in and never receives password hashes',async()=>{
 for(const account of DEMO_ACCOUNTS){
  const f=fixture();assert.equal((await f.login(account.key)).status,200);
  const {status,data}=await f.handle('/api/workspace');
  assert.equal(status,200);assert.equal(data.user.role,account.role);assert.equal(data.projects.length,2);assert.doesNotMatch(JSON.stringify(data),/passwordHash/);
 }
});
test('demo saves changes, enforces roles, blocks duplicate saves, and resets',async()=>{
 const f=fixture();await f.login('employee');
 const project={action:'project.create',payload:{name:'New project'}};
 assert.equal((await f.post('/api/action',project)).status,403);
 await f.post('/api/logout',{});assert.equal((await f.handle('/api/workspace')).status,401);
 await f.login('manager');
 const requestId=crypto.randomUUID();
 assert.equal((await f.post('/api/action',{...project,requestId})).status,200);
 assert.equal((await f.post('/api/action',{...project,requestId})).status,409);
 const {data}=await f.handle('/api/workspace');assert.equal(data.projects.length,3);
 assert.deepEqual((await f.handle('/api/workspace?since='+data.revision)).data,{unchanged:true});
 await f.post('/api/demo/reset',{});await f.login('manager');
 assert.equal((await f.handle('/api/workspace')).data.projects.length,2);
});
test('demo imports CSV and explains unavailable AI',async()=>{
 const f=fixture();await f.login('manager');const {data}=await f.handle('/api/workspace'),projectId=data.projects[0].id;
 const parsed=await f.post('/api/import',{projectId,name:'a.csv',data:Buffer.from('Feature,Module\nLogin,Accounts').toString('base64')});
 assert.deepEqual(parsed.data.headers,['Feature','Module']);
 const ai=await f.post('/api/ai/draft',{projectId,prompt:'x'});assert.equal(ai.status,503);assert.match(ai.data.error,/demo/);
});
test('everyone uses the demo name, including in previously saved demos',()=>{
 const db=createDemoDatabase();assert.ok(db.users.every(user=>user.name===DEMO_NAME));assert.equal(hasFormerNames(db),false);
 db.users[0].name='Alex Morgan';db.history[0].actor='Jordan Lee';assert.equal(hasFormerNames(db),true);
 const renamed=renameFormerPeople(db);assert.equal(renamed.users[0].name,DEMO_NAME);assert.equal(renamed.history[0].actor,DEMO_NAME);assert.equal(hasFormerNames(renamed),false);
});
