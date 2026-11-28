export const OPEN_BLOCKER_STATUSES=new Set(['Open','Acknowledged','In Progress','Escalated']);
export const isOpenBlocker=b=>OPEN_BLOCKER_STATUSES.has(b.status);
export const blocksSignoff=b=>!['Closed','Cancelled'].includes(b.status);

export const BLOCKER_METRICS={
 open:{id:'open',label:'Open blockers',definition:'Blockers in Open, Acknowledged, In Progress or Escalated state.',filter:'open'},
 awaitingConfirmation:{id:'awaitingConfirmation',label:'Awaiting confirmation',definition:'Resolved blockers awaiting the blocked employee’s confirmation.',filter:'awaitingConfirmation'},
 needsAction:{id:'needsAction',label:'Needs a decision',definition:'For leadership: escalated or disputed blockers. For a tagged person: unacknowledged work. For a blocked person: resolution to confirm.',filter:'needsAction'},
 peopleWaiting:{id:'peopleWaiting',label:'People waiting',definition:'Distinct employees with at least one open blocker.',filter:'peopleWaiting'}
};

export function blockerMetricRows(blockers,id,user){const visible=blockers||[],role=user?.role,userId=user?.id;
 if(id==='open')return visible.filter(isOpenBlocker);
 if(id==='awaitingConfirmation')return visible.filter(b=>b.status==='Resolved');
 if(id==='needsAction')return visible.filter(b=>['ceo','cto','delivery_manager','leadership','admin','super_admin'].includes(role)?['Escalated','Rejected'].includes(b.status):b.blockedUserId===userId?b.status==='Resolved':b.blockerUserIds.includes(userId)&&!b.acknowledgedAt&&isOpenBlocker(b));
 if(id==='peopleWaiting'){const people=new Map();for(const b of visible.filter(isOpenBlocker)){const row=people.get(b.blockedUserId)||{id:b.blockedUserId,blockedUserId:b.blockedUserId,blockerIds:[]};row.blockerIds.push(b.id);people.set(b.blockedUserId,row);}return [...people.values()];}
 throw new Error('Unknown blocker metric.');
}

export function blockerMetric(blockers,id,user){const rows=blockerMetricRows(blockers,id,user);return {...BLOCKER_METRICS[id],rows,value:rows.length};}
