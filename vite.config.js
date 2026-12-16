import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

// Pages refer to these by fixed URL, so ship them unhashed with static deployments.
const illustrations={name:'relay-illustrations',generateBundle(){for(const name of ['leave-getaway.png','timesheet-therapy.png'])this.emitFile({type:'asset',fileName:'assets/'+name,source:readFileSync(new URL('./assets/'+name,import.meta.url))});}};

// `--mode demo` builds the browser-only demo: no API server, database or SuperTokens.
export default defineConfig(({mode})=>{
  // Cloudflare's Git-connected Pages builds set CF_PAGES=1. They have no API
  // server, so a plain `npm run build` there must also produce the demo.
  const demo=mode==='demo'||process.env.CF_PAGES==='1';
  return {
    define:{__RELAY_DEMO__:JSON.stringify(demo)},
    plugins:[illustrations],
    resolve:{alias:demo?{'node:crypto':fileURLToPath(new URL('./src/demo/node-crypto.js',import.meta.url))}:{}},
    server:{host:'127.0.0.1',port:5173,proxy:demo?undefined:{'/api':'http://127.0.0.1:4173','/auth':'http://127.0.0.1:4173'}},
    publicDir:'frontend/public',
    build:{outDir:mode==='demo'?'demo/dist':'dist',emptyOutDir:true}
  };
});
