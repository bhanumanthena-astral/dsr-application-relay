import React from 'react';
import {DEMO_ACCOUNTS,DEMO_PASSWORD} from './accounts.js';

export default function DemoSignIn({busy,onPick,onReset}){
  return <section className="demo-signin" aria-label="Demo accounts">
    <strong>Try a demo account</strong>
    <div className="demo-accounts">{DEMO_ACCOUNTS.filter(account=>account.label).map(account=><button type="button" key={account.key} disabled={busy} onClick={()=>onPick({email:account.email,password:DEMO_PASSWORD})}>{account.label}</button>)}</div>
    <p>Sample data only. Changes are saved in this browser. <button type="button" className="demo-reset" disabled={busy} onClick={onReset}>Reset demo data</button></p>
  </section>;
}
