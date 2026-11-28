export const STORAGE_KEY='relay.workspace.v1';
export function validateWorkspace(data){
 if(!data||data.version!==1||!Array.isArray(data.projects)||!Array.isArray(data.items)||!Array.isArray(data.history))throw new Error('Please choose a valid Relay v1 backup.');
 const ids=new Set(); for(const p of data.projects){if(typeof p.id!=='string'||ids.has(p.id)||typeof p.name!=='string'||!Array.isArray(p.fields))throw new Error('Invalid project in backup.');ids.add(p.id);for(const f of p.fields)if(typeof f.id!=='string'||typeof f.name!=='string'||!Array.isArray(f.options)||!f.options.every(x=>typeof x==='string'))throw new Error('Invalid custom field.');}
 const itemIds=new Set();for(const i of data.items){if(typeof i.id!=='string'||itemIds.has(i.id)||!ids.has(i.projectId)||typeof i.title!=='string'||typeof i.module!=='string'||typeof i.phase!=='string'||typeof i.due!=='string'||!i.stages||!i.custom||typeof i.custom!=='object')throw new Error('Invalid work item.');itemIds.add(i.id);for(const s of ['ba','dev','qa','signoff']){const stage=i.stages[s];if(!stage||typeof stage.owner!=='string'||typeof stage.status!=='string'||typeof stage.notes!=='string'||typeof stage.completedAt!=='string')throw new Error('Invalid workflow stage.');}}
 for(const h of data.history)if(typeof h.itemId!=='string'||typeof h.at!=='string'||typeof h.text!=='string'||typeof h.actor!=='string')throw new Error('Invalid activity history.'); return data;
}
// Replace this adapter with a remote repository when the database is introduced.
export class LocalRepository{
 constructor(storage=localStorage){this.storage=storage;}
 load(){const raw=this.storage.getItem(STORAGE_KEY);return raw?validateWorkspace(JSON.parse(raw)):null;}
 save(data){validateWorkspace(data);this.storage.setItem(STORAGE_KEY,JSON.stringify(data));}
}
