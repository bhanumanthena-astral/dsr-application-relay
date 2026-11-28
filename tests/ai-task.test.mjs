import test from 'node:test';
import assert from 'node:assert/strict';
import {generateTask} from '../ai.mjs';

test('task draft uses a free model and preserves the supplied work details',async()=>{
 let request;
 const draft=await generateTask('I fixed the login validation errors today.',{key:'test-key',model:'openrouter/free',fetcher:async(_url,options)=>{
  request=JSON.parse(options.body);
  return {ok:true,json:async()=>({model:'example:free',choices:[{finish_reason:'stop',message:{content:JSON.stringify({title:'Fix login validation',module:'Authentication',phase:'',due:'',details:'Fixed invalid credential error messages.'})}}]})};
 }});
 assert.equal(request.model,'openrouter/free');
 assert.equal(request.provider.require_parameters,true);
 assert.equal(draft.title,'Fix login validation');
 assert.match(draft.details,/invalid credential/);
});

test('task draft rejects a paid model before calling OpenRouter',async()=>{
 await assert.rejects(generateTask('I fixed the login validation errors today.',{key:'test-key',model:'paid/model',fetcher:()=>{throw Error('called');}}),/free models/);
});
