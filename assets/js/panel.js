import { auth, appointment, cases, dateTime, dayLabel, findRecord, id, money, normalize, notify, now, payments, roles, storage } from './services.js';
import { a, actions, announce, btn, button, card, check, chip, confirmAction, download, empty, esc, formValues, go, grid, icon, input, modal, notice, optCategories, params, sampleDocument, select, showNotice, table, toggleTheme, watermark } from './ui.js';
import { calendar } from './schedule.js';
import { couponsAdmin } from './coupons-admin.js';
import { demoMessages } from './tools.js';

const views={
  expediente:'Expediente',calendario:'Agenda de reservas',documentos:'Documentos de muestra',mensajes:'Mensajes de muestra',
  pagos:'Historial de pagos',configuracion:'Configuración',notificaciones:'Notificaciones'
};
const caseHref=id=>'panel/expediente.html?id='+encodeURIComponent(id);
const panelHref=(role)=>'panel/'+role+'.html';
const allLinks=[['folder','Mis expedientes','expediente'],['calendar','Calendario','calendario'],['file','Documentos','documentos'],['chat','Mensajes','mensajes'],['card','Pagos','pagos'],['bell','Notificaciones','notificaciones'],['gear','Configuración','configuracion']];
const currentLabel=(c,d)=>c.alternative||d.stages[c.stage];
function sidebar(role,current) {
  const links=[['dashboard','Resumen',panelHref(role)],['intake','Nuevo caso','nueva-solicitud.html'],...allLinks.slice(0,2).map(([i,t,v])=>[i,t,panelHref(v)]),['video','Audiencias','sala-virtual.html'],...allLinks.slice(2).map(([i,t,v])=>[i,t,panelHref(v)]),['book','Biblioteca','biblioteca/index.html'],['user','Mi perfil','panel/configuracion.html#perfil']];
  return `<nav class="side" aria-label="Navegación del panel">${links.map(([i,t,h])=>`<a href="${esc((document.documentElement.dataset.root||'')+h)}" ${h===panelHref(current)?'aria-current="page"':''}>${icon(i)}${esc(t)}</a>`).join('')}<button type="button" data-logout>${icon('logout')}Cerrar sesión</button></nav>`;
}
function selectedCases(role) {return cases.forRole(role);}
const rangeLabel=date=>dayLabel(date.slice(0,10));
function summary(el,catalog,role) {
  const records=selectedCases(role);
  const upcoming=appointment.list().filter(x=>!x.cancelled&&new Date(x.date+'T'+x.time+':00-05:00')>new Date());
  const pay=payments.list().filter(p=>!p.caseId||Boolean(findRecord(records,p.caseId)));
  const metrics=grid([
    ['Expedientes activos',records.filter(x=>x.stage<catalog.stages.length-1&&!['Cancelado','Cerrado sin acuerdo','Derivado a otro servicio'].includes(x.alternative)).length],
    ['Solicitudes pendientes',records.filter(x=>x.stage<=2).length],['Próximas audiencias',upcoming.length],['Pagos registrados',pay.length]
  ].map(([t,n])=>card(`<div class="metric"><strong>${n}</strong><span>${t}</span></div>`)),4);
  const empresa=role==='empresa';
  const notes=empresa?grid([
    card('<h3>Usuarios autorizados de muestra</h3><p>Equipo Ejemplo Norte · Compras y Operaciones.</p>'),
    card('<h3>Cotizaciones y suscripciones</h3><p>Plan Empresarial · pendiente de cotización de prueba.</p>'+btn('cotizador.html?plan=empresarial','Abrir cotizador','secondary'))
  ]):role==='conciliador'?card('<h3>Disponibilidad de muestra</h3><p>Revisa tus citas y edita la disponibilidad de tu perfil.</p>'+actions(btn('panel/calendario.html?perfil=lia','Abrir agenda','secondary'),button('Definir disponibilidad','data-avail','btn ghost'))):'';
  el.innerHTML=`<div class="stack">${metrics}${notes}${card('<h2>Expedientes</h2><div data-case-list></div>')}${
    grid([card('<h3>Próximas actividades</h3>'+ (upcoming.length?`<ul>${upcoming.slice(0,4).map(x=>`<li>${dayLabel(x.date)} · ${esc(x.time)}</li>`).join('')}</ul>`:'<p>Sin reservas futuras registradas.</p>')+btn('panel/calendario.html','Consultar calendario','secondary')),
          card('<h3>Movimientos recientes</h3>'+ (notify.list().length?`<ul>${notify.list().slice(0,3).map(x=>`<li>${esc(x.text)}</li>`).join('')}</ul>`:'<p>Aquí verás los movimientos de tus pruebas.</p>')+btn('panel/notificaciones.html','Ver avisos','secondary'))],2)}
    ${role==='administrador'?card('<h2>Administración de muestra</h2><div data-admin></div>'):''}</div>`;
  listCases(el.querySelector('[data-case-list]'),catalog,role,empresa);
  if(role==='administrador') admin(el.querySelector('[data-admin]'),catalog);
  el.querySelector('[data-avail]')?.addEventListener('click',()=>{
    const dlg=modal('Disponibilidad de muestra',`<form class="stack">${select('Disponibilidad','slot',['Próxima semana','Esta semana','Sin horarios'],storage.get('lia-shift','Próxima semana'))}<button class="btn">Guardar disponibilidad</button></form>`);
    dlg.querySelector('form').addEventListener('submit',e=>{e.preventDefault();storage.set('lia-shift',e.target.elements.slot.value);dlg.close();announce('Disponibilidad de muestra guardada.');});
  });
}
function listCases(el,catalog,role,company=false) {
  const records=selectedCases(role);
  el.innerHTML=`<form class="grid cols${company?4:3}">${input('Buscar expediente','q','search','placeholder="Tema o código" maxlength="90"')}
    ${select('Tipo de controversia','category',[['','Todas'],...optCategories(catalog)])}
    ${select('Estado','status',[['','Todos'],...catalog.stages,...catalog.alternateStages])}
    ${company?select('Área responsable','area',[['','Todas'],'Compras','Operaciones'])+input('Fecha desde','date','date'):''}</form>
    <p role="status" class="note"></p><div data-rows></div>${company?actions(button('Descargar reporte de muestra','data-report','btn secondary')):''}`;
  const f=el.querySelector('form'); let shown=[];
  const render=()=>{
    const {q,category,status,area,date}=formValues(f);
    shown=records.filter(c=>normalize(c.id+' '+c.topic).includes(normalize(q))&&(!category||c.category===category)&&(!status||currentLabel(c,catalog)===status)&&(!area||c.area===area)&&(!date||c.date.slice(0,10)>=date));
    el.querySelector('[role=status]').textContent=shown.length+' expediente(s) de muestra.';
    el.querySelector('[data-rows]').innerHTML=shown.length?table('Expedientes de muestra',['Código y tema','Estado','Fecha','Acción'],shown.map(c=>[`<strong>${esc(c.id)}</strong><br>${esc(c.topic)}`,chip(currentLabel(c,catalog)),rangeLabel(c.date),btn(caseHref(c.id),'Abrir','secondary')])):empty('No hay expedientes con esta selección.');
  };
  f.addEventListener('input',render);f.addEventListener('submit',e=>e.preventDefault());render();
  el.querySelector('[data-report]')?.addEventListener('click',()=>download('reporte-empresarial-demo.txt',sampleDocument('Reporte empresarial',shown.map(c=>[c.id,c.topic,currentLabel(c,catalog),c.area].join(' · ')))));
}
function expediente(el,catalog,role) {
  const code=params.get('id');const record=findRecord(selectedCases(role),code);
  if(!code){el.innerHTML=card('<h2>Expedientes disponibles</h2><div data-case-list></div>');listCases(el.querySelector('[data-case-list]'),catalog,role,role==='empresa');return;}
  if(!record){el.innerHTML=notice('Expediente fuera de esta vista de prueba o código desconocido.','error')+btn('panel/expediente.html','Ver expedientes disponibles','secondary');return;}
  const service=findRecord(catalog.services,record.category);
  const manage=['conciliador','administrador'].includes(role);
  const options=catalog.stages.map((stage,i)=>[String(i),stage]);
  el.innerHTML=grid([
    `<div class="stack">${card(`<h2>${esc(record.topic)}</h2><p>${esc(record.id)} · ${esc(service?.name||'Por evaluar')}</p>${chip(currentLabel(record,catalog))}<p><strong>Antecedentes:</strong> ${esc(record.background)}</p><p><strong>Objetivo:</strong> ${esc(record.goal)}</p><p><strong>Documentos:</strong> ${esc(record.documents.join(', ')||'Sin documentos asociados')}</p>
    ${actions(btn('panel/documentos.html','Ver documentos','secondary'),btn('panel/mensajes.html?case='+encodeURIComponent(code),'Abrir mensajes','secondary'),button('Abrir sala de prueba','data-room','btn ghost'),record.plan==='empresarial'?btn('cotizador.html?plan=empresarial','Consultar cotización','ghost'):btn('checkout.html?plan='+record.plan+'&case='+encodeURIComponent(code),'Simular pago','ghost'))}
    ${actions(btn('invitacion.html?codigo=INV-DEMO-1001','Probar invitación','secondary'),button('Descargar historial','data-history','btn secondary'))}`)}
    ${card(`<h2>Actividad reciente</h2><ul class="event-list">${[...record.events].sort((a,b)=>b.date.localeCompare(a.date)).map(ev=>`<li><strong>${esc(ev.label)}</strong><div class="note">${esc(dateTime(ev.date))}${ev.observation?' · '+esc(ev.observation):''}</div></li>`).join('')}</ul>`)}
    ${manage?card(`<form class="stack"><h2>Revisión de muestra</h2>${select('Cambiar estado','status',[...options,...catalog.alternateStages],record.alternative||String(record.stage))}${select('Observación de muestra','observation',['Información verificada en la demostración.','Se solicita revisar los documentos de ejemplo.','Se actualizó la actividad de muestra.'])}<button class="btn">Guardar estado de prueba</button></form><div data-output></div>`):''}</div>`,
    card(`<h2>Línea de tiempo</h2><p class="note">Etapas internas de organización de la demostración.</p><ol class="timeline">${catalog.stages.map((s,i)=>`<li class="${i===record.stage?'current':i<record.stage?'done':''}" ${i===record.stage?'aria-current="step"':''}>${esc(s)}</li>`).join('')}</ol>`)
  ],2,'split-main');
  el.querySelector('[data-room]').addEventListener('click',()=>{storage.set('room-case',code,true);go('sala-virtual.html');});
  el.querySelector('[data-history]').addEventListener('click',()=>download('historial-'+code+'.txt',sampleDocument('Historial de expediente',[code,record.topic,...record.events.map(ev=>dateTime(ev.date)+' · '+ev.label)])));
  el.querySelector('form')?.addEventListener('submit',async e=>{
    e.preventDefault();const {status,observation}=formValues(e.target);const stage=options.find(x=>x[0]===status);
    if(!stage&&!catalog.alternateStages.includes(status))return;
    if(await confirmAction('Guardar cambio de estado','Actualizarás el expediente ficticio.','Guardar')){cases.update(code,stage?Number(stage[0]):status,stage?.[1]||status,observation);expediente(el,catalog,role);announce('Estado de muestra guardado.');}
  });
}
const adminGroups=['Usuarios','Conciliadores','Empresas','Solicitudes','Expedientes','Agenda','Planes','Pagos','Cupones','Biblioteca','Libros','Pedidos','Publicaciones','Consultas','Reclamaciones','Reportes','Configuración'];
const adminStatuses=['Activo','En revisión','Programado','Archivado'];
function admin(el,catalog){
  let group=adminGroups[0];
  const seed = {
    Usuarios:Object.values(roles).map(r=>r.name),Conciliadores:catalog.profiles.map(p=>p.name),Empresas:[roles.empresa.name],
    Solicitudes:cases.list().map(c=>c.topic),Expedientes:cases.list().map(c=>c.id),Agenda:appointment.list().map(x=>x.id),
    Planes:catalog.plans.map(p=>p.name),Pagos:payments.list().map(p=>p.id),Cupones:catalog.coupons.map(p=>p.code),Biblioteca:['Colección de guías de muestra'],
    Libros:catalog.books.map(b=>b.name),Pedidos:payments.list().filter(p=>p.kind==='books').map(p=>p.id),Publicaciones:['Guía práctica de demostración'],
    Consultas:storage.get('tickets',[]).map(p=>p.id),Reclamaciones:storage.get('complaints',[]).map(p=>p.id),Reportes:['Actividad de demostración'],Configuración:['Preferencias del prototipo']
  };
  const records=()=>storage.get('admin:'+group,seed[group].map((name,i)=>({id:'original-'+i,name,status:'Activo',archived:false})));
  function draw(){
    if(group==='Cupones'){
      el.innerHTML=select('Módulo','group',adminGroups,group)+'<div class="stage-view" data-coupons></div>';
      el.querySelector('select').addEventListener('change',e=>{group=e.target.value;draw();});
      couponsAdmin(el.querySelector('[data-coupons]'),catalog);
      return;
    }
    const rows=records();
    el.innerHTML=`<p class="note">Gestiona registros administrativos de simulación. Las ediciones se registran en esta vista local.</p>${select('Módulo','group',adminGroups,group)}
      ${actions(button('Crear registro de muestra','data-new'),button('Descargar reporte','data-report','btn secondary'))}<div class="stage-view">${rows.length?table('Registros administrativos',['Registro','Estado','Acciones'],rows.map(r=>[esc(r.name),chip(r.status),actions(button('Editar',`data-edit="${esc(r.id)}"`,'btn secondary'),button(r.archived?'Reactivar':'Archivar',`data-archive="${esc(r.id)}"`,'btn ghost'))])):empty('Sin registros de muestra en este módulo.')}</div>`;
    el.querySelector('select').addEventListener('change',e=>{group=e.target.value;draw();});
    el.querySelector('[data-new]').addEventListener('click',()=>editor(null));
    el.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>editor(findRecord(rows,b.dataset.edit))));
    el.querySelectorAll('[data-archive]').forEach(b=>b.addEventListener('click',async()=>{
      const record=findRecord(rows,b.dataset.archive);if(!record)return;
      if(await confirmAction(record.archived?'Reactivar registro':'Archivar registro',record.name,record.archived?'Reactivar':'Archivar')){
        storage.set('admin:'+group,records().map(r=>r.id===record.id?{...r,archived:!r.archived,status:r.archived?'Activo':'Archivado'}:r));draw();announce('Registro administrativo actualizado.');
      }
    }));
    el.querySelector('[data-report]').addEventListener('click',()=>download('administracion-demo.txt',sampleDocument(group,rows.map(r=>r.name+' · '+r.status))));
  }
  function editor(previous) {
    const candidates=[...(previous?[previous.name]:[]),group+' · Ejemplo A',group+' · Ejemplo B',group+' · Ejemplo C'];
    const d=modal(previous?'Editar registro de muestra':'Crear registro de muestra',`<form class="stack">${select('Nombre ficticio','name',candidates,previous?.name)}
      ${select('Estado','status',adminStatuses,previous?.status)}
      ${check('Confirmo el cambio en el registro de muestra.','agree','required')}<button class="btn">Guardar registro</button></form>`);
    d.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();const {name,status}=formValues(e.target);const record={id:previous?.id||id('ADM'),name,status,archived:status==='Archivado'};
      storage.set('admin:'+group,[record,...records().filter(r=>r.id!==record.id)]);d.close();draw();announce('Registro de muestra guardado.');
    });
  }
  draw();
}
function documents(el,catalog,role){
  const deleted=()=>storage.get('removed-documents:'+role,[]);
  const docs=catalog.documents.map((name,i)=>({id:String(i),name,kind:i<2?'Expediente':i===2||i===5?'Audiencia':i===3?'Plan':'Seguimiento'}));
  const actual=(doc)=>sampleDocument(doc.name,['Modelo sintético para un recorrido local de Acosta Concilia.','Participantes: Parte Ejemplo A y Parte Ejemplo B.','Detalle: registro de prueba sin efectos jurídicos.']);
  el.innerHTML=`<div class="stack">${card(select('Categoría','type',[['','Todas'],'Expediente','Audiencia','Plan','Seguimiento'])+actions(btn('firma.html','Probar aprobación simbólica'),button('Restaurar documentos de muestra','data-restore-docs','btn secondary')))}<div data-doc-rows></div></div>`;
  function render(){
    const k=el.querySelector('select').value;const active=docs.filter(d=>!deleted().includes(d.id)&&(!k||d.kind===k));
    const output=el.querySelector('[data-doc-rows]');
    output.innerHTML=active.length?table('Documentos de muestra',['Nombre','Categoría','Tamaño y fecha','Estado','Acciones'],active.map(d=>[
      esc(d.name),esc(d.kind),new Blob([actual(d)]).size+' B · '+dayLabel('2026-12-02'),
      chip(storage.get('approvals',[]).some(a=>a.document===d.name)?'Aprobación simbólica':'Disponible'),
      actions(button('Vista previa',`data-preview="${d.id}"`,'btn secondary'),button('Descargar',`data-download="${d.id}"`,'btn secondary'),button('Quitar',`data-remove="${d.id}"`,'btn ghost'))
    ])):empty('Sin documentos para esta selección.');
    output.querySelectorAll('[data-preview]').forEach(b=>b.addEventListener('click',()=>{const d=findRecord(docs,b.dataset.preview);modal(d.name,notice(watermark)+`<p class="break">${esc(actual(d).split('\n').slice(5,8).join(' '))}</p>`+btn('firma.html?doc='+encodeURIComponent(d.name),'Probar aprobación','secondary'));}));
    output.querySelectorAll('[data-download]').forEach(b=>b.addEventListener('click',()=>{const d=findRecord(docs,b.dataset.download);download('documento-demo-'+d.id+'.txt',actual(d));}));
    output.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',async()=>{if(await confirmAction('Quitar documento de tu vista','Puedes recuperar los modelos desde este mismo módulo.','Quitar')){storage.set('removed-documents:'+role,[...deleted(),b.dataset.remove]);render();announce('Documento de muestra retirado.');}}));
  }
  el.querySelector('select').addEventListener('change',render);
  el.querySelector('[data-restore-docs]').addEventListener('click',()=>{storage.remove('removed-documents:'+role);render();announce('Documentos de muestra restaurados.');});
  render();
}
function messages(el,catalog,role) {
  const options=selectedCases(role).map(c=>[c.id,c.id+' · '+c.topic]);
  if(!options.length){el.innerHTML=empty('Necesitas un caso de muestra para practicar el chat.')+btn('nueva-solicitud.html','Crear caso de muestra');return;}
  const initial=options.some(x=>x[0]===params.get('case'))?params.get('case'):options[0][0];
  el.innerHTML=card(`<h2>Conversaciones de ejemplo</h2><div class="grid cols2">${select('Expediente','case',options,initial)}${input('Buscar mensaje','q','search','maxlength="100"')}</div>
    <div class="chat-box"><div class="chat-log" role="log" aria-live="polite" aria-label="Conversación ficticia"></div></div>
    <form class="stack">${select('Mensaje de ejemplo','message',demoMessages)}${check('Adjuntar ficha de conflicto de muestra','file')}<button class="btn">Enviar mensaje de prueba</button></form>`);
  const c=el.querySelector('[name=case]');const q=el.querySelector('[name=q]');const log=el.querySelector('[role=log]');
  const key=()=>`messages:${role}:${c.value}`;
  const base=[{actor:'Equipo de demostración',text:'Puedes revisar los antecedentes del caso de muestra.',date:'2026-12-02T15:00:00Z',file:false}];
  const draw=()=>{
    const rows=storage.get(key(),base).filter(r=>normalize(r.text+' '+r.actor).includes(normalize(q.value)));
    log.innerHTML=rows.length?rows.map(r=>`<div class="bubble ${r.actor==='Tú'?'user':''}"><p><strong>${esc(r.actor)}</strong> · <small>${esc(dateTime(r.date))}</small></p><p>${esc(r.text)}</p>${r.file?`<p>${a('panel/documentos.html','Ficha de conflicto')}</p>`:''}<small>Registrado localmente</small></div>`).join(''):empty('No hay mensajes que coincidan.');
    log.scrollTop=log.scrollHeight;
  };
  c.addEventListener('change',draw);q.addEventListener('input',draw);
  el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const {message,file}=formValues(e.target);if(!demoMessages.includes(message))return;storage.set(key(),[...storage.get(key(),base),{actor:'Tú',text:message,date:now(),file:Boolean(file)}].slice(-50));notify.add('Mensaje de prueba registrado.','panel/mensajes.html');draw();});
  draw();
}
function paymentHistory(el,catalog,role) {
  const available=payments.list().filter(p=>!p.caseId||Boolean(findRecord(selectedCases(role),p.caseId)));
  el.innerHTML=card('<h2>Transacciones de muestra</h2>'+(available.length?table('Historial de pagos de prueba',['Referencia','Concepto','Importe','Estado','Fecha','Acción'],available.map(p=>[
    esc(p.id),esc(p.title),money(p.total),chip(p.status),esc(dateTime(p.date)),btn('pago-resultado.html?id='+p.id,'Consultar','secondary')])):empty('Aún no hay pagos de prueba registrados.'))+actions(btn('checkout.html','Probar un pago')));
}
function notifications(el){
  function draw(){
    const list=notify.list();
    el.innerHTML=card(`<div class="spread"><h2>Historial de avisos</h2>${button('Marcar todo como leído','data-all '+ (list.some(n=>!n.read)?'':'disabled'),'btn secondary')}</div>`+
      (list.length?list.map(n=>`<div class="notification-row spread"><div><p>${esc(n.text)}</p><span class="note">${esc(dateTime(n.date))} · ${n.read?'Leído':'Nuevo'}</span></div><div class="toolbar">${a(n.route,'Abrir módulo')}${!n.read?button('Marcar como leído',`data-read="${esc(n.id)}"`,'btn ghost'):''}</div></div>`).join(''):empty('Todavía no hay notificaciones.')));
    el.querySelector('[data-all]').addEventListener('click',()=>{notify.read('all');draw();});
    el.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',()=>{notify.read(b.dataset.read);draw();}));
  }
  draw();
}
function settings(el,catalog,role){
  const account=role?storage.get('account:'+role,null,true):null;
  el.innerHTML=grid([
    card(`<div id="perfil"><h2>Perfil de muestra</h2><p>${esc(account?.name||roles[role]?.name||'Visitante de demostración')}</p><p>${esc(account?.email||'Perfil predefinido sin correo asociado.')}</p>${btn('acceso.html','Elegir otro perfil','secondary')}</div>`),
    card(`<h2>Apariencia y privacidad</h2>${actions(button('Cambiar tema','data-change-theme','btn secondary'),button('Configurar cookies','data-cookies','btn secondary'))}
      <p>El restablecimiento elimina las preferencias y registros de prueba de esta plataforma en el navegador.</p>${button('Restablecer datos de demostración','data-reset','btn danger')}`)
  ]);
  el.querySelector('[data-change-theme]').addEventListener('click',toggleTheme);
  el.querySelector('[data-reset]').addEventListener('click',async()=>{
    if(await confirmAction('Restablecer datos de demostración','Se borrarán los perfiles, preferencias y registros de prueba guardados en este navegador.','Restablecer')){storage.reset();go('acceso.html');}
  });
}
const tools={expediente,calendario:calendar,documentos:documents,mensajes:messages,pagos:paymentHistory,configuracion:settings,notificaciones:notifications};
export function mount(name,el,catalog){
  const view=el.dataset.view;
  const isRole=Object.hasOwn(roles,view);
  const role=isRole?(auth.enter(view),view):auth.current();
  const person=role?storage.get('account:'+role,null,true)?.name||roles[role].name:'Visita de prueba';
  const title=isRole?'Hola, '+person:views[view];
  const isProtected=['expediente','documentos','mensajes'].includes(view);
  if(isProtected&&!role){
    el.innerHTML=card(`<h1>${esc(title)}</h1>${notice('Elige un perfil de demostración para abrir esta herramienta.')}${actions(btn('acceso.html','Elegir perfil'))}`);
    return;
  }
  el.innerHTML=`<div class="dashboard">${sidebar(role||'cliente',view)}<div class="dash-body"><div class="spread"><div><span class="kicker">${esc(isRole?'Panel de '+roles[role].label.toLowerCase():'Acosta Concilia · Panel de prueba')}</span><h1>${esc(title)}</h1></div>${btn('panel/notificaciones.html','Avisos ('+notify.list().filter(n=>!n.read).length+')','secondary')}</div><p class="note">Espacio de demostración · Datos ficticios guardados en tu navegador.</p><div data-body></div></div></div>`;
  const target=el.querySelector('[data-body]');
  const noticeLink=el.querySelector('.dash-body .spread a');
  document.addEventListener('notices-changed',()=>{noticeLink.textContent='Avisos ('+notify.list().filter(n=>!n.read).length+')';});
  el.querySelector('[data-logout]').addEventListener('click',()=>{auth.exit();go('acceso.html');});
  if(isRole) summary(target,catalog,role);else tools[view](target,catalog,role);
}

