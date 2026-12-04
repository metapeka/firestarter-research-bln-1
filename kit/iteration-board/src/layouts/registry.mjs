/**
 * Iteration Board Kit — каркасы страниц.
 *
 * Лейаут задаёт только структуру: где навигация, контент и правая колонка.
 * Содержимое — уже отрендеренные блоки, строка HTML.
 *
 * Навигация (фаза 3.4): слот `header` принимает конфиг навигации
 * { placement, brand, menu, actions } и рендерится реестром навигации.
 * Старые поля `nav`/`topbar` сохраняются как fallback.
 *
 *   renderLayout("board", {
 *     header: { placement: "sidebar", brand: {...}, menu: {...} },
 *     content: "<section>...</section>",
 *   });
 */

import { renderHeader } from "../navigation/registry.mjs";

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const asText = (value) => (value === undefined || value === null ? "" : String(value));
const asArray = (value) => (Array.isArray(value) ? value : []);
const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

const renderLink = (item) => {
  const active = item.active ? " is-current" : "";
  const href = blank(item.href) ? "#" : item.href;
  return `<a class="nav__link${active}" href="${escapeHtml(href)}">${escapeHtml(asText(item.label))}</a>`;
};

const renderNav = (nav = {}) => {
  const groups = asArray(nav.groups)
    .map((group) => {
      const title = blank(group.title)
        ? ""
        : `<div class="nav__title">${escapeHtml(group.title)}</div>`;
      return `${title}${asArray(group.links).map(renderLink).join("\n")}`;
    })
    .join("\n");
  const links = asArray(nav.links).map(renderLink).join("\n");
  return `${groups}${links}`;
};

const renderTopbar = (topbar = {}) => {
  const title = blank(topbar.title)
    ? ""
    : `<h1 class="topbar__title">${escapeHtml(topbar.title)}</h1>`;
  const links = asArray(topbar.links)
    .map(
      (item) =>
        `<a href="${escapeHtml(blank(item.href) ? "#" : item.href)}">${escapeHtml(asText(item.label))}</a>`,
    )
    .join("\n");
  return `<header class="topbar">
  ${title}
  <nav class="topbar__nav" aria-label="${escapeHtml(asText(topbar.label) || "Меню")}">
    ${links}
  </nav>
</header>`;
};

export const LAYOUTS = {
  board: {
    type: "board",
    title: "Борд",
    description: "Сайдбар с навигацией и основная колонка.",
    status: "stable",
    css: [".layout--board", ".nav", ".hdr", ".hdr--sidebar"],
    slots: ["header", "nav", "content"],
    render(slots = {}) {
      const header = slots.header
        ? renderHeader({
            ...(typeof slots.header === "object" ? slots.header : {}),
            placement: slots.header.placement || "sidebar",
          })
        : "";
      const nav = slots.nav && typeof slots.nav === "object" ? slots.nav : {};
      return `<div class="layout layout--board">
  ${header}
  ${header ? "" : `<aside class="nav nav--wrap" aria-label="${escapeHtml(asText(nav.label) || "Навигация")}">
    ${renderNav(nav)}
  </aside>`}
  <main class="layout__main" id="main">
    ${asText(slots.content)}
  </main>
</div>`;
    },
  },

  document: {
    type: "document",
    title: "Документ",
    description: "Одна колонка без сайдбара.",
    status: "stable",
    css: [".layout--document"],
    slots: ["header", "content"],
    render(slots = {}) {
      const header = slots.header
        ? renderHeader(typeof slots.header === "object" ? { ...slots.header, placement: slots.header.placement || "topbar" } : {})
        : "";
      return `<div class="layout layout--document">
  ${header}
  <main class="layout__main" id="main">
    ${asText(slots.content)}
  </main>
</div>`;
    },
  },

  dashboard: {
    type: "dashboard",
    title: "Дашборд",
    description: "Верхнее меню и сетка блоков.",
    status: "stable",
    css: [".layout--dashboard", ".topbar", ".layout__grid", ".hdr", ".hdr--topbar"],
    slots: ["header", "topbar", "content"],
    render(slots = {}) {
      const header = slots.header
        ? renderHeader(typeof slots.header === "object" ? { ...slots.header, placement: slots.header.placement || "topbar" } : {})
        : "";
      const topbar = slots.topbar && typeof slots.topbar === "object" ? slots.topbar : {};
      return `<div class="layout layout--dashboard">
  ${header || renderTopbar(topbar)}
  <main class="layout__main" id="main">
    <div class="layout__grid">
      ${asText(slots.content)}
    </div>
  </main>
</div>`;
    },
  },

  detail: {
    type: "detail",
    title: "Деталь",
    description: "Контент и правая колонка.",
    status: "stable",
    css: [".layout--detail", ".layout__body", ".layout__aside"],
    slots: ["header", "content", "aside", "asideLabel"],
    render(slots = {}) {
      const header = slots.header
        ? renderHeader(typeof slots.header === "object" ? { ...slots.header, placement: slots.header.placement || "topbar" } : {})
        : "";
      return `<div class="layout layout--detail">
  ${header}
  <div class="layout__body">
    <main class="layout__main" id="main">
      ${asText(slots.content)}
    </main>
    <aside class="layout__aside" aria-label="${escapeHtml(asText(slots.asideLabel) || "Дополнительно")}">
      ${asText(slots.aside)}
    </aside>
  </div>
</div>`;
    },
  },
};

export const LAYOUT_TYPES = Object.keys(LAYOUTS);

export function renderLayout(type, slots = {}) {
  const layout = LAYOUTS[type];
  if (!layout) {
    throw new Error(`Неизвестный лейаут: ${type}. Доступно: ${LAYOUT_TYPES.join(", ")}`);
  }
  return layout.render(slots);
}
