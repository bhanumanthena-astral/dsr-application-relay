// Answers the app's own /api/ requests inside the browser, so the UI needs no changes.
import {createDemoBackend} from './backend.js';
import {BrowserStore,browserSession} from './store.js';
import {createDemoDatabase} from './seed.js';

const handle=createDemoBackend({store:new BrowserStore(createDemoDatabase),session:browserSession}),network=window.fetch.bind(window);
window.fetch=async(input,options={})=>{
 const url=new URL(input instanceof Request?input.url:input,location.href);
 if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return network(input,options);
 const {status,data}=await handle(url.pathname+url.search,options);
 return Response.json(data,{status});
};
