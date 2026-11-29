(() => {
  'use strict';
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
