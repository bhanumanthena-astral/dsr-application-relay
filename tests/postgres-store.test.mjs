import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PostgresStore} from '../postgres-store.mjs';
import {emptyDatabase} from '../domain.mjs';

test('Postgres writes serialize in a transaction and roll back failed actions',async()=>{
 let document=emptyDatabase(),pending=null,locked=false;
 const calls=[];
 const client={
  async query(sql,values){calls.push(sql);if(sql==='BEGIN'){locked=true;pending=structuredClone(document);}else if(sql.startsWith('SELECT'))return {rows:[{document:pending}]};else if(sql.startsWith('UPDATE'))pending=JSON.parse(values[0]);else if(sql==='COMMIT'){document=pending;locked=false;}else if(sql==='ROLLBACK'){pending=null;locked=false;}return {rows:[]};},
  release(){assert.equal(locked,false);}
 };
 const pool={async query(sql,values){if(sql.startsWith('SELECT'))return {rows:[{document}]};return {rows:[]};},async connect(){return client;},async end(){}};
 const store=new PostgresStore('postgresql://example.invalid/db',{pool});await store.load();
 await store.transact(db=>{db.companies.push({id:'one'});});
 assert.equal(document.revision,1);
 assert.equal(document.companies[0].id,'one');
 await assert.rejects(store.transact(db=>{db.companies.push({id:'two'});throw new Error('reject');}),/reject/);
 assert.equal(document.companies.length,1);
 assert.equal(store.db.revision,1);
 document={...document,revision:2,users:[{id:'new'}]};
 await store.refresh();
 assert.equal(store.db.users[0].id,'new');
 assert.ok(calls.includes('COMMIT')&&calls.includes('ROLLBACK'));
});
