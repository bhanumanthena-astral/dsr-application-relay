import {PostgresStore} from '../postgres-store.mjs';

if(!process.env.RELAY_DATABASE_URL)throw new Error('RELAY_DATABASE_URL is missing from .env');
const store=new PostgresStore(process.env.RELAY_DATABASE_URL);
try{
 const db=await store.load();
 const {rows}=await store.pool.query("SELECT has_schema_privilege('anon','relay_private','USAGE') AS anon_schema, has_table_privilege('anon','relay_private.workspace','SELECT') AS anon_read");
 if(rows[0].anon_schema||rows[0].anon_read)throw new Error('Private workspace is accessible to the anon database role.');
 console.log(`Supabase connection OK. Relay workspace: ${db.users.length} users, ${db.companies.length} companies, ${db.projects.length} projects, revision ${db.revision}.`);
}finally{await store.close();}
