export function setupLoginMotion(){
 const art=document.querySelector('.auth-art');if(!art)return;
 let preference;try{preference=localStorage.getItem('relay.loginMotion');}catch{}
 let paused=preference==='off'||(preference!=='on'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const button=document.createElement('button');button.type='button';button.className='motion-toggle';
 function sync(){art.classList.toggle('motion-paused',paused);button.textContent=paused?'▶ Play animation':'Ⅱ Pause animation';button.setAttribute('aria-pressed',String(!paused));button.setAttribute('aria-label',paused?'Play login animation':'Pause login animation');}
 button.onclick=()=>{paused=!paused;try{localStorage.setItem('relay.loginMotion',paused?'off':'on');}catch{}sync();};
 art.append(button);sync();
}
