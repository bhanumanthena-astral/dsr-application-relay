import test from 'node:test';
import assert from 'node:assert/strict';
import {boardGroup,boardTransition} from '../project-board.js';

const task=()=>({id:'task-1',stages:{ba:{owner:'alice',status:'Not started',notes:''},dev:{owner:'',status:'Not started',notes:''},qa:{owner:'',status:'Not started',notes:''},signoff:{owner:'',status:'Pending',notes:''}}});
const alice={id:'alice',name:'Alice'};

test('board movement changes only the responsible stage and keeps the original task untouched',()=>{
 const original=task(),started=boardTransition(original,'In progress',alice,false);
 assert.equal(started.stages.ba.status,'In progress');
 assert.equal(started.stages.dev.status,'Not started');
 assert.equal(original.stages.ba.status,'Not started');
 const blocked=boardTransition(started,'Blocked',alice,false);
 assert.equal(blocked.stages.ba.status,'Blocked');
 assert.equal(boardTransition(blocked,'In progress',alice,false).stages.ba.status,'In progress');
 started.stages.dev.status='Completed';started.stages.ba.status='Completed';started.stages.qa.owner='alice';started.stages.qa.status='Not started';
 assert.equal(boardGroup(started),'Ready for QA');
 const inQa=boardTransition(started,'In progress',alice,false);
 assert.equal(inQa.stages.qa.status,'In progress');
 assert.equal(boardGroup(inQa),'In progress');
 const awaiting=boardTransition(inQa,'Awaiting signoff',alice,false);
 assert.equal(boardGroup(awaiting),'Awaiting signoff');
});

test('board movement respects stage ownership and signoff prerequisites',()=>{
 const original=task();
 assert.throws(()=>boardTransition(original,'In progress',{id:'bob',name:'Bob'},false),/stage owner/);
 assert.throws(()=>boardTransition(original,'Complete',alice,true),/Complete QA/);
 original.stages.qa={owner:'alice',status:'Completed',notes:''};original.stages.signoff.owner='alice';
 assert.equal(boardTransition(original,'Complete',alice,false).stages.signoff.status,'Approved');
});
