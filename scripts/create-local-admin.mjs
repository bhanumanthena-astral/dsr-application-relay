// Run only while the local server is stopped. Does not reset existing users.
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {FileStore} from '../store.mjs';
import {id,now,passwordHash} from '../domain.mjs';
const store=new FileStore(resolve('data/workspace.json'));await store.load();
let email='superadmin@relay.local',suffix=1;
while(store.db.users.some(u=>u.email===email))email=`superadmin.review${suffix++}@relay.local`;
const password=randomBytes(18).toString('base64url');
await store.transact(db=>{db.users.push({id:id(),name:'Relay Super Admin',email,passwordHash:passwordHash(password),role:'super_admin',companyId:null,reportsTo:'',department:'Platform',active:true,createdAt:now()});});
console.log(JSON.stringify({email,password,role:'super_admin'}));
