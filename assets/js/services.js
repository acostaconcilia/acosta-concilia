const prefix = 'acosta-demo:';
const fallback = new Map();
function area(session) {
  try { return session ? sessionStorage : localStorage; } catch { return null; }
}
export const storage = {
  get(key, initial, session=false) {
    try {
      const name = prefix + key;
      const raw = fallback.has(name) ? fallback.get(name) : area(session)?.getItem(name);
      return raw == null ? initial : JSON.parse(raw);
    } catch { return initial; }
  },
  set(key, value, session=false) {
    const name = prefix + key;
    const payload = JSON.stringify(value);
    try {
      const target=area(session);
      if (!target) throw new Error('Almacenamiento indisponible');
      target.setItem(name, payload);
      fallback.delete(name);
    } catch { fallback.set(name,payload); }
    return value;
  },
  remove(key, session=false) {
    const name = prefix + key;
    fallback.delete(name);
    try { area(session)?.removeItem(name); } catch { /* state unavailable */ }
  },
  reset() {
    for (const session of [true,false]) {
      const target=area(session);
      try {
        for (const name of Object.keys(target || {})) if (name.startsWith(prefix)) target.removeItem(name);
      } catch { /* state unavailable */ }
    }
    fallback.clear();
  }
};
export const roles = {
  cliente:{label:'Cliente', name:'Marina de muestra'},
  conciliador:{label:'Conciliador', name:'Lía de muestra'},
  empresa:{label:'Empresa', name:'Empresa Ejemplo Norte'},
  administrador:{label:'Administrador', name:'Equipo de demostración'}
};
export const auth = {
  current:()=>storage.get('role',null,true),
  enter(role) { return Object.hasOwn(roles,role) ? storage.set('role',role,true) : null; },
  exit:()=>storage.remove('role',true)
};
const configURL = new URL('../data/catalogos.json', import.meta.url);
let pending;
export function config() {
  return pending ??= fetch(configURL).then(response => {
    if (!response.ok) throw new Error('Catálogo no disponible');
    return response.json();
  }).catch(error => { pending=undefined; throw error; });
}
export const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const dayLabel = (date) => /^(\d{4})-(\d{2})-(\d{2})$/.test(date??'') ? date.split('-').reverse().join('/') : '—';
export const dateTime = (iso) => new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'}).format(new Date(iso));
export const now = () => new Date().toISOString();
export const money = (cents) => 'S/ '+(cents/100).toFixed(2);
export const normalize = (value='') => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').trim();
export const id = (label) => label+'-'+Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
export const profileAvailability = profile => profile.id==='lia'?storage.get('lia-shift',profile.availability):profile.availability;
export const findRecord = (list,value) => list.find(item => item.id===value);
const words = (value) => normalize(value).split(/\s+/).filter(word=>word.length>=3 && !['para','con','entre','tengo','problema','una','que','por','del','hay','necesito','quiero','sobre','existente'].includes(word));
export function searchConflicts(catalog,{query='',category='',audience='',sort=''}={}) {
  const terms = words(query);
  const results = catalog.conflicts.filter(item=>(!category || category===item.category) && (!audience || item.audiences.includes(audience))).map(item=>{
    const name=normalize(item.name);
    const index = [...words(item.name),...item.keywords.map(normalize)];
    const score = terms.reduce((total,word)=> total + (name.split(' ').includes(word)?4:index.some(key=>key===word || (word.length>=4 && (key.startsWith(word) || word.startsWith(key))))?2:0),0);
    return {item,score};
  });
  return results.filter(x=>!normalize(query) || x.score>0)
    .sort((a,b)=>sort==='az'?a.item.name.localeCompare(b.item.name,'es'):b.score-a.score)
    .map(x=>x.item);
}
export class AIProvider {
  reply() { throw new Error('Falta implementar el proveedor.'); }
}
export class DemoAIProvider extends AIProvider {
  constructor(catalog) { super(); this.catalog=catalog; }
  reply(raw, previous='') {
    const input=normalize(raw);
    if (/\b(violenc\w*|amenaz\w*|agresi\w*|delit\w*|urgenc\w*|matar|golpe\w*|arma\w*|abuso|herid\w*)\b/.test(input)) {
      return {text:'Si hay peligro inmediato en Perú, llama a la Central Policial 105. Para orientación ante violencia familiar o sexual, consulta la Línea 100. Busca ayuda especializada antes de iniciar una conciliación ordinaria.',links:[['https://www.gob.pe/547','Ver canales oficiales']],category:'',urgent:true};
    }
    if (/humana?|profesional|persona atienda/.test(input)) return {text:'Puedes probar la solicitud para evaluación profesional. El formulario usa ejemplos y se registra en el navegador.',links:[['nueva-solicitud.html?via=humana','Solicitar atención humana']],category:previous};
    if (/precio|plan|cuesta|costo|pago.*plan/.test(input)) return {text:'El plan Gratuito cuesta S/ 0.00, Esencial S/ 99.00, Integral S/ 199.00 y Premium S/ 349.00. Empresarial se cotiza. Los importes son referenciales.',links:[['precios.html','Comparar planes']],category:previous};
    if (/funciona|pasos|proceso/.test(input)) return {text:'Primero identifica el conflicto. Después organiza una solicitud ficticia, explora el diálogo y revisa su avance desde el panel.',links:[['como-funciona.html','Ver etapas']],category:previous};
    const found=searchConflicts(this.catalog,{query:input});
    let category= /\bvecinal\b/.test(input)?'vecinal':/\b(comercial|empresa|empresas)\b/.test(input)?'comercial':/\b(civil|personas|particulares)\b/.test(input)?'civil':found[0]?.category||'';
    const selected = found.find(item=>item.category===category);
    if (category) {
      const service=findRecord(this.catalog.services,category);
      const prompt=category==='civil'?'¿Existe algún acuerdo escrito o comprobante de ejemplo?':category==='comercial'?'¿El desacuerdo está en la entrega, el plazo o el importe?':'¿El desacuerdo tiene que ver con ruidos, reparaciones o el uso de un espacio común?';
      const detail=selected ? ' Para empezar, podrías reunir: '+selected.docs : '';
      return {text:'El conflicto podría relacionarse con '+service.name.toLowerCase()+'.'+detail+' '+prompt+' La categoría necesita evaluación.',category,links:[[`servicios/${service.id}.html`,'Explorar categoría'],[`nueva-solicitud.html?tipo=${category}`,'Iniciar solicitud']]};
    }
    category=previous;
    if (category && /\b(si|no|escrito|comprobante|documento|plazo|importe|fechas)\b/.test(input)) return {text:'Anota el antecedente y qué queda por confirmar. Puedes pasar al formulario, elegir los documentos ficticios y revisar el resumen.',category,links:[['nueva-solicitud.html?tipo='+category,'Organizar solicitud']]};
    return {text:'Para orientarte mejor, dime si el ejemplo trata de una deuda, un alquiler, una factura o un desacuerdo entre vecinos. También puedes pedir atención humana.',links:[['servicios/buscador.html','Buscar por tema']],category};
  }
}
export const notify = {
  list:()=>storage.get('notifications',[]),
  add(text,route) { storage.set('notifications',[{id:id('AV'),text,route,date:now(),read:false},...this.list()].slice(0,100)); document.dispatchEvent(new Event('notices-changed')); },
  read(target) { storage.set('notifications',this.list().map(n=>target==='all'||n.id===target?{...n,read:true}:n)); document.dispatchEvent(new Event('notices-changed')); }
};
const examples=[
  {id:'DEMO-AC-2026-0001',category:'civil',topic:'Deuda entre particulares',background:'Dos personas difieren en el saldo pendiente de un préstamo ficticio.',goal:'Aclarar el saldo y evaluar cuotas.',previous:'Sí',party:'Persona natural',owner:'cliente',assigned:'lia',documents:['Resumen de solicitud','Ficha de conflicto'],plan:'esencial',stage:2,area:'Operaciones',date:'2026-12-01T16:00:00Z'},
  {id:'DEMO-AC-2026-0002',category:'comercial',topic:'Factura de muestra pendiente',background:'Una entrega parcial generó un desacuerdo sobre el saldo ficticio.',goal:'Revisar la orden y la entrega.',previous:'No',party:'Empresa',owner:'empresa',assigned:'mateo',documents:['Cotización'],plan:'integral',stage:4,area:'Compras',date:'2026-12-02T16:00:00Z'},
  {id:'DEMO-AC-2026-0003',category:'vecinal',topic:'Uso del patio común',background:'Dos unidades ficticias tienen propuestas distintas para el patio.',goal:'Definir horarios de ejemplo.',previous:'No',party:'Persona natural',owner:'cliente',assigned:'renata',documents:['Ficha de conflicto'],plan:'gratuito',stage:9,area:'Operaciones',date:'2026-12-02T17:00:00Z'}
].map(c=>({...c,events:[{date:c.date,label:'Solicitud iniciada'},{date:c.date,label:'Información registrada'}]}));
export const cases = {
  list:()=>storage.get('cases',examples),
  forRole(role) {
    return this.list().filter(c=>role==='administrador'||c.owner===role||(role==='conciliador'&&c.assigned==='lia'));
  },
  create(input) {
    const list=this.list();
    let serial=storage.get('serial',3);
    let caseId;
    do { caseId = 'DEMO-AC-'+today().slice(0,4)+'-'+String(++serial).padStart(4,'0'); } while (findRecord(list,caseId));
    const date=now();
    const item={...input,id:caseId,owner:input.party==='Empresa'?'empresa':'cliente',assigned:'lia',area:input.party==='Empresa'?'Compras':'Operaciones',date,stage:2,events:['Solicitud iniciada','Información registrada','Pendiente de revisión profesional'].map(label=>({label,date}))};
    storage.set('cases',[item,...list]); storage.set('serial',serial);
    notify.add('Expediente de muestra registrado: '+item.id,'panel/expediente.html');
    return item;
  },
  update(caseId,stage,label,observation='') {
    let updated;
    storage.set('cases',this.list().map(c=>c.id!==caseId?c:(updated={...c,stage:typeof stage==='number'?stage:c.stage,alternative:typeof stage==='string'?stage:null,events:[{date:now(),label,observation},...c.events]})));
    if (updated) notify.add(label+' · '+caseId,'panel/expediente.html');
    return updated;
  }
};
export const appointment = {
  times:['09:00','10:30','12:00','15:00','16:30'],
  list:()=>storage.get('appointments',[]),
  reserve({date,time,professional,existing=''}) {
    const list=this.list();
    const stamp=new Date(date+'T'+time+':00-05:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)||!this.times.includes(time)||!Number.isFinite(stamp.getTime())||stamp<=new Date()) return {error:'Elige una fecha y hora futuras.'};
    if (existing && !list.some(x=>x.id===existing&&!x.cancelled)) return {error:'La reserva ya no está activa.'};
    if (list.some(x=>!x.cancelled&&x.id!==existing&&x.date===date&&x.time===time&&x.professional===professional)) return {error:'Ese horario ya está reservado para este perfil.'};
    const item={id:existing||id('CITA'),date,time,professional,cancelled:false};
    storage.set('appointments',[...list.filter(x=>x.id!==existing),item]);
    notify.add(existing?'Cita de muestra reprogramada.':'Cita de muestra registrada.','panel/calendario.html');
    return {item};
  },
  cancel(code) { storage.set('appointments',this.list().map(x=>x.id===code?{...x,cancelled:true}:x)); notify.add('Cita de muestra cancelada.','panel/calendario.html'); }
};
export const cart = {
  list:()=>storage.get('cart',{}),
  set(book,qty) {
    const items=this.list();
    const amount=Math.min(20,Math.max(0,Math.round(qty)||0));
    if (amount) items[book]=amount; else delete items[book];
    storage.set('cart',items);
    return amount;
  },
  lines(catalog) { return Object.entries(this.list()).map(([key,qty])=>({book:findRecord(catalog.books,key),qty})).filter(x=>x.book?.availability==='Disponible'); },
  total(catalog) { return this.lines(catalog).reduce((sum,line)=>sum+line.book.price*line.qty,0); },
  clear:()=>storage.remove('cart')
};
export const payments = {list:()=>storage.get('payments',[])};
export function coupon(catalog,code,target,subtotal) {
  const found=storage.get('coupons-config',catalog.coupons).find(c=>c.code===String(code).trim().toUpperCase());
  const used=payments.list().filter(p=>p.code===found?.code&&['aprobado','pendiente'].includes(p.status)).length;
  if (!code) return {discount:0,code:''};
  if (!found || !found.active || !found.applies.includes(target) || found.starts>today() || found.ends<today() || used>=found.limit) return {discount:0,error:'El cupón de prueba no está disponible para esta selección.'};
  const amount=found.type==='percentage'?Math.round(subtotal*found.value/100):found.value;
  return {code:found.code,discount:Math.min(subtotal,Math.max(0,amount))};
}
export class PaymentProvider {
  charge() { throw new Error('Falta implementar el proveedor.'); }
}
export class DemoPaymentProvider extends PaymentProvider {
  charge(order,status,method) {
    if (!['aprobado','rechazado','pendiente','cancelado'].includes(status)) throw new Error('Resultado desconocido.');
    const list=payments.list();
    const duplicate=list.find(item=>item.order===order.order && ['aprobado','pendiente'].includes(item.status));
    if (duplicate && order.kind!=='books') return duplicate;
    const item={...order,status,method,id:id('PAGO'),date:now()};
    storage.set('payments',[item,...list]);
    notify.add('Pago de prueba '+status+': '+item.title,'panel/pagos.html');
    return item;
  }
}
class BackendOnly {
  unavailable() { throw new Error('Esta integración requiere un backend autorizado.'); }
}
export class CulqiProvider extends PaymentProvider { charge(){ return new BackendOnly().unavailable(); } }
export class MercadoPagoProvider extends PaymentProvider { charge(){ return new BackendOnly().unavailable(); } }
export class RemoteAIProvider extends AIProvider { reply(){ return new BackendOnly().unavailable(); } }

