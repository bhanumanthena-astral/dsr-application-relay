import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
import {emptyDatabase} from './domain.mjs';
import {migrateBlockers} from './blockers.mjs';
export class FileStore{
 constructor(path){this.path=path;this.queue=Promise.resolve();this.db=null;}
 async load(){try{this.db=JSON.parse(await readFile(this.path,'utf8'));if(this.db.version!==2)throw new Error('Unsupported data version');}catch(e){if(e.code!=='ENOENT')throw e;this.db=emptyDatabase();}if(migrateBlockers(this.db))await this.transact(()=>{});return this.db;}
 async transact(fn){const job=this.queue.then(async()=>{const next=structuredClone(this.db);const result=await fn(next);next.revision++;await mkdir(dirname(this.path),{recursive:true});await writeFile(this.path+'.tmp',JSON.stringify(next,null,2),{mode:0o600});await rename(this.path+'.tmp',this.path);this.db=next;return result;});this.queue=job.catch(()=>{});return job;}
}
