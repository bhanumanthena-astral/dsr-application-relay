import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getAIConfig} from '../ai-config.mjs';
import {generateTracker} from '../ai.mjs';
test('app-local configuration never falls back to inherited OpenAI credentials',()=>{const old=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='inherited-test-key';try{assert.notEqual(getAIConfig().key,'inherited-test-key');}finally{if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old;}});
test('Gemma default uses supported JSON mode and validates returned tracker fields',async()=>{let request;const fetcher=async(url,options)=>{request=JSON.parse(options.body);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({name:'Release',description:'Release tracker',fields:[],rows:[{title:'Verify login',module:'Accounts'}]})},finish_reason:'stop'}]})};};const draft=await generateTracker('Create a release tracker with login checks',{key:'test',fetcher});assert.equal(request.model,'google/gemma-4-26b-a4b-it:free');assert.equal(request.response_format.type,'json_object');assert.match(request.messages[0].content,/JSON schema/);assert.equal(draft.name,'Release');});
