const $=id=>document.getElementById(id);
const themes={paper:100,soft:96,night:92};

export function setupAppearance(){
 const root=document.documentElement,light=$('paper-light');
 let day=localStorage.getItem('margin-day')==='paper'?'paper':'soft';
 let theme=localStorage.getItem('margin-night')==='1'?'night':day;
 function applyLight(level){
  light.value=level;
  $('light-value').value=light.value+'%';
  root.style.setProperty('--paper-light',light.value+'%');
 }
 function applyTheme(next){
  theme=next;
  if(next!=='night')day=next;
  root.dataset.tone=theme;
  root.classList.toggle('night',theme==='night');
  $('night').setAttribute('aria-pressed',theme==='night');
  for(const button of document.querySelectorAll('[data-theme]')){
   button.setAttribute('aria-pressed',button.dataset.theme===theme);
  }
  applyLight(localStorage.getItem('margin-light-'+theme)||themes[theme]);
 }
 function remember(next){
  applyTheme(next);
  localStorage.setItem('margin-day',day);
  localStorage.setItem('margin-night',theme==='night'?'1':'0');
 }
 light.oninput=()=>{
  applyLight(light.value);
  localStorage.setItem('margin-light-'+theme,light.value);
 };
 for(const button of document.querySelectorAll('[data-theme]'))button.onclick=()=>remember(button.dataset.theme);
 $('night').onclick=()=>remember(theme==='night'?day:'night');
 $('reset-appearance').onclick=()=>{
  for(const name of Object.keys(themes))localStorage.removeItem('margin-light-'+name);
  remember('soft');
 };
 applyTheme(theme);
}
