function getNestedVal(vars: Record<string, any>, path: string) {
  const parts = path.replace(/^\./, '').split('.');
  let v: any = vars;
  for (const p of parts) {
    if (v == null) return undefined;
    v = v[p] ?? v[p.replace(/\["|\"\]|\[|\]/g, '')];
  }
  return v;
}

export function renderTemplate(template: string, vars: Record<string, any> = {}) {
  // 1. Evaluate {{#if key}}...{{/if}} conditional blocks
  let rendered = template.replace(/\{\{#if\s+([\w\.\-]+)\}\}([\s\S]*?)\{\{\/if\}\}/gi, (_, key, content) => {
    const val = getNestedVal(vars, key);
    return (val !== undefined && val !== null && val !== false && val !== '' && val !== 0 && val !== '0')
      ? content
      : '';
  });

  // 2. Replace {{ key }} variables
  rendered = rendered.replace(/\{\{\s*([\.#\w\[\]\-]+)\s*\}\}/g, (_, token) => {
    try {
      const val = getNestedVal(vars, token);
      return val == null ? '' : String(val);
    } catch (_e) {
      return '';
    }
  });

  // 3. Clean up any remaining unhandled {{ ... }} tags (e.g. stray {{/if}}, unknown {{#...}})
  rendered = rendered.replace(/\{\{.*?\}\}/g, '');

  return rendered;
}
