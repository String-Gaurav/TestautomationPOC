// Runs inside the browser page. Gives each element a fingerprint: the details we save in
// element memory and compare later. installScan must stay self-contained (it is sent as text).
export function installScan() {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();

  function implicitRole(el) {
    const explicit = el.getAttribute('role');
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return el.hasAttribute('href') ? 'link' : 'generic';
    if (tag === 'button') return 'button';
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (/^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'img') return 'img';
    if (tag === 'input') {
      const type = (el.getAttribute('type') || 'text').toLowerCase();
      if (type === 'checkbox') return 'checkbox';
      if (type === 'radio') return 'radio';
      if (['submit', 'button', 'reset'].includes(type)) return 'button';
      if (type === 'search') return 'searchbox';
      if (type === 'number') return 'spinbutton';
      if (type === 'range') return 'slider';
      return 'textbox';
    }
    return 'generic';
  }

  // All labels of a field count, like in the browser's accessible name (an image label adds its alt text).
  function labelText(el) {
    const labels = el.labels ? [...el.labels] : [];
    if (!labels.length) {
      const wrap = el.closest('label');
      if (wrap) labels.push(wrap);
    }
    const textOf = l => norm(l.textContent) || [...l.querySelectorAll('img[alt]')].map(i => i.alt).join(' ');
    return norm(labels.map(textOf).filter(Boolean).join(' '));
  }

  function accessibleName(el) {
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel) return norm(ariaLabel);
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) return norm(labelledBy.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
    const tag = el.tagName.toLowerCase();
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (tag === 'input' && ['submit', 'button', 'reset'].includes(type)) {
      return norm(el.value) || norm(el.getAttribute('title')) || (type === 'submit' ? 'Submit' : '');
    }
    if (['input', 'textarea', 'select'].includes(tag)) {
      return labelText(el) || norm(el.getAttribute('placeholder')) || norm(el.getAttribute('title'));
    }
    if (tag === 'img') return norm(el.getAttribute('alt'));
    return norm(nameFromContent(el)) || norm(el.getAttribute('title'));
  }

  // Name from content, like the browser: a child with its own label counts by that label, hidden children not at all.
  function nameFromContent(node) {
    let out = '';
    for (const child of node.childNodes) {
      if (child.nodeType === 3) { out += child.textContent; continue; }
      if (child.nodeType !== 1 || child.getAttribute('aria-hidden') === 'true' || child.hidden) continue;
      if (['script', 'style'].includes(child.tagName.toLowerCase())) continue;
      const label = child.getAttribute('aria-label');
      if (label) out += ` ${label} `;
      else if (child.tagName.toLowerCase() === 'img') out += ` ${child.getAttribute('alt') || ''} `;
      else out += ` ${nameFromContent(child)} `;
    }
    return out;
  }

  function isVisible(el) {
    if (el.closest('[hidden]')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  }

  // The repeated item an element sits in (a product card, a list entry): the nearest ancestor that has
  // a heading and at least one sibling of the same shape (same tag and classes).
  const shape = n => `${n.tagName.toLowerCase()}${[...n.classList].sort().map(c => `.${CSS.escape(c)}`).join('')}`;
  function itemOf(el) {
    for (let a = el.parentElement, depth = 0; a && a !== document.body && depth < 6; a = a.parentElement, depth++) {
      const parent = a.parentElement;
      if (!parent || !a.querySelector('h1,h2,h3,h4,h5,h6')) continue;
      const mine = shape(a);
      if ([...parent.children].filter(c => shape(c) === mine).length >= 2) return a;
    }
    return null;
  }
  function cardOf(el) {
    const item = itemOf(el);
    return item ? norm(item.querySelector('h1,h2,h3,h4,h5,h6').textContent) : '';
  }
  function cardSelectorOf(el) {
    const item = itemOf(el);
    return item ? shape(item) : '';
  }

  // The nearest box an element belongs to (dialog, card, row, form, panel), with its name.
  function containerOf(el) {
    const box = el.parentElement?.closest('[role="dialog"],dialog,article,[data-sku],tr,form,aside,section[aria-label]');
    if (!box) return '';
    const name = box.getAttribute('aria-label') || box.querySelector('h1,h2,h3,h4,h5,h6')?.textContent || box.id || '';
    return `${box.getAttribute('role') || box.tagName.toLowerCase()}:${norm(name)}`;
  }

  function pathOf(el) {
    const parts = [];
    for (let n = el; n && n !== document.body && parts.length < 8; n = n.parentElement) parts.unshift(n.tagName.toLowerCase());
    return parts.join('>');
  }

  // Answer key only: the scorer reads _gt, the matcher never does.
  function groundTruth(el) {
    const gt = el.getAttribute('data-gt');
    if (!gt) return '';
    const item = el.closest('[data-sku]');
    return item && item !== el ? `${gt}[${item.getAttribute('data-sku')}]` : gt;
  }

  // Loose text right around an element (text nodes in its parent), for controls that have no label.
  const ownText = n => [...(n?.childNodes || [])].filter(c => c.nodeType === 3).map(c => c.textContent).join(' ').replace(/\s+/g, ' ').trim();

  function fp(el) {
    const parent = el.parentElement;
    const name = accessibleName(el);
    return {
      tag: el.tagName.toLowerCase(),
      role: implicitRole(el),
      name,
      nearText: name ? '' : ownText(parent).slice(0, 80),
      text: norm(el.textContent).slice(0, 80),
      id: el.id || '',
      classes: [...el.classList],
      testid: el.getAttribute('data-testid') || '',
      attrs: {
        name: el.getAttribute('name') || '',
        type: el.getAttribute('type') || '',
        placeholder: el.getAttribute('placeholder') || '',
        href: el.getAttribute('href') || '',
      },
      label: ['input', 'textarea', 'select'].includes(el.tagName.toLowerCase()) ? labelText(el) : '',
      card: cardOf(el),
      cardSel: cardSelectorOf(el),
      container: containerOf(el),
      prev: norm(el.previousElementSibling?.textContent).slice(0, 60),
      next: norm(el.nextElementSibling?.textContent).slice(0, 60),
      parent: parent ? `${parent.tagName.toLowerCase()}.${[...parent.classList].join('.')}` : '',
      path: pathOf(el),
      visible: isVisible(el),
      _gt: groundTruth(el),
    };
  }

  const INTERACTIVE = 'a[href],button,input,select,textarea,[role="button"],[role="link"],[role="checkbox"],[role="switch"],[role="tab"],[onclick]';
  const TEXTUAL = 'h1,h2,h3,h4,h5,h6,p,span,strong,li,td,th,label,[aria-label],[data-testid]';

  function all(mode) {
    const selector = mode === 'all' ? `${INTERACTIVE},${TEXTUAL}` : INTERACTIVE;
    return [...document.querySelectorAll(selector)].map(fp);
  }

  window.__shoplab = { fp, all };
}

export const SCAN_SOURCE = `(${installScan.toString()})();`;
