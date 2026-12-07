(() => {
  'use strict';
  const C=window.OrderCore,D=window.TelegramDelivery,products=window.CATALOG_DATA.products;
  const byRow=new Map(products.map(p=>[p.row,p]));
  const $=id=>document.getElementById(id),escape=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const savedKey='vc-saved-v1';
  function readSaved(value){try{const rows=JSON.parse(value);return new Set(Array.isArray(rows)?rows.filter(row=>byRow.has(row)):[]);}catch{return new Set();}}
  let saved=new Set(),savedOnly=new URLSearchParams(location.search).get('saved')==='1';
  try{saved=readSaved(localStorage.getItem(savedKey));}catch{}
  let cart={},selected={},limit=24,prepared=null,preparedText='',route='',catalogScroll=0,noticeTimer;
  try{cart=C.restore(localStorage.getItem('vc-cart-v1'),products);}catch{}
  const items=()=>C.lines(cart,products);
  const contact=()=>Object.fromEntries(['name','phone','address','comment'].map(k=>[k,$(k).value]));
  const variant=p=>[p.size?`Размер: ${escape(p.size)}`:'Размер материала уточнит менеджер',p.box?`Ящик: ${p.box} ${p.unit}`:'',p.portion?`Порция: ${p.portion} ${p.unit}`:'Порцию уточнит менеджер',p.relatedRows?.length?`То же фото у строки №${p.relatedRows.join(', №')}. Сверьте название и цену.`:''].filter(Boolean).join('<br>');
  const cost=p=>C.known(p)?`${C.money(p.price)} <span>за 1 ${p.unit}</span>`:'Уточнит менеджер';
  const image=(p,cls='',first=false)=>`<img class="${cls}" src="${p.photo}" alt="${escape(p.name)}" ${first?`fetchpriority="high"`:`loading="lazy"`} decoding="async" width="640" height="640">`;
  function announce(text){$('announcement').textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('announcement').textContent='',5000);}
  function save(){try{localStorage.setItem('vc-cart-v1',JSON.stringify(cart));}catch{announce('В этом браузере корзина не сохраняется после обновления страницы.');}updateCount();invalidate();}
  function updateCount(){
    const lines=items(),total=C.totals(lines);
    $('cart-count').textContent=total.quantity;
    $('dock-count').textContent=total.quantity;
    $('dock-count').hidden=!total.quantity;
    $('cart-nav').setAttribute('aria-label',`Корзина: ${total.quantity} единиц, ${lines.length} позиций`);
    if(total.quantity)$('channel-prompt').hidden=true;
  }
  function invalidate(){if(prepared){prepared=null;preparedText='';$('prepared').hidden=true;$('message-text').value='';$('delivery-status').textContent='';$('prepare').textContent='Проверить и подготовить заказ';}}
  function quantity(p,q,scope){return `<div class="quantity"><button class="secondary" data-action="minus" data-scope="${scope}" data-row="${p.row}" aria-label="Уменьшить количество ${escape(p.name)}" ${q<=C.step(p)?'disabled':''}>−</button><output aria-live="polite" aria-label="Количество ${escape(p.name)}" id="qty-${scope}-${p.row}">${q}</output><button class="secondary" data-action="plus" data-scope="${scope}" data-row="${p.row}" aria-label="Увеличить количество ${escape(p.name)}" ${q+C.step(p)>100000?'disabled':''}>+</button></div>`;}
  function selectionText(p,q){return C.known(p)?`Итого ${C.money(p.price*q)}`:'Цена уточняется';}
  function saveButton(p){return `<button class="secondary save-variety" data-action="save-variety" data-row="${p.row}" aria-pressed="${saved.has(p.row)}" aria-label="В избранном: ${escape(p.name)}, строка ${p.row}">${saved.has(p.row)?'♥ В избранном':'♡ Сохранить сорт'}</button>`;}
  function productCard(p,index){
    const q=selected[p.row]||C.step(p);
    return `<article class="product" id="product-${p.row}">
      <button class="photo-button" data-action="photo" data-row="${p.row}" aria-label="Открыть крупное фото ${escape(p.name)}">${image(p,'',index===0)}<span class="photo-label">Увеличить</span></button>
      <div class="product-body"><p class="row-label">Строка №${p.row}${p.portion?` · Порция ${p.portion} ${p.unit}`:''}</p>
      <h3><a class="variety-name" href="georgin-${p.row}.html${escape(location.search)}">${escape(p.name)}</a></h3><p class="price">${cost(p)}</p>
      <div class="product-order">${quantity(p,q,'catalog')}<p class="selection-total" id="selection-${p.row}">${selectionText(p,q)}</p></div>
      <button class="primary add" data-action="add" data-row="${p.row}">Добавить в корзину</button>
      <p class="added-note" id="added-${p.row}"${cart[p.row]?'':' hidden'}>${cart[p.row]?`В корзине: ${cart[p.row]} ${p.unit}`:''}</p>
      ${saveButton(p)}<details class="product-details"><summary>Сведения о позиции</summary><p class="details">${variant(p)}</p></details></div></article>`;
  }
  let exactRow=null;
  const catalogCollator=new Intl.Collator('ru',{numeric:true,sensitivity:'base'});
  const normalizeSearch=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const searchNames=new Map(products.map(p=>[p.row,normalizeSearch(p.name)]));
  const portionPrice=p=>C.known(p)&&Number.isInteger(p.portion)&&p.portion>0?Math.round(p.price*100)*p.portion:null;
  function renderCatalog(){
    const directory=$('variety-index');
    if(directory&&!directory.children.length)directory.innerHTML=[...products].sort((a,b)=>catalogCollator.compare(a.name,b.name)||a.row-b.row)
      .map(p=>`<li><a href="georgin-${p.row}.html${escape(location.search)}">${escape(p.name)} <span>№${p.row}</span></a></li>`).join('');
    const query=$('search').value.trim();
    const markedRow=query.match(/^(?:строк[аиуы]?\s*|ряд\s*)?№\s*(\d+)$/iu)||query.match(/^строк[аиуы]?\s+(\d+)$/iu);
    const words=normalizeSearch(query).split(' ').filter(Boolean);
    const portion=Number($('portion-filter').value),sort=$('price-sort').value;
    const budget=Number($('portion-budget').value)*100;
    const found=products.filter(p=>{
      if((savedOnly&&!saved.has(p.row))||(portion&&p.portion!==portion))return false;
      if(budget&&(portionPrice(p)===null||portionPrice(p)>budget))return false;
      if(exactRow||markedRow)return p.row===(exactRow||Number(markedRow[1]));
      if(query&&!words.length)return false;
      return words.every(word=>searchNames.get(p.row).includes(word))||String(p.row).includes(query);
    });
    if(sort==='name')found.sort((a,b)=>catalogCollator.compare(a.name,b.name)||a.row-b.row);
    if(sort.startsWith('price-'))found.sort((a,b)=>{
      if(C.known(a)!==C.known(b))return C.known(a)?-1:1;
      return (C.known(a)?(a.price-b.price)*(sort==='price-up'?1:-1):0)||a.row-b.row;
    });
    if(sort==='portion-up')found.sort((a,b)=>(portionPrice(a)??Infinity)-(portionPrice(b)??Infinity)||a.row-b.row);
    $('clear-filters').hidden=!portion&&!sort&&!budget&&!savedOnly;
    const filterCount=[portion,sort,budget].filter(Boolean).length;
    $('filter-count').textContent=filterCount;
    $('filter-count').hidden=!filterCount;
    $('saved-only').setAttribute('aria-pressed',String(savedOnly));$('saved-count').textContent=saved.size;
    $('catalog-grid').innerHTML=found.slice(0,limit).map(productCard).join('');$('results-count').textContent=query||portion||budget||savedOnly?`Найдено: ${found.length} из ${products.length}`:`${products.length} позиций`;
    $('no-results').querySelector('h2').textContent=savedOnly&&!saved.size?'В избранном пока ничего нет':'Ничего не найдено';
    $('no-results').querySelector('p').textContent=savedOnly&&!saved.size?'Нажмите «Сохранить сорт» на понравившейся карточке.':'Измените поиск или сбросьте фильтры.';
    $('no-results').hidden=found.length>0;$('load-more').hidden=limit>=found.length;$('shown-count').textContent=found.length?`Показано ${Math.min(limit,found.length)} из ${found.length}`:'';
  }
  function positionCount(count){
    const last=count%10, pair=count%100;
    const word=pair>=11&&pair<=14?'позиций':last===1?'позиция':last>=2&&last<=4?'позиции':'позиций';
    return `${count} ${word}`;
  }
  function summary(){const lines=items(),t=C.totals(lines);return `<div class="totals"><p>Всего: ${t.quantity} ед. · ${positionCount(lines.length)}</p><strong>${t.incomplete?'Сумма известных позиций':'Стоимость товаров'}: ${C.money(t.amount)}</strong>${t.incomplete?'<p class="notice">Расчёт неполный: цену или порцию части товаров уточнит менеджер.</p>':''}<p class="muted">Доставка и окончательные условия подтверждаются менеджером. Наличие не гарантировано.</p></div>`;}
  function lineHTML(x,editable){
    const p=x.product;
    const lineTotal=x.total===null?'Сумму уточнит менеджер':C.money(x.total);
    return `<article class="cart-item">${image(p)}<div class="cart-item-copy"><h3>${escape(p.name)}</h3><p class="row-label">Строка №${p.row}${p.portion?` · Порция ${p.portion} ${p.unit}`:''}</p>${p.size?`<p>Размер: ${escape(p.size)}</p>`:''}${editable?`<p>${C.known(p)?C.money(p.price)+' за 1 '+p.unit:'Цену уточнит менеджер'}</p>`:''}<p><strong>${x.quantity} ${p.unit} · ${lineTotal}</strong></p></div>${editable?`<div class="cart-controls">${quantity(p,x.quantity,'cart')}<button class="secondary remove" data-action="remove" data-row="${p.row}">Удалить <span class="sr-only">${escape(p.name)}</span></button></div>`:''}</article>`;
  }
  function renderCart(){if(!items().length){$('cart-content').innerHTML='<div class="empty"><h2>Пока здесь нет цветов</h2><p>Выберите георгины в каталоге, и они появятся здесь.</p><button class="primary" data-route="catalog">Вернуться к выбору</button></div>';return;}
    $('cart-content').innerHTML=items().map(x=>lineHTML(x,true)).join('')+summary()+'<div class="cart-next"><button class="primary" data-route="checkout">Перейти к оформлению</button></div>';
  }
  function renderCheckout(){
    const lines=items();
    if(!lines.length){go('cart');return;}
    const total=C.totals(lines);
    $('checkout-items').innerHTML=`<details><summary>Ваш заказ <strong>${total.quantity} ед. · ${total.incomplete?'сумма уточняется':C.money(total.amount)}</strong></summary>${lines.map(x=>lineHTML(x,false)).join('')}<p class="muted">Доставка согласуется с менеджером отдельно.</p></details>`;
  }
  const publicPages={home:'index.html',catalog:'georginy.html',help:'how-to-order.html',delivery:'delivery.html',news:'news.html',portions:'guide-portions.html'};
  function reportGoal(name){
    const counter=Number(document.querySelector('meta[name="metrika-counter"]')?.content);
    if(Number.isSafeInteger(counter)&&counter>0&&typeof window.ym==='function')window.ym(counter,'reachGoal',name);
  }
  const channelDialog=$('channel-dialog');
  const channelKey='vc-channel-reminder-v1';
  let channelNext=0,channelShown=false;
  const channelStarted=Date.now();
  try{channelNext=Number(localStorage.getItem(channelKey))||0;}catch{}
  function deferChannel(){
    channelShown=true;
    try{localStorage.setItem(channelKey,String(Date.now()+14*86400000));}catch{}
  }
  function maybeOfferChannel(){
    if(channelShown||Date.now()<channelNext||Date.now()-channelStarted<15000||window.scrollY<Math.min(600,innerHeight*.65))return;
    if(!['home','catalog'].includes(route)||savedOnly||items().length||document.querySelector('dialog[open]')||document.activeElement?.matches('input,select,textarea,button,a[href]'))return;
    $('channel-prompt').hidden=false;
    deferChannel();
  }
  $('dismiss-channel').addEventListener('click',()=>{$('channel-prompt').hidden=true;});
  $('channel-info').addEventListener('click',()=>{channelDialog.showModal();});
  channelDialog.addEventListener('close',()=>{
    $('channel-prompt').hidden=true;
    if(document.activeElement===$('channel-info'))$('main').focus({preventScroll:true});
  });
  window.addEventListener('scroll',maybeOfferChannel,{passive:true});
  window.setTimeout(maybeOfferChannel,15000);
  document.querySelectorAll('[data-channel-link]').forEach(link=>link.addEventListener('click',()=>{
    deferChannel();if(channelDialog.open)channelDialog.close();$('channel-prompt').hidden=true;reportGoal('telegram_channel_click');
  }));
  const pathRoute=()=>Object.keys(publicPages).find(key=>publicPages[key]===location.pathname.split('/').at(-1))||'home';
  const readRoute=()=>{const hash=location.hash.slice(1);return ['home','catalog','search','help','how','delivery','cart','checkout','news','portions'].includes(hash)?hash:pathRoute();};
  function go(next,pick,section){
    if(route==='catalog')catalogScroll=window.scrollY;
    const target=new URL(publicPages[next]||publicPages[next==='search'?'catalog':'home'],location.href);
    target.search=location.search;
    target.searchParams.delete('sort');
    target.searchParams.delete('saved');
    if(next==='catalog'&&savedOnly)target.searchParams.set('saved','1');
    if(pick||(next==='catalog'&&exactRow))target.searchParams.set('sort',pick?.row||exactRow);
    if(!publicPages[next])target.hash=next;
    if(section)target.hash=section;
    if(target.href!==location.href)history.pushState(null,'',target);
    showRoute(next);
    if(section)$(section)?.scrollIntoView();
  }
  function showRoute(next){const anchor=next;next=({how:'help',search:'catalog'})[next]||next;const routes=[...Object.keys(publicPages),'cart','checkout'];next=routes.includes(next)?next:'home';if(next==='checkout'&&!items().length)next='cart';const changed=next!==route;route=next;
    for(const r of routes)$(r+'-view').hidden=r!==next;
    document.body.dataset.view=next;
    if(!['home','catalog'].includes(next))$('channel-prompt').hidden=true;
    document.title=({home:'Совместные закупки садовых растений',catalog:'Каталог георгинов: сорта, фото и цены',help:'Как участвовать в совместной закупке растений',delivery:'Доставка и получение растений',news:'Новости и советы',portions:'Как читать цену и размер порции георгинов',cart:'Корзина',checkout:'Оформление заказа'})[next]+' · Время цветов';
    document.querySelectorAll('.header [data-route],.mobile-dock [data-route]').forEach(link=>link.dataset.route===(next==='checkout'?'cart':next)?link.setAttribute('aria-current','page'):link.removeAttribute('aria-current'));
    if(next==='cart')renderCart();if(next==='checkout')renderCheckout();if(next==='catalog')renderCatalog();
    if(changed&&next==='checkout')reportGoal('checkout_open');
    if(changed){$('announcement').textContent='';clearTimeout(noticeTimer);window.scrollTo(0,next==='catalog'?catalogScroll:0);if(anchor!=='home'||location.hash)$('main').focus({preventScroll:true});}
    if(changed&&['help','delivery','news','portions'].includes(next))$(next+'-title').focus({preventScroll:true});
    if(anchor==='search')$('search').focus();
  }
  function clearExactRow(updateUrl=true){
    exactRow=null;
    if(!updateUrl)return;
    const url=new URL(location.href);
    if(url.searchParams.has('sort')){url.searchParams.delete('sort');history.replaceState(null,'',url);}
  }
  $('search').addEventListener('input',()=>{clearExactRow();limit=24;renderCatalog();});
  function resetSearch(){clearExactRow();$('search').value='';limit=24;renderCatalog();$('search').focus();}
  function setSavedFilter(value,updateUrl=true){
    savedOnly=value;
    if(!updateUrl)return;
    const url=new URL(location.href);
    if(value)url.searchParams.set('saved','1');else url.searchParams.delete('saved');
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  const catalogFilters=['portion-filter','price-sort','portion-budget'];
  function resetFilters(updateUrl=true){ for(const id of catalogFilters)$(id).value='';setSavedFilter(false,updateUrl); }
  $('clear-search').addEventListener('click',resetSearch);
  $('reset-search').addEventListener('click',()=>{resetFilters();resetSearch();});
  $('clear-filters').addEventListener('click',()=>{resetFilters();limit=24;renderCatalog();$('portion-filter').focus();});
  $('saved-only').addEventListener('click',()=>{setSavedFilter(!savedOnly);clearExactRow();$('search').value='';limit=24;renderCatalog();});
  for(const id of catalogFilters)$(id).addEventListener('change',()=>{limit=24;renderCatalog();});
  $('load-more').addEventListener('click',()=>{const previous=limit;limit+=24;renderCatalog();$('catalog-grid').children[previous]?.querySelector('button')?.focus();});
  $('cart-nav').addEventListener('click',()=>go('cart'));
  function syncCatalogRoute(){
    const params=new URLSearchParams(location.search);
    savedOnly=params.get('saved')==='1';
    const product=byRow.get(Number(params.get('sort')));
    if(product){
      if(exactRow!==product.row)resetFilters(false);
      exactRow=product.row;
      $('search').value=product.name;
    }else if(exactRow){
      exactRow=null;
      $('search').value='';
    }
  }
  const restoreRoute=()=>{
    const next=readRoute();
    if(location.hash==='#main')return;
    if(['catalog','search'].includes(next))syncCatalogRoute();
    if(next!==route||next==='catalog')showRoute(next);
  };
  window.addEventListener('hashchange',restoreRoute);window.addEventListener('popstate',restoreRoute);
  function followRoute(control){
    const destination=control.dataset.route;
    const product=byRow.get(Number(control.dataset.pick));
    const requestedSaved=Boolean(control.dataset.saved);
    const catalogEntry=destination==='catalog'&&control.tagName==='A';
    if(catalogEntry){
      resetFilters(false);
      savedOnly=requestedSaved;
      exactRow=product?.row||null;
      $('search').value=product?.name||'';
      limit=24;
    }
    go(control.dataset.focus||destination,product,control.dataset.anchor);
    if(product)$('search').focus();
    else if(catalogEntry&&!control.dataset.focus)window.scrollTo(0,0);
  }
  document.addEventListener('click',e=>{const button=e.target.closest('[data-action],[data-route]');if(!button)return;if(button.dataset.route){if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();followRoute(button);return;}
    const p=byRow.get(Number(button.dataset.row));if(!p)return;const action=button.dataset.action,scope=button.dataset.scope;
    if(action==='photo'){openPhoto(p);return;}
    if(action==='save-variety'){
      if(saved.has(p.row))saved.delete(p.row);else saved.add(p.row);
      try{localStorage.setItem(savedKey,JSON.stringify([...saved]));}catch{}
      if(savedOnly&&!saved.has(p.row)){renderCatalog();$('saved-only').focus();}
      else{button.outerHTML=saveButton(p);document.querySelector(`[data-action="save-variety"][data-row="${p.row}"]`)?.focus();$('saved-count').textContent=saved.size;}
      announce(saved.has(p.row)?`Сорт ${p.name} сохранён`:`Сорт ${p.name} удалён из избранного`);return;
    }
    if(action==='add'){const q=(cart[p.row]||0)+(selected[p.row]||C.step(p));if(!C.validQty(p,q)){announce('Слишком большое количество. Уточните заказ у менеджера.');return;}cart[p.row]=q;save();$('added-'+p.row).hidden=false;$('added-'+p.row).textContent=`В корзине: ${q} ${p.unit}`;announce(`Добавлено: ${p.name}, ${selected[p.row]||C.step(p)} ${p.unit}`);reportGoal('add_to_cart');return;}
    if(action==='remove'){const index=items().findIndex(x=>x.product.row===p.row);delete cart[p.row];save();renderCart();const rows=$('cart-content').querySelectorAll('.cart-item');(rows[Math.min(index,rows.length-1)]?.querySelector('button')||$('cart-content').querySelector('button'))?.focus();announce(`${p.name} удалён из корзины.`);return;}
    const current=scope==='cart'?cart[p.row]:selected[p.row]||C.step(p),q=current+(action==='plus'?1:-1)*C.step(p);if(!C.validQty(p,q))return;
    if(scope==='cart'){cart[p.row]=q;save();renderCart();const target=$('cart-content').querySelector(`[data-action="${action}"][data-row="${p.row}"]`);(target?.disabled?target.parentElement.querySelector('[data-action="plus"]'):target)?.focus();}
    else{selected[p.row]=q;$('qty-catalog-'+p.row).textContent=q;$('selection-'+p.row).textContent=selectionText(p,q);const parent=button.parentElement;parent.querySelector('[data-action="minus"]').disabled=q<=C.step(p);parent.querySelector('[data-action="plus"]').disabled=q+C.step(p)>100000;if(button.disabled)parent.querySelector('[data-action="plus"]').focus();}
  });
  document.addEventListener('error',e=>{if(e.target.tagName!=='IMG')return;const img=e.target;if(img.id==='large-photo'){img.hidden=true;$('photo-fallback').hidden=false;return;}const fallback=document.createElement('span');fallback.className='photo-placeholder';fallback.textContent='Фото временно недоступно';fallback.setAttribute('role','img');fallback.setAttribute('aria-label',img.alt+': фото недоступно');img.replaceWith(fallback);},true);
  function openPhoto(p){$('photo-title').textContent=p.name+' · Строка №'+p.row;$('large-photo').hidden=false;$('photo-fallback').hidden=true;$('large-photo').alt=p.name;$('large-photo').src=p.largePhoto;$('photo-dialog').showModal();$('close-photo').focus();}
  $('close-photo').addEventListener('click',()=>$('photo-dialog').close());$('photo-dialog').addEventListener('click',e=>{if(e.target===$('photo-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  for(const key of ['name','phone','address','comment'])$(key).addEventListener('input',()=>{invalidate();if(key!=='comment'){$(key).removeAttribute('aria-invalid');$(key+'-error').hidden=true;}});
  $('contact-form').addEventListener('submit',e=>{e.preventDefault();if(!items().length){go('cart');return;}const c=contact(),errors=C.validate(c);
    for(const key of ['name','phone','address']){const invalid=!!errors[key];$(key).setAttribute('aria-invalid',String(invalid));$(key+'-error').hidden=!invalid;$(key+'-error').textContent=errors[key]||'';}
    if(Object.keys(errors).length){$(Object.keys(errors)[0]).focus();return;}
    const previous=prepared;prepared=C.prepare(items(),c,prepared,()=>crypto.randomUUID(),()=>new Date().toISOString());preparedText=C.message(items(),c,prepared);
    if(previous!==prepared)reportGoal('order_prepared');
    const cc=C.clean(c),total=C.totals(items());
    $('review').innerHTML=`<div class="review-total"><span>Номер заявки <strong>${escape(prepared.number)}</strong></span><strong>${total.quantity} ед. · ${total.incomplete?'сумма уточняется':C.money(total.amount)}</strong></div><details class="review-contacts"><summary>Проверить контакты</summary><dl><dt>Имя</dt><dd>${escape(cc.name)}</dd><dt>Телефон</dt><dd>${escape(cc.phone)}</dd><dt>Адрес</dt><dd>${escape(cc.address)}</dd>${cc.comment?`<dt>Комментарий</dt><dd>${escape(cc.comment)}</dd>`:''}</dl></details>`;
    $('message-text').value=preparedText;
    const long=D.link(preparedText).tooLong;$('long-message').hidden=!long;$('send-order').textContent=long?'Скопировать длинный заказ':'Отправить заказ менеджеру';$('copy-order').hidden=long;$('prepared').hidden=false;$('prepare').textContent='Проверить заказ ещё раз';$('prepared-title').focus();$('prepared').scrollIntoView({block:'start'});
  });
  function currentPrepared(){if(!prepared||prepared.fingerprint!==C.fingerprint(items(),contact())){invalidate();announce('Заказ изменился. Проверьте и подготовьте его ещё раз.');return false;}return true;}
  function manualCopy(){ $('full-text').open=true;$('message-text').focus();$('message-text').select();$('delivery-status').textContent='Выделен полный текст. На телефоне нажмите и удерживайте текст, затем выберите «Копировать». На компьютере нажмите Ctrl+C. После этого откройте чат менеджера.';}
  $('copy-order').addEventListener('click',async()=>{if(!currentPrepared())return;const text=preparedText;if(await D.copy(text))$('delivery-status').textContent='Текст заказа скопирован. Вставьте его в чат менеджера и нажмите «Отправить».';else manualCopy();});
  $('select-text').addEventListener('click',manualCopy);
  $('send-order').addEventListener('click',async()=>{if(!currentPrepared())return;if(D.link(preparedText).tooLong){manualCopy();if(await D.copy(preparedText))$('delivery-status').textContent='Полный заказ скопирован. Откройте чат менеджера кнопкой ниже, вставьте текст и нажмите «Отправить».';return;}
    D.open(preparedText);reportGoal('telegram_click');$('delivery-status').textContent='Открыта ссылка Telegram. Проверьте текст в переписке и нажмите «Отправить». Если переход не сработал, скопируйте заказ и откройте чат менеджера.';
  });
  window.addEventListener('storage',e=>{if(e.key===savedKey){saved=readSaved(e.newValue);if(route==='catalog')renderCatalog();}if(e.key==='vc-cart-v1'){cart=C.restore(e.newValue,products);invalidate();updateCount();showRoute(route);announce('Корзина обновлена в другой вкладке. Проверьте её состав.');}});
  $('home-picks').innerHTML=[8,223,731].map(row=>byRow.get(row)).filter(Boolean).map(p=>`<article class="home-pick"><a href="georginy.html?sort=${p.row}" data-route="catalog" data-pick="${p.row}" aria-label="Смотреть сорт ${escape(p.name)}">${image(p)}<div class="home-pick-copy"><h3>${escape(p.name)}</h3><p>${cost(p)} <span aria-hidden="true">→</span></p></div></a></article>`).join('');
  if(pathRoute()==='catalog')syncCatalogRoute();
  updateCount();showRoute(readRoute());
  if(location.hash==='#site-update'&&pathRoute()==='news')$('site-update').scrollIntoView();
})();
