import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {migrateBlockers} from '../blockers.mjs';

test('pre-1A workspace migration preserves history and is idempotent',async()=>{
 const db=JSON.parse(await readFile(new URL('../data/workspace.pre-supabase-2026-11-27.json',import.meta.url),'utf8'));
 assert.equal(db.version,2);
 assert.equal('blockers' in db,false);
 db.dsrTasks.push({id:'historical-task',companyId:db.companies[0].id,employeeId:db.users.find(u=>u.companyId===db.companies[0].id)?.id,title:'Historical DSR',status:'Completed',actualEnd:'2026-10-23'});
 db.dsrEntries.push({id:'historical-entry',taskId:'historical-task',companyId:db.companies[0].id,employeeId:db.dsrTasks[0].employeeId,workDate:'2026-10-23',minutes:120,sessions:[{start:'09:00',end:'11:00'}],note:'Completed work'});
 const before=structuredClone(db);
 assert.equal(migrateBlockers(db),true);
 for(const key of Object.keys(before))assert.deepEqual(db[key],before[key],`historical ${key} changed`);
 assert.deepEqual(db.blockers,[]);
 assert.deepEqual(db.blockerEvents,[]);
 assert.deepEqual(db.blockerSettings,{});
 const once=structuredClone(db);
 assert.equal(migrateBlockers(db),false);
 assert.deepEqual(db,once);
});
