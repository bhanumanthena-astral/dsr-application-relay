export const DSR_TYPES=['Planning & Requirements','Design & Wireframing','Architecture & Tech Design','Development','QA & Testing','Delivery & Release','Project Management','TechOps & Support','Operations Execution','Content','Sales - Planning & Coordination','Sales - Calls & Demos','Client Meeting','Daily Standup','Internal Meeting / Sync','HR & Governance','IT Admin & Access','Finance','Administrative / Misc','Status Call','Research and Analysis','Marketing','Learning R&D','Other'];
export const DSR_STATUS=['Not started','In progress','On hold','Blocked','Completed','Recurring'];
export const DSR_PROJECTS=['Nxtagent Product','Client Bespoke Projects','HR Product','Sales Portal','Internal Tools','Learning & R&D','Internal Operations','Events & Sponsorships','Sales & Business Development'];
export const COMMON_TASKS=[{key:'standup',title:'Daily standup',taskType:'Daily Standup'},{key:'status',title:'Status call',taskType:'Status Call'}];
export const valueCategory=type=>['Marketing','Learning R&D','Research and Analysis'].includes(type)?'Unclassified':['Daily Standup','Status Call','Internal Meeting / Sync'].includes(type)?'NVA-Coord':['HR & Governance','IT Admin & Access','Finance','Administrative / Misc','Other'].includes(type)?'NVA-Admin':'VA';

export const DSR_SUBPROJECTS=['Interview Agent','Academic Agent','Skill Agent','Resume Agent','Viva Agent','Conversational Agent','Student Common Features','Admin Common Features','IRI','Holistic','SRM TDIP','Core HR Module','Hiring Module','Sales Portal','Super Admin','APTPO 2026','Governance','DSR Management','IT Admin','HR Ops','Finance Ops','Client Engagement','Lead Outreach','Sales Planning','Client Engagement- Ops','APSSDC','NxtAgent 2.0'];

// Additional values used by employee-sheet dropdowns pointing at Reference F3:F27 / G3:G26.
export const DSR_PROJECT_EXTRA=['Synexa','Nxtagent B2C Application'];
export const DSR_SUBPROJECT_EXTRA=['Conversational Agent/ Support','Marketing','Digital Marketing'];
export const DSR_PROJECT_OPTIONS=[...DSR_PROJECTS,...DSR_PROJECT_EXTRA];
export const DSR_SUBPROJECT_OPTIONS=[...DSR_SUBPROJECTS,...DSR_SUBPROJECT_EXTRA];
