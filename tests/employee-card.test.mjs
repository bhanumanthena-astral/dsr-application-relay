import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDatabase,applyAction,scopedWorkspace} from '../domain.mjs';

test('employee card photo is private, validated and removable',()=>{
 const db=emptyDatabase(),alice={id:'a',name:'Alice',role:'employee',companyId:'c'},manager={id:'m',name:'Manager',role:'admin',companyId:'c'};
 db.companies.push({id:'c'});db.users.push(alice,manager);
 const photo='data:image/jpeg;base64,/9j/AA==';
 applyAction(db,alice,'employee-card.photo',{photo});
 assert.equal(scopedWorkspace(db,alice).employeeCardPhoto,photo);
 assert.equal(scopedWorkspace(db,manager).employeeCardPhoto,'');
 assert.throws(()=>applyAction(db,alice,'employee-card.photo',{photo:'data:image/svg+xml;base64,PHN2Zz4='}),/JPEG, PNG or WebP/);
 applyAction(db,alice,'employee-card.photo',{photo:''});
 assert.equal(scopedWorkspace(db,alice).employeeCardPhoto,'');
});

test('hanging ID card preference belongs to the signed-in employee',()=>{
 const db=emptyDatabase(),alice={id:'a',name:'Alice',role:'employee',companyId:'c'},bob={id:'b',name:'Bob',role:'admin',companyId:'c'};
 db.companies.push({id:'c'});db.users.push(alice,bob);
 applyAction(db,alice,'employee-card.pin',{pinned:true});
 assert.equal(scopedWorkspace(db,alice).employeeCardPinned,true);
 assert.equal(scopedWorkspace(db,bob).employeeCardPinned,false);
 assert.throws(()=>applyAction(db,alice,'employee-card.pin',{pinned:'yes'}),/Choose whether/);
 applyAction(db,alice,'employee-card.pin',{pinned:false});
 assert.equal(scopedWorkspace(db,alice).employeeCardPinned,false);
});
