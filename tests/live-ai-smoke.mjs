// Optional live integration check. Requires the isolated preview server on 4174.
// Sends only generic tracker requirements; consumes model API usage.
const base='http://127.0.0.1:4174';
const login=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Relay-Request':'1'},body:JSON.stringify({email:'review.owner@example.test',password:'Relay-Review-Only-2026'})});
if(!login.ok)throw new Error('Start the isolated review server first.');
const cookie=login.headers.get('set-cookie').split(';')[0];
const workspace=await(await fetch(base+'/api/workspace',{headers:{Cookie:cookie}})).json();
const response=await fetch(base+'/api/ai/draft',{method:'POST',headers:{'Content-Type':'application/json','X-Relay-Request':'1',Cookie:cookie},body:JSON.stringify({projectId:workspace.projects[0].id,prompt:'Create a small QA release tracker with severity options Critical, Major, Minor and an environment dropdown with Dev, QA, Production. Suggest two generic features for login and reporting.'})});
const result=await response.json();if(!response.ok){console.log(JSON.stringify({ok:false,status:response.status,error:result.error}));process.exitCode=1;}else console.log(JSON.stringify({ok:true,name:result.name,fields:result.fields.length,rows:result.rows.length,source:result.source}));
