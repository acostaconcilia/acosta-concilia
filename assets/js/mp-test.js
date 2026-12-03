import { actions, btn, button, card, root } from './ui.js';

const spanishStatus={
  created:'Creada', processed:'Procesada', approved:'Aprobado', accredited:'Acreditado',
  pending:'Pendiente', in_process:'En revisión', rejected:'Rechazado', failed:'Fallido',
  canceled:'Cancelado', cancelled:'Cancelado', refunded:'Reembolsado', expired:'Expirada'
};
const hosts=['www.mercadopago.com.pe','mercadopago.com.pe','sandbox.mercadopago.com.pe'];

async function readResponse(response) {
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.message || (response.status===401?'Ingresa de nuevo con Google para continuar.':'No se pudo completar la solicitud de prueba.'));
  return data;
}
function providerUrl(value) {
  const link=new URL(value);
  if(link.protocol!=='https:'||!hosts.includes(link.host)||link.username||link.password||!link.pathname.startsWith('/checkout/'))throw new Error('Mercado Pago no devolvió un enlace de prueba válido.');
  return link.href;
}

export function displayTestCheckout(el,plan,identified){
  el.innerHTML=card(`<h2>Mercado Pago · Entorno de prueba</h2>
    <p>Abre el formulario oficial y sigue la guía de Mercado Pago para ingresar una tarjeta de prueba. Después puedes consultar el estado aquí.</p>
    <p class="note">La orden se crea con el precio de catálogo. Los cupones de práctica se prueban en el formulario local.</p>
    ${identified?actions(button('Crear orden de prueba','data-test-order')):actions(btn('acceso.html','Ingresar con Google'))}
    <div data-test-result aria-live="polite" role="status"></div><div data-test-actions class="actions"></div>`,'partners-intro');
  if(!identified)return;
  const start=el.querySelector('[data-test-order]');
  const result=el.querySelector('[data-test-result]');
  const buttons=el.querySelector('[data-test-actions]');
  let attempt=null;
  start.addEventListener('click',async()=>{
    start.disabled=true;
    result.textContent='Creando orden de prueba…';
    try {
      attempt ??= crypto.randomUUID();
      const data=await readResponse(await fetch(root+'api/payment/test/orders',{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({plan,attempt})}));
      const checkout=providerUrl(data.checkout_url);
      const pay=document.createElement('a');
      pay.className='btn';
      pay.href=checkout;
      pay.target='_blank';
      pay.rel='noopener noreferrer';
      pay.textContent='Abrir Checkout Pro de prueba';
      const check=document.createElement('button');
      check.className='btn secondary';
      check.type='button';
      check.textContent='Consultar estado';
      buttons.replaceChildren(pay,check);
      result.textContent='Orden creada: '+data.id+'.';
      start.textContent='Crear otra orden de prueba';
      attempt=null;
      check.addEventListener('click',async()=>{
        check.disabled=true;
        result.textContent='Consultando a Mercado Pago…';
        try {
          const status=await readResponse(await fetch(root+'api/payment/test/orders/'+encodeURIComponent(data.id),{cache:'no-store'}));
          const current=spanishStatus[status.payment_status] || spanishStatus[status.status] || status.payment_status || status.status || 'sin información todavía';
          result.textContent='Mercado Pago informa: '+current+(status.payment_detail?' ('+status.payment_detail+')':'')+'.';
        } catch(error) { result.textContent=error.message || 'No se pudo consultar el estado.'; }
        finally { check.disabled=false; }
      });
    } catch(error) {
      result.textContent=error.message || 'No se pudo crear la orden de prueba.';
    } finally {
      start.disabled=false;
    }
  });
}

