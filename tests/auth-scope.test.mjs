import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDatabase,scopedWorkspace} from '../domain.mjs';

test('only Super Admin can see pending SuperTokens access requests',()=>{
 const db=emptyDatabase();
 db.companies.push({id:'company',name:'Company'});
 db.pendingAuth.push({supertokensId:'identity',email:'new@example.test',status:'pending'});
 const owner={id:'owner',role:'super_admin',active:true};
 const admin={id:'admin',role:'admin',companyId:'company',active:true};
 const employee={id:'employee',role:'employee',companyId:'company',active:true};
 assert.equal(scopedWorkspace(db,owner).pendingAuth.length,1);
 assert.deepEqual(scopedWorkspace(db,admin).pendingAuth,[]);
 assert.deepEqual(scopedWorkspace(db,employee).pendingAuth,[]);
});
