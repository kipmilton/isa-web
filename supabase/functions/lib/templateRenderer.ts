export function renderTemplate(template: string, vars: Record<string, any> = {}) {
  return template.replace(/\{\{\s*([\.#\w\[\]\-]+)\s*\}\}/g, (_, token) => {
    try {
      const key = token.replace(/^\./, '');
      const parts = key.split('.');
      let v: any = vars;
      for (const p of parts) {
        if (v == null) return '';
        v = v[p] ?? v[p.replace(/\["|\"\]|\[|\]/g, '')];
      }
      return v == null ? '' : String(v);
    } catch (_e) {
      return '';
    }
  });
}
