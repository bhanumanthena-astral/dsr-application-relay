import React from 'react';
import Dock from './Dock.jsx';
import {getAnimatedIcon} from './animated-icon-runtime.jsx';

export default function WorkspaceDock({workspace,route,selectedProject,leader,admin,manager,theme,onNavigate,onProject,onTracker,onAction}){
  const icon=name=>React.createElement(getAnimatedIcon(name),{size:22,animateOnHover:true,animateOnTap:true});
  const page=(label,routeName)=>({label,onClick:()=>onNavigate(routeName)});
  const projectItems=workspace.projects.map(project=>({label:project.name,items:[
    {label:'Open project',onClick:()=>onProject(project.id)},
    ...workspace.trackers.filter(tracker=>tracker.projectId===project.id).map(tracker=>({label:tracker.name,onClick:()=>onTracker(tracker.id)}))
  ]}));
  const taskRoutes=['assigned','today','personal'];
  const items=[
    {label:'Home',icon:icon('house'),active:route==='dashboard',onClick:()=>onNavigate('dashboard')},
    {label:'My Tasks',icon:icon('list-todo'),active:taskRoutes.includes(route),onClick:()=>onNavigate('assigned'),menu:[page('Assigned to me','assigned'),page('Today & Overdue','today'),page('Personal List','personal')]},
    {label:'AI Task',icon:icon('sparkles'),onClick:()=>onAction('ai-task')},
    {label:'Projects',icon:icon('layers-2'),active:route==='projects'||route==='project',onClick:()=>onNavigate('projects'),menu:[page('All projects','projects'),...(admin||manager?[{label:'New project',onClick:()=>onAction('new-project')}]:[]),...projectItems]},
    {label:'Inbox',icon:icon('mail'),active:route==='inbox',badge:(workspace.notifications||[]).filter(note=>!note.readAt&&!note.resolvedAt).length||undefined,onClick:()=>onNavigate('inbox'),menu:[page('Requests','requests'),page('Feedback','feedback')]},
    {label:'People',icon:icon('users-round'),active:route==='employees'||route==='leave'||route==='companies',onClick:()=>onNavigate('employees'),menu:[page('People','employees'),page('Leave & availability','leave')]},
    {label:'Time',icon:icon('timer'),active:route==='timesheet'||route==='leave'||route==='time-tracker'||route==='team-time',onClick:()=>onNavigate('timesheet'),menu:[page('DSR / Timesheet','timesheet'),page('Leave Tracker','leave'),page('Tracker','time-tracker'),...(admin||manager||leader?[page('Team time','team-time')]:[])]},
    {label:'Chat',icon:icon('message-square'),active:route==='interactions',onClick:()=>onNavigate('interactions')},
    ...(leader||admin?[{label:'Insights',icon:icon('chart-column'),active:route==='leadership',onClick:()=>onNavigate('leadership')}]:[]),
    {separator:true},
    {label:'More',icon:icon('settings'),active:route==='settings'||route==='requests'||route==='feedback',onClick:()=>onNavigate('settings'),menu:[page('Settings','settings'),page('Requests','requests'),page('Feedback','feedback'),{separator:true},{label:'Sign out',onClick:()=>onAction('logout')}]}
  ];
  return <Dock items={items} position="bottom" theme={theme} baseItemSize={48} magnification={64} panelHeight={66} gap={8} badgeColor="#111111" accentColor={theme==='dark'?'#ffffff':'#111111'} className="relay-dock" />;
}
