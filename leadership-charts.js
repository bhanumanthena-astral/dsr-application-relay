import {dailyReport,recordedDay} from './daily-report.js';
const names={ba:'Business analysis',dev:'Development',qa:'Quality assurance',signoff:'QA signoff'};
const palette=['#314fc4','#5576f5','#7e9dfc','#aac3ff','#536389','#e2eafa'];
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function chartData(workspace,day,projectId='',stage=''){
 const items=workspace.items.filter(i=>!projectId||i.projectId===projectId),keys=stage?[stage]:Object.keys(names);
 const buckets=[{label:'Completed',count:0},{label:'In progress',count:0},{label:'Ready for QA',count:0},{label:'Not started / pending',count:0},{label:'Blocked / changes requested',count:0},{label:'Not recorded',count:0}];
 for(const bucket of buckets)bucket.records=[];
 for(const i of items)for(const k of keys){const s=i.stages[k]?.status;const index=['Completed','Approved'].includes(s)?0:s==='In progress'?1:s==='Ready for QA'?2:['Not started','Pending'].includes(s)?3:['Blocked','Changes requested'].includes(s)?4:5;buckets[index].records.push({id:i.id,title:i.title,stage:names[k]});buckets[index].count++;}
 const itemIds=new Set(items.map(i=>i.id));
 const completion=keys.map(key=>{
  const comments=workspace.history.filter(h=>itemIds.has(h.itemId)&&(h.workDate||recordedDay(h.at))<=day).flatMap(h=>(h.stageChanges||[]).filter(c=>c.stage===key&&c.after?.notes?.trim()&&(h.kind==='daily_work'||c.after.notes!==c.before?.notes)).map(c=>({notes:c.after.notes,actor:h.actor,title:h.featureTitle||items.find(i=>i.id===h.itemId)?.title||'Feature',at:h.at,workDate:h.workDate||recordedDay(h.at),itemId:h.itemId}))).sort((a,b)=>b.workDate.localeCompare(a.workDate)||b.at.localeCompare(a.at));
  return {key,label:names[key],total:items.length,done:items.filter(i=>['Completed','Approved'].includes(i.stages[key]?.status)).length,latest:comments[0]||null};
 });
 const trend=Array.from({length:7},(_,i)=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-6+i);const date=d.toISOString().slice(0,10),r=dailyReport(workspace,date,projectId,stage);return {date,count:r.entries.length,features:r.features};});
 return {buckets,completion,trend,total:buckets.reduce((n,b)=>n+b.count,0),items:items.length};
}
export function leadershipCharts(workspace,day,projectId='',stage=''){
 const d=chartData(workspace,day,projectId,stage);let offset=0;
 const rings=d.buckets.map((b,i)=>{
  const part=d.total?b.count/d.total*100:0,mid=(offset+part/2)/100*Math.PI*2-Math.PI/2;
  const gap=Math.min(1.3,part*.12),visible=Math.max(0,part-(part<100?gap:0));
  const html=part?`<g class="lead-ring-segment" role="button" tabindex="0" data-bucket="${i}" aria-expanded="false" aria-label="${b.label}, ${b.count} stages"><circle cx="110" cy="110" r="79" fill="none" stroke="${palette[i]}" stroke-width="36" pathLength="100" stroke-dasharray="${visible} ${100-visible}" stroke-dashoffset="${-(offset+gap/2)}" transform="rotate(-90 110 110)"><title>${b.label}: ${b.count} stages (${part.toFixed(1)}%)</title></circle>${part>=8?`<text x="${110+79*Math.cos(mid)}" y="${114+79*Math.sin(mid)}" text-anchor="middle" class="lead-ring-label" fill="${i>=3?'#2c426e':'white'}">${part.toFixed(1)}%</text>`:''}</g>`:'';
  offset+=part;return html;
 }).join('');
 const max=Math.max(1,...d.trend.map(p=>p.count)),points=d.trend.map((p,i)=>`${46+i*83},${154-p.count/max*116}`).join(' '),sum=d.trend.reduce((n,p)=>n+p.count,0);
 return `<div class="lead-visual-grid"><section class="panel lead-chart"><div class="lead-chart-title"><div><span class="lead-eyebrow">PORTFOLIO HEALTH</span><h2>Delivery at a glance</h2><p>Current status · ${d.items} features</p></div><div data-slot="native-select-wrapper" class="portfolio-select"><select data-slot="native-select" data-size="sm" aria-label="Portfolio health project"><option value="">All projects</option>${workspace.projects.map(p=>`<option data-slot="native-select-option" value="${escape(p.id)}" ${p.id===projectId?'selected':''}>${escape(p.name)}</option>`).join('')}</select><span data-slot="native-select-icon" aria-hidden="true">⌄</span></div></div><div class="lead-donut-layout"><div class="lead-donut"><svg viewBox="0 0 220 220" role="group" aria-label="Current delivery status: ${d.buckets.map(b=>b.label+' '+b.count).join(', ')}"><circle cx="110" cy="110" r="79" fill="none" stroke="#eef1f8" stroke-width="36"/>${rings}</svg><div><strong>${d.total?Math.round(d.buckets[0].count/d.total*100):0}%</strong><span>stages complete</span></div></div><div class="lead-legend">${d.buckets.map((b,i)=>`<div><button type="button" data-bucket="${i}" aria-expanded="false"><i style="background:${palette[i]}"></i>${b.label}</button><strong>${b.count}<small>${d.total?(b.count/d.total*100).toFixed(1):0}%</small></strong></div>`).join('')}</div></div>${d.buckets.map((b,i)=>`<section hidden data-bucket-records="${i}"><h3>${b.label} · ${b.count} stages</h3>${b.records.map(r=>`<button data-item="${escape(r.id)}">${escape(r.title)} · ${r.stage}</button>`).join('')||'<p>No matching stages.</p>'}</section>`).join('')}${!d.total?'<p class="lead-empty">No tracker items yet. Your chart will populate when a tracker is published.</p>':''}</section><section class="panel lead-chart"><div class="lead-chart-title"><div><span class="lead-eyebrow">DELIVERY PIPELINE</span><h2>Where the work stands</h2><p>Current completed stages across selected projects</p></div></div><div class="lead-progress">${d.completion.map((s,i)=>`<div><div class="lead-progress-label"><span>${s.label}</span><strong>${s.done}<small> / ${s.total}</small></strong></div><div class="lead-progress-track" role="progressbar" aria-label="${s.label} completed" aria-valuenow="${s.done}" aria-valuemin="0" aria-valuemax="${s.total||1}"><span style="width:${s.total?s.done/s.total*100:0}%;background:${palette[i%3]}"></span></div>${s.latest?`<button class="lead-latest-comment" data-item="${escape(s.latest.itemId)}"><span class="lead-comment-caption">LATEST COMMENT</span><p>${escape(s.latest.notes)}</p><span class="lead-comment-meta">${escape(s.latest.actor)} · ${escape(s.latest.title)}<br>${new Date(s.latest.at).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} IST</span></button>`:'<p class="lead-no-comment">No dated comment recorded by this stage as of the selected day.</p>'}</div>`).join('')}</div><p class="lead-chart-foot">BA → Development → QA → Signoff. Completion is counted separately at each stage.</p></section><section class="panel lead-chart lead-trend"><div class="lead-chart-title"><div><span class="lead-eyebrow">TEAM MOMENTUM</span><h2>Seven days of updates</h2><p>Work logs and stage changes · ending ${escape(day)} · IST</p></div><div class="lead-trend-total"><strong>${sum}</strong><span>updates recorded</span></div></div><div class="lead-trend-scroll"><svg class="lead-line" viewBox="0 0 590 200" role="img" aria-label="Daily work logs and stage updates: ${d.trend.map(p=>p.date+': '+p.count).join(', ')}"><defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5274ff" stop-opacity=".20"/><stop offset="100%" stop-color="#5274ff" stop-opacity="0"/></linearGradient></defs>${[0,1,2].map(i=>`<line x1="46" y1="${38+i*58}" x2="544" y2="${38+i*58}" stroke="#edf0f7" stroke-dasharray="4 5"/><text x="28" y="${42+i*58}" text-anchor="end" class="lead-axis">${Math.round(max*(1-i/2))}</text>`).join('')}<polygon points="46,154 ${points} 544,154" fill="url(#trend-fill)"/><polyline points="${points}" fill="none" stroke="#5274ff" stroke-width="3" stroke-linejoin="round"/>${d.trend.map((p,i)=>`<circle cx="${46+i*83}" cy="${154-p.count/max*116}" r="5" fill="white" stroke="#5274ff" stroke-width="2"><title>${p.date}: ${p.count} stage updates; ${p.features} features</title></circle><text x="${46+i*83}" y="${Math.max(20,141-p.count/max*116)}" text-anchor="middle" class="lead-point-value">${p.count}</text><text x="${46+i*83}" y="184" text-anchor="middle" class="lead-axis">${p.date.slice(5).split('-').reverse().join('/')}</text>`).join('')}</svg></div><p class="lead-chart-foot">${sum?'Hover a point for its date and feature count.':'No structured updates recorded in this period yet.'} Imported rows and older activity without stage snapshots are excluded.</p></section></div><div class="lead-detail-heading"><span class="lead-eyebrow">THE DETAILS BEHIND THE NUMBERS</span><h2>Daily project updates</h2><p>Explore the actual notes, handoffs, and blockers below.</p></div>`;
}

export function bindPortfolioChart(app,workspace,day){
 const card=app.querySelector('.lead-donut')?.closest('section');
 if(!card)return;
 const select=card.querySelector('select');
 select.onchange=()=>{
  const content=document.createElement('template');
  content.innerHTML=leadershipCharts(workspace,day,select.value);
  card.replaceWith(content.content.querySelector('.lead-chart'));
  bindPortfolioChart(app,workspace,day);
  app.querySelector('.portfolio-select select').focus();
 };
 for(const control of card.querySelectorAll('[data-bucket]')){
  control.onclick=()=>{
   const selected=control.getAttribute('aria-expanded')==='true'?'':control.dataset.bucket;
   for(const btn of card.querySelectorAll('[data-bucket]'))btn.setAttribute('aria-expanded',String(btn.dataset.bucket===selected));
   for(const list of card.querySelectorAll('[data-bucket-records]'))list.hidden=list.dataset.bucketRecords!==selected;
  };
  if(control.tagName.toLowerCase()==='g')control.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();control.onclick();}
  };
 }
}
