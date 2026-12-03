import { auth, cart, cases, coupon, DemoPaymentProvider, findRecord, id, money, normalize, now, payments, storage } from './services.js';
import { publicBooks } from './public-resources.js';
import { displayTestCheckout } from './mp-test.js';
import { portal, externalLink } from './external.js';
import { root, tile, a, actions, announce, btn, button, card, check, chip, confirmAction, download, empty, esc, formValues, go, grid, input, notice, optCategories, optPlans, params, sampleDocument, select, showNotice, table } from './ui.js';

function quote(el,catalog) {
  const selected=findRecord(catalog.plans,params.get('plan'))?.id||'esencial';
  const extras=['Documentación ampliada','Coordinación adicional','Gestión de solicitudes múltiples'];
  el.innerHTML=grid([
    card(`<form class="stack">${select('Tipo de conflicto','category',optCategories(catalog))}
      ${select('Tipo de usuario','audience',[['persona','Persona natural'],['empresa','Empresa']],selected==='empresarial'?'empresa':'persona')}
      ${select('Plan','plan',optPlans(catalog),selected)}
      <div data-qty hidden>${input('Número estimado de solicitudes','qty','number','value="1" min="1" max="1000"')}</div>
      <fieldset><legend>Necesidades complementarias</legend>${extras.map(s=>check(s,'extra',`value="${esc(s)}"`)).join('')}</fieldset>
      ${input('Cupón de prueba (opcional)','coupon','text','autocomplete="off" maxlength="24" placeholder="ACOSTADEMO"')}
      <button class="btn">Actualizar cotización</button>
    </form>`),card('<h2>Resumen referencial</h2><div data-output aria-live="polite"></div>')
  ],2,'split-main');
  const f=el.querySelector('form');
  function draw(){
    const values=formValues(f);const plan=findRecord(catalog.plans,values.plan);
    const qty=el.querySelector('[data-qty]'); qty.hidden=values.audience!=='empresa'&&plan.price!==null;
    const estimates=new FormData(f).getAll('extra');
    const result=coupon(catalog,values.coupon,plan.id,plan.price||0);
    const extra=estimates.length?`<p>Adicionales: ${esc(estimates.join(', '))}. Se cotizan por separado.</p>`:'<p>Adicionales: sin selección.</p>';
    const onward=plan.price===null?btn('contacto.html','Solicitar cotización de prueba'):plan.price===0?btn('asistente.html','Comenzar gratis'):btn('checkout.html?plan='+plan.id+(result.code?'&cupon='+encodeURIComponent(result.code):''),'Probar checkout');
    el.querySelector('[data-output]').innerHTML=`<p class="subheading">${esc(plan.name)}</p><p>Precio base: ${plan.price===null?'A cotizar':money(plan.price)}</p>${extra}
      ${qty.hidden?'':`<p>Solicitudes estimadas: ${Math.min(1000,Math.max(1,parseInt(values.qty,10)||1))}.</p>`}
      <p>Descuento: ${money(result.discount)}</p><p>Impuestos: por definir para una operación futura.</p>
      ${result.error?notice(result.error,'error'):''}
      <p class="amount">${plan.price===null?'Cotización personalizada':money(plan.price-result.discount)}</p>
      <p class="note">Total referencial de demostración, sujeto a evaluación profesional.</p>${onward}
      ${button('Descargar cotización de muestra','data-download','btn secondary')}`;
    el.querySelector('[data-download]').addEventListener('click',()=>download('cotizacion-demo.txt',sampleDocument('Cotización',[plan.name,plan.price===null?'Sujeto a cotización':money(plan.price-result.discount),...estimates])));
  }
  f.addEventListener('submit',e=>{e.preventDefault();draw();});
  f.addEventListener('change',draw); draw();
}
const methods=[
  ['Tarjeta','Visa o Mastercard','Crédito o débito','pay-card.svg'],
  ['Yape','Yape','Billetera móvil','pay-yape.svg'],
  ['Plin','Plin','Pago desde tu app bancaria','pay-plin.svg'],
  ['Transferencia','Transferencia bancaria','Transferencia desde tu banco','pay-bank.svg'],
  ['Efectivo','Efectivo','Pago presencial de referencia','pay-cash.svg']
];
const choices=[['aprobado','Aprobado'],['rechazado','Rechazado'],['pendiente','Pendiente'],['cancelado','Cancelado']];
const casePath=(id)=>'panel/expediente.html?id='+encodeURIComponent(id);
const paymentTitle=(headline,icon)=>`<div class="checkout-title">${tile(icon)}<h2>${headline}</h2></div>`;
function checkout(el,catalog){
  const books=params.get('tipo')==='libros';
  const plan=findRecord(catalog.plans,params.get('plan'))||findRecord(catalog.plans,'esencial');
  const associated=findRecord(cases.forRole(auth.current()),params.get('case'));
  if(!books && plan.price===null){
    el.innerHTML=empty('El plan Empresarial se evalúa por cotización.')+btn('cotizador.html?plan=empresarial','Solicitar cotización');
    return;
  }
  if(!books && plan.price===0){
    el.innerHTML=notice('La orientación inicial no requiere pago.')+btn('asistente.html','Comenzar con Aco');
    return;
  }
  const subtotal=books?cart.total(catalog):plan.price;
  if(books&&!subtotal){el.innerHTML=empty('Tu carrito está vacío.')+btn('biblioteca/libros.html','Consultar catálogo');return;}
  const title=books?'Pedido de libros · práctica':'Plan '+plan.name;
  const orderKey=books?id('ORD-LIBROS'):associated?`CASO:${associated.id}:${plan.id}`:id('ORD-PLAN');
  const target=books?'libros':plan.id;
  const couponCode=(params.get('cupon')||(books?storage.get('cart-coupon',''):'')).slice(0,24);
  const methodsMarkup=methods.map(([id,name,desc,img],i)=>
    `<label class="pay-choice"><input name="method" type="radio" value="${id}" ${i===0?'checked':''}><img src="${root}assets/payment/${img}" alt="" width="58" height="35"><span><strong>${name}</strong><small>${desc}</small></span></label>`).join('');
  el.innerHTML=`<div data-live-payment></div><div class="checkout-layout">
      <div class="stack"><form id="payment-practice" class="stack">
        ${card(paymentTitle('Método de pago','card')+`<fieldset><legend class="sr-only">Métodos de pago</legend><div class="pay-choices">${methodsMarkup}</div></fieldset>
          <p class="note">Modo de práctica. Puedes elegir un método sin ingresar datos bancarios.</p>`,'checkout-box')}
        ${card(paymentTitle('Cupón y condiciones','shield')+`<div class="stack">
          ${input('Código promocional','coupon','text',`autocomplete="off" maxlength="24" placeholder="ACOSTADEMO" value="${esc(couponCode)}"`)}
          ${check('He leído las condiciones de esta operación.','agree','required')}${a('legal/terminos.html','Leer términos y condiciones')}
          <details class="pay-options"><summary>Opciones de la prueba</summary>${select('Resultado de prueba','status',choices)}</details>
        </div>`,'checkout-box')}
      </form></div>
      <aside class="checkout-summary">${card(paymentTitle('Resumen','receipt')+`<h3>${esc(title)}</h3>
        ${books?'<ul>'+cart.lines(catalog).map(l=>`<li>${esc(l.book.name)} × ${l.qty}</li>`).join('')+'</ul>':associated?`<p class="note checkout-case">Expediente ${esc(associated.id)}</p>`:''}
        <div class="spread"><span>Subtotal</span><strong>${money(subtotal)}</strong></div>
        <div data-total aria-live="polite"></div>
        <div class="pay-foot"><button class="btn" form="payment-practice">Confirmar pago de prueba</button><p class="note">Consulta cualquier condición del servicio antes de confirmar.</p></div>
        <div data-output></div>`,'checkout-box')}</aside></div>`;
  const f=el.querySelector('form');
  const confirm=el.querySelector('[form=payment-practice]');
  const shipping=books?(catalog.shipping??0):0;
  function draw(){
    const deal=coupon(catalog,f.elements.coupon.value.trim(),target,subtotal);
    el.querySelector('[data-total]').innerHTML=`<div class="spread"><span>Descuento</span><strong>${money(deal.discount)}</strong></div>
      ${shipping?`<div class="spread"><span>Envío</span><strong>${money(shipping)}</strong></div>`:''}
      <div class="spread checkout-total"><strong>Total</strong><span class="amount">${money(subtotal-deal.discount+shipping)}</span></div>${deal.error?notice(deal.error,'error'):''}`;
    return deal;
  }
  f.elements.coupon.addEventListener('input',draw);draw();
  f.addEventListener('submit',e=>{
    e.preventDefault();
    const deal=draw();if(deal.error){f.elements.coupon.focus();return;}
    const {status,method}=formValues(f);
    if(!methods.some(row=>row[0]===method))return;
    confirm.disabled=true;
    try {
      const order={order:orderKey,title,subtotal,discount:deal.discount,total:subtotal-deal.discount+shipping,code:deal.code,kind:books?'books':'plan',plan:plan.id,caseId:associated?.id||null};
      const payment=new DemoPaymentProvider().charge(order,status,method);
      if(books&&payment.status==='aprobado'){cart.clear();storage.remove('cart-coupon');}
      go('pago-resultado.html?id='+encodeURIComponent(payment.id));
    } catch {showNotice(el,'No se pudo registrar el resultado. Puedes volver a intentarlo.','error');confirm.disabled=false;}
  });
  if(!books)portal().then(data=>{
    if(data.testPayments?.includes(plan.id)){
      displayTestCheckout(el.querySelector('[data-live-payment]'),plan.id,data.account);
      return;
    }
    if(!data.payments?.includes(plan.id))return;
    el.querySelector('[data-live-payment]').innerHTML=card(`<h2>Pagar en Mercado Pago</h2><p><strong>${esc(title)}</strong> · ${money(subtotal)}</p><p>Revisa el titular, concepto e importe en la página del proveedor antes de confirmar. El cupón de práctica se aplica únicamente a la simulación.</p>
      ${data.account?`<a class="btn" href="${root}api/payment/start/${esc(plan.id)}">Continuar a Mercado Pago</a>`:btn('acceso.html','Ingresa con Google para continuar')}
      <p class="note">La confirmación del pago se consulta en Mercado Pago.</p>`,'partners-intro');
    const practice=document.createElement('details');
    practice.className='card pad pay-options';
    const summary=document.createElement('summary');
    summary.textContent='Explorar los métodos en modo de práctica';
    const layout=el.querySelector('.checkout-layout');
    layout.before(practice);
    practice.append(summary,layout);
  });
}


