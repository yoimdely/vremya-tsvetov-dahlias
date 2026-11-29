(() => {
  'use strict';
  const core=window.OrderCore;
  const products=window.CATALOG_DATA?.products;
  const product=products?.find(item=>item.row===Number(document.body.dataset.row));
  if(!core||!product)return;

  const $=id=>document.getElementById(id);
  const storageKey='vc-cart-v1';
  const step=core.step(product);
  const tracking=new URLSearchParams(location.search);
  let quantity=step;
  tracking.delete('sort');
  tracking.delete('saved');
  for(const link of document.querySelectorAll('a[href]:not([href^="#"])')){
    const target=new URL(link.href);
    for(const [key,value] of tracking)if(!target.searchParams.has(key))target.searchParams.set(key,value);
    link.href=target.href;
  }

  function readCart(){
    return core.restore(localStorage.getItem(storageKey),products);
  }
  function updateCart(cart){
    const total=core.totals(core.lines(cart,products)).quantity;
    for(const counter of document.querySelectorAll('.variety-count')){
      counter.textContent=total;
      counter.hidden=!total;
    }
    $('variety-cart').hidden=!total;
  }
  function updateQuantity(){
    $('variety-quantity').textContent=`${quantity} ${product.unit}`;
    $('variety-minus').disabled=quantity===step;
    $('variety-plus').disabled=!core.validQty(product,quantity+step);
    $('variety-total').textContent=core.known(product)?`За выбранное количество: ${core.money(product.price*quantity)}`:'Стоимость уточнит менеджер';
  }

  $('variety-minus').addEventListener('click',()=>{
    quantity-=step;
    updateQuantity();
    if($('variety-minus').disabled)$('variety-plus').focus({preventScroll:true});
  });
  $('variety-plus').addEventListener('click',()=>{
    quantity+=step;
    updateQuantity();
    if($('variety-plus').disabled)$('variety-minus').focus({preventScroll:true});
  });
  document.querySelector('.variety-jump').addEventListener('click',()=>{
    $('variety-options').focus({preventScroll:true});
  });
  $('variety-add').addEventListener('click',()=>{
    try{
      const cart=readCart();
      const next=(cart[product.row]||0)+quantity;
      if(!core.validQty(product,next)){
        $('variety-feedback').textContent='Слишком большое количество. Уточните заказ у менеджера.';
        return;
      }
      cart[product.row]=next;
      localStorage.setItem(storageKey,JSON.stringify(cart));
      updateCart(cart);
      $('variety-feedback').textContent=`В корзине: ${next} ${product.unit} этого сорта.`;
      const counter=Number(document.querySelector('meta[name="metrika-counter"]')?.content);
      if(Number.isSafeInteger(counter)&&counter>0&&typeof window.ym==='function')window.ym(counter,'reachGoal','add_to_cart');
    }catch{
      $('variety-feedback').textContent='Браузер не сохранил корзину. Попробуйте добавить сорт из каталога.';
      $('variety-fallback').hidden=false;
    }
  });
  window.addEventListener('storage',event=>{
    if(event.key===storageKey){updateCart(core.restore(event.newValue,products));$('variety-feedback').textContent='';}
  });
  try{updateCart(readCart());}catch{return;}
  updateQuantity();
  $('variety-fallback').hidden=true;
  $('variety-purchase').hidden=false;
})();
