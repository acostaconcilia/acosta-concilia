
import { params, root, esc, showNotice, notice } from './ui.js';
export const meet='https://meet.google.com/';
export const zoom='https://zoom.us/join';
export function externalLink(href,label,cls='btn secondary'){
  return `<a class="${cls}" href="${esc(href)}" rel="noopener noreferrer" target="_blank">${esc(label)}</a>`;
}
export function meetingLink(raw) {
  try {
    const url=new URL(raw.trim());
    if(url.protocol!=='https:'||url.username||url.password||url.port) return null;
    if(url.hostname==='meet.google.com'&&/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i.test(url.pathname))
      return {url:url.origin+url.pathname,provider:'Google Meet'};
    if(/^(?:[a-z0-9-]+\.)?zoom\.us$/.test(url.hostname)&&/^\/j\/\d{9,11}\/?$/.test(url.pathname)){
      const code=url.searchParams.get('pwd');
      url.search=''; url.hash='';
      if(code && /^[\w.-]{1,150}$/.test(code))url.searchParams.set('pwd',code);
      return {url:url.href,provider:'Zoom'};
    }
  } catch { /* The input must be a valid meeting URL. */ }
  return null;
}
export function mountMeeting(el){
  const form=el.querySelector('[data-meeting-form]');
  if(!form)return;
  const output=el.querySelector('[data-meeting-link]');
  const draw=(meeting)=>{
    output.innerHTML=meeting?externalLink(meeting.url,'Entrar por '+meeting.provider,'btn'):'';
  };
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const target=meetingLink(form.elements.meeting.value);
    draw(target);
    showNotice(el,target?'El enlace está listo para abrir. Se abrirá en otra pestaña.':'Usa un enlace de invitación de Google Meet o Zoom con HTTPS.',target?'success':'error');
  });
}
let portalPromise;
export async function portal(){
  if(!portalPromise)portalPromise=fetch(root+'assets/data/portal-status.json', {headers:{Accept:'application/json'},cache:'no-store'})
    .then(async r=>r.ok&&r.headers.get('content-type')?.includes('application/json')?r.json():null)
    .catch(()=>null);
  return await portalPromise || {google:false,account:null,payments:[]};
}
export async function mountGoogle(el){
  const data=await portal();
  const place=el.querySelector('[data-google]');if(!place)return;
  const result=params.get('acceso');
  if(data.account){
    place.innerHTML=`<p><strong>${esc(data.account.name||'Cuenta de Google')}</strong></p><button type="button" class="btn secondary" data-signout>Cerrar sesión de Google</button>`;
    place.querySelector('[data-signout]').addEventListener('click',async()=>{
      const response=await fetch(root+'api/account/signout',{method:'POST',headers:{'X-Portal-Action':'logout'}}).catch(()=>null);
      if(response?.ok)location.assign(root+'acceso.html');
    });
  } else if(data.google) {
    place.innerHTML=`<a class="google-entry" href="${root}api/account/google/start"><img src="${root}assets/icons/google.svg" alt="" width="18" height="18">Continuar con Google</a>`;
  } else {
    place.innerHTML=`<div class="google-entry google-unavailable"><img src="${root}assets/icons/google.svg" alt="" width="18" height="18">Acceso con Google</div><p class="note">Disponible en el portal con cuenta conectada.</p>`;
  }
  if(result==='error')place.insertAdjacentHTML('beforeend',notice('No pudimos completar el acceso. Inténtalo nuevamente.','error'));
}

