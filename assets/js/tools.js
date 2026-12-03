import { auth, dateTime, findRecord, id, normalize, notify, now, profileAvailability, roles, storage } from './services.js';
import { a, actions, announce, btn, button, card, check, chip, confirmAction, download, empty, esc, formValues, go, grid, icon, input, modal, notice, optCategories, params, sampleDocument, select, showNotice, url, watermark } from './ui.js';

import { mountGoogle, externalLink, meet, zoom, mountMeeting } from './external.js';
import { directoryPublic, publicResources, professionalCard } from './public-resources.js';

const roomAccess=()=>`<div class="card pad meeting-tools">
  <h2>Conéctate a tu reunión</h2><p>Abre tu invitación o entra a la plataforma para usar el código de la reunión.</p>
  <div class="meeting-grid">
    <a class="btn secondary meeting-link" href="${meet}" target="_blank" rel="noopener noreferrer"><img src="${url('assets/icons/meet.svg')}" alt="" width="46" height="42">Abrir Google Meet</a>
    <a class="btn secondary meeting-link" href="${zoom}" target="_blank" rel="noopener noreferrer"><img src="${url('assets/icons/zoom.svg')}" alt="" width="46" height="42">Entrar a Zoom</a>
  </div><form class="meeting-form" data-meeting-form>${input('Enlace de tu invitación','meeting','url','maxlength="320" required autocomplete="off" placeholder="https://meet.google.com/…"')}<button class="btn">Preparar enlace</button></form>
  <div data-output></div><div class="launch-bar" data-meeting-link></div>
  ${actions(externalLink('https://meet.google.com/new','Crear una reunión en Meet','btn ghost'))}</div>`;
