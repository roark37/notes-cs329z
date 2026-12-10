/* Shared screen-reading size. Print paragraphs retain their stylesheet size. */
(() => {
  'use strict';
  const key = 'cs329z-book-text-size';
  const sizes = ['auto', '12', '14', '16', '18', '20', '22', '24'];
  const valid = value => sizes.includes(value);
  const get = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = () => { try { localStorage.setItem(key, current); } catch { /* Optional storage. */ } };
  const mobile = matchMedia('(max-width:800px)');
  const offlineSize = location.protocol === 'file:' ? new URLSearchParams(location.search).get('textSize') : null;
  const stored = get();
  let current = valid(offlineSize) ? offlineSize : valid(stored) ? stored : 'auto';

  function apply() {
    if (current === 'auto') document.documentElement.style.removeProperty('--text-size');
    else document.documentElement.style.setProperty('--text-size', `${current}px`);
    document.querySelectorAll('select[data-book-text-size]').forEach(select => {
      select.querySelector('option[value="auto"]').textContent = `Auto · ${mobile.matches ? 14 : 16}px`;
      select.value = current;
    });
    if (location.protocol === 'file:') {
      const root = new URL(document.body.dataset.lecture ? '../' : './', location.href);
      document.querySelectorAll('a[href]').forEach(link => {
        if (link.getAttribute('href').startsWith('#')) return;
        const url = new URL(link.href);
        if (url.protocol === 'file:' && url.pathname.startsWith(root.pathname) && url.pathname.endsWith('.html')) {
          url.searchParams.set('textSize', current);
          link.href = url.href;
        }
      });
    }
  }

  function set(value, persist = true) {
    if (!valid(value)) return;
    current = value;
    if (persist) save();
    apply();
  }

  function prepareSelector(select) {
    select.classList.add('small-button', 'text-size-select');
    select.dataset.bookTextSize = '';
    select.setAttribute('aria-label', 'Text size / 正文字号');
    select.title = 'Text size / 正文字号';
    select.replaceChildren();
    sizes.forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value === 'auto' ? `Auto · ${mobile.matches ? 14 : 16}px` : `${value}px`;
      select.append(option);
    });
    select.value = current;
    select.hidden = false;
    select.addEventListener('change', () => set(select.value));
    return select;
  }

  window.BookTextSize = Object.freeze({
    get value() { return current; },
    set,
    createSelector() { return prepareSelector(document.createElement('select')); },
  });
  document.querySelectorAll('select[data-book-text-size]').forEach(prepareSelector);
  save();
  apply();
  mobile.addEventListener('change', apply);
  window.addEventListener('resize', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) set(valid(event.newValue) ? event.newValue : 'auto', false);
  });
  function sync() {
    const value = get();
    if (valid(value) && value !== current) set(value, false);
    else apply();
  }
  window.addEventListener('pageshow', sync);
  window.addEventListener('focus', sync);
})();
