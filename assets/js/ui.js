import { storage, dayLabel, now } from './services.js';
export const root=document.documentElement.dataset.root || '';
export const page=document.documentElement.dataset.page || '';
export const url=path=>path.startsWith('https://www.gob.pe/')?path:root+path;
export const params=new URLSearchParams(location.search);
export const esc=(value='')=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=name=>`<img class="icon" src="${root}assets/icons/ui/${esc(name)}.svg" width="20" height="20" alt="" data-ui-icon="${esc(name)}">`;
export const tile=name=>`<span class="icon-tile illustrated"><img src="${root}assets/icons/tiles/${esc(name)}.svg" width="48" height="48" alt="" data-icon="${esc(name)}"></span>`;
export const a=(path,text,style='')=>`<a href="${esc(url(path))}"${style?` class="${esc(style)}"`:''}>${esc(text)}</a>`;
export const btn=(path,text,style='')=>a(path,text,'btn '+style);
export const button=(text,attrs='',cls='btn')=>`<button class="${cls}" type="button" ${attrs}>${esc(text)}</button>`;
export const card=(s,cls='')=>`<div class="card pad ${cls}">${s}</div>`;
export const chip=(value,cls='')=>`<span class="tag ${cls}">${esc(value)}</span>`;
export const notice=(value,type='')=>`<p class="notice ${type}" role="${type==='error'?'alert':'status'}">${esc(value)}</p>`;
export const empty=(value)=>`<p class="empty">${esc(value)}</p>`;
export const actions=(...s)=>`<div class="actions">${s.join('')}</div>`;
export const grid=(s,n=2,cls='')=>`<div class="grid cols${n} ${cls}">${s.join('')}</div>`;
export const option=(value,label=value,selected='')=>`<option value="${esc(value)}"${value===selected?' selected':''}>${esc(label)}</option>`;
export const options=(items,selected='')=>items.map(v=>Array.isArray(v)?option(v[0],v[1],selected):option(v,v,selected)).join('');
export const select=(title,name,items,selected='',attrs='')=>`<label>${esc(title)}<select name="${esc(name)}" ${attrs}>${options(items,selected)}</select></label>`;
export const input=(title,name,type='text',attrs='')=>`<label>${esc(title)}<input name="${esc(name)}" type="${esc(type)}" ${attrs}></label>`;
export const check=(title,name,attrs='')=>`<label class="check"><input type="checkbox" name="${esc(name)}" ${attrs}>${esc(title)}</label>`;
export const table=(caption,headers,rows)=>`<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption class="sr-only">${esc(caption)}</caption><thead><tr>${headers.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const go=path=>location.assign(url(path));
export const formValues=form=>Object.fromEntries(new FormData(form));
export const optPlans=(catalog)=>catalog.plans.map(p=>[p.id,p.name]);
export const optCategories=(catalog)=>catalog.services.map(s=>[s.id,s.name]);
export function announce(value) {
  const box=document.querySelector('#toast');
  if (!box) return;
  clearTimeout(announce.timer);
  box.hidden=false; box.textContent=value;
  announce.timer=setTimeout(()=>{box.hidden=true;},4200);
}
export function showNotice(root,text,type='') {
  const dest=root.querySelector('[data-output]'); if (dest) dest.innerHTML=notice(text,type);
}
export function download(name,content) {
  const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url; link.download=name; document.body.append(link); link.click(); link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
export const watermark='DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL.';
export function sampleDocument(title,lines=[]) { return [watermark,'Acosta Concilia',title,'Fecha: '+dayLabel(now().slice(0,10)),'',...lines,'',watermark].join('\n'); }
export function modal(title,body,focusReturn=document.activeElement) {
  const d=document.createElement('dialog');
  d.setAttribute('aria-labelledby','overlay-title');
  d.innerHTML=`<div class="spread"><h2 id="overlay-title">${esc(title)}</h2><button type="button" class="icon-btn" aria-label="Cerrar ventana" data-close>${icon('close')}</button></div>${body}`;
  d.querySelector('[data-close]').addEventListener('click',()=>d.close());
  d.addEventListener('close',()=>{d.remove(); if(focusReturn?.isConnected) focusReturn.focus();});
  document.body.append(d); d.showModal();
  return d;
}
export async function confirmAction(title,text,action='Confirmar') {
  return new Promise(resolve=>{
    const d=modal(title,`<p>${esc(text)}</p>${actions(button('Volver','data-back','btn secondary'),button(action,'data-confirm'))}`);
    d.querySelector('[data-back]').addEventListener('click',()=>d.close());
    d.querySelector('[data-confirm]').addEventListener('click',()=>d.close('yes'));
    d.addEventListener('close',()=>resolve(d.returnValue==='yes'));
  });
}
export function toggleTheme() {
  const current=document.documentElement.dataset.theme;
  storage.set('theme',current==='dark'?'light':'dark');
  document.documentElement.dataset.theme=storage.get('theme','light');
  updateThemeButton();
}
export function updateThemeButton() {
  const dark=document.documentElement.dataset.theme==='dark';
  document.querySelectorAll('[data-theme-toggle]').forEach(b=>{
    b.innerHTML=icon(dark?'sun':'moon');
    b.setAttribute('aria-label',dark?'Cambiar a modo claro':'Cambiar a modo oscuro');
  });
}
export function openCookies() {
  const pref=storage.get('cookies',{functional:false});
  const d=modal('Preferencias de cookies',`<p>La demostración usa almacenamiento local. Analítica y publicidad están deshabilitadas.</p><form class="stack">
    ${check('Necesarias · activas','essential','checked disabled')}
    ${check('Funcionales opcionales · recordar búsquedas recientes','functional',pref.functional?'checked':'')}
    ${check('Analíticas · deshabilitadas','analytics','disabled')}
    ${check('Publicidad · deshabilitada','ads','disabled')}
    ${actions(button('Rechazar opcionales','data-cookie="off"','btn secondary'),button('Aceptar opcionales','data-cookie="on"','btn secondary'),'<button class="btn">Guardar preferencias</button>')}
  </form>`);
  const save=functional=>{
    storage.set('cookies',{functional}); if(!functional) storage.remove('recent-searches');
    d.close(); announce('Preferencias guardadas.');
  };
  d.querySelector('form').addEventListener('submit',e=>{e.preventDefault();save(e.target.elements.functional.checked);});
  d.querySelectorAll('[data-cookie]').forEach(b=>b.addEventListener('click',()=>save(b.dataset.cookie==='on')));
}

