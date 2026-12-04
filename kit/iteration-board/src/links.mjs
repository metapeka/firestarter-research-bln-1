import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

export function extractHrefs(html) {
  return [...String(html).matchAll(/\bhref="([^"]*)"/g)].map((match) => match[1]);
}

export function checkLinks(pages, { outDir }) {
  const errors = [];
  const root = resolve(outDir);
  for (const page of pages) {
    const pagePath = resolve(root, `${page.name}.html`);
    const seen = new Set();
    for (const href of extractHrefs(page.body ?? page.html ?? "")) {
      if (!href || href.startsWith("#") || href.startsWith("//") || SCHEME.test(href)) continue;
      const target = href.replace(/[?#].*$/, "");
      if (!target) continue;
      let decoded = target;
      try {
        decoded = decodeURIComponent(target);
      } catch {
        decoded = target;
      }
      const resolved = decoded.startsWith("/")
        ? resolve(root, `.${decoded}`)
        : resolve(dirname(pagePath), decoded);
      if (existsSync(resolved)) continue;
      const key = `${page.name}|${href}`;
      if (seen.has(key)) continue;
      seen.add(key);
      errors.push({ page: `${page.name}.html`, href, resolved });
    }
  }
  return errors;
}
