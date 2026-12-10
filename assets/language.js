/* One language preference for the index and every lecture, separate from saved edits. */
(() => {
  'use strict';
  const key = 'cs329z-book-language';
  const defaultLanguage = 'zh-Hans';
  const options = [['both', 'Bilingual / 双语'], ['en', 'English'], ['zh-Hans', '中文']];
  const valid = value => options.some(([language]) => language === value);
  const get = name => { try { return localStorage.getItem(name); } catch { return null; } };
  const save = value => { try { localStorage.setItem(key, value); } catch { /* Optional storage. */ } };
  const description = document.querySelector('meta[name="description"][data-i18n-description-zh]');
  const englishDescription = description?.content;
  const ariaElements = [...document.querySelectorAll('[data-i18n-aria-zh]')];
  const englishLabels = ariaElements.map(element => element.getAttribute('aria-label'));
  // Carry the preference between offline files even in browsers with per-file storage.
  const offlineLanguage = location.protocol === 'file:' ? new URLSearchParams(location.search).get('lang') : null;
  const stored = get(key);
  const legacy = get('cs329z-index-language');
  let current = valid(offlineLanguage) ? offlineLanguage : valid(stored) ? stored : valid(legacy) ? legacy : defaultLanguage;

  function translated(en, zh) {
    return current === 'en' ? en : current === 'zh-Hans' ? zh : `${en} / ${zh}`;
  }

  function apply() {
    document.documentElement.lang = current === 'zh-Hans' ? 'zh-Hans' : 'en';
    document.body.dataset.bookLanguage = current;
    document.body.dataset.transcriptLanguage = current;
    document.querySelectorAll('select[data-book-language]').forEach(select => { select.value = current; });
    document.querySelectorAll('[data-i18n-en][data-i18n-zh]').forEach(element => {
      const en = element.dataset.i18nEn;
      const zh = element.dataset.i18nZh;
      if (current !== 'both' || element.tagName === 'TITLE') {
        element.textContent = translated(en, zh);
      } else {
        const english = document.createElement('span');
        english.lang = 'en';
        english.textContent = en;
        const chinese = document.createElement('span');
        chinese.lang = 'zh-Hans';
        chinese.textContent = zh;
        element.replaceChildren(english, document.createTextNode(' / '), chinese);
      }
    });
    if (description) description.content = translated(englishDescription, description.dataset.i18nDescriptionZh);
    ariaElements.forEach((element, index) => {
      element.setAttribute('aria-label', translated(englishLabels[index], element.dataset.i18nAriaZh));
    });
    document.querySelectorAll('.transcript-column').forEach(column => {
      column.hidden = current !== 'both' && column.lang !== current;
    });
    document.querySelectorAll('.slide-card').forEach(card => {
      const heading = card.querySelector('.slide-heading h2');
      if (!heading) return;
      if (current === 'en') {
        card.removeAttribute('aria-labelledby');
        card.setAttribute('aria-label', card.classList.contains('text-card') ? 'Lecture transcript' : `Slide ${card.dataset.page}`);
      } else {
        card.removeAttribute('aria-label');
        card.setAttribute('aria-labelledby', heading.id);
      }
    });
    const backToTop = document.querySelector('.back-to-top');
    if (backToTop) {
      const english = current === 'en';
      const label = english ? 'Back to top' : '回到开头位置';
      backToTop.textContent = `↑ ${label}`;
      backToTop.lang = english ? 'en' : 'zh-Hans';
      backToTop.setAttribute('aria-label', label);
    }
    if (location.protocol === 'file:') {
      const root = new URL(document.body.dataset.lecture ? '../' : './', location.href);
      document.querySelectorAll('a[href]').forEach(link => {
        if (link.getAttribute('href').startsWith('#')) return;
        const url = new URL(link.href);
        if (url.protocol === 'file:' && url.pathname.startsWith(root.pathname) && url.pathname.endsWith('.html')) {
          url.searchParams.set('lang', current);
          link.href = url.href;
        }
      });
    }
  }

  function set(value, persist = true) {
    if (!valid(value)) return;
    current = value;
    if (persist) save(current);
    apply();
  }

  function prepareSelector(select) {
    select.classList.add('small-button', 'book-language');
    select.dataset.bookLanguage = '';
    select.setAttribute('aria-label', 'Language / 语言');
    select.replaceChildren();
    options.forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      select.append(option);
    });
    select.value = current;
    select.hidden = false;
    select.addEventListener('change', () => set(select.value));
    return select;
  }

  window.BookLanguage = Object.freeze({
    get value() { return current; },
    set,
    createSelector() { return prepareSelector(document.createElement('select')); },
  });
  document.querySelectorAll('select[data-book-language]').forEach(prepareSelector);
  save(current);
  apply();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) set(valid(event.newValue) ? event.newValue : defaultLanguage, false);
  });
  function sync() {
    const value = get(key);
    if (valid(value) && value !== current) set(value, false);
  }
  window.addEventListener('pageshow', sync);
  window.addEventListener('focus', sync);
})();
