const stages=['ba','dev','qa','signoff'];
export function recordedDay(value){const d=new Date(value);return Number.isNaN(d.valueOf())?'':new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(d);}
// Consume the already permission-scoped workspace. Never infer past notes from live items.
export function dailyReport(workspace,day,projectId='',stage='',today=recordedDay(new Date())){
 const projects=workspace.projects.filter(p=>!projectId||p.id===projectId);
 const ids=new Set(projects.map(p=>p.id));
 const history=workspace.history.filter(h=>ids.has(h.projectId)&&(h.workDate||recordedDay(h.at))===day);
 const entries=history.flatMap(h=>(h.stageChanges||[]).filter(c=>stages.includes(c.stage)&&(!stage||stage===c.stage)).map(c=>({...c,id:h.id,projectId:h.projectId,itemId:h.itemId,title:h.featureTitle||'Feature',module:h.module||'',actor:h.actor,actorId:h.actorId,workDate:h.workDate,kind:h.kind,minutes:h.minutes,employeeId:h.employeeId,completionPercent:h.completionPercent,at:h.at}))).sort((a,b)=>b.at.localeCompare(a.at));
 const covered=new Set(entries.map(e=>e.itemId+':'+e.stage));
 const missing=day===today?workspace.items.filter(i=>ids.has(i.projectId)).flatMap(i=>stages.filter(k=>(!stage||stage===k)&&i.stages[k]?.owner&&!['Completed','Approved','Not recorded'].includes(i.stages[k].status)&&(k!=='signoff'||i.stages.qa?.status==='Completed')&&!covered.has(i.id+':'+k)).map(k=>({itemId:i.id,projectId:i.projectId,title:i.title,stage:k,owner:i.stages[k].owner,status:i.stages[k].status}))):[];
 return {projects,entries,missing,legacy:history.filter(h=>!Array.isArray(h.stageChanges)),other:history.filter(h=>Array.isArray(h.stageChanges)&&!h.stageChanges.length),features:new Set(entries.map(e=>e.itemId)).size,blocked:entries.filter(e=>['Blocked','Changes requested'].includes(e.after.status)).length};
}
