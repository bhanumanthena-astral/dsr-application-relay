import {arc} from 'd3-shape';
import {personalWork,istDay} from './task-clock-display.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finished=s=>['Approved','Completed'].includes(s);
const titles={ceo:'Delivery overview',cto:'Engineering overview',scrum_master:'Team coordination',employee:'My workspace'};
const dateLabel=d=>new Intl.DateTimeFormat('en-GB',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
function gauge(label,n,total,ticks){
 const fraction=total?n/total:0,segments=ticks?40:1;
 const path=arc().innerRadius(ticks?71:67).outerRadius(76).cornerRadius(ticks?1:4);
 const shape=(start,end,fill)=>`<path fill="${fill}" d="${path({startAngle:start,endAngle:end})}"/>`;
 const paths=Array.from({length:segments},(_,i)=>shape(-Math.PI/2+i*Math.PI/segments,-Math.PI/2+(i+1)*Math.PI/segments-(ticks?.036:0),ticks&&(i+.5)/segments<=fraction?'var(--viz-accent)':'var(--viz-track)')).join('');
 return `<div class="viz-gauge"><svg viewBox="-84 -84 168 92" role="img" aria-label="${label}: ${n} of ${total}">${paths}${!ticks&&fraction?shape(-Math.PI/2,-Math.PI/2+fraction*Math.PI,'var(--viz-accent)'):''}</svg><strong>${total?Math.round(fraction*100)+'%':'—'}</strong></div>`;
}
function heatmap(history,today){
 const days=new Map(),end=Date.parse(today+'T12:00:00Z');
 for(let i=104;i>=0;i--)days.set(new Date(end-i*86400000).toISOString().slice(0,10),0);
 for(const h of history){const day=h.workDate||(h.at&&istDay(h.at));if(days.has(day))days.set(day,days.get(day)+1);}
 const values=[...days.values()],max=Math.max(...values),total=values.reduce((a,b)=>a+b,0);
 return `<section class="viz-card viz-activity"><header><h3>Activity</h3><small>Last 15 weeks</small></header><p>${total} recorded updates</p><div class="viz-calendar">${[...days].map(([d,n])=>`<span tabindex="0" data-tone="${n?Math.ceil(n/max*4):0}" aria-label="${d}, ${n} updates" data-tip="${escape(dateLabel(d))} · ${n}"></span>`).join('')}</div><footer><span>${dateLabel([...days.keys()][0])}</span><small>Less ░ ▒ ▓ More</small><span>${dateLabel(today)}</span></footer></section>`;
}
function assignmentList(tasks,w){
 const active=(w.clockSessions||[]).find(s=>s.employeeId===w.user.id&&['Running','Review'].includes(s.state));
 const matches=t=>active&&active.kind===t.kind&&active.targetId===t.id&&(active.stage||'')===(t.stage||'');
 const ordered=[...tasks].sort((a,b)=>Number(Boolean(matches(b)))-Number(Boolean(matches(a))));
 const rows=ordered.slice(0,5).map(t=>{
  const key=escape([t.kind,t.id,t.stage||''].join(':'));
  const timer=matches(t)?active.state==='Review'?`<button data-clock-review="${escape(active.id)}">Review time</button>`:`<button data-clock-stop="${escape(active.id)}">Check out</button><button data-clock-complete="${escape(active.id)}">Complete</button>`:`<button data-clock-start="${key}" ${active?'disabled title="Finish your current timer first"':''}>Start task</button>`;
  return `<div class="assignment-row"><button class="assignment-name" data-clock-details="${key}"><span><b>${escape(t.title)}</b><small>${escape([t.project,t.stage?.toUpperCase(),t.status].filter(Boolean).join(' · '))}</small></span></button><div class="assignment-actions">${timer}<button data-clock-manual="${key}" ${active?'disabled title="Finish your current timer first"':''}>Log time</button><button data-blocker-create="${escape(t.id)}" data-blocker-kind="${escape(t.kind)}">Raise blocker</button></div></div>`;
 });
 return `<section class="viz-card viz-focus viz-assignments"><header><h3>Assignments</h3><button data-clock-new>Add task</button></header>${rows.join('')||'<p>No open assignments.</p>'}<footer><button data-nav="assigned">View all assignments</button></footer></section>`;
}
export function roleOverview(w,today,availability){
 const role=w.user.role,personal=!['ceo','cto','leadership','delivery_manager','scrum_master'].includes(role),technical=role==='cto',scrum=role==='scrum_master';
 const projects=new Map(w.projects.map(p=>[p.id,p.name]));
 const tasks=personal?personalWork(w):w.items.map(item=>{
  const stages=Object.entries(item.stages),current=stages.find(([,s])=>!finished(s.status)),blocked=item.openBlockers?.length||stages.some(([,s])=>['Blocked','Changes requested'].includes(s.status));
  return {id:item.id,title:item.title,project:projects.get(item.projectId),stage:current?.[0],due:item.due,status:item.stages.signoff.status==='Approved'?'Approved':blocked?'Blocked':current?.[1].status||'Pending'};
 });
 const open=tasks.filter(t=>!finished(t.status)),done=tasks.length-open.length;
 const dueOrder=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999');
 const upcoming=open.filter(t=>t.due).sort(dueOrder),overdue=upcoming.filter(t=>t.due<today);
 const rank=t=>t.status==='Blocked'?0:technical&&['qa','signoff'].includes(t.stage)?1:t.due&&t.due<=today?2:3;
 const focus=[...open].sort((a,b)=>rank(a)-rank(b)||dueOrder(a,b));
 const attr=t=>personal?`data-clock-details="${escape([t.kind,t.id,t.stage||''].join(':'))}"`:`data-item="${escape(t.id)}"`;
 const measured=open.filter(t=>t.due||t.status==='Blocked');
 const safe=measured.filter(t=>t.status!=='Blocked'&&t.due>=today).length;
 const history=personal?w.history.filter(h=>(h.employeeId||h.actorId)===w.user.id):w.history;
 const queue=w.blockerQueue||[];
 return `<div class="viz-board"><header class="viz-title"><small>${dateLabel(today)} · ${escape(w.user.name)}</small><h1>${titles[role]||(personal?'My workspace':'Delivery overview')}</h1></header><div class="viz-grid">
 <section class="viz-card viz-summary"><header><h3>${personal?'My progress':'Delivery progress'}</h3></header>${gauge('Completed',done,tasks.length,false)}<p>${done} of ${tasks.length} ${personal?'assignments completed':'features signed off'}</p><div class="viz-pair"><div><b>${open.length}</b>Open</div><div><b>${overdue.length}</b>Overdue</div></div></section>
 ${role==='employee'?assignmentList(focus,w):`<section class="viz-card viz-focus"><header><h3>${personal?'My focus':technical?'Engineering handoffs':scrum?'Team follow-ups':'Delivery priorities'}</h3><small>${open.length} open</small></header>${focus.slice(0,5).map(t=>`<button ${attr(t)}><i aria-hidden="true">◇</i><span><b>${escape(t.title)}</b><small>${escape([t.project,t.stage?.toUpperCase()].filter(Boolean).join(' · '))}</small></span><em>${escape(t.status)}</em></button>`).join('')||'<p>No open assignments.</p>'}</section>`}
 <section class="viz-card viz-health"><header><h3>Schedule health</h3></header>${gauge('Open work within target and unblocked',safe,measured.length,true)}<p>Open work within target and unblocked</p><footer><span>Within target</span><b>${safe}</b></footer><footer><span>Blocked or overdue</span><b>${measured.length-safe}</b></footer><footer><span>No target date</span><b>${open.length-measured.length}</b></footer></section>
 <section class="viz-card viz-upcoming"><header><h3>Upcoming</h3></header>${upcoming.filter(t=>t.due>=today).slice(0,4).map(t=>`<button ${attr(t)}><span><small>${dateLabel(t.due)}</small><b>${escape(t.title)}</b></span></button>`).join('')||'<p>No upcoming dated work.</p>'}<footer><span>Active blockers in scope</span><b>${new Set(queue.map(b=>b.id)).size}</b></footer></section>
 ${heatmap(history,today)}<div class="viz-availability">${availability}</div></div></div>`;
}
