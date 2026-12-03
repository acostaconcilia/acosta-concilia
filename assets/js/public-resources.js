
import { esc, root, card, grid, btn, actions, input, select, empty } from './ui.js';
import { money, normalize } from './services.js';
import { externalLink } from './external.js';
const source=new URL('../data/recursos-publicos.json',import.meta.url);
let records;
export function publicResources() {
  return records??=fetch(source).then(r=>{
    if(!r.ok)throw new Error('La selección no está disponible.');
    return r.json();
  });
}
export function professionalCard(p,detail=false) {
  const profile=externalLink(p.linkedin,'Ver foto y trayectoria en LinkedIn');
  const primary=detail?profile:btn('perfil-conciliador.html?id='+p.id,'Ver trayectoria');
  const local=p.portrait && /^[a-z0-9-]+\.(?:webp|jpg|png)$/.test(p.portrait);
  const portrait=local?root+'assets/images/'+p.portrait:p.portraitUrl;
  const placeholder=`<span data-image-fallback ${portrait?'hidden':''} aria-hidden="true">${esc(p.initials)}</span>`;
  const face=`<div class="portrait-frame">${portrait?`<img data-source-image src="${esc(portrait)}" alt="Retrato de ${esc(p.name)}" width="${detail?144:88}" height="${detail?164:100}" loading="${detail?'eager':'lazy'}" decoding="async" referrerpolicy="no-referrer">`:''}${placeholder}</div>`;
  const credit=p.portraitSource?`<p class="note">Foto: ${externalLink(p.portraitSource,p.portraitCredit,'image-credit')}</p>`:'';
  return card(`<div class="person">${face}<div class="profile-copy"><span class="tag">${esc(p.organization)}</span><h3>${esc(p.name)}</h3></div></div>
    <p><strong>${esc(p.role)}</strong></p><p>${esc(p.experience)}</p>
    ${credit}${actions(primary,detail?externalLink(p.source,p.sourceLabel,'btn ghost'):profile)}`,detail?'profile-public profile-detail':'profile-public');
}
export async function directoryPublic(el) {
  try {
    const {professionals}=await publicResources();
    el.innerHTML=`<p class="lead partners-intro">Consulta la trayectoria pública de profesionales vinculados a la conciliación en el Perú. Estas fichas son referencias independientes.</p>${grid(professionals.map(p=>professionalCard(p)),3)}
      ${actions(externalLink('https://www.gob.pe/institucion/minjus/pages/13798-ministerio-de-justicia-y-derechos-humanos-direccion-de-conciliacion-extrajudicial-y-mecanismos-alternativos-de-solucion-de-conflictos','Consultar el MINJUSDH'),btn('conciliadores.html?vista=prueba','Explorar la agenda de práctica','ghost'))}`;
  } catch { el.innerHTML=empty('No pudimos cargar las fichas. Vuelve a abrir el directorio para reintentar.'); }
}
export function bookCard(b) {
  return `<article class="card pad book-public"><div class="book-photo"><img data-source-image src="${esc(b.coverUrl)}" alt="Portada de ${esc(b.title)}" width="220" height="294" loading="lazy" decoding="async" referrerpolicy="no-referrer"><small data-image-fallback hidden>${externalLink(b.url,'Ver portada en '+b.seller,'image-credit')}</small></div>
    <h3 class="big-link">${esc(b.title)}</h3><p>${esc(b.author)}</p><p class="note">${esc(b.description)}</p>
    <p class="amount">${money(b.price)}</p><p class="note">Precio y portada: ${esc(b.seller)} · 02/12/2026</p>
    ${actions(externalLink(b.url,'Ver portada y comprar','btn'))}</article>`;
}
export async function publicBooks(el) {
  try {
    const record=await publicResources();
    const data=record.books;
    el.innerHTML=`<div class="card pad"><form class="grid cols3" role="search">${input('Título o autor','q','search','placeholder="Buscar por título o autor" maxlength="100"')}
      ${select('Tema','category',[['','Todos'],...new Set(data.map(b=>b.category))])}${select('Ordenar','sort',[['title','Título'],['low','Menor precio'],['high','Mayor precio']])}</form></div>
      <p class="reference-note">La editorial o librería confirma disponibilidad, precio final, envío y devolución.</p><p role="status" class="note"></p><div data-books></div>
      ${actions(btn('biblioteca/guias.html','Consultar guías gratuitas','secondary'),btn('biblioteca/libros.html?vista=prueba','Explorar carrito de práctica','ghost'))}`;
    const f=el.querySelector('form');
    const draw=()=>{
      const items=data.filter(b=>(!f.elements.category.value||b.category===f.elements.category.value)&&normalize(b.title+' '+b.author).includes(normalize(f.elements.q.value)));
      const sort=f.elements.sort.value;
      items.sort((a,b)=>sort==='low'?a.price-b.price:sort==='high'?b.price-a.price:a.title.localeCompare(b.title,'es'));
      el.querySelector('[role=status]').textContent=items.length+' publicaciones';
      el.querySelector('[data-books]').innerHTML=items.length?grid(items.map(bookCard),3):empty('No hay publicaciones que coincidan.');
    };
    f.addEventListener('input',draw);f.addEventListener('submit',e=>e.preventDefault());draw();
  } catch { el.innerHTML=empty('No pudimos cargar la selección editorial en este momento.'); }
}

