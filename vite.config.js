import {defineConfig} from 'vite';

export default defineConfig({
  server:{host:'127.0.0.1',port:5173,proxy:{'/api':'http://127.0.0.1:4173','/auth':'http://127.0.0.1:4173'}},
  publicDir:'frontend/public',
  build:{outDir:'dist',emptyOutDir:true}
});
