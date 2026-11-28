import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
// Only explicitly configured app-local credentials are eligible. Never use
// inherited OpenAI or OpenRouter keys from the execution environment.
export function getAIConfig(){
 let env={};try{env=parseEnv(readFileSync(new URL('./.env',import.meta.url),'utf8'));}catch(error){if(error.code!=='ENOENT')return {key:'',model:'google/gemma-4-26b-a4b-it:free',provider:'OpenRouter'};}
 return {key:(env.OPENROUTER_API_KEY||'').trim(),model:(env.OPENROUTER_MODEL||'google/gemma-4-26b-a4b-it:free').trim(),provider:'OpenRouter'};
}
