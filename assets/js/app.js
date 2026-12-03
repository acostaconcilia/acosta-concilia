import { config, normalize, searchConflicts, findRecord, storage } from './services.js';
import { root, page, url, params, esc, icon, btn, a, chip, empty, notice, toggleTheme, updateThemeButton, openCookies } from './ui.js';

function initializeNav() {
  const nav=document.querySelector('#principal');
  const mobile=document.querySelector('.menu-toggle');
  const dropdowns=[...nav.querySelectorAll('details')];
  const close=()=>{nav.classList.remove('show'); mobile.setAttribute('aria-expanded','false'); mobile.setAttribute('aria-label','Abrir menú'); dropdowns.forEach(x=>x.open=false);};
  mobile.addEventListener('click',()=>{
    if(nav.classList.contains('show')){close();return;}
    nav.classList.add('show');
    mobile.setAttribute('aria-expanded','true');
    mobile.setAttribute('aria-label','Cerrar menú');
    nav.querySelector('a').focus();
  });
  dropdowns.forEach(d=>d.addEventListener('toggle',()=>{if(d.open) dropdowns.filter(x=>x!==d).forEach(x=>x.open=false);}));
  document.addEventListener('click',e=>{if(!e.target.closest('.header'))close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('show')){close();mobile.focus();}
    else if(e.key==='Escape'){
      const opened=dropdowns.find(d=>d.open);
      if (opened) {opened.open=false;opened.querySelector('summary').focus();}
    }
  });
  nav.querySelectorAll('a').forEach(link=>{ if(link.getAttribute('href')===root+page) link.setAttribute('aria-current','page'); });
}
async function finder(el) {
  const form=el.querySelector('form');
  const result=el.querySelector('.search-results');
  if (el.dataset.special==='true') for (const field of el.querySelectorAll('select')) {field.setAttribute('form','conflict-finder');}
  form.id='conflict-finder';
  const suggestions=el.querySelector('.chips');
  const getFilter=name=>form.elements[name]?.value||'';
  const render=async()=>{
    const query=getFilter('q').trim();
    result.innerHTML='<p role="status">Buscando conflictos de muestra…</p>';
    try {
      const catalog=await config();
      const matches=searchConflicts(catalog,{query,category:getFilter('category'),audience:getFilter('audience'),sort:getFilter('sort')});
      if(query && storage.get('cookies',{}).functional) {
        const sample=matches[0]?.name;
        if(sample) storage.set('recent-searches',[...new Set([sample,...storage.get('recent-searches',[])])].slice(0,5));
      }
      result.innerHTML=matches.length?`<p class="note">${matches.length} coincidencia(s). La clasificación requiere evaluación.</p>`+matches.slice(0,el.dataset.special==='true'?30:4).map(item=>{
        const service=findRecord(catalog.services,item.category);
        return `<article class="result-row spread"><div>${chip(service.name)}<h3>${esc(item.name)}</h3>${el.dataset.special==='true'?`<p>${esc(item.description)}</p>`:''}<p class="note">${esc(item.docs)}</p></div>${btn(item.route,'Ver servicio','secondary')}</article>`;
      }).join('')+`<p>${a('servicios/buscador.html?q='+encodeURIComponent(matches[0].name),'Abrir el buscador especializado')}</p>`:empty('No encontramos coincidencias. Prueba con otro término.')+btn('asistente.html','Hablar con Aco','violet');
    } catch {result.innerHTML=notice('El catálogo no está disponible. Reintenta la búsqueda cuando vuelva la conexión.','error');}
  };
  form.addEventListener('submit',e=>{e.preventDefault();render();});
  el.querySelectorAll('select').forEach(field=>field.addEventListener('change',render));
  suggestions.addEventListener('click',e=>{const b=e.target.closest('[data-suggest]');if(b){form.elements.q.value=b.dataset.suggest;render();}});
  const initial=params.get('q');
  if(initial) form.elements.q.value=initial.slice(0,180);
  const recent=storage.get('recent-searches',[]);
  if (storage.get('cookies',{}).functional && recent.length) {
    const summary=document.createElement('p');summary.className='note';summary.textContent='Búsquedas recientes (categorías): '+recent.join(' · ');
    suggestions.after(summary);
  }
  if(initial||el.dataset.special==='true') render();
}
function initializeHelp() {
  const el=document.querySelector('[data-help]'); if(!el)return;
  const fields=[el.querySelector('[data-help-query]'),el.querySelector('[data-help-category]')];
  const filter=()=>{
    let n=0;
    el.querySelectorAll('details').forEach(d=>{
      d.hidden=Boolean((fields[1].value&&fields[1].value!==d.dataset.topic)||!normalize(d.textContent).includes(normalize(fields[0].value)));
      if(!d.hidden) n++;
    });
    el.querySelector('[data-help-count]').textContent=n?n+' respuestas encontradas.':'No hay respuestas que coincidan.';
  };
  fields.forEach(x=>x.addEventListener('input',filter)); filter();
}
function initializeStages() {
  document.querySelectorAll('[data-stages]').forEach(stage=>{
    stage.addEventListener('click',e=>{
      const b=e.target.closest('[data-stage]'); if(!b)return;
      stage.querySelectorAll('[data-stage]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      stage.querySelectorAll('[data-stage-detail]').forEach(x=>x.hidden=x.dataset.stageDetail!==b.dataset.stage);
    });
  });
}
function initializeImages() {
  const unavailable=img=>{
    const backup=img.parentElement?.querySelector('[data-image-fallback]');
    if(!backup)return;
    img.hidden=true;
    backup.hidden=false;
  };
  document.addEventListener('error',e=>{
    if(e.target instanceof HTMLImageElement && e.target.hasAttribute('data-source-image'))unavailable(e.target);
  },true);
  for(const img of document.querySelectorAll('main img[data-source-image]')){
    if(img.complete && !img.naturalWidth)unavailable(img);
  }
  for (const img of document.querySelectorAll('main img:not([data-source-image])')) {
    const fallback=()=>{
      if(img.dataset.fallback)return;
      img.dataset.fallback='true';
      img.closest('picture')?.querySelector('source')?.remove();
      img.src=url('assets/images/respaldo.svg');
    };
    img.addEventListener('error',fallback);
    if(img.complete&&!img.naturalWidth) fallback();
  }
}
function initializeReveals() {
  if(!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const observer=new IntersectionObserver(entries=>{for(const entry of entries){
    if(entry.isIntersecting){entry.target.classList.add('js-reveal');observer.unobserve(entry.target);}
  }},{threshold:.12});
  document.querySelectorAll('main .section .heading,main .media-card').forEach(el=>observer.observe(el));
}
function widget(host) {
  if(['asistente.html','sala-virtual.html','checkout.html','pago-resultado.html'].includes(page))return;
  const box=document.createElement('div');
  box.className='aco-widget';
  box.innerHTML=`<div class="chat-pop" id="chat-flotante" hidden></div><button type="button" class="aco-fab" aria-expanded="false" aria-controls="chat-flotante"><img src="${root}assets/icons/aco.svg" alt="" width="35" height="35">Hablar con Aco</button>`;
  host.append(box);
  const fab=box.querySelector('button');const pop=box.querySelector('.chat-pop');let active=false;
  const close=(reset=false)=>{pop.hidden=true;fab.setAttribute('aria-expanded','false');fab.focus();if(reset){pop.replaceChildren();active=false;}};
  fab.addEventListener('click',async()=>{
    if(!pop.hidden){close();return;}
    pop.hidden=false;fab.setAttribute('aria-expanded','true');
    if(!active){
      pop.innerHTML='<div class="card pad" role="status">Preparando a Aco…</div>';
      try {
        const [features,catalog]=await Promise.all([import('./intake.js'),config()]);
        if(!pop.hidden){features.chat(pop,catalog,{close,minimize:()=>close(false)});active=true;}
      } catch {pop.innerHTML=notice('Aco no está disponible en este momento.','error')+btn('asistente.html','Ir al asistente','secondary');}
    }
    pop.querySelector('input,button')?.focus();
  });
  box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.stopPropagation();close();}});
}
const sections={
  assistant:'intake',start:'intake',wizard:'intake',
  directory:'tools',profile:'tools',room:'tools',signature:'tools',invite:'tools',contact:'tools',complaint:'tools',access:'tools',register:'tools',recovery:'tools',
  quote:'commerce',checkout:'commerce','payment-result':'commerce',books:'commerce',book:'commerce',cart:'commerce',panel:'panel'
};
async function mount(el) {
  const name=el.dataset.module;
  try {
    const [features,catalog]=await Promise.all([import('./'+sections[name]+'.js'),config()]);
    features.mount(name,el,catalog);
    el.dataset.state='ready';
  } catch (error) {
    el.dataset.state='error';
    console.error(error);el.innerHTML=notice('Esta herramienta no se pudo cargar. Si abriste el HTML directamente, usa la vista previa local mediante HTTP.','error')+btn('centro-ayuda.html','Abrir centro de ayuda','secondary');
  }
}
const visual=document.querySelector('#global-ui');
visual.innerHTML='<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>';
initializeNav(); updateThemeButton(); initializeHelp(); initializeStages(); initializeReveals(); initializeImages();
document.querySelectorAll('[data-finder]').forEach(finder);
document.querySelectorAll('[data-module]').forEach(mount);
document.querySelector('[data-year]').textContent=new Date().getFullYear();
document.addEventListener('click',e=>{
  if(e.target.closest('[data-theme-toggle]'))toggleTheme();
  if(e.target.closest('[data-cookies]'))openCookies();
});
const online=()=>document.body.classList.toggle('offline',!navigator.onLine);
online(); window.addEventListener('online',online); window.addEventListener('offline',online);
widget(visual);
const operatorBox=document.querySelector('[data-operator]');
if(operatorBox){
  import('./external.js').then(({portal})=>portal()).then(({operator})=>{
    if(!operator)return;
    const text=document.createElement('p');
    text.className='notice';
    text.textContent='Responsable del portal: '+operator.name+' · RUC '+operator.ruc+' · '+operator.email;
    operatorBox.append(text);
  });
}

