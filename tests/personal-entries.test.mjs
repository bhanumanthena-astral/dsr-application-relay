import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDatabase,applyAction,scopedWorkspace} from '../domain.mjs';

test('personal to-dos and notes stay private to their owner',()=>{
 const db=emptyDatabase(),alice={id:'a',name:'Alice',role:'employee',companyId:'c'},bob={id:'b',name:'Bob',role:'admin',companyId:'c'};
 db.companies.push({id:'c'});db.users.push(alice,bob);
 const todo=applyAction(db,alice,'personal.save',{type:'todo',title:'Call the vendor',body:'Before Friday'});
 const note=applyAction(db,alice,'personal.save',{type:'note',title:'Ideas',body:'First draft'});
 assert.equal(scopedWorkspace(db,alice).personalEntries.length,2);
 assert.deepEqual(scopedWorkspace(db,bob).personalEntries,[]);
 assert.throws(()=>applyAction(db,bob,'personal.save',{id:todo.id,title:'Changed'}),/not found/i);
 assert.throws(()=>applyAction(db,bob,'personal.delete',{id:note.id}),/not found/i);
 applyAction(db,alice,'personal.save',{...todo,done:true});
 assert.equal(scopedWorkspace(db,alice).personalEntries.find(e=>e.id===todo.id).done,true);
 applyAction(db,alice,'personal.delete',{id:note.id});
 assert.equal(scopedWorkspace(db,alice).personalEntries.length,1);
});
