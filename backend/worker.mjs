import {handleAsNodeRequest} from 'cloudflare:node';
import {createApp} from '../enterprise-server.mjs';
import {PostgresStore} from '../postgres-store.mjs';
import {createSuperTokensAuth} from '../supertokens-auth.mjs';
import {refreshIntelligence} from '../intelligence.mjs';
import {refreshBlockers} from '../blockers.mjs';
import pg from 'pg';

let auth;
const attempts=new Map(),aiLimits=new Map();
function openStore(env){
 const connectionString=env.HYPERDRIVE.connectionString;
 return new PostgresStore(connectionString,{pool:new pg.Pool({connectionString,max:1})});
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.origin!==env.RELAY_PUBLIC_ORIGIN||!/^\/(auth|api)\//.test(url.pathname))return new Response('Not found',{status:404});
  if(url.pathname==='/api/setup')return new Response('Setup disabled',{status:403});
  if(!env.RELAY_DATABASE_URL||!env.SUPERTOKENS_CONNECTION_URI||!env.SUPERTOKENS_API_KEY)return Response.json({error:'Backend configuration incomplete'},{status:503});
  auth??=createSuperTokensAuth();
  const store=openStore(env);
  // The existing server refreshes its authenticated workspace at the API boundary.
  const {server}=await createApp({edge:{store,auth,attempts,aiLimits}});
  server.listen(0);
  try{
   const result=await handleAsNodeRequest(server.address().port,request);
   return new Response(await result.arrayBuffer(),result);
  }finally{server.close();}
 },
 async scheduled(_event,env){
  const store=openStore(env);
  try{
   await store.refresh();
   const probe=structuredClone(store.db);
   if(refreshIntelligence(probe)||refreshBlockers(probe))await store.transact(db=>{refreshIntelligence(db);refreshBlockers(db);});
  }finally{await store.close();}
 }
};
