// Locator recipes: a small, data-only description of how to find an element. The same recipe
// becomes a live Playwright locator (in tests) or a line of code (in generated files).
// Priority follows Playwright's own order: test-id, then role + name, then label, placeholder, text, id.

const quote = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const looksGenerated = id => /\d{3,}|[:_-][a-z0-9]{4,}$|^:r/i.test(id);

export function makeRecipe(target, all) {
  const visible = all.filter(f => f.visible);
  const count = pred => all.filter(pred).length;

  if (target.testid && count(f => f.testid === target.testid) === 1) return { by: 'testid', value: target.testid };

  if (target.role !== 'generic' && target.name) {
    const same = visible.filter(f => f.role === target.role && f.name === target.name);
    if (same.length === 1) return { by: 'role', role: target.role, name: target.name };
    if (target.card) {
      const cards = visible.filter(f => f.role === 'heading' && f.name === target.card);
      const inCard = same.filter(f => f.card === target.card);
      if (cards.length === 1 && inCard.length === 1) {
        return { by: 'role-in-card', cardSel: target.cardSel || 'article', card: target.card, role: target.role, name: target.name };
      }
    }
  }
  if (target.label && visible.filter(f => f.label === target.label).length === 1) return { by: 'label', value: target.label };
  if (target.attrs?.placeholder && count(f => f.attrs?.placeholder === target.attrs.placeholder) === 1) {
    return { by: 'placeholder', value: target.attrs.placeholder };
  }
  if (target.text && visible.filter(f => f.text === target.text).length === 1) return { by: 'text', value: target.text };
  if (target.id && !looksGenerated(target.id) && count(f => f.id === target.id) === 1) return { by: 'css', value: `#${target.id}` };
  return null;
}

export function recipeToLocator(page, r) {
  switch (r.by) {
    case 'testid': return page.getByTestId(r.value);
    case 'role': return page.getByRole(r.role, { name: r.name, exact: true });
    case 'role-in-card':
      return page.locator(r.cardSel || 'article')
        .filter({ has: page.getByRole('heading', { name: r.card, exact: true }) })
        .getByRole(r.role, { name: r.name, exact: true });
    case 'label': return page.getByLabel(r.value, { exact: true });
    case 'placeholder': return page.getByPlaceholder(r.value, { exact: true });
    case 'text': return page.getByText(r.value, { exact: true });
    case 'css': return page.locator(r.value);
    default: throw new Error(`Unknown recipe ${JSON.stringify(r)}`);
  }
}

export function recipeToCode(r) {
  switch (r.by) {
    case 'testid': return `page.getByTestId(${quote(r.value)})`;
    case 'role': return `page.getByRole(${quote(r.role)}, { name: ${quote(r.name)}, exact: true })`;
    case 'role-in-card':
      return `page.locator(${quote(r.cardSel || 'article')}).filter({ has: page.getByRole('heading', { name: ${quote(r.card)}, exact: true }) })` +
        `.getByRole(${quote(r.role)}, { name: ${quote(r.name)}, exact: true })`;
    case 'label': return `page.getByLabel(${quote(r.value)}, { exact: true })`;
    case 'placeholder': return `page.getByPlaceholder(${quote(r.value)}, { exact: true })`;
    case 'text': return `page.getByText(${quote(r.value)}, { exact: true })`;
    case 'css': return `page.locator(${quote(r.value)})`;
    default: throw new Error(`Unknown recipe ${JSON.stringify(r)}`);
  }
}

// A stronger locator for an element we only know from memory (used by the health report).
export function suggestRecipe(fp) {
  if (fp.testid) return { by: 'testid', value: fp.testid };
  if (fp.card && fp.role !== 'generic' && fp.name) return { by: 'role-in-card', cardSel: fp.cardSel, card: fp.card, role: fp.role, name: fp.name };
  if (fp.label) return { by: 'label', value: fp.label };
  if (fp.role !== 'generic' && fp.name) return { by: 'role', role: fp.role, name: fp.name };
  if (fp.id) return { by: 'css', value: `#${fp.id}` };
  return null;
}

// Grade a locator as written in a test (its Playwright description, e.g. "getByTestId('x')").
export function gradeLocator(key) {
  if (/nth-child|\.nth\(|\.first\(\)|\.last\(\)/.test(key)) return { grade: 'weak', why: 'depends on position; breaks when anything moves' };
  if (/locator\('\/\//.test(key) || /locator\('xpath=/.test(key)) return { grade: 'weak', why: 'XPath tied to page structure' };
  if (/locator\('[^']*\s>\s/.test(key)) return { grade: 'weak', why: 'long CSS path tied to page structure' };
  if (/^getByTestId\(/.test(key) || /getByTestId\(/.test(key)) return { grade: 'strong', why: 'test-id made for testing' };
  if (/getByRole\(/.test(key)) return { grade: 'strong', why: 'role and visible name, like a user' };
  if (/getByLabel\(|getByPlaceholder\(/.test(key)) return { grade: 'good', why: 'label a user can see' };
  if (/getByText\(/.test(key)) return { grade: 'medium', why: 'breaks when the wording changes' };
  if (/locator\('#[\w-]+'\)$/.test(key)) return { grade: 'medium', why: 'id is fine unless it is generated' };
  if (/locator\('[^']*\.[\w-]+/.test(key)) return { grade: 'weak', why: 'CSS classes change with redesigns' };
  return { grade: 'medium', why: 'custom locator' };
}
