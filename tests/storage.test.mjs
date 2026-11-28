import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {LocalRepository,validateWorkspace} from '../storage.js';
const context={window:{}};vm.runInNewContext(readFileSync(new URL('../seed.js',import.meta.url),'utf8'),context);const seed=JSON.parse(JSON.stringify(context.window.RELAY_SEED));
test('source import retains all 55 feature rows and original records',()=>{assert.equal(seed.items.length,55);assert.ok(seed.items.every(i=>i.source));assert.ok(seed.items.every(i=>i.stages.qa.status==='Not recorded'));assert.ok(seed.items.every(i=>i.stages.signoff.status==='Not recorded'));assert.equal(seed.items.filter(i=>i.stages.dev.status==='Completed').length,11);});
test('repository round-trips custom columns and stage changes',()=>{const memory=new Map();const repo=new LocalRepository({getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)});const data=structuredClone(seed);data.projects[0].fields.push({id:'priority',name:'Priority',options:['Low','High']});data.items[0].custom.priority='High';data.items[0].stages.qa.status='Completed';repo.save(data);assert.deepEqual(repo.load(),data);});
test('invalid restore cannot overwrite valid stored data',()=>{const memory=new Map();const repo=new LocalRepository({getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)});repo.save(seed);const bad=structuredClone(seed);bad.items[0].projectId='missing';assert.throws(()=>repo.save(bad));assert.deepEqual(repo.load(),seed);assert.throws(()=>validateWorkspace({version:1,projects:[],items:[{}],history:[]}));});
