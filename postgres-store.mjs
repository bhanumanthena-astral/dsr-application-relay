import pg from 'pg';
import {readFileSync} from 'node:fs';
import {emptyDatabase} from './domain.mjs';
import {migrateBlockers} from './blockers.mjs';

// Relay's existing domain actions operate on one workspace document. Lock that
// document for each write so separate server processes cannot lose updates.
export class PostgresStore{
 constructor(connectionString,{pool}={}){
  if(!/^postgres(?:ql)?:\/\//.test(connectionString||''))throw new Error('RELAY_DATABASE_URL must be a PostgreSQL connection string.');
  const url=new URL(connectionString);
  for(const key of ['sslmode','sslrootcert','sslcert','sslkey'])url.searchParams.delete(key);
  const ca=process.env.RELAY_DATABASE_CA_PEM||(process.env.RELAY_DATABASE_CA_FILE?readFileSync(process.env.RELAY_DATABASE_CA_FILE,'utf8'):undefined);
  this.pool=pool||new pg.Pool({connectionString:url.toString(),max:5,ssl:{rejectUnauthorized:true,...(ca?{ca}:{})}});
  this.db=null;
 }
 async load(){
  await this.pool.query('CREATE SCHEMA IF NOT EXISTS relay_private');
  await this.pool.query('REVOKE ALL ON SCHEMA relay_private FROM PUBLIC, anon, authenticated');
  await this.pool.query('CREATE TABLE IF NOT EXISTS relay_private.workspace (id integer PRIMARY KEY CHECK (id = 1), document jsonb NOT NULL)');
  await this.pool.query('REVOKE ALL ON TABLE relay_private.workspace FROM PUBLIC, anon, authenticated');
  await this.pool.query('INSERT INTO relay_private.workspace (id, document) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING',[JSON.stringify(emptyDatabase())]);
  const {rows}=await this.pool.query('SELECT document FROM relay_private.workspace WHERE id = 1');
  this.db=rows[0].document;
  if(this.db.version!==2)throw new Error('Unsupported data version');
  if(migrateBlockers(this.db))await this.transact(next=>migrateBlockers(next));
  return this.db;
 }
 async needsSetup(){
  const {rows}=await this.pool.query("SELECT jsonb_array_length(document->'users') = 0 AS empty FROM relay_private.workspace WHERE id = 1");
  return rows[0].empty;
 }
 async readWorkspace(identity,since){
  // Resolve active membership and revision from the same database snapshot.
  const {rows}=await this.pool.query(`
   SELECT actor, CASE WHEN document->>'revision' = $2 THEN NULL ELSE
    (document - 'employeeCardPhotos') || jsonb_build_object('employeeCardPhotos',
      jsonb_build_object(actor->>'id', document->'employeeCardPhotos'->(actor->>'id')))
    END AS document
   FROM relay_private.workspace
   CROSS JOIN LATERAL jsonb_array_elements(document->'users') AS members(actor)
   WHERE id = 1 AND actor->>'supertokensId' = $1 AND actor->'active' = 'true'::jsonb
   LIMIT 1`,[identity,since]);
  return rows[0];
 }
 async refresh(){
  const {rows}=await this.pool.query('SELECT document FROM relay_private.workspace WHERE id = 1');
  if(!this.db||rows[0].document.revision>=this.db.revision)this.db=rows[0].document;
  migrateBlockers(this.db);
  return this.db;
 }
 async transact(fn){
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   const {rows}=await client.query('SELECT document FROM relay_private.workspace WHERE id = 1 FOR UPDATE');
   const next=structuredClone(rows[0].document);
   const result=await fn(next);
   next.revision++;
   await client.query('UPDATE relay_private.workspace SET document = $1::jsonb WHERE id = 1',[JSON.stringify(next)]);
   await client.query('COMMIT');
   this.db=next;
   return result;
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
 }
 async close(){await this.pool.end();}
}
