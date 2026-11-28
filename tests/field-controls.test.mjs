import {test} from 'node:test';
import assert from 'node:assert/strict';
import {valueControl,dateInputValue} from '../field-controls.js';
import {validateCustom,validateFields} from '../domain.mjs';
test('text is a multiline textarea and values are escaped',()=>{const html=valueControl({type:'text'},'line one\n<script>');assert.match(html,/<textarea/);assert.match(html,/line one\n&lt;script&gt;/);assert.equal(html.includes('Dropdown options'),false);});
test('dates render a native calendar input and normalize imported dates',()=>{assert.equal(dateInputValue('03/10/2026'),'2026-10-03');assert.match(valueControl({type:'date'},'03/10/2026'),/type="date"/);assert.match(valueControl({type:'date'},'03/10/2026'),/value="2026-10-03"/);});
test('dropdown controls preserve values until an allowed replacement is chosen',()=>{const html=valueControl({type:'select',options:['Ready','Done']},'Old');assert.match(html,/Old \(not in options\)/);assert.match(html,/value="Ready"/);const fields=validateFields([{id:'status',name:'State',type:'select',options:['Ready','Done']}]);assert.equal(validateCustom(fields,{status:'Ready'}).status,'Ready');assert.throws(()=>validateCustom(fields,{status:'Old'}),/allowed option/);});
