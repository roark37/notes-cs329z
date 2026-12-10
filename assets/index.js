/* Index language preference is separate from lecture editing and reader settings. */
(() => {
  'use strict';
  const button = document.querySelector('.index-language');
  if (!button) return;
  const key = 'cs329z-index-language';
  const description = document.querySelector('meta[name="description"]');
  const englishDescription = description.content;
  const ariaElements = [...document.querySelectorAll('[data-i18n-aria-zh]')];
  const englishLabels = ariaElements.map(element => element.getAttribute('aria-label'));

  function showLanguage(language) {
    const chinese = language === 'zh-Hans';
    document.documentElement.lang = chinese ? 'zh-Hans' : 'en';
    document.querySelectorAll('[data-i18n-en][data-i18n-zh]').forEach(element => {
      element.textContent = chinese ? element.dataset.i18nZh : element.dataset.i18nEn;
    });
    description.content = chinese ? description.dataset.i18nDescriptionZh : englishDescription;
    ariaElements.forEach((element, index) => {
      element.setAttribute('aria-label', chinese ? element.dataset.i18nAriaZh : englishLabels[index]);
    });
    button.textContent = chinese ? 'English' : '中文';
    button.setAttribute('aria-label', chinese ? '切换为英文 / Switch to English' : 'Switch to Chinese / 切换为中文');
  }

  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage is optional for offline/private reading. */ }
  showLanguage(saved);
  button.hidden = false;
  button.addEventListener('click', () => {
    const language = document.documentElement.lang === 'en' ? 'zh-Hans' : 'en';
    showLanguage(language);
    try { localStorage.setItem(key, language); } catch { /* Switching still works without storage. */ }
  });
})();
