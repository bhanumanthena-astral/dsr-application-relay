const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dateInputValue(value){const raw=String(value??'').trim();if(/^\d{4}-\d{2}-\d{2}$/.test(raw))return raw;const match=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return match?`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`:'';}
export function valueControl(field,value='',attributes=''){
 const required=field.required?' required':'';
 if(field.type==='select')return `<select ${attributes}${required}><option value="">Select an option</option>${value&&!field.options.includes(value)?`<option value="${escape(value)}" selected>${escape(value)} (not in options)</option>`:''}${field.options.map(option=>`<option value="${escape(option)}" ${option===value?'selected':''}>${escape(option)}</option>`).join('')}</select>`;
 if(field.type==='text')return `<textarea ${attributes} rows="2" maxlength="2000"${required}>${escape(value)}</textarea>`;
 return `<input ${attributes} type="${field.type==='date'?'date':'number'}" ${field.type==='number'?'step="any"':''} value="${escape(field.type==='date'?dateInputValue(value):value)}"${required}>`;
}
