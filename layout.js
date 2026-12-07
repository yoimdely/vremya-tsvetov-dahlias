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

  const plot = document.querySelector('.growth-plot');
  if (plot) {
    const controls = plot.querySelector('.growth-controls');
    const steps = [...controls.querySelectorAll('[data-growth-stage]')];
    const replay = controls.querySelector('.growth-replay');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let finish;
    let observer;
    function showStage(stage) {
      observer?.disconnect();
      clearTimeout(finish);
      plot.dataset.growth = stage;
      for (const step of steps) {
        step.setAttribute('aria-pressed', String(step.dataset.growthStage === stage));
      }
    }
    function playGrowth() {
      if (motion.matches) return showStage('flower');
      if (plot.dataset.growth === 'playing') return;
      showStage('playing');
      finish = setTimeout(() => showStage('flower'), 2400);
    }
    for (const step of steps) step.addEventListener('click', () => showStage(step.dataset.growthStage));
    replay.addEventListener('click', playGrowth);
    motion.addEventListener('change', () => {
      if (motion.matches && plot.dataset.growth === 'playing') showStage('flower');
    });
    controls.hidden = false;
    if (!motion.matches && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry=>entry.isIntersecting)) playGrowth();
      }, {threshold:.2});
      observer.observe(plot);
    }
  }

  const contents = document.querySelector('.care-contents-panel');
  if (contents && matchMedia('(max-width: 700px)').matches) contents.open = false;

  const library = document.querySelector('.care-library-tools');
  if (library) {
    const search = library.querySelector('#care-search');
    const topic = library.querySelector('#care-topic');
    const plant = library.querySelector('#care-plant');
    const clear = library.querySelector('#care-clear');
    const results = library.querySelector('#care-results');
    const filterOptions = library.querySelector('.care-filter-options');
    const empty = document.getElementById('care-empty');
    const featured = document.querySelector('.journal-library');
    const groups = [...document.querySelectorAll('[data-care-group]')];
    const normalize = value => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
    const entries = [...document.querySelectorAll('[data-guide-topics]')].map(card => ({
      card, text:normalize(`${card.textContent} ${card.dataset.guideAlias}`), topics:card.dataset.guideTopics.split(' '), plant:card.dataset.guidePlant,
    }));
    function findArticles() {
      const words = normalize(search.value).split(/\s+/).filter(Boolean);
      let found = 0;
      for (const entry of entries) {
        const visible = (!plant.value || entry.plant===plant.value) && (!topic.value || entry.topics.includes(topic.value)) && words.every(word => entry.text.includes(word));
        entry.card.hidden = !visible;
        if (visible) found++;
      }
      const isFiltering = words.length > 0 || Boolean(topic.value || plant.value);
      results.textContent = isFiltering ? `Найдено: ${found} из ${entries.length}` : '';
      empty.hidden = found !== 0;
      for (const group of groups) group.hidden = !group.querySelector('.care-card:not([hidden])');
      clear.hidden = !isFiltering;
      if (featured) featured.hidden = isFiltering;
    }
    search.addEventListener('input', findArticles);
    topic.addEventListener('change', findArticles);
    plant.addEventListener('change', findArticles);
    for (const link of document.querySelectorAll('.care-categories a')) {
      link.addEventListener('click', () => {
        search.value = '';
        topic.value = '';
        plant.value = '';
        filterOptions.open = false;
        findArticles();
      });
    }
    clear.addEventListener('click', () => {
      search.value = '';
      topic.value = '';
      plant.value = '';
      filterOptions.open = false;
      search.focus();
      findArticles();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && filterOptions.open && filterOptions.contains(document.activeElement)) {
        filterOptions.open = false;
        filterOptions.querySelector('summary').focus();
      }
    });
    findArticles();
    library.hidden = false;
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
