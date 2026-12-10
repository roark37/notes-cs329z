/* Shared enhancements; the lecture remains readable without JavaScript. */
(() => {
  'use strict';
  const cards = [...document.querySelectorAll('.slide-card')];
  if (!cards.length) return;
  document.documentElement.classList.add('reader-ready');
  const total = cards.length;

  // Storage is optional: blocked storage must never break the reader.
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* optional */ } },
  };
  // Retain reading positions saved before lecture pages moved into notes/.
  const bookDirectory = location.pathname.replace(/(?:notes\/)?lecture\d{2}-notes\.html$/, '');
  const namespace = `cs329z:${bookDirectory}`;
  const positionKey = `${namespace}:lecture-${document.body.dataset.lecture}:position`;
  const rail = document.getElementById('contents');
  const scrim = document.getElementById('scrim');
  const menu = document.getElementById('menu');
  function toggleMenu(open, restoreFocus = false) {
    rail.classList.toggle('is-open', open);
    scrim.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) document.getElementById('close-menu').focus();
    else if (restoreFocus) menu.focus();
  }
  menu.addEventListener('click', () => toggleMenu(!rail.classList.contains('is-open')));
  document.getElementById('close-menu').addEventListener('click', () => toggleMenu(false, true));
  scrim.addEventListener('click', () => toggleMenu(false, true));
  rail.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    if (!rail.classList.contains('is-open')) return;
    toggleMenu(false);
    const target = document.getElementById(link.hash.slice(1));
    if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
  }));

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && rail.classList.contains('is-open')) toggleMenu(false, true);
  });

  function preparePrint() { cards.forEach(card => { const img = card.querySelector('figure img'); if (img) img.loading = 'eager'; }); }
  window.addEventListener('beforeprint', preparePrint);
  const progress = document.getElementById('progress');
  function updateProgress() {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = `${max > 0 ? Math.min(100, 100 * scrollY / max) : 0}%`;
  }
  let scheduled = false;
  window.addEventListener('scroll', () => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => { updateProgress(); scheduled = false; });
    }
  }, { passive: true });
  window.addEventListener('resize', updateProgress);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const active = entries.filter(entry => entry.isIntersecting && !entry.target.hidden)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!active) return;
      const n = Number(active.target.dataset.page);
      const position = cards.indexOf(active.target) + 1;
      document.getElementById('current-slide').textContent = `Slide ${n} · ${position} of ${total}`;
      storage.set(positionKey, active.target.id);
    }, { rootMargin: '-70px 0px -55% 0px', threshold: 0 });
    cards.forEach(card => observer.observe(card));
  }
  updateProgress();
})();
