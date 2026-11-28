const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const boardColumns=['To do','In progress','Ready for QA','Awaiting signoff','Blocked','Complete'];
const stageOrder=['ba','dev','qa','signoff'];
export function boardGroup(item){const stages=item.stages;if(stages.signoff.status==='Approved')return 'Complete';if(item.openBlockers?.length||Object.values(stages).some(stage=>['Blocked','Changes requested'].includes(stage.status)))return 'Blocked';if(Object.values(stages).some(stage=>stage.status==='In progress'))return 'In progress';if(stages.qa.status==='Completed')return 'Awaiting signoff';if(stages.dev.status==='Completed')return 'Ready for QA';return 'To do';}

export function boardTransition(item,target,user,canManage){
 const current=boardGroup(item);if(current===target)return null;
 if(!boardColumns.includes(target))throw new Error('Choose a board column.');
 const stages=structuredClone(item.stages);
 const active=stageOrder.find(key=>['Blocked','Changes requested'].includes(stages[key].status))||stageOrder.find(key=>stages[key].status==='In progress')||(stages.qa.status==='Completed'?'signoff':stages.dev.status==='Completed'?'qa':stages.ba.status==='Completed'?'dev':'ba');
 let key=active,status='';
 if(target==='To do'){
  if(stageOrder.some(stage=>['Completed','Approved'].includes(stages[stage].status)))throw new Error('Completed work cannot return to To do from the board. Open the task to revise its stages.');
  status='Not started';
 }else if(target==='In progress'){
  if(current==='Complete')throw new Error('Open the task to reopen signed-off work.');
  if(key==='signoff')throw new Error('Signoff is awaiting a decision. Open the task to update it.');
  status='In progress';
 }else if(target==='Blocked'){
  if(current==='Complete')throw new Error('Open the task to reopen signed-off work.');
  status=key==='signoff'?'Changes requested':'Blocked';
 }else if(target==='Ready for QA'){
  if(current==='Complete')throw new Error('Open the task to reopen signed-off work.');
  if(current==='Blocked')throw new Error('Resolve the blocked stage before sending this task to QA.');
  if(stages.dev.status==='Completed')throw new Error('Development is already complete. Open the task to revise its QA status.');
  key='dev';status='Completed';
 }else if(target==='Awaiting signoff'){
  if(current==='Blocked')throw new Error('Resolve the blocked stage before completing QA.');
  if(stages.dev.status!=='Completed')throw new Error('Complete development before completing QA.');
  key='qa';status='Completed';
 }else{
  if(current==='Blocked')throw new Error('Resolve the blocked stage before signing off this task.');
  if(stages.qa.status!=='Completed'||!stages.signoff.owner)throw new Error('Complete QA and assign a signoff owner before moving to Complete.');
  key='signoff';status='Approved';
 }
 if(!key)throw new Error('Open the task to choose a stage to update.');
 if(!canManage){const owner=stages[key].owner;if(owner&&owner!==user.id&&owner!==user.name)throw new Error('Only the stage owner can move this task.');if(!owner)stages[key].owner=user.id;}
 stages[key].status=status;
 return {...item,stages};
}

export function projectBoard(items,tracker,{personName,displayDate,late,canWrite}){
 const priority=tracker.fields.find(field=>field.name.toLowerCase()==='priority');
 const counts=Object.fromEntries(boardColumns.map(column=>[column,items.filter(item=>boardGroup(item)===column).length]));
 return `<div class="pm-board-wrap"><div class="pm-board-heading"><div><span class="pm-board-eyebrow">PROJECT BOARD</span><h2>Move work forward</h2><p>Drag a card to update its workflow, or open it for full details.</p></div><div class="pm-board-total"><strong>${items.length}</strong><span>tasks in view</span></div></div><div class="pm-board" aria-label="Project Kanban board">${boardColumns.map((column,index)=>`<section class="pm-column pm-column-${index}" data-board-column="${esc(column)}" aria-label="${esc(column)}, ${counts[column]} tasks"><header><span class="pm-column-dot"></span><h3>${esc(column)}</h3><span class="pm-column-count">${counts[column]}</span></header><div class="pm-column-cards">${items.filter(item=>boardGroup(item)===column).map(item=>{const owner=item.stages.dev.owner||item.stages.ba.owner||item.stages.qa.owner||item.stages.signoff.owner;const name=personName(owner),initials=owner?name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase():'?';const value=priority?item.custom[priority.id]||'':'';return `<article class="pm-card" data-board-card="${esc(item.id)}" ${canWrite?'draggable="true"':''}><div class="pm-card-top"><span class="pm-card-module">${esc(item.module||'General')}</span>${value?`<span class="pm-card-priority ${esc(value.toLowerCase())}">${esc(value)}</span>`:''}</div><button type="button" class="pm-card-title" data-item="${esc(item.id)}">${esc(item.title)}</button><p class="pm-card-phase">${esc(item.phase||'No phase')}</p>${item.openBlockers?.length?`<p class="pm-card-phase">Blocked · ${esc([...new Set(item.openBlockers.flatMap(b=>b.blockerUserIds))].map(personName).join(', ')||'External')}</p>`:''}<div class="pm-card-bottom"><span class="pm-card-owner" title="${esc(name)}">${esc(initials)}</span><span class="${late(item)?'pm-card-overdue':''}">${esc(displayDate(item.due))}</span></div>${canWrite?`<label class="pm-card-move">Move to <select data-board-move="${esc(item.id)}" aria-label="Move ${esc(item.title)}"><option value="">Choose column</option>${boardColumns.filter(option=>option!==column).map(option=>`<option value="${esc(option)}">${esc(option)}</option>`).join('')}</select></label>`:''}</article>`;}).join('')||'<p class="pm-column-empty">No tasks here</p>'}</div></section>`).join('')}</div></div>`;
}

export function bindProjectBoard(root,{items,user,canManage,mutate,render,toast}){
 const board=root.querySelector('.pm-board');if(!board)return;
 let dragging='';
 const move=async(id,target)=>{const item=items.find(row=>row.id===id);if(!item)return;try{const next=boardTransition(item,target,user,canManage);if(!next)return;await mutate('item.save',next);render();toast(`Moved to ${target}`);}catch(error){toast(error.message);}};
 board.querySelectorAll('[data-board-move]').forEach(select=>select.onchange=()=>{if(select.value)move(select.dataset.boardMove,select.value);});
 board.querySelectorAll('[data-board-card]').forEach(card=>{card.ondragstart=event=>{dragging=card.dataset.boardCard;event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',dragging);card.classList.add('is-dragging');};card.ondragend=()=>{dragging='';card.classList.remove('is-dragging');board.querySelectorAll('.is-drop-target').forEach(column=>column.classList.remove('is-drop-target'));};});
 board.querySelectorAll('[data-board-column]').forEach(column=>{column.ondragover=event=>{if(!dragging)return;event.preventDefault();column.classList.add('is-drop-target');};column.ondragleave=event=>{if(!column.contains(event.relatedTarget))column.classList.remove('is-drop-target');};column.ondrop=event=>{event.preventDefault();column.classList.remove('is-drop-target');const id=dragging||event.dataTransfer.getData('text/plain');dragging='';move(id,column.dataset.boardColumn);};});
}
