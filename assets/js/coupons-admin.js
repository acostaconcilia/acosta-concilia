import { id, storage, today } from './services.js';
import { actions, announce, button, card, check, chip, confirmAction, esc, formValues, input, modal, optPlans, select, table } from './ui.js';
export const demoCoupons=catalog=>storage.get('coupons-config',catalog.coupons);
export function couponsAdmin(el,catalog) {
  const draw=()=>{
    const list=demoCoupons(catalog);
    el.innerHTML=card(`<div class="spread"><h3>Cupones demostrativos</h3>${button('Crear cupón de prueba','data-new-coupon')}</div><p class="note">Los cupones configurados aquí afectan el cotizador y los pagos de muestra de este navegador.</p>`+
      table('Cupones',['Código','Rebaja','Vigencia','Plan o compra','Estado','Acciones'],list.map(c=>[esc(c.code),
        c.type==='percentage'?c.value+' %':'S/ '+(c.value/100).toFixed(2),esc(c.starts+' a '+c.ends),esc(c.applies.join(', ')),chip(c.active?'Activo':'Archivado'),
        actions(button('Editar cupón',`data-edit-coupon="${esc(c.code)}"`,'btn secondary'),button(c.active?'Archivar cupón':'Reactivar cupón',`data-archive-coupon="${esc(c.code)}"`,'btn ghost'))])));
    el.querySelector('[data-new-coupon]').addEventListener('click',()=>edit());
    el.querySelectorAll('[data-edit-coupon]').forEach(b=>b.addEventListener('click',()=>edit(list.find(c=>c.code===b.dataset.editCoupon))));
    el.querySelectorAll('[data-archive-coupon]').forEach(b=>b.addEventListener('click',async()=>{
      const c=list.find(x=>x.code===b.dataset.archiveCoupon);
      if(c && await confirmAction(c.active?'Archivar cupón':'Reactivar cupón',c.code,c.active?'Archivar':'Reactivar')){
        storage.set('coupons-config',list.map(x=>x===c?{...x,active:!x.active}:x));draw();announce('Cupón de prueba actualizado.');
      }
    }));
  };
  function edit(current){
    const code=current?.code||id('DEMO').slice(0,12);
    const scope=[...optPlans(catalog).filter(([key])=>!['gratuito','empresarial'].includes(key)),['libros','Libros']];
    const end=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
    const dlg=modal(current?'Editar cupón de prueba':'Crear cupón de prueba',`<form class="stack">
      ${input('Código ficticio','code','text',`value="${esc(code)}" readonly required`)}
      ${select('Tipo de descuento','type',[['percentage','Porcentaje'],['fixed','Importe en céntimos']],current?.type)}
      ${input('Valor de descuento','value','number',`value="${current?.value||10}" required min="1" max="100" step="1"`)}
      ${input('Inicio','starts','date',`value="${esc(current?.starts||today())}" required`)}
      ${input('Vencimiento','ends','date',`value="${esc(current?.ends||end)}" required`)}
      ${input('Límite de usos','limit','number',`value="${current?.limit||5}" required min="1" max="100" step="1"`)}
      <fieldset><legend>Se aplica a</legend>${scope.map(([key,n])=>check(n,'applies',`value="${key}" ${(current?.applies||['libros']).includes(key)?'checked':''}`)).join('')}</fieldset>
      ${check('Cupón activo','active',current?.active===false?'':'checked')}
      ${check('Confirmo la configuración de muestra.','agree','required')}
      <div class="danger-text" role="alert" data-coupon-error></div><button class="btn">Guardar cupón</button></form>`);
    const f=dlg.querySelector('form');
    const adjust=()=>{f.elements.value.max=f.elements.type.value==='percentage'?'100':'100000';};
    f.elements.type.addEventListener('change',adjust);adjust();
    f.addEventListener('submit',e=>{
      e.preventDefault();
      const {type,value,starts,ends,limit,active}=formValues(f);
      const applies=new FormData(f).getAll('applies');
      const output=f.querySelector('[data-coupon-error]');
      if(starts>ends || !applies.length){output.textContent='Indica fechas en orden y selecciona un plan o una compra.';return;}
      const record={code,type,value:Number(value),starts,ends,limit:Number(limit),applies,active:Boolean(active)};
      storage.set('coupons-config',[record,...demoCoupons(catalog).filter(c=>c.code!==code)]);
      dlg.close();draw();announce('Cupón de prueba guardado.');
    });
  }
  draw();
}

