import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../product.css';
import '../task-stepper.css';
import '../auth-motion.css';
import '../workspace.css';
import '../measured-workspace.css';
import '../task-clock.css';
import '../premium.css';
import '../pill-nav.css';
import '../employee-card.css';

// Set by vite.config.js; the demo code is dropped from normal builds.
const DEMO=__RELAY_DEMO__;
let DemoSignIn=null;
let superTokensReady=false;
async function initAuth(status){
  if(status.authProvider!=='supertokens'||superTokensReady)return;
  const [{default:SuperTokens},{default:Session}]=await Promise.all([import('supertokens-web-js'),import('supertokens-web-js/recipe/session')]);
  const recipes=[Session.init()];
  if(status.authFeatures?.google)recipes.push((await import('supertokens-web-js/recipe/thirdparty')).default.init());
  if(status.authFeatures?.emailOtp||status.authFeatures?.phoneOtp)recipes.push((await import('supertokens-web-js/recipe/passwordless')).default.init());
  SuperTokens.init({appInfo:{appName:'Relay',apiDomain:window.location.origin,websiteDomain:window.location.origin,apiBasePath:'/auth',websiteBasePath:'/auth'},recipeList:recipes});
  superTokensReady=true;
}
import '../dock-ui.css';
import '../project-board.css';

