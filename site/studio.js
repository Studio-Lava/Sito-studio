'use strict';
const one = selector => document.querySelector(selector);
const menu = one('#nav');
const toggle = one('#toggle');
function openMenu(on) {
  menu.classList.toggle('open', on);
  toggle.setAttribute('aria-expanded', String(on));
  toggle.querySelector('span').textContent = on ? 'Chiudi' : 'Menu';
}
document.documentElement.classList.add('js');
toggle.addEventListener('click', () => openMenu(!menu.classList.contains('open')));
document.addEventListener('click', e => {
  if (!e.target.closest('header') || e.target.closest('header a')) openMenu(false);
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('header')) openMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    openMenu(false);
    toggle.focus();
  }
});
matchMedia('(max-width: 970px)').addEventListener('change', () => openMenu(false));

// Senza script le quattro sezioni sono già presenti in pagina e raggiungibili dai link.
const chapters=one('.choices');
if(chapters){
  const tabs=[...chapters.querySelectorAll('a')];
  const panels=tabs.map(a=>document.getElementById(a.hash.slice(1)));
  const chooser=document.createElement('select');
  chooser.className='chooser wrap';
  chooser.setAttribute('aria-label','Scegli un servizio');
  chapters.setAttribute('role','tablist');
  tabs.forEach((tab,i)=>{
    chooser.add(new Option(tab.textContent,tab.hash));
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panels[i].id);
    panels[i].setAttribute('role','tabpanel');
    panels[i].setAttribute('aria-labelledby',tab.id);
    panels[i].tabIndex=0;
    tab.addEventListener('click',e=>{
      if(e.altKey||e.shiftKey||e.metaKey||e.ctrlKey) return;
      e.preventDefault();
      select(i,true);
    });
    tab.addEventListener('keydown',e=>{
      const shortcuts={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1,' ':i};
      if(!Object.hasOwn(shortcuts,e.key)) return;
      const target=shortcuts[e.key];
      e.preventDefault();
      select(target,true);
      tabs[target].focus({preventScroll:true});
    });
  });
  chapters.after(chooser);
  chooser.addEventListener('change',()=>select(chooser.selectedIndex,true));
  function select(index,update){
    chooser.selectedIndex=index;
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',String(index===i));
      tab.tabIndex=index===i?0:-1;
      panels[i].hidden=index!==i;
    });
    if(update) {
      chapters.closest('.collection').scrollIntoView({block:'start'});
      if(location.hash!==tabs[index].hash){
        try{history.replaceState(null,'',tabs[index].hash)}catch{location.hash=tabs[index].hash;}
      }
    }
  }
  function loadArea(){
    const anchor=document.getElementById(location.hash.slice(1));
    const i=panels.indexOf(anchor?.closest('.spread'));
    if(i>=0 || !location.hash) select(Math.max(0,i),false);
    if(anchor?.matches('details')) anchor.open=true;
    if(i>=0) {
      const section=panels[i]===anchor?chapters.closest('.collection'):anchor;
      section.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  select(0,false);
  loadArea();
  window.addEventListener('hashchange',loadArea);
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const landscape=one('.landscape');
if(landscape){
  const play=one('.film button');
  const cover=landscape.parentElement;
  let paused=false, onScreen=true, scheduled=false;
  function showState(){
    play.hidden=motion.matches;
    const label=paused?'Riprendi movimento':'Pausa movimento';
    play.setAttribute('aria-label',label);
    play.title=label;
    play.classList.toggle('stopped',paused);
    landscape.classList.toggle('moving',!motion.matches);
    landscape.classList.toggle('paused',paused||!onScreen||document.hidden);
    if(motion.matches)landscape.style.removeProperty('--pan');
  }
  play.addEventListener('click',()=>{paused=!paused;showState()});
  motion.addEventListener('change',showState);
  document.addEventListener('visibilitychange',showState);
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{
    onScreen=items[0].isIntersecting;showState();
  }).observe(cover);
  window.addEventListener('scroll',()=>{
    if(scheduled||motion.matches||paused||!onScreen)return;
    scheduled=true;
    requestAnimationFrame(()=>{
      if(!paused&&!motion.matches)landscape.style.setProperty('--pan',Math.min(scrollY,cover.offsetHeight)*.10+'px');
      scheduled=false;
    });
  },{passive:true});
  showState();
}
if ('IntersectionObserver' in window && !motion.matches) {
  const watch = new IntersectionObserver(items => {
    for(const item of items) if(item.isIntersecting){
      const el=item.target;
      const delay=Array.from(el.parentElement.children).indexOf(el);
      if(el.matches('.stories article,.windows a')) el.style.setProperty('--step',(delay%3)*.10+'s');
      el.classList.add('rise');
      watch.unobserve(el);
    }
  },{threshold:.035});
  document.querySelectorAll('.block>.heading,#servizi .heading,.windows>a,.stories article,.principal,.profile,section.split>div:first-child,.article .copy,.handover-brief,.change-copy,.change-date .wrap,.end .invitation,.outlay,.insight,.cases-copy').forEach(el=>watch.observe(el));
}

// L’archivio e i testi delle news sono nel documento. Il solo frammento identifica l’articolo.
const search = one('#cerca');
if (search) {
  const section=one('.newsroom');
  const archivePanel=one('.archive');
  const features=[...section.querySelectorAll('.feature')];
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').trim();
  search.closest('label').hidden=false;
  const cards=()=>[...archivePanel.querySelectorAll('.stories article')];
  function filterNews(){
    const query=normalize(search.value);
    const all=cards();
    for(const item of all){
      const href=item.querySelector('a.story-link');
      const body=href?document.getElementById(href.hash.slice(1)):null;
      item.hidden=!normalize(item.textContent+' '+(body?.textContent||item.dataset.search||'')).includes(query);
    }
    one('#esito').textContent=all.every(el=>el.hidden)?'Nessun articolo trovato. Prova con un altro argomento.':'';
  }
  search.addEventListener('input',()=>{
    // Durante la ricerca e al ritorno all’elenco mantieni fermi i titoli selezionabili.
    archivePanel.classList.add('searched');
    filterNews();
  });
  function openNews(){
    const target=document.getElementById(location.hash.slice(1));
    const current=features.includes(target)?target:null;
    section.classList.toggle('in-article',!!current);
    one('.skip').setAttribute('href',current?'#'+current.id:'#contenuto');
    archivePanel.hidden=!!current;
    features.forEach(el=>{el.hidden=el!==current;});
    if(current) {
      current.focus({preventScroll:true});
      current.scrollIntoView({block:'start',behavior:'instant'});
    } else if (target?.id==='archivio' || target?.matches('.stories article')) {
      if(target.id==='archivio' || target.hidden){
        search.value='';
        filterNews();
      }
      target.scrollIntoView({block:'start',behavior:'instant'});
      target.focus({preventScroll:true});
    }
  }
  openNews();
  window.addEventListener('hashchange',openNews);
}
