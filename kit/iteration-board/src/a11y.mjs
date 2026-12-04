const ID = /\bid="([^"]+)"/g;
const ARIA_REF = /\baria-(controls|labelledby)="([^"]*)"/g;

const attr = (attrs, name) => {
  const match = attrs.match(new RegExp(`\\b${name}="([^"]*)"`, "i"));
  return match ? match[1].trim() : "";
};

const hasAttr = (attrs, name) => new RegExp(`\\b${name}\\s*=`, "i").test(attrs);

const textOf = (html) =>
  String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

function accessibleName(attrs, inner) {
  if (attr(attrs, "aria-label")) return true;
  if (attr(attrs, "aria-labelledby")) return true;
  if (textOf(inner)) return true;
  return /<img\b[^>]*\balt="[^"]+"/i.test(inner);
}

export function checkA11y(pages) {
  const errors = [];
  for (const page of pages) {
    const html = String(page.body ?? page.html ?? "");
    const name = `${page.name}.html`;
    const ids = new Set([...html.matchAll(ID)].map((match) => match[1]));
    const add = (message) => errors.push({ page: name, message });

    for (const match of html.matchAll(ARIA_REF)) {
      const kind = match[1];
      const value = match[2].trim();
      if (!value) {
        add(`aria-${kind} пустой`);
        continue;
      }
      for (const ref of value.split(/\s+/)) {
        if (!ids.has(ref)) add(`aria-${kind}="${ref}" — нет такого id`);
      }
    }

    for (const match of html.matchAll(/<img\b([^>]*)>/gi)) {
      if (!hasAttr(match[1], "alt")) add("img без alt");
    }

    for (const match of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
      if (!accessibleName(match[1], match[2])) add("button без доступного имени");
    }

    for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
      if (!accessibleName(match[1], match[2])) add("ссылка без доступного имени");
    }

    for (const match of html.matchAll(/<input\b([^>]*)>/gi)) {
      const attrs = match[1];
      const type = attr(attrs, "type").toLowerCase();
      if (!["button", "submit", "reset", "image"].includes(type)) continue;
      if (type === "image" && attr(attrs, "alt")) continue;
      if (!accessibleName(attrs, "")) add(`input[type=${type}] без доступного имени`);
    }

    const mainCount = (html.match(/<main\b/gi) || []).length;
    if (mainCount !== 1) add(`должен быть один main, сейчас ${mainCount}`);

    const header = html.search(/<header\b/i);
    const main = html.search(/<main\b/i);
    const footer = html.search(/<footer\b/i);
    if (header !== -1 && main !== -1 && header > main) add("header идёт после main");
    if (footer !== -1 && main !== -1 && footer < main) add("footer идёт до main");

    for (const match of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)) {
      if (!/<th\b/i.test(match[0])) add("table без th");
      const before = html.slice(Math.max(0, match.index - 200), match.index);
      if (!/class="[^"]*table-scroll/.test(before)) add("table без .table-scroll");
    }
  }
  return errors;
}
