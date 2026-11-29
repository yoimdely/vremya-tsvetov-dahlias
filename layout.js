(() => {
  'use strict';
  const menu = document.querySelector('.site-menu');
  if (menu) {
    const trigger = menu.querySelector('summary');
    const close = () => { menu.open = false; };
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.open || document.querySelector('dialog[open]')) return;
      close();
      trigger.focus();
    });
    document.addEventListener('click', event => {
      if (!menu.open || (menu.contains(event.target) && !event.target.closest('a'))) return;
      close();
      if (menu.contains(document.activeElement)) trigger.focus();
    });
    document.addEventListener('focusin', event => {
      if (menu.open && !menu.contains(event.target)) close();
    });
  }

  const photo = document.querySelector('.hero-frame img');
  if (photo) {
    const frame = photo.closest('.hero-frame');
    const fallback = frame.querySelector('.hero-photo-fallback');
    const loader = frame.querySelector('.flower-loader');
    const finish = () => {
      const failed = photo.naturalWidth === 0;
      frame.classList.toggle('photo-unavailable', failed);
      frame.classList.toggle('photo-ready', !failed);
      fallback.hidden = !failed;
      loader.hidden = true;
    };
    photo.addEventListener('load', finish);
    photo.addEventListener('error', finish);
    if (photo.complete) finish();
  }

  const dock=document.querySelector('.mobile-dock');
  if(!dock)return;
  const measure=()=>{
    const height=Math.ceil(dock.getBoundingClientRect().height);
    const root=document.documentElement;
    // When large text wraps, put the taller navigation in the document flow.
    const inFlow=height>96;
    root.toggleAttribute('data-dock-in-flow',inFlow);
    root.style.setProperty('--dock-height',`${inFlow?0:height}px`);
  };
  measure();
  if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(dock);
  else window.addEventListener('resize',measure);
})();
