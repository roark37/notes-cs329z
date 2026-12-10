/* Local, plain-text transcript editing. No server or external service required. */
(() => {
  'use strict';
  const toolbar = document.querySelector('.toolbar');
  if (!toolbar) return;
  // Keep the original storage identity when pages move into notes/.
  const storagePath = location.pathname.replace(/\/notes\/(?=lecture\d{2}-notes\.html$)/, '/');
  const key = `cs329z:transcript-edits:v1:${storagePath}`;
  const fields = [];
  const hasPairs = Boolean(document.querySelector('.transcript-pair'));
  document.querySelectorAll('.slide-card').forEach(card => {
    card.querySelectorAll('.transcript-column').forEach(column => {
      column.querySelectorAll('p, h4').forEach((element, index) => {
        fields.push({ element, id: `${card.id}:${column.lang}:${index}`, base: element.textContent, deleted: false, lastText: element.textContent });
      });
    });
  });
  if (!fields.length && !hasPairs) return;
  function createParagraph(column, id, text = '', isDeleted = false, after = null) {
    const speech = document.createElement('div');
    speech.className = 'speech added-speech';
    const element = document.createElement('p');
    element.textContent = text;
    speech.append(element);
    const add = column.querySelector('.add-paragraph');
    if (add) add.before(speech);
    else column.append(speech);
    const field = { element, id, base: '', deleted: isDeleted, lastText: text, added: true, after };
    const anchor = fields.find(item => item.id === after && item.element.closest('.transcript-column') === column);
    if (anchor) {
      (anchor.box || anchor.element).after(element);
      speech.remove();
    }
    fields.push(field);
    return field;
  }
  let editing = false;
  let unsaved = false;
  let changes = {};
  let notice = '';
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    let conflicts = 0;
    fields.forEach(field => {
      const edit = saved[field.id];
      if (!edit || typeof edit.text !== 'string' || typeof edit.base !== 'string') return;
      if (field.base === edit.base || field.base === edit.text) {
        field.element.textContent = edit.text;
        field.deleted = edit.deleted === true || !edit.text.trim();
        field.merged = edit.merged === true;
        field.lastText = edit.text.trim() ? edit.text : field.base;
        if (field.base !== edit.text || field.deleted) changes[field.id] = edit;
      } else {
        // Keep conflicting drafts in storage, without overwriting newer source text.
        changes[field.id] = edit;
        conflicts++;
      }
    });
    Object.entries(saved).forEach(([id, edit]) => {
      const match = /^(slide-\d+):(en|zh-Hans):added-[a-z0-9-]+$/.exec(id);
      if (!match || !edit || edit.added !== true || typeof edit.text !== 'string') return;
      const column = document.getElementById(match[1])?.querySelector(`.transcript-column[lang="${match[2]}"]`);
      if (!column) return;
      const field = createParagraph(column, id, edit.text, edit.deleted === true || !edit.text.trim(), typeof edit.after === 'string' ? edit.after : null);
      field.merged = edit.merged === true;
      changes[id] = edit;
    });
    // Resolve anchors even if draft records were saved in a different order.
    const positioned = new Set();
    function position(field, visiting = new Set()) {
      if (positioned.has(field.id) || visiting.has(field.id)) return;
      visiting.add(field.id);
      const anchor = fields.find(item => item.id === field.after && item !== field &&
        item.element.closest('.transcript-column') === field.element.closest('.transcript-column'));
      if (anchor) {
        position(anchor, visiting);
        const oldParent = field.element.parentElement;
        anchor.element.after(field.element);
        if (oldParent.classList.contains('added-speech') && !oldParent.children.length) oldParent.remove();
      }
      positioned.add(field.id);
    }
    fields.filter(field => field.added).forEach(field => position(field));
    if (conflicts) notice = `${conflicts} older draft(s) could not be applied to updated text. They remain in browser storage.`;
  } catch {
    notice = 'Browser saving unavailable. Edits may be lost when this page closes.';
  }
  const controls = document.createElement('div');
  controls.className = 'editor-controls';
  controls.dataset.editorUi = '';
  const language = document.createElement('select');
  language.className = 'small-button transcript-language';
  language.setAttribute('aria-label', 'Transcript language');
  [['both', 'Bilingual / 双语'], ['en', 'English'], ['zh-Hans', '中文']].forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    language.append(option);
  });
  function showLanguage() {
    document.body.dataset.transcriptLanguage = language.value;
    const backToTop = document.querySelector('.back-to-top');
    if (backToTop) {
      const english = language.value === 'en';
      const label = english ? 'Back to top' : '回到开头位置';
      backToTop.textContent = `↑ ${label}`;
      backToTop.lang = english ? 'en' : 'zh-Hans';
      backToTop.setAttribute('aria-label', label);
    }
    document.querySelectorAll('.transcript-column').forEach(column => {
      column.hidden = language.value !== 'both' && column.lang !== language.value;
    });
  }
  language.addEventListener('change', showLanguage);
  showLanguage();
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'small-button';
  toggle.textContent = 'Edit text';
  toggle.setAttribute('aria-pressed', 'false');
  const status = document.createElement('span');
  status.className = 'editor-status';
  status.setAttribute('role', 'status');
  status.textContent = notice || (Object.keys(changes).length ? 'Saved edits restored' : '');
  const restore = document.createElement('button');
  restore.type = 'button';
  restore.className = 'small-button';
  restore.hidden = true;
  controls.append(language, toggle, restore, status);
  if (!fields.length) toggle.hidden = true;
  const deleted = fields.filter(field => field.deleted && !field.merged);
  toolbar.append(controls);
  const help = document.createElement('p');
  help.className = 'editor-help';
  help.dataset.editorUi = '';
  help.hidden = true;
  help.textContent = 'Edit either language directly. Press Enter for a new paragraph, or Shift+Enter for a line break. Use × to delete a text box; restore deletions from the toolbar. Changes save only in this browser; they do not modify the HTML file or GitHub repository.';
  document.querySelector('.hero').append(help);

  function save(field) {
    const text = field.element.innerText.replace(/\r\n/g, '\n');
    if (text === field.base && !field.deleted && !field.added) delete changes[field.id];
    else changes[field.id] = { base: field.base, text, deleted: field.deleted, merged: !!field.merged, added: !!field.added, after: field.after || null };
    try {
      localStorage.setItem(key, JSON.stringify(changes));
      unsaved = false;
      status.textContent = notice || 'Saved in this browser';
    } catch {
      unsaved = true;
      status.textContent = 'Not saved — browser storage is unavailable or full';
    }
  }
  function refresh() {
    fields.forEach(field => {
      field.box.hidden = field.deleted;
      field.remove.hidden = !editing;
    });
    document.querySelectorAll('.speech').forEach(speech => {
      const paragraphs = fields.filter(field => field.element.tagName === 'P' && speech.contains(field.element));
      speech.hidden = paragraphs.length > 0 && paragraphs.every(field => field.deleted);
    });
    document.querySelectorAll('.add-paragraph').forEach(button => {
      const column = button.closest('.transcript-column');
      button.hidden = !editing || fields.some(field => !field.deleted && field.element.tagName === 'P' && column.contains(field.element));
    });
    restore.hidden = !editing || !deleted.length;
    restore.textContent = `Restore last deletion (${deleted.length})`;
  }
  function removeField(field) {
    if (field.deleted) return;
    field.deleted = true;
    field.element.textContent = field.lastText;
    deleted.push(field);
    save(field);
    refresh();
  }
  function splitParagraph(field) {
    const selection = window.getSelection();
    if (!editing || !selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!field.element.contains(range.startContainer) || !field.element.contains(range.endContainer)) return;
    const before = range.cloneRange();
    before.selectNodeContents(field.element);
    before.setEnd(range.startContainer, range.startOffset);
    const after = range.cloneRange();
    after.selectNodeContents(field.element);
    after.setStart(range.endContainer, range.endOffset);
    const left = before.toString();
    const right = after.toString();
    field.element.textContent = left;
    field.lastText = left;
    save(field);
    const next = addParagraph(field.element.closest('.transcript-column'), field.id, right);
    const caret = document.createRange();
    caret.selectNodeContents(next.element);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
  }
  function mergeNextParagraph(field) {
    const selection = window.getSelection();
    if (!editing || field.element.tagName !== 'P' || !selection?.isCollapsed || !selection.rangeCount) return false;
    const range = selection.getRangeAt(0);
    if (!field.element.contains(range.startContainer)) return false;
    const remaining = range.cloneRange();
    remaining.selectNodeContents(field.element);
    remaining.setStart(range.endContainer, range.endOffset);
    if (remaining.toString().length) return false;
    const column = field.element.closest('.transcript-column');
    const visible = [...column.querySelectorAll('p, h4')].filter(element =>
      !element.closest('[hidden]'));
    const nextElement = visible[visible.indexOf(field.element) + 1];
    // A speaker label is a boundary, not part of the adjacent paragraph.
    if (!nextElement || nextElement.tagName !== 'P') return false;
    const next = fields.find(item => item.element === nextElement);
    if (!next) return false;
    const left = field.element.innerText;
    const right = next.element.innerText;
    field.element.textContent = left + right;
    field.lastText = left + right;
    next.deleted = true;
    next.merged = true;
    save(field);
    save(next);
    refresh();
    const caret = document.createRange();
    if (field.element.firstChild) caret.setStart(field.element.firstChild, left.length);
    else caret.setStart(field.element, 0);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
    return true;
  }
  function registerField(field) {
    const box = document.createElement('div');
    box.className = field.element.tagName === 'H4' ? 'editable-block editable-heading' : 'editable-block';
    field.element.before(box);
    box.append(field.element);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete-text';
    remove.textContent = '×';
    remove.title = 'Delete this text box';
    remove.setAttribute('aria-label', `Delete ${field.id.split(':')[1] === 'en' ? 'English' : 'Chinese'} text: ${field.added ? 'added paragraph' : field.base.slice(0, 60)}`);
    remove.dataset.editorUi = '';
    box.append(remove);
    Object.assign(field, { box, remove });
    remove.addEventListener('click', () => {
      removeField(field);
      restore.focus();
    });
    field.element.addEventListener('keydown', event => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Delete' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && mergeNextParagraph(field)) {
        event.preventDefault();
        return;
      }
      if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        splitParagraph(field);
      }
    });
    // Virtual keyboards may emit beforeinput without a physical Enter key.
    field.element.addEventListener('beforeinput', event => {
      if (!event.isComposing && event.inputType === 'deleteContentForward' && mergeNextParagraph(field)) {
        event.preventDefault();
        return;
      }
      if (!event.isComposing && event.inputType === 'insertParagraph') {
        event.preventDefault();
        splitParagraph(field);
      }
    });
    field.element.addEventListener('input', () => {
      if (field.element.innerText.trim()) field.lastText = field.element.innerText;
      save(field);
    });
    field.element.addEventListener('blur', () => {
      if (!editing || field.deleted) return;
      if (!field.element.innerText.trim()) removeField(field);
      else save(field);
    });
  }
  fields.forEach(registerField);
  restore.addEventListener('click', () => {
    const field = deleted.pop();
    if (!field) return;
    field.deleted = false;
    field.element.textContent = field.lastText;
    save(field);
    refresh();
    if (field.element.closest('.transcript-column').hidden) {
      language.value = field.element.closest('.transcript-column').lang;
      showLanguage();
    }
    field.element.focus();
  });
  function setEditable({ element, id }) {
      if (editing) {
        element.setAttribute('contenteditable', 'plaintext-only');
        element.setAttribute('role', 'textbox');
        element.setAttribute('aria-multiline', 'true');
        element.setAttribute('aria-label', `${id.split(':')[1] === 'en' ? 'English' : 'Chinese'} text, slide ${Number(id.split(':')[0].slice(6))}`);
      } else {
        ['contenteditable', 'role', 'aria-multiline', 'aria-label'].forEach(attr => element.removeAttribute(attr));
      }
  }
  function addParagraph(column, after = null, text = '') {
    const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const field = createParagraph(column, `${column.closest('.slide-card').id}:${column.lang}:added-${suffix}`, text, false, after);
    registerField(field);
    setEditable(field);
    save(field);
    refresh();
    field.element.focus();
    return field;
  }
  document.querySelectorAll('.transcript-column').forEach(column => {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'small-button add-paragraph';
    add.dataset.editorUi = '';
    add.textContent = column.lang === 'en' ? '+ Add paragraph' : '+ 添加段落';
    add.setAttribute('aria-label', `Add ${column.lang === 'en' ? 'English' : 'Chinese'} paragraph`);
    column.append(add);
    add.addEventListener('click', () => addParagraph(column));
  });
  refresh();
  toggle.addEventListener('click', () => {
    if (editing) fields.filter(field => !field.deleted && !field.element.innerText.trim()).forEach(removeField);
    editing = !editing;
    toggle.textContent = editing ? 'Done editing' : 'Edit text';
    toggle.setAttribute('aria-pressed', String(editing));
    help.hidden = !editing;
    document.body.classList.toggle('editing-transcript', editing);
    refresh();
    fields.forEach(setEditable);
    if (editing && !notice) status.textContent = 'Click English or Chinese text to edit';
  });
  window.addEventListener('beforeunload', event => {
    if (unsaved) { event.preventDefault(); event.returnValue = ''; }
  });
})();