const roleOptions=Object.entries(roles).map(([id,r])=>[id,r.label]);
function enter(role) { if(auth.enter(role)) go('panel/'+role+'.html'); }
function access(el) {
  el.innerHTML=`<div class="card login-banner"><div class="pad"><span class="kicker">Cuenta personal</span><h2>Ingresa a Acosta Concilia</h2><p>Abre tu sesión para identificarte en el portal.</p><div data-google><p role="status">Consultando opciones de acceso…</p></div></div><img class="login-picture" src="${url('assets/images/civil-820.webp')}" alt="" width="820" height="484"></div><h2>Explora el portal</h2>`+grid(roleOptions.map(([key,label])=>card(`<h2>${esc(label)}</h2><p>${esc(roles[key].name)}</p>${button('Explorar como '+label.toLowerCase(),`data-role="${key}"`)}`)),4)+card(`<h2>Acceso con perfil de prueba</h2><p class="note">Selecciona un perfil y usa el código de muestra <strong>DEMO-AC</strong>.</p><form class="stack">${select('Usuario de muestra','role',roleOptions)}${input('Código de acceso de muestra','pass','password','required maxlength="12" autocomplete="off" placeholder="DEMO-AC"')}${actions(button('Mostrar código','data-show','btn secondary'),'<button class="btn">Ingresar</button>')}</form><div data-output></div>${actions(a('registro.html','Probar registro'),a('recuperar-clave.html','Recuperar acceso'),a('invitacion.html','Acceder como parte invitada'))}`);
  mountGoogle(el);
  el.querySelectorAll('[data-role]').forEach(b=>b.addEventListener('click',()=>enter(b.dataset.role)));
  const form=el.querySelector('form');
  form.addEventListener('submit',e=>{e.preventDefault();if(form.elements.pass.value==='DEMO-AC')enter(form.elements.role.value);else showNotice(el,'Utiliza el código ficticio DEMO-AC.','error');});
  el.querySelector('[data-show]').addEventListener('click',e=>{
    const field=form.elements.pass;field.type=field.type==='password'?'text':'password';
    e.target.textContent=field.type==='password'?'Mostrar código':'Ocultar código';
  });
}
function fictitiousEmail() { return select('Correo ficticio','email',['usuario@example.test','contacto@example.test','equipo@example.test']); }
function register(el) {
  const selected=Object.hasOwn(roles,params.get('rol'))?params.get('rol'):'cliente';
  el.innerHTML=card(`<form class="stack">${select('Tipo de cuenta','role',roleOptions,selected)}${select('Nombre de ejemplo','name',['Persona Ejemplo A','Persona Ejemplo B','Empresa Ejemplo Norte'])}${fictitiousEmail()}${check('Mostrar recordatorios dentro de la demostración','updates','checked')}${check('Acepto las condiciones de demostración.','accept','required')}${a('legal/terminos.html','Consultar condiciones')}<button class="btn">Crear perfil de muestra</button></form><div data-output></div>`,'form-shell');
  el.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    const {role,name,email,updates}=formValues(e.target);
    storage.set('account:'+role,{name,email,updates:Boolean(updates)},true);
    enter(role);
  });
}
function recovery(el) {
  el.innerHTML=card(`<form class="stack">${fictitiousEmail()}<button class="btn">Simular recuperación</button></form><div data-output></div>${actions(btn('acceso.html','Volver al acceso','secondary'))}`,'form-shell');
  el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();showNotice(el,'La recuperación de muestra quedó registrada. Ingresa con el código de prueba DEMO-AC.','success');});
}
function feedback(el,type) {
  const complaint=type==='complaint';
  const kind=complaint?['Reclamo de muestra','Queja de muestra']:['Ayuda con expedientes','Pagos de prueba','Accesibilidad','Biblioteca','Canales institucionales'];
  const props=complaint?['Reserva de muestra','Pago de prueba','Compra de muestra']:['Seguimiento de caso simulado','Ayuda para probar la plataforma','Consulta institucional de ejemplo'];
  el.innerHTML=card(`<form class="stack"><h2>${complaint?'Hoja ficticia de reclamación':'Consulta de muestra'}</h2>
    ${select('Nombre de ejemplo','name',['Persona Ejemplo A','Persona Ejemplo B'])}${fictitiousEmail()}${select('Tipo','kind',kind)}
    ${select('Asunto','subject',props)}${select('Mensaje demostrativo','message',['Deseo conocer el siguiente paso de la demostración.','Quiero revisar el resultado de un proceso ficticio.','Necesito orientación sobre las opciones del portal de prueba.'])}${complaint?select('Pedido de ejemplo','request',['Aclaración','Revisión de un resultado de prueba']):''}
    ${check('Confirmo que esta consulta utiliza datos ficticios.','agree','required')}
    <button class="btn">${complaint?'Registrar reclamación de prueba':'Registrar consulta de prueba'}</button></form><div data-output></div>`,'form-shell');
  el.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();const values=formValues(e.target);delete values.agree;
    const key=complaint?'complaints':'tickets';const record={...values,id:id(complaint?'REC':'CON'),date:now()};
    storage.set(key,[record,...storage.get(key,[])]);
    showNotice(el,'Registro local completado. Código de muestra: '+record.id+'.','success'); e.target.reset();
  });
}
function directory(el,catalog) {
  if(params.get('vista')!=='prueba'){directoryPublic(el);return;}
  const rows=catalog.profiles.map(p=>({...p,availability:profileAvailability(p)}));
  const lists=k=>[...new Set(rows.map(p=>p[k]))];
  el.innerHTML=card(`<form class="grid cols4">${select('Especialidad','category',[['','Todas'],...optCategories(catalog)])}
     ${select('Modalidad','mode',[['','Todas'],...lists('mode')])}${select('Disponibilidad','availability',[['','Todas'],...lists('availability')])}${select('Región','region',[['','Todas'],...lists('region')])}</form>`)+`<p role="status"></p><div data-results></div>`;
  const f=el.querySelector('form');
  const render=()=>{
    const filters=formValues(f);
    const result=rows.filter(p=>Object.entries(filters).every(([key,value])=>!value||p[key]===value));
    el.querySelector('[role=status]').textContent=result.length+' perfiles ficticios';
    el.querySelector('[data-results]').innerHTML=result.length?grid(result.map(p=>personCard(p,catalog,false)),3):empty('No encontramos perfiles con estos filtros.');
  };
  f.addEventListener('change',render);render();
}
function personCard(p,catalog,detail) {
  const service=findRecord(catalog.services,p.category);
  return card(`<div class="person"><span class="avatar" aria-hidden="true">${esc(p.initials)}</span><div>${chip('Perfil ficticio')}<h2>${esc(p.name)}</h2></div></div>
  <p>${esc(service.name)} · ${esc(p.region)} · ${esc(p.mode)}</p><p>${esc(p.bio)}</p><p class="note">Disponibilidad de muestra: ${esc(profileAvailability(p))}.</p>
  ${actions(detail?btn('conciliadores.html','Volver al directorio','secondary'):btn('perfil-conciliador.html?id='+encodeURIComponent(p.id),'Ver perfil','secondary'),btn('panel/calendario.html?perfil='+encodeURIComponent(p.id),'Solicitar cita de prueba'))}`);
}
async function profile(el,catalog) {
  if (!findRecord(catalog.profiles,params.get('id'))) {
    try {
      const {professionals}=await publicResources(); const item=findRecord(professionals,params.get('id'));
      if(item){el.innerHTML=professionalCard(item,true)+actions(btn('conciliadores.html','Volver al directorio','ghost'));return;}
    } catch { /* Recover using the directory link. */ }
  }
  const p=findRecord(catalog.profiles,params.get('id'));
  el.innerHTML=p?personCard(p,catalog,true):empty('Selecciona un perfil ficticio en el directorio.')+btn('conciliadores.html','Abrir directorio');
}
function invite(el) {
  const known='INV-DEMO-1001';
  const stages=['Preparada','Pendiente de revisión','Enviada en simulación','Recibida en simulación','Respondida','Pendiente','Reprogramada'];
  let open=params.get('codigo')===known;
  function draw() {
    const record=storage.get('invitation',{stage:'Recibida en simulación',choice:null});
    el.innerHTML=card(`<h2>Invitación de muestra</h2><p>Usa el código <strong>${known}</strong> para ensayar la respuesta. Accederás a información general del proceso.</p>
      <form class="stack">${input('Código de invitación','code','text','required autocomplete="off" maxlength="20" placeholder="INV-DEMO-1001"')}<button class="btn">Consultar invitación</button></form><div data-output></div>
      ${open?`<hr><h3>Consulta de la invitación</h3><p>Elige una respuesta de demostración. El resultado solo se registra localmente.</p><p>Estado: ${chip(record.stage)}</p><p>${esc(record.choice||'Todavía puedes elegir una respuesta.')}</p>
        <details><summary>Ver estados de la invitación</summary><ol>${stages.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></details>
        ${actions(button('Confirmar participación','data-choice="Respondida"'),button('Dejar pendiente','data-choice="Pendiente"','btn secondary'),button('Solicitar reprogramación','data-choice="Reprogramada"','btn secondary'),btn('contacto.html','Solicitar orientación','ghost'))}`:''}
      ${actions(a('centro-ayuda.html','Centro de ayuda'))}`,'form-shell');
    el.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();if(e.target.elements.code.value.trim().toUpperCase()!==known){showNotice(el,'Usa el código de invitación de muestra indicado.','error');return;}open=true;draw();el.querySelector('h3').tabIndex=-1;el.querySelector('h3').focus();
    });
    el.querySelectorAll('[data-choice]').forEach(b=>b.addEventListener('click',()=>{
      const stage=b.dataset.choice;storage.set('invitation',{stage,choice:b.textContent});notify.add('Invitación de prueba: '+stage,'invitacion.html');draw();showNotice(el,'Respuesta de muestra registrada.','success');
    }));
  }
  draw();
}
const samples=['Hola. Traje los antecedentes de ejemplo.','Deseo revisar el documento de muestra.','¿Podemos verificar la fecha de la cita?','Gracias por la orientación.'];
export const demoMessages=samples;
function room(el,catalog) {
  const code=storage.get('room-case','DEMO-AC-2026-0001',true);
  const ids=[['mic','Micrófono'],['video','Cámara'],['screen','Compartir pantalla'],['hand','Levantar la mano']];
  el.innerHTML=roomAccess()+'<details class="card pad stage-view pay-options" data-practice><summary>Practicar controles de sala</summary>'+grid([
    `<div class="video-stage"><div class="video-tile main"><span class="avatar">LC</span><strong>Conciliadora de muestra</strong><span class="note">Participante ficticia</span></div>${grid(['Parte Ejemplo A','Parte Ejemplo B'].map((n,i)=>`<div class="video-tile"><span class="avatar">${i?'B':'A'}</span><strong>${n}</strong></div>`))}</div>`,
    card(`<div class="spread"><h2>Sesión de prueba</h2>${chip('Simulación')}</div><p>Expediente <strong>${esc(code)}</strong></p><p class="note">Prueba local de la interfaz con participantes ficticios.</p>
      <div class="toolbar">${ids.map(([i,t])=>`<button type="button" class="btn secondary" aria-pressed="false" data-toggle="${i}">${icon(i)}${t}</button>`).join('')}</div>
      ${actions(button('Mostrar chat','data-chat aria-expanded="false" aria-controls="room-chat"','btn secondary'),button('Ver documentos','data-docs','btn secondary'),button('Salir de la sala','data-leave','btn ghost'))}
      <div data-output></div><div id="room-chat" class="room-chat" hidden><h3>Chat de la sesión</h3><div role="log" class="chat-log" aria-live="polite"><p class="bubble">Bienvenidos a la sesión de muestra.</p></div><form class="stack">${select('Mensaje de ejemplo','message',samples)}<button class="btn">Enviar mensaje</button></form></div>`)
  ],2,'split-main')+'</details>';
  mountMeeting(el);
  el.querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>{
    const on=b.getAttribute('aria-pressed')==='false';b.setAttribute('aria-pressed',String(on));
    showNotice(el.querySelector('[data-practice]'),b.textContent.trim()+': '+(on?'activado':'desactivado')+' en la simulación.');
  }));
  el.querySelector('[data-chat]').addEventListener('click',e=>{const chat=el.querySelector('#room-chat'); chat.hidden=!chat.hidden;e.target.setAttribute('aria-expanded',String(!chat.hidden));e.target.textContent=chat.hidden?'Mostrar chat':'Ocultar chat';});
  el.querySelector('[data-docs]').addEventListener('click',()=>modal('Documentos de la sesión',notice(watermark)+'<p>Ficha de conflicto y resumen de sesión disponibles en el gestor de documentos de muestra.</p>'+btn('panel/documentos.html','Abrir gestor')));
  el.querySelector('[data-leave]').addEventListener('click',async()=>{if(await confirmAction('Salir de la sala','Finalizarás la sesión de prueba en esta pantalla.','Salir'))go('panel/calendario.html');});
  el.querySelector('#room-chat form').addEventListener('submit',e=>{e.preventDefault();const text=e.target.elements.message.value;if(!samples.includes(text))return;const row=document.createElement('p');row.className='bubble user';row.textContent=text;el.querySelector('[role=log]').append(row);announce('Mensaje de muestra registrado en la sesión.');});
}
function signature(el,catalog) {
  const docs=catalog.documents; const requested=docs.includes(params.get('doc'))?params.get('doc'):docs[6];
  el.innerHTML=card(`<form class="stack">
    ${select('Documento de ejemplo','doc',docs,requested)}${select('Persona firmante de muestra','actor',['Parte Ejemplo A','Parte Ejemplo B'])}
    <ol class="timeline"><li class="done">Revisión de documento</li><li class="done">Identificación de muestra</li><li class="current">Aprobación simbólica</li><li>Verificación y custodia futuras</li></ol>
    ${notice(watermark)}${actions(button('Ver documento','data-view-doc','btn secondary'))}
    ${check('Comprendo que esta aprobación es una simulación.','accept','required')}<button class="btn">Registrar aprobación simbólica</button>
    </form><div data-output></div>`,'form-shell');
  const f=el.querySelector('form');
  el.querySelector('[data-view-doc]').addEventListener('click',()=>modal('Documento de muestra',notice(watermark)+`<p>${esc(f.elements.doc.value)}</p><p>Material sintético para revisar el flujo de aprobación.</p>`));
  f.addEventListener('submit',e=>{
    e.preventDefault();const details=formValues(f);if(!docs.includes(details.doc))return;
    const approval={document:details.doc,actor:details.actor,id:id('APROB'),date:now()};
    storage.set('approvals',[approval,...storage.get('approvals',[])]);
    notify.add('Aprobación simbólica registrada.','panel/documentos.html');
    const output=el.querySelector('[data-output]');output.innerHTML=notice('Aprobación simbólica registrada: '+approval.id,'success')+button('Descargar constancia de muestra','data-download','btn secondary');
    output.querySelector('button').addEventListener('click',()=>download(approval.id+'.txt',sampleDocument('Constancia de aprobación simbólica',[approval.id,approval.document,approval.actor,dateTime(approval.date)])));
  });
}
const modules={access,register,recovery,contact:el=>feedback(el,'contact'),complaint:el=>feedback(el,'complaint'),directory,profile,invite,room,signature};
export const mount=(name,el,catalog)=>modules[name](el,catalog);

