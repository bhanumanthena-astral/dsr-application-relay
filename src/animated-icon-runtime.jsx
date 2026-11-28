import React from 'react';
import {createRoot} from 'react-dom/client';

const files=import.meta.glob('./animated-icons/*.tsx',{eager:true});
const icons=Object.fromEntries(Object.entries(files).map(([path,module])=>{
  const name=path.split('/').at(-1).replace('.tsx','');
  return [name,module[Object.keys(module).find(key=>key!=='animations'&&!key.endsWith('Icon'))]];
}));
const aliases={
  'arrow-up-right':'arrow-right','building-2':'layers-2','calendar-heart':'calendar-days',
  'chart-pie':'chart-column','chart-no-axes-combined':'chart-column','circle-dashed':'circle-check',
  'code-xml':'terminal','columns-3':'layout-dashboard','database':'file-text',
  'file-spreadsheet':'file-text','filter':'list-filter','folder-kanban':'folder',
  'hash':'message-square','inbox':'mail','layout-grid':'layout-dashboard',
  'list-todo':'list','message-square-reply':'reply','messages-square':'message-square',
  'scan-line':'search','settings-2':'settings','user-plus':'user-round',
  'user-round-check':'user-round','user-round-plus':'user-round',
};
const mounted=new Map();
export function getAnimatedIcon(name){return icons[aliases[name]||name]||icons.circle-check;}

export function clearAnimatedIcons(){for(const root of mounted.values())root.unmount();mounted.clear();}

export function mountAnimatedIcons(container=document){
  for(const [node,root] of mounted)if(!node.isConnected){root.unmount();mounted.delete(node);}
  container.querySelectorAll('[data-lucide]').forEach(node=>{
    const name=node.dataset.lucide,Icon=icons[aliases[name]||name];
    if(!Icon){console.warn(`Animate UI icon unavailable: ${name}`);return;}
    const host=document.createElement('span');
    host.className='animated-icon';
    host.setAttribute('aria-hidden','true');
    node.replaceWith(host);
    const root=createRoot(host);
    mounted.set(host,root);
    root.render(<Icon size={16} className="lucide" animateOnHover animateOnTap />);
  });
}