async function request(path,data){
  const response=await fetch(path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-Relay-Request':'1'}:{},body:data?JSON.stringify(data):undefined});
  if(!response.headers.get('content-type')?.includes('application/json'))throw new Error(`The workspace API returned an unexpected response (HTTP ${response.status}). Please try again in a moment.`);
  const result=await response.json();
  if(!response.ok){const error=new Error(result.error||'Something went wrong.');error.status=response.status;throw error;}
  return result;
}

function Skeleton(){
  return <div className="relay-skeleton" role="status" aria-label="Loading your workspace">
    <div className="relay-skeleton-top"><span className="skeleton-block logo"/><span className="skeleton-block search"/><span className="skeleton-block avatar"/></div>
    <div className="relay-skeleton-body"><aside className="relay-skeleton-nav"><span className="skeleton-block nav-title"/>{Array.from({length:3},(_,i)=><span className="skeleton-block nav-item" key={i}/>)}<span className="skeleton-block nav-title"/>{Array.from({length:2},(_,i)=><span className="skeleton-block nav-item" key={i}/>)}</aside>
      <main className="relay-skeleton-main"><span className="skeleton-block eyebrow"/><span className="skeleton-block heading"/><div className="relay-skeleton-metrics">{Array.from({length:4},(_,i)=><span className="skeleton-block metric-card" key={i}/>)}</div><span className="skeleton-block skeleton-panel"/><span className="skeleton-block skeleton-panel short"/></main>
    </div><span className="sr-only">Opening your workspace…</span>
  </div>;
}

function Auth({needsSetup,features={},onSuccess,onPending}){
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const [otp,setOtp]=useState(null);
  async function demoAction(path,data,then){setBusy(true);setError('');try{await request(path,data);await then();}catch(cause){setError(cause.message);}finally{setBusy(false);}}
  async function finish(){try{const companyId=sessionStorage.getItem('relay.company');onSuccess(await request('/api/workspace'+(companyId?'?companyId='+encodeURIComponent(companyId):'')));}catch(cause){if(cause.status===401){const state=await request('/api/auth-state',{});if(state.status==='pending'){onPending(state.email);return;}}throw cause;}}
  async function submit(event){
    event.preventDefault();setBusy(true);setError('');
    try{
      await request(needsSetup?'/api/setup':'/api/login',Object.fromEntries(new FormData(event.currentTarget)));
      await finish();
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function googleSignIn(){setBusy(true);setError('');try{const ThirdParty=(await import('supertokens-web-js/recipe/thirdparty')).default;window.location.href=await ThirdParty.getAuthorisationURLWithQueryParamsAndSetState({thirdPartyId:'google',frontendRedirectURI:window.location.origin+'/?authCallback=google'});}catch(cause){setError(cause.message);setBusy(false);}}
  async function emailCode(){setBusy(true);setError('');try{const Passwordless=(await import('supertokens-web-js/recipe/passwordless')).default;const email=document.getElementById('email').value;const result=await Passwordless.createCode({email});if(result.status!=='OK')throw new Error('Unable to send a code.');setOtp({deviceId:result.deviceId,preAuthSessionId:result.preAuthSessionId});}catch(cause){setError(cause.message);}finally{setBusy(false);}}
  async function verifyCode(event){event.preventDefault();setBusy(true);setError('');try{const Passwordless=(await import('supertokens-web-js/recipe/passwordless')).default;const result=await Passwordless.consumeCode({...otp,userInputCode:new FormData(event.currentTarget).get('code')});if(result.status!=='OK')throw new Error('Code invalid or expired.');await finish();}catch(cause){setError(cause.message);}finally{setBusy(false);}}
  if(otp)return <main className="auth-page"><section className="auth-shell"><div className="auth-left"><div className="auth-form-wrap"><form className="auth-form" onSubmit={verifyCode}><h1>Check your email</h1><p>Enter the one-time code sent to you.</p>{error&&<p role="alert" className="error">{error}</p>}<div className="field"><label htmlFor="code">Email code</label><input id="code" name="code" autoComplete="one-time-code" required/></div><button disabled={busy}>Verify and continue</button></form></div></div></section></main>;
  return <main className="auth-page"><section className="auth-shell"><div className="auth-left">
    <header className="auth-top"><div className="auth-brand"><div className="brand"><span className="brand-mark">✦</span><div>relay<small>WORK, WITHOUT THE WORKAROUNDS.</small></div></div></div><span className="auth-corner">A little less “any updates?”</span></header>
    <div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}>
      <div className="auth-symbol" aria-hidden="true">{needsSetup?'✦':'↗'}</div><h1>{needsSetup?'Make work make sense.':'Welcome back!'}</h1>
      <p className="subtitle">{needsSetup?'Create your Super Admin account to start your workspace.':'Sign in. Get things done. Log off at a reasonable hour.'}</p>
      {error&&<div role="alert"><p className="error">{error}</p></div>}
      {needsSetup&&<div className="field"><label htmlFor="name">Your full name</label><input id="name" name="name" autoComplete="name" required/></div>}
      <div className="field"><label htmlFor="email">Work email</label><input id="email" name="email" type="email" autoComplete="email" required/></div>
      <div className="field"><label htmlFor="password">Password</label><div className="password-wrap"><input id="password" name="password" type={showPassword?'text':'password'} minLength={needsSetup?12:1} maxLength={128} autoComplete={needsSetup?'new-password':'current-password'} placeholder={needsSetup?'At least 12 characters':'Enter your password'} required/><button type="button" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?'Hide':'Show'}</button></div></div>
      <button type="submit" disabled={busy}>{busy?'Please wait…':needsSetup?'Create your workspace':'Sign in to your workspace'} <span aria-hidden="true">→</span></button>
      {!needsSetup&&features.google&&<button type="button" onClick={googleSignIn} disabled={busy}>Continue with Google</button>}
      {!needsSetup&&features.emailOtp&&<button type="button" onClick={emailCode} disabled={busy}>Email me a sign-in code</button>}
      {DEMO&&DemoSignIn&&<DemoSignIn busy={busy} onPick={credentials=>demoAction('/api/login',credentials,finish)} onReset={()=>{if(confirm('Reset the demo? Everything you changed in this browser will be replaced with the original sample data.'))demoAction('/api/demo/reset',{},()=>{sessionStorage.removeItem('relay.company');location.reload();});}}/>}
      <div className="auth-or">ONE ACCOUNT. YOUR WORKSPACE.</div><div className="sso-info">Your access follows your account, not a role switch.</div>
      <p className="auth-help">{needsSetup?'You’ll create companies, admins, and your team after setup.':'Need an account? Ask your company admin or manager.'}<br/>{DEMO?'Demo · Saved in this browser':'Local server · Password-protected workspace'}</p>
    </form></div><footer className="auth-footer"><span>© {new Date().getFullYear()} Relay</span><span>English</span></footer>
  </div><aside className="auth-art"><div className="art-label">✦ FOR TEAMS WITH ACTUAL WORK TO DO</div><h2>Do the work.<br/>Skip the meeting<br/>about the work.</h2><p>Projects, people, and progress in one place. Because “just circling back” isn’t a personality.</p><div className="iso-scene"><div className="iso-grid">{Array.from({length:16},(_,i)=><span className="iso-tile" key={i}/>)}</div><div className="hero-tile">✦</div><div className="small-tile">✓</div></div><div className="auth-art-footer">LESS CHASING. MORE DOING.</div></aside></section></main>;
}

function Workspace({workspace,onSignedOut}){
  const [error,setError]=useState('');
  const [ready,setReady]=useState(false);
  useEffect(()=>{let active=true,stopWatching;import('../ui.js').then(({mountWorkspace})=>{if(active){stopWatching=mountWorkspace(workspace,onSignedOut);setReady(true);}}).catch(cause=>setError(cause.message));return()=>{active=false;stopWatching?.();import('../employee-card.js').then(({clearEmployeeCard,clearGlobalEmployeeCard})=>{clearEmployeeCard();clearGlobalEmployeeCard();});document.body.classList.remove('workspace-session');};},[]);
  return <><div id="app"/>{!ready&&(error?<main className="loading-screen" role="alert">Unable to open the workspace: {error}</main>:<Skeleton/>)}</>;
}

function App(){
  const [state,setState]=useState({screen:'loading',needsSetup:false,workspace:null,error:'',features:{}});
  useEffect(()=>{let active=true;(async()=>{try{const status=await request('/api/status');if((status.apiRevision||0)<2)throw new Error('The Relay server is running an older version. Restart npm start (or npm run server), then reload this page.');await initAuth(status);if(status.needsSetup){if(active)setState({screen:'auth',needsSetup:true,features:status.authFeatures});return;}try{if(new URLSearchParams(location.search).get('authCallback')==='google'){const ThirdParty=(await import('supertokens-web-js/recipe/thirdparty')).default;const result=await ThirdParty.signInAndUp();history.replaceState(null,'',location.pathname);if(result.status!=='OK')throw new Error('Google sign-in did not complete.');}const companyId=sessionStorage.getItem('relay.company');const workspace=await request('/api/workspace'+(companyId?'?companyId='+encodeURIComponent(companyId):''));if(active)setState({screen:'workspace',workspace});}catch(cause){if(cause.status===401&&status.authProvider==='supertokens'){try{const authState=await request('/api/auth-state',{});if(authState.status==='pending'){if(active)setState({screen:'pending',email:authState.email});return;}}catch{}}if(active)setState(cause.status===401?{screen:'auth',needsSetup:false,features:status.authFeatures}:{screen:'error',error:cause.message});}}catch(cause){if(active)setState({screen:'error',error:cause.message});}})();return()=>{active=false;};},[]);
  if(state.screen==='loading')return <Skeleton/>;
  if(state.screen==='error')return <main className="loading-screen" role="alert"><div><h2>The workspace server is unavailable.</h2><p>{state.error}</p><button onClick={()=>location.reload()}>Try again</button></div></main>;
  if(state.screen==='pending')return <main className="loading-screen"><div><h2>Access request pending</h2><p>{state.email} is signed in, but a Relay admin must approve access before you can open projects or timesheets.</p><button onClick={()=>location.reload()}>Check again</button></div></main>;
  if(state.screen==='auth')return <Auth needsSetup={state.needsSetup} features={state.features} onSuccess={workspace=>setState({screen:'workspace',workspace})} onPending={email=>setState({screen:'pending',email})}/>;
  return <Workspace workspace={state.workspace} onSignedOut={()=>setState({screen:'auth',needsSetup:false})}/>;
}

if(DEMO){
  await Promise.all([import('./demo/install.js'),import('./demo/demo.css')]);
  DemoSignIn=(await import('./demo/DemoSignIn.jsx')).default;
}
createRoot(document.getElementById('root')).render(<App/>);
