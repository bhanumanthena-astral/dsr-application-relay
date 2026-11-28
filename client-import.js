export function convertImport(parsed,mapping){
 const {headers,rows}=parsed,indices=Object.fromEntries(Object.entries(mapping).map(([k,v])=>[k,Number(v)])),used=new Set(Object.values(indices).filter(v=>v>=0));
 const fields=headers.flatMap((h,i)=>used.has(i)?[]:[{id:'import-'+i,name:h,type:'text',options:[]}]);let currentModule='';const converted=[];let skipped=0;
 for(const r of rows){if(indices.module>=0&&r[indices.module]?.trim())currentModule=r[indices.module].trim();const title=r[indices.title]?.trim();if(!title){skipped++;continue;}let due=indices.due>=0?r[indices.due]?.trim():'';if(due&&/^\d{2}\/\d{2}\/\d{4}$/.test(due)){const [d,m,y]=due.split('/');due=`${y}-${m}-${d}`;}if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due))throw new Error('An imported target date is not recognizable. Use YYYY-MM-DD or DD/MM/YYYY, or leave that mapping empty.');converted.push({title,module:currentModule||'General',phase:indices.phase>=0?r[indices.phase]:'',due:due||'',custom:Object.fromEntries(fields.map(f=>[f.id,r[Number(f.id.slice(7))]||'']))});}
 return {fields,rows:converted,skipped};
}
