export function timeEntry({sessions=[],hours}={}){
 if(!Array.isArray(sessions)||sessions.length>20)throw new Error('Use up to 20 work sessions.');
 const toMinutes=v=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw new Error('Use valid 24-hour start and end times.');return Number(v.slice(0,2))*60+Number(v.slice(3));};
 const ranges=sessions.map(s=>{const start=toMinutes(s.start),end=toMinutes(s.end);if(end<=start)throw new Error('Each session must end after it starts. Split overnight work into two dates.');return {...s,from:start,to:end};}).sort((a,b)=>a.from-b.from);
 for(let i=1;i<ranges.length;i++)if(ranges[i].from<ranges[i-1].to)throw new Error('Work sessions overlap.');
 const minutes=ranges.length?ranges.reduce((n,s)=>n+s.to-s.from,0):hours===''||hours==null?null:Math.round(Number(hours)*60);
 if(minutes!==null&&(!Number.isFinite(Number(hours??0))&&!ranges.length||!Number.isInteger(minutes)||minutes<=0||minutes>1440))throw new Error('Enter more than 0 and at most 24 hours per day.');
 return {minutes,sessions:ranges.map(({start,end})=>({start,end}))};
}
export const duration=minutes=>{const seconds=Math.max(0,Math.round(minutes*60)),h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return `${h}h${m?' '+m+'m':''}${s?' '+s+'s':''}`;};
export function recordedIntervals(entry){if(entry.checkedInAt&&entry.checkedOutAt)return [[Date.parse(entry.checkedInAt),Date.parse(entry.checkedOutAt)]];const base=Date.parse(entry.workDate+'T00:00:00+05:30');return (entry.sessions||[]).map(s=>[base+(Number(s.start.slice(0,2))*60+Number(s.start.slice(3)))*60000,base+(Number(s.end.slice(0,2))*60+Number(s.end.slice(3)))*60000]);}
export function overlapsRecordedWork(entries,workDate,sessions){const incoming=recordedIntervals({workDate,sessions});return entries.some(e=>recordedIntervals(e).some(([a,b])=>incoming.some(([start,end])=>start<b&&end>a)));}
export function featureTime(history,itemId){const rows=history.filter(h=>h.itemId===itemId&&h.kind==='daily_work').sort((a,b)=>b.workDate.localeCompare(a.workDate)||b.at.localeCompare(a.at)),groups=new Map(),days=new Map();for(const r of rows){const stage=r.stageChanges?.[0]?.stage,person=r.employeeId||r.actorId,key=person+':'+stage;if(!groups.has(key))groups.set(key,{person,name:r.employeeName||r.actor,stage,minutes:0});groups.get(key).minutes+=r.minutes||0;days.set(r.workDate,(days.get(r.workDate)||0)+(r.minutes||0));}return {rows,groups:[...groups.values()],days,total:rows.reduce((n,r)=>n+(r.minutes||0),0),untimed:rows.filter(r=>r.minutes==null).length};}
