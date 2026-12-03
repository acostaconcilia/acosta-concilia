import { auth, cases, DemoAIProvider, findRecord, money, storage } from './services.js';
import { a, actions, announce, btn, button, card, check, chip, confirmAction, empty, esc, go, grid, icon, input, notice, optCategories, optPlans, params, select, showNotice, url } from './ui.js';

const welcome='Hola, soy Aco, el asistente virtual de Acosta Concilia. Estoy aquí para ayudarte a organizar tu situación y conocer las alternativas de conciliación disponibles.';
const prompts=['Tengo un conflicto civil','Tengo un conflicto comercial','Tengo un conflicto vecinal','Deseo conocer los precios','Quiero saber cómo funciona','Prefiero atención humana'];

export function chat(el,catalog,controls={}) {
  const provider=new DemoAIProvider(catalog);
  let category='';
  const initial=params.get('tipo');
  el.innerHTML=card(`<div class="spread"><div class="person"><img width="48" height="48" src="${url('assets/icons/aco.svg')}" alt=""><div><h2>Aco</h2>${chip('Asistente guiado de demostración')}</div></div>${controls.close?`<div class="toolbar"><button type="button" class="icon-btn" data-minimize aria-label="Minimizar conversación">${icon('minus')}</button><button type="button" class="icon-btn" data-close-chat aria-label="Cerrar conversación">${icon('close')}</button></div>`:''}</div>
    <p class="note">Usa una situación ficticia. Aco clasifica con reglas locales y orienta hacia una evaluación humana.</p>
    <div class="chat-log" role="log" aria-label="Conversación con Aco" aria-live="polite" tabindex="0"></div>
    <div class="chips" aria-label="Opciones de conversación">${prompts.map(t=>button(t,`data-prompt="${esc(t)}"`,'pill')).join('')}</div>
    <form><label><span class="sr-only">Mensaje ficticio para Aco</span><input name="message" required type="text" autocomplete="off" maxlength="220" placeholder="Escribe un ejemplo"></label><button class="btn">Enviar</button></form>
    <div data-output></div><div class="toolbar">${button('Reiniciar','data-restart','btn ghost')}${a('nueva-solicitud.html?via=humana','Atención humana')}${controls.close?a('asistente.html','Pantalla completa'):''}</div>`, 'chat-box');
  const log=el.querySelector('.chat-log');
  const add=(text,user=false,links=[])=>{
    const item=document.createElement('div');
    item.className='bubble'+(user?' user':'');
    item.innerHTML=`<p><span class="sr-only">${user?'Tú':'Aco'}: </span>${esc(text)}</p>`+links.map(([path,label])=>`<div>${a(path,label)}</div>`).join('');
    log.append(item);
    if (log.children.length>40) log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  };
  const send=(text)=>{
    const clean=text.trim(); if(!clean)return;
    if(/\b\d{7,}\b|[\w.-]+@[\w.-]+\.[a-z]{2,}/i.test(clean)){showNotice(el,'Usa palabras de ejemplo y evita números de identificación y correos.','error');return;}
    el.querySelector('[data-output]').replaceChildren();
    add(clean,true);
    const answer=provider.reply(clean,category);
    category=answer.category; add(answer.text,false,answer.links);
  };
  add(welcome);
  if(findRecord(catalog.services,initial)) send('Tengo un conflicto '+initial);
  const form=el.querySelector('form');
  form.addEventListener('submit',e=>{e.preventDefault();const field=form.elements.message;send(field.value);field.value='';field.focus();});
  el.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>send(b.dataset.prompt)));
  el.querySelector('[data-restart]').addEventListener('click',()=>{category='';form.reset();log.replaceChildren();el.querySelector('[data-output]').replaceChildren();add(welcome);form.elements.message.focus();});
  el.querySelector('[data-minimize]')?.addEventListener('click',()=>controls.minimize());
  el.querySelector('[data-close-chat]')?.addEventListener('click',()=>controls.close(true));
}

