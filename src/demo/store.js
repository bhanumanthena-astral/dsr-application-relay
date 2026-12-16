import {hasFormerNames,renameFormerPeople} from './accounts.js';

// The whole demo workspace lives in this browser's IndexedDB, which allows far
// more than localStorage's ~5 MB. Each write reads and saves the document in one
// transaction, so two open tabs cannot overwrite each other.
const OBJECTS='workspace',KEY='document';
const settle=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});

export class BrowserStore{
 constructor(createInitial){this.createInitial=createInitial;}
 open(){
  if(!this.connection){
   const request=indexedDB.open('relay-demo',1);
   request.onupgradeneeded=()=>request.result.createObjectStore(OBJECTS);
   this.connection=settle(request);
   this.connection.catch(()=>{this.connection=null;});
  }
  return this.connection;
 }
 async read(){
  const objects=(await this.open()).transaction(OBJECTS).objectStore(OBJECTS),saved=await settle(objects.get(KEY));
  if(saved?.version===2)return hasFormerNames(saved)?this.update(db=>{const renamed=renameFormerPeople(db);renamed.revision++;return renamed;}):saved;
  const initial=this.createInitial();
  return this.update(current=>current?.version===2?current:initial);
 }
 async update(change){
  const transaction=(await this.open()).transaction(OBJECTS,'readwrite'),objects=transaction.objectStore(OBJECTS);
  return new Promise((resolve,reject)=>{
   let next,failure;
   transaction.oncomplete=()=>resolve(next);
   transaction.onabort=()=>reject(failure||transaction.error||new Error('The browser could not save this change.'));
   const request=objects.get(KEY);
   request.onsuccess=()=>{try{next=change(request.result);objects.put(next,KEY);}catch(error){failure=error;transaction.abort();}};
  });
 }
 // `change` edits the document in place; a throw discards the edit.
 async transact(change){let result;await this.update(db=>{if(db?.version!==2)throw new Error('Reload to restore the demo workspace.');result=change(db);db.revision++;return db;});return result;}
 async reset(){const initial=this.createInitial();await this.update(current=>{initial.revision=Math.max(initial.revision,current?.revision||0)+1;return initial;});}
}

const SESSION_KEY='relay.demo.session',SESSION_MS=8*60*60*1000;
export const browserSession={
 get(){try{const session=JSON.parse(localStorage.getItem(SESSION_KEY));return session?.expires>Date.now()?session.userId:null;}catch{return null;}},
 set(userId){localStorage.setItem(SESSION_KEY,JSON.stringify({userId,expires:Date.now()+SESSION_MS}));},
 clear(){localStorage.removeItem(SESSION_KEY);}
};
