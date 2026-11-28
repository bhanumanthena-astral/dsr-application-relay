import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {PostgresStore} from '../postgres-store.mjs';

const source=process.argv[2];
if(!source||!process.env.RELAY_DATABASE_URL)throw new Error('Usage: RELAY_DATABASE_URL=... node scripts/import-workspace-postgres.mjs <workspace.json>');
const document=JSON.parse(await readFile(resolve(source),'utf8'));
if(document.version!==2||!Array.isArray(document.users)||!Number.isInteger(document.revision))throw new Error('Invalid Relay workspace backup.');
const store=new PostgresStore(process.env.RELAY_DATABASE_URL);
try{
 await store.load();
 await store.transact(db=>{
  if(db.revision!==0||db.users.length||db.companies.length)throw new Error('Target database is not empty. Import cancelled.');
  Object.assign(db,document);
 });
 console.log(`Imported Relay workspace with ${document.users.length} accounts. Keep the source file as a secure backup until verified.`);
}finally{await store.close();}