const sample={
  civil:{topics:['Deuda entre particulares','Alquiler de ejemplo','Incumplimiento de contrato'],backgrounds:['Dos personas recuerdan fechas distintas para pagar una deuda ficticia.','Un arrendamiento de muestra presenta diferencias en el saldo.','Dos personas discrepan sobre una obligación de un contrato de ejemplo.'],goals:['Aclarar el saldo.','Explorar fechas de pago de muestra.','Verificar los compromisos pendientes.']},
  comercial:{topics:['Factura de muestra pendiente','Entrega incompleta de ejemplo','Prestación de servicios'],backgrounds:['Una empresa de muestra recibió un pedido parcial.','Dos equipos ficticios recuerdan fechas distintas de entrega.','Un cliente de ejemplo discute el alcance de un servicio.'],goals:['Revisar la orden y la entrega.','Aclarar el saldo de la factura.','Definir entregables pendientes de ejemplo.']},
  vecinal:{topics:['Uso de un espacio común','Ruidos de ejemplo','Humedad de muestra'],backgrounds:['Dos unidades de muestra proponen usos distintos para un patio.','Dos vecinos ficticios mantienen horarios de convivencia diferentes.','Una filtración de ejemplo afecta dos unidades.'],goals:['Definir horarios de ejemplo.','Conversar sobre medidas de convivencia.','Organizar una revisión técnica de muestra.']},
  indeterminado:{topics:['Desacuerdo por clasificar'],backgrounds:['Dos participantes ficticios necesitan identificar el origen del desacuerdo.'],goals:['Solicitar una evaluación de muestra.']}
};
const stageNames=['Tipo de conflicto','Descripción','Partes de ejemplo','Documentos de muestra','Resumen editable','Revisión preliminar','Plan y cotización','Confirmación'];
const syntheticDocs=['Contrato de muestra','Comprobante ficticio','Fotografía de ejemplo','Comunicación simulada','Ficha de conflicto'];
const draftKey='wizard-draft';
function wizard(el,catalog) {
  const initial=findRecord(catalog.services,params.get('tipo'))?.id;
  const previous=storage.get(draftKey,null);
  const fresh={via:params.get('via')==='humana'?'Atención humana':'Orientación guiada',category:initial||'',topic:'',background:'',goal:'',previous:'No',party:'Persona natural',other:'Contraparte Ejemplo B',documents:[],plan:'gratuito'};
  let state=structuredClone(fresh);
  let step=0, saved=null,dirty=false,editFrom=false,autoskip=false,categoryChanged=false;
  const backPath='iniciar.html'+(initial?'?tipo='+initial:'');
  const focus=()=>el.querySelector('[data-step-title]')?.focus();
  const save=()=>{storage.set(draftKey,{state,step});dirty=false;announce('Borrador de muestra guardado.');};
  window.addEventListener('beforeunload',e=>{if(dirty&&!autoskip){e.preventDefault();e.returnValue='';}});
  const next=()=>{
    if(editFrom && step===0 && categoryChanged) { step=1; categoryChanged=false; }
    else if(editFrom){step=4;editFrom=false;}
    else step++;
    render();focus();
  };
  const setState=(name,value)=>{state[name]=value;dirty=true;};
  const currentService=()=>findRecord(catalog.services,state.category)?.name || 'Por evaluar';
  const summary=()=>`<dl><dt>Categoría</dt><dd>${esc(currentService())}</dd><dt>Ruta</dt><dd>${esc(state.via)}</dd><dt>Tema</dt><dd>${esc(state.topic)}</dd><dt>Antecedentes</dt><dd>${esc(state.background)}</dd><dt>Objetivo</dt><dd>${esc(state.goal)}</dd><dt>Acuerdo previo</dt><dd>${esc(state.previous)}</dd><dt>Participantes</dt><dd>${esc(state.party)} · ${esc(state.other)}</dd><dt>Documentos</dt><dd>${esc(state.documents.join(', ')||'Sin documentos asociados')}</dd></dl>`;
  function render(){
    const selection=sample[state.category]||sample.indeterminado;
    const selectedPlan=findRecord(catalog.plans,state.plan);
    const forms=[
      select('Categoría','category',[['','Selecciona una categoría'],...optCategories(catalog),['indeterminado','No estoy seguro']],state.category,'required'),
      select('Tipo de problema','topic',[['','Selecciona un ejemplo'],...selection.topics],state.topic,'required')+
        select('Antecedentes','background',[['','Selecciona un ejemplo'],...selection.backgrounds],state.background,'required')+
        select('Objetivo','goal',[['','Selecciona un objetivo'],...selection.goals],state.goal,'required')+
        select('¿Existe acuerdo previo?','previous',['No','Sí','Por confirmar'],state.previous),
      select('Tipo de solicitante','party',['Persona natural','Empresa'],state.party)+
        select('Parte solicitante de muestra','partyName',state.party==='Empresa'?['Empresa Ejemplo Norte']:['Parte Ejemplo A'],'','')+
        select('Contraparte de ejemplo','other',['Contraparte Ejemplo B','Contraparte Ejemplo C'],state.other),
      '<p>Selecciona archivos ficticios del catálogo.</p><fieldset class="checklist"><legend>Documentos de ejemplo</legend>'+syntheticDocs.map(d=>check(d,'documents',`value="${esc(d)}" ${state.documents.includes(d)?'checked':''}`)).join('')+'</fieldset>',
      summary()+actions(...[0,1,2,3].map(i=>button('Editar '+stageNames[i].toLowerCase(),`data-edit="${i}"`,'btn secondary'))),
      notice('La solicitud quedará pendiente de revisión profesional. Este estado sirve para organizar la demostración.')+check('Comprendo que este registro es ficticio.','review','required'),
      select('Modalidad referencial','plan',optPlans(catalog),state.plan)+`<p data-plan-summary class="notice">${esc(selectedPlan.price===null?'Cotización personalizada':money(selectedPlan.price))}. Importe referencial.</p>`,
      saved?`<p class="notice success">Solicitud registrada. Código <strong>${esc(saved.id)}</strong>.</p><p>Estado de muestra: pendiente de revisión profesional. Puedes abrir tu expediente y consultar la línea de tiempo.</p>${actions(btn('panel/expediente.html?id='+saved.id,'Abrir expediente'),btn('panel/'+saved.owner+'.html','Ir a mi panel','secondary'),btn('panel/calendario.html','Consultar agenda','ghost'))}`:''
    ];
    const draftControl=previous&&step===0&&!dirty&&!saved?`<div class="notice">Hay un borrador de muestra disponible. ${button('Recuperar borrador','data-restore','btn secondary')}</div>`:'';
    const controls=step<7?actions(step>0?button('Anterior','data-prev','btn secondary'):'',`<button class="btn">${step===6?'Registrar solicitud de prueba':editFrom?'Volver al resumen':'Siguiente'}</button>`,button('Guardar borrador','data-save','btn ghost'),button('Salir','data-leave','btn ghost')):'';
    el.innerHTML=card(`<div class="spread"><span class="steps-label">Paso ${step+1} de 8</span>${chip(state.via)}</div><progress value="${step+1}" max="8" aria-label="Progreso de la solicitud"></progress>${draftControl}<form class="stack wizard-screen"><h2 tabindex="-1" data-step-title>${stageNames[step]}</h2>${forms[step]}${controls}</form><div data-output></div>`,'form-shell');
    const form=el.querySelector('form');
    if(step===7)return;
    form.addEventListener('change',e=>{
      const {name,value}=e.target;
      if(name==='documents'){setState('documents',new FormData(form).getAll('documents'));return;}
      if(name==='category'&&value!==state.category){categoryChanged=true;state.topic='';state.background='';state.goal='';}
      if(name==='party'){form.elements.partyName.innerHTML=value==='Empresa'?'<option>Empresa Ejemplo Norte</option>':'<option>Parte Ejemplo A</option>';}
      if(name==='plan'){const p=findRecord(catalog.plans,value);form.querySelector('[data-plan-summary]').textContent=(p.price===null?'Cotización personalizada':money(p.price))+'. Importe referencial.';}
      if(name&&name!=='review')setState(name,value);
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(step===6){
        if(saved)return;
        if(!state.category||!state.topic||!state.background||!state.goal){
          step=state.category?1:0;render();focus();
          showNotice(el,'Completa la categoría y las tres opciones de descripción.','error');
          return;
        }
        saved=cases.create(state);
        auth.enter(saved.owner);
        storage.remove(draftKey);dirty=false;
      }
      next(); if(saved)announce('Se registró un expediente de muestra.');
    });
    el.querySelector('[data-save]')?.addEventListener('click',save);
    el.querySelector('[data-prev]')?.addEventListener('click',()=>{step--;editFrom=false;render();focus();});
    el.querySelector('[data-restore]')?.addEventListener('click',()=>{state=structuredClone(previous.state);step=Math.min(6,Math.max(0,previous.step));dirty=false;render();focus();});
    el.querySelector('[data-leave]')?.addEventListener('click',async()=>{if(!dirty || await confirmAction('Salir de esta solicitud','Los cambios posteriores al último guardado se perderán.','Salir')){autoskip=true;go(backPath);}});
    el.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>{step=Number(b.dataset.edit);editFrom=true;render();focus();}));
  }
  render();
}

export function mount(name,el,catalog) {
  if(name==='assistant') chat(el,catalog);
  else if(name==='wizard') wizard(el,catalog);
  else if(name==='start') {
    const category=findRecord(catalog.services,params.get('tipo'))?.id;
    if(category) {
      for(const link of el.parentElement.querySelectorAll('a[href*="asistente.html"],a[href*="nueva-solicitud.html"]')) {
        const target=new URL(link.href);
        target.searchParams.set('tipo',category);
        link.href=target.href;
      }
    }
  }
}