function result(el) {
  const tx=findRecord(payments.list(),params.get('id'));
  if(!tx){el.innerHTML=empty('No encontramos ese pago en este navegador.')+btn('checkout.html','Abrir checkout');return;}
  const retry=tx.kind==='books'?'checkout.html?tipo=libros':'checkout.html?plan='+tx.plan+(tx.caseId?'&case='+encodeURIComponent(tx.caseId):'');
  const colors={aprobado:'success',rechazado:'error',pendiente:'',cancelado:''};
  el.innerHTML=card(`<h2>Pago ${esc(tx.status)}</h2>${notice('Transacción ficticia: '+tx.id,colors[tx.status])}<p>${esc(tx.title)} · ${esc(tx.method)}</p><p class="amount">${money(tx.total)}</p><div data-output></div>
    ${actions(tx.status==='aprobado'?button('Descargar comprobante de muestra','data-doc'):'',tx.status==='pendiente'?button('Consultar estado','data-status','btn secondary'):'',['rechazado','cancelado'].includes(tx.status)?btn(retry,'Reintentar o cambiar el método'):'',btn('panel/pagos.html','Historial de pagos','secondary'),tx.caseId?btn(casePath(tx.caseId),'Consultar expediente','ghost'):'')}`,'form-shell');
  el.querySelector('[data-doc]')?.addEventListener('click',()=>download(tx.id+'.txt',sampleDocument('Comprobante de pago de prueba',[tx.id,tx.title,tx.method,money(tx.total)])));
  el.querySelector('[data-status]')?.addEventListener('click',()=>showNotice(el,'Estado consultado: pendiente en la demostración.'));
}
function cover(book) {
  return `<div class="book-cover" data-tone="${esc(book.tone)}" aria-label="Portada ficticia"><small>Colección jurídica · Demostración</small><strong>${esc(book.name)}</strong><small>${esc(book.author)}</small></div>`;
}
function bookCard(book) {
  return card(cover(book)+`${chip('Publicación demostrativa')}<h3>${esc(book.name)}</h3><p>${esc(book.category)} · ${esc(book.format)}</p><p class="amount">${money(book.price)}</p><p class="note">${esc(book.availability)} (simulada)</p>
    ${actions(btn('biblioteca/detalle-libro.html?id='+book.id,'Ver detalles','secondary'),button('Añadir al carrito',`data-add="${book.id}" ${book.availability==='Disponible'?'':'disabled'}`))}`);
}
function add(catalog,key,qty=1) {
  const book=findRecord(catalog.books,key);
  if(book?.availability!=='Disponible')return;
  const old=cart.list()[key]||0;
  const value=cart.set(key,old+qty);
  announce(value<=old?'El carrito admite hasta 20 unidades de este libro.':'Libro de muestra añadido. '+value+' unidad(es) en el carrito.');
}
function books(el,catalog) {
  if(params.get('vista')!=='prueba'){publicBooks(el);return;}
  const list=k=>[...new Set(catalog.books.map(x=>x[k]))];
  el.innerHTML=card(`<form class="grid cols3">
    ${input('Buscar libro o autor','q','search','maxlength="100" placeholder="Ej. diálogo"')}
    ${select('Categoría','category',[['','Todas'],...list('category')])}
    ${select('Autor','author',[['','Todos'],...list('author')])}
    ${select('Formato','format',[['','Todos'],...list('format')])}
    ${select('Precio','price',[['','Todos'],['40','Hasta S/ 40.00'],['mayor','Más de S/ 40.00']])}
    ${select('Disponibilidad','availability',[['','Todas'],...list('availability')])}
    ${select('Ordenar','sort',[['title','Título'],['low','Precio menor a mayor'],['high','Precio mayor a menor']])}
  </form>${actions(btn('biblioteca/carrito.html','Ver carrito','secondary'))}`)+`<p role="status"></p><div data-books></div>`;
  const f=el.querySelector('form');
  const draw=()=>{
    const {q,price,sort,...filters}=formValues(f);
    const rows=catalog.books.filter(b=>Object.entries(filters).every(([k,v])=>!v||b[k]===v) &&
      normalize(b.name+' '+b.author).includes(normalize(q)) && (!price||(price==='40'?b.price<=4000:b.price>4000)))
      .sort((a,b)=>sort==='low'?a.price-b.price:sort==='high'?b.price-a.price:a.name.localeCompare(b.name,'es'));
    el.querySelector('[role=status]').textContent=rows.length+' publicaciones de muestra';
    el.querySelector('[data-books]').innerHTML=rows.length?grid(rows.map(bookCard),4):empty('No hay libros que coincidan con estos filtros.');
  };
  f.addEventListener('input',draw);f.addEventListener('submit',e=>e.preventDefault());
  el.addEventListener('click',e=>{const b=e.target.closest('[data-add]');if(b)add(catalog,b.dataset.add);});draw();
}
function book(el,catalog) {
  const item=findRecord(catalog.books,params.get('id'));
  if(!item){el.innerHTML=empty('Elige una publicación del catálogo.')+btn('biblioteca/libros.html','Explorar catálogo');return;}
  const disabled=item.availability==='Disponible'?'':'disabled';
  el.innerHTML=card(grid([cover(item),`<div>${chip('Publicación demostrativa')}<h2>${esc(item.name)}</h2><p>${esc(item.description)}</p>
    <p>Autoría: ${esc(item.author)} · ${esc(item.publisher)}. ${esc(item.format)}.</p><p class="amount">${money(item.price)}</p>
    <p>${esc(item.availability)} (simulada)</p>
    <form class="stack">${input('Cantidad','quantity','number','min="1" max="20" value="1" required class="quantity" '+disabled)}
    ${actions(`<button class="btn" ${disabled}>Añadir al carrito</button>`,button('Comprar en demostración','data-buy '+disabled,'btn secondary'),btn('biblioteca/carrito.html','Ver carrito','ghost'))}</form></div>`],2))+
    `<h2 class="big-link">Publicaciones relacionadas</h2>${grid(catalog.books.filter(b=>b.id!==item.id).map(bookCard),3)}`;
  const f=el.querySelector('form');
  const addMain=()=>{if(!f.reportValidity())return false;add(catalog,item.id,Number(f.elements.quantity.value));return true;};
  f.addEventListener('submit',e=>{e.preventDefault();addMain();});el.querySelector('[data-buy]').addEventListener('click',()=>{if(addMain())go('checkout.html?tipo=libros');});
  el.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>add(catalog,b.dataset.add)));
}
function cartPage(el,catalog) {
  function draw() {
    const rows=cart.lines(catalog);const subtotal=cart.total(catalog);const shipped=catalog.shipping??0;
    if(!rows.length){el.innerHTML=empty('Tu carrito de muestra está vacío.')+btn('biblioteca/libros.html?vista=prueba','Explorar libros');return;}
    const saved=storage.get('cart-coupon','');
    const deal=coupon(catalog,saved,'libros',subtotal);
    el.innerHTML=card(table('Contenido del carrito',['Libro','Cantidad','Importe','Acciones'],rows.map(({book,qty})=>[
       a('biblioteca/detalle-libro.html?id='+book.id,book.name),`<label><span class="sr-only">Cantidad de ${esc(book.name)}</span><input type="number" min="1" max="20" value="${qty}" class="quantity" data-quantity="${book.id}"></label>`,
       money(book.price*qty),button('Eliminar',`data-remove="${book.id}"`,'btn secondary')])))+
    card(`<form class="stack">${input('Cupón de prueba','code','text',`maxlength="24" autocomplete="off" placeholder="ACOSTADEMO" value="${esc(saved)}"`)}<button class="btn secondary">Aplicar cupón</button></form><div data-output>${deal.error?notice(deal.error,'error'):''}</div>
      <p>Subtotal: ${money(subtotal)} · Descuento: ${money(deal.discount)}</p><p>Envío: ${catalog.shipping===null?'Sin tarifa configurada':money(shipped)}</p>
      <p class="amount">Total: ${money(subtotal-deal.discount+shipped)}</p>
      ${actions(btn('checkout.html?tipo=libros','Finalizar compra de prueba'),btn('biblioteca/libros.html?vista=prueba','Continuar comprando','secondary'),button('Vaciar carrito','data-clear','btn ghost'))}`);
    el.querySelectorAll('[data-quantity]').forEach(f=>f.addEventListener('change',()=>{
      if(!f.reportValidity()||!f.value){f.value=cart.list()[f.dataset.quantity];return;}
      const active=f.dataset.quantity;cart.set(active,Number(f.value));draw();el.querySelector(`[data-quantity="${active}"]`)?.focus();
    }));
    el.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>{cart.set(b.dataset.remove,0);draw();announce('Libro eliminado del carrito.');}));
    el.querySelector('[data-clear]').addEventListener('click',async()=>{if(await confirmAction('Vaciar carrito','Se quitarán todos los libros de muestra.','Vaciar')){cart.clear();storage.remove('cart-coupon');draw();}});
    el.querySelector('form').addEventListener('submit',e=>{
      e.preventDefault();const code=e.target.elements.code.value;const result=coupon(catalog,code,'libros',subtotal);
      if(result.error){showNotice(el,result.error,'error');return;}
      storage.set('cart-coupon',result.code||'');draw();announce(result.code?'Cupón de prueba aplicado.':'Cupón retirado.');
    });
  }
  draw();
}
const modules={quote,checkout,'payment-result':result,books,book,cart:cartPage};
export const mount=(name,el,catalog)=>modules[name](el,catalog);

