import { appointment, dayLabel, findRecord, storage, today } from './services.js';
import { actions, announce, btn, button, card, chip, confirmAction, download, empty, esc, formValues, grid, notice, params, sampleDocument, select, showNotice } from './ui.js';
const iso=date=>date.toISOString().slice(0,10);
const dayDate=value=>new Date(value+'T12:00:00Z');
const add=(value,n)=>{const date=dayDate(value);date.setUTCDate(date.getUTCDate()+n);return iso(date);};
const monthLabel=value=>new Intl.DateTimeFormat('es-PE',{timeZone:'UTC',month:'long',year:'numeric'}).format(dayDate(value));
const weekdays=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const tabs=[['month','Mensual'],['week','Semanal'],['agenda','Agenda']];
export function calendar(el,catalog) {
  let professional=findRecord(catalog.profiles,params.get('perfil'))?.id||catalog.profiles[0].id;
  let selected=today(),cursor=selected, view='month', editing='';
  function render(){
    const rows=appointment.list().slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const current=dayDate(cursor);const first=cursor.slice(0,7)+'-01';
    const shift=(dayDate(view==='week'?cursor:first).getUTCDay()+6)%7;
    const start=add(view==='week'?cursor:first,-shift);
    const days=view==='week'?7:Math.ceil((shift+new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+1,0)).getUTCDate())/7)*7;
    const cell=(date)=>{
      const disabled=date<today()||view==='month'&&date.slice(0,7)!==cursor.slice(0,7);
      return `<button type="button" class="cal-day" aria-pressed="${date===selected}" aria-label="${dayLabel(date)}" data-date="${date}" ${disabled?'disabled':''}>${Number(date.slice(-2))}${rows.some(x=>x.professional===professional&&x.date===date&&!x.cancelled)?'<span aria-hidden="true"> ·</span>':''}</button>`;
    };
    const free=appointment.times.filter(time=>new Date(selected+'T'+time+':00-05:00')>new Date()&&!rows.some(x=>!x.cancelled&&x.id!==editing&&x.professional===professional&&x.date===selected&&x.time===time));
    const profile=findRecord(catalog.profiles,professional);
    const blocked=professional==='lia'&&storage.get('lia-shift','Próxima semana')==='Sin horarios';
    const schedule=blocked?[]:free;
    const previous=rows.find(x=>x.id===editing);
    const appointments=`<div class="stack">${rows.length?rows.map(row=>{
      const pro=findRecord(catalog.profiles,row.professional);
      return card(`<div class="spread"><div><strong>${dayLabel(row.date)} · ${esc(row.time)}</strong><div class="note">${esc(pro?.name)} · ${esc(row.id)}</div></div>${chip(row.cancelled?'Cancelada':'Reservada')}</div>
      ${actions(button('Descargar constancia',`data-receipt="${esc(row.id)}"`,'btn secondary'),row.cancelled?'':button('Reprogramar',`data-edit="${esc(row.id)}"`,'btn secondary'),row.cancelled?'':button('Cancelar cita',`data-cancel="${esc(row.id)}"`,'btn ghost'))}`);
    }).join(''):empty('Aún no hay citas de muestra.')}</div>`;
    el.innerHTML=grid([
      card(`<h2>Calendario</h2><p class="note">Horarios de muestra · Lima (UTC−5)</p><div class="tabs" aria-label="Vista del calendario">${tabs.map(([id,label])=>button(label,`data-calendar-view="${id}" aria-pressed="${id===view}"`,'pill')).join('')}</div>
       ${view==='agenda'?'<h3 class="big-link">Reservas y actividad</h3>'+appointments:`<div class="spread calendar-picker">${button('Anterior','data-move="-1" aria-label="Periodo anterior"','btn secondary')}<strong>${esc(view==='week'?dayLabel(start)+' al '+dayLabel(add(start,6)):monthLabel(cursor))}</strong>${button('Siguiente','data-move="1" aria-label="Periodo siguiente"','btn secondary')}</div>
       <div class="calendar-grid" aria-label="Fechas del calendario">${weekdays.map(w=>`<div class="cal-head">${w}</div>`).join('')}${Array.from({length:days},(_,i)=>cell(add(start,i))).join('')}</div>`}`),
      card(`<h2>${editing?'Reprogramar cita':'Reservar cita de prueba'}</h2><p>${dayLabel(selected)} · Perfil ficticio</p><form class="stack">
       ${select('Perfil de muestra','professional',catalog.profiles.map(p=>[p.id,p.name]),professional)}
       ${select('Horario de muestra','time',schedule.length?schedule:[['','Sin horarios disponibles']],previous?.time,'required '+(schedule.length?'':'disabled'))}
       <button class="btn" ${schedule.length?'':'disabled'}>${editing?'Confirmar reprogramación':'Confirmar reserva'}</button>
       ${editing?button('Volver sin cambios','data-cancel-edit','btn secondary'):''}</form><div data-output></div>${actions(btn('sala-virtual.html','Probar sala virtual','secondary'))}`)
    ],2,'split-main')+(view==='agenda'?'':'<h2 class="big-link">Reservas registradas</h2>'+appointments);
    el.querySelectorAll('[data-calendar-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.calendarView;render();el.querySelector('[aria-pressed=true]')?.focus();}));
    el.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{
      const sign=Number(b.dataset.move);
      cursor=view==='week'?add(cursor,7*sign):iso(new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+sign,1,12)));
      render();el.querySelector(`[data-move="${sign}"]`)?.focus();
    }));
    el.querySelectorAll('[data-date]').forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.date;render();el.querySelector(`[data-date="${selected}"]`)?.focus();}));
    el.querySelector('[name=professional]').addEventListener('change',e=>{professional=e.target.value;render();el.querySelector('[name=professional]').focus();});
    el.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();
      const {time}=formValues(e.target);
      if(!schedule.includes(time))return;
      const result=appointment.reserve({date:selected,time,professional,existing:editing});
      if(result.error){showNotice(el,result.error,'error');return;}
      editing='';render();showNotice(el,'Reserva de muestra confirmada.','success');announce('Agenda actualizada.');
    });
    el.querySelector('[data-cancel-edit]')?.addEventListener('click',()=>{editing='';render();});
    el.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>{
      const row=findRecord(rows,b.dataset.edit);
      editing=row.id;selected=row.date<today()?today():row.date;cursor=selected;professional=row.professional;view='month';render();el.querySelector('[name=time]').focus();
    }));
    el.querySelectorAll('[data-cancel]').forEach(b=>b.addEventListener('click',async()=>{
      if(await confirmAction('Cancelar cita de muestra','El horario volverá a estar disponible.','Cancelar cita')){appointment.cancel(b.dataset.cancel);if(editing===b.dataset.cancel)editing='';render();announce('Cita de prueba cancelada.');}
    }));
    el.querySelectorAll('[data-receipt]').forEach(b=>b.addEventListener('click',()=>{
      const row=findRecord(rows,b.dataset.receipt);
      download(row.id+'.txt',sampleDocument('Constancia de reserva simulada',[row.id,dayLabel(row.date)+' · '+row.time,findRecord(catalog.profiles,row.professional).name,row.cancelled?'Cancelada':'Reservada']));
    }));
  }
  render();
}

