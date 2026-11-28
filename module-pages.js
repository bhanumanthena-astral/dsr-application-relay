export function modulePage(type){
 const leave=type==='leave';
 const title=leave?'Even the leave system is on leave.':'Your timesheet is undergoing therapy.';
 const subtitle=leave?"We're not sure when it's coming back. Apparently, it is having some work-life balance":'Apparently, the red bloodbath in your spreadsheets was too traumatic for even a time-tracking system to handle.';
 return `<section class="away-module" aria-labelledby="away-title">
  <header class="away-module-header"><span class="away-module-label"><i data-lucide="${leave?'calendar-heart':'timer'}"></i>${leave?'Leave':'Timesheet'}</span><span class="away-status"><span></span>${leave?'Out of office':'Taking a breather'}</span></header>
  <div class="away-module-content"><div class="away-copy"><h1 id="away-title">${title}</h1><p>${subtitle}</p></div>
  <figure class="away-art"><img src="/assets/${leave?'leave-getaway':'timesheet-therapy'}.png" width="1448" height="1086" alt="${leave?'A relaxed notebook on a beach lounger while its assistant waits with luggage.':'A worried timesheet notebook talking to a friendly therapist in pastel armchairs.'}" decoding="async" fetchpriority="high"></figure>
  </div>
 </section>`;
}
