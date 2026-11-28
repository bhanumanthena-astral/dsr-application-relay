import React from 'react';
import {createRoot} from 'react-dom/client';
import WorkspaceDock from './src/WorkspaceDock.jsx';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon=name=>`<i data-lucide="${name}"></i>`;
const initials=name=>String(name||'?').split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
let dockRoot;

export function clearWorkspaceDock(){dockRoot?.unmount();dockRoot=null;}

export function workspaceShell(workspace,{route,selectedProject,selectedTracker,content,avatar}){
  const company=workspace.companies.find(item=>item.id===workspace.companyId);
  const project=workspace.projects.find(item=>item.id===selectedProject);
  const tracker=workspace.trackers.find(item=>item.id===selectedTracker);
  const unread=(workspace.notifications||[]).filter(note=>!note.readAt&&!note.resolvedAt).length;
  const labels={dashboard:'Overview',assigned:'Assigned to me',today:'Today & Overdue',personal:'Personal List','team-time':'Team time',inbox:'Inbox',projects:'Projects',employees:'People',leave:'Leave Tracker',timesheet:'DSR / Timesheet','time-tracker':'Tracker',interactions:'Chat',leadership:'Insights',settings:'Settings',requests:'Requests',feedback:'Feedback',companies:'Companies'};
  const current=route==='project'?project?.name||'Project':labels[route]||'Workspace';
  return `<div class="app-shell clickup-shell premium-shell"><header class="cu-global"><div class="cu-workspace-identity"><span class="cu-workspace-logo">${esc(initials(company?.name||'Relay'))}</span><select id="company-select" aria-label="Company workspace">${workspace.companies.length?workspace.companies.map(item=>`<option value="${esc(item.id)}" ${item.id===workspace.companyId?'selected':''}>${esc(item.name)}</option>`).join(''):'<option>Relay Workspace</option>'}</select></div><div class="top-search cu-global-search">${icon('search')}<input id="global-search" placeholder="Search projects and tasks" aria-label="Search workspace"><kbd>Ctrl K</kbd><div id="search-results" class="search-results hidden"></div></div><div class="cu-global-actions"><button class="ghost icon-button" data-cu-theme aria-label="Switch appearance" title="Switch appearance">${icon('sun-moon')}</button><button class="ghost icon-button" data-nav="inbox" aria-label="Open inbox">${icon('bell')}${unread?'<b class="cu-notice-dot"></b>':''}</button>${avatar(workspace.user.name,'sm')}</div></header><main class="main cu-main"><div class="cu-workspace-bar"><span class="cu-breadcrumb"><span>${esc(company?.name||'Workspace')}</span><b>/</b><strong>${esc(current)}</strong>${route==='project'&&tracker?`<b>/</b><strong>${esc(tracker.name)}</strong>`:''}</span><div class="cu-workspace-bar-actions"><span class="cu-live-indicator">Saved locally</span>${route==='project'?'':`<button data-clock-new class="cu-quick-create">${icon('plus')}New task</button>`}${route==='project'?`<button data-action="members" ${!(workspace.user.role==='super_admin'||workspace.user.role==='admin'||project?.managerId===workspace.user.id)?'hidden':''}>${icon('users-round')}Members</button>`:''}</div></div><div class="content cu-content">${content}</div></main><nav id="workspace-dock" aria-label="Workspace navigation"></nav></div>`;
}

export function bindWorkspaceShell(root,{workspace,route,selectedProject,leader,admin,manager,onNavigate,onProject,onTracker,onAction}){
  const body=document.body,key='relay.workspace.theme';
  body.dataset.workspaceTheme=localStorage.getItem(key)||'light';
  dockRoot=createRoot(root.querySelector('#workspace-dock'));
  const renderDock=()=>dockRoot.render(React.createElement(WorkspaceDock,{workspace,route,selectedProject,leader,admin,manager,theme:body.dataset.workspaceTheme,onNavigate,onProject,onTracker,onAction}));
  root.querySelector('[data-cu-theme]')?.addEventListener('click',()=>{body.dataset.workspaceTheme=body.dataset.workspaceTheme==='dark'?'light':'dark';localStorage.setItem(key,body.dataset.workspaceTheme);renderDock();});
  renderDock();
}
