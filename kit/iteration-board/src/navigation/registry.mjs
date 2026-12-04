/**
 * Iteration Board Kit — реестр навигации: шапка, меню, сайдбар.
 *
 * Фаза 3.4. Шапка и меню становятся элементами кита: страница задаёт
 * конфиг, разметку, CSS, мобильное поведение и клавиатуру даёт кит.
 *
 *   import { validateNav, renderHeader } from "../src/navigation/registry.mjs";
 *
 *   const nav = {
 *     placement: "sidebar",           // sidebar | topbar | floating | compact
 *     brand: { label: "Кит", href: "index.html" },
 *     menu: {
 *       mode: "tree",                 // tree | tabs | pills
 *       label: "Меню",
 *       items: [
 *         { label: "Раздел", children: [{ label: "Пункт", href: "#a" }] },
 *         { label: "Ссылка", href: "#b", active: true },
 *       ],
 *     },
 *   };
 *   const body = renderHeader(nav);
 *
 * Меню tree использует <details> для групп: без JS оно читаемо,
 * раскрытие нативно (Enter/Space), фокус видимый. Меню tabs и pills —
 * ряды ссылок с aria-current="page" у активной. Требований JS нет:
 * скрипт оболочки добавляет drawer на узком экране и Escape.
 */

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const asText = (value) => (value === undefined || value === null ? "" : String(value));
const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

export const PLACEMENTS = ["sidebar", "topbar", "floating", "compact"];
export const MENU_MODES = ["tree", "tabs", "pills"];

export const NAVIGATION = {
  placements: {
    sidebar: {
      title: "Сайдбар",
      description: "Вертикальная колонка слева: бренд, меню, действия. На узком экране — drawer.",
      css: [".hdr--sidebar", ".hdr__nav"],
    },
    topbar: {
      title: "Шапка",
      description: "Горизонтальная полоса сверху: бренд, меню, действия. На узком экране меню переносится.",
      css: [".hdr--topbar"],
    },
    floating: {
      title: "Плавающая",
      description: "Шапка сверху, меню — плавающая панель. На узком экране — drawer.",
      css: [".hdr--floating", ".hdr__nav--panel"],
    },
    compact: {
      title: "Компактная",
      description: "Узкая полоса: бренд и меню в ряд, без сайдбара.",
      css: [".hdr--compact"],
    },
  },
  menuModes: {
    tree: { title: "Дерево", description: "Вложенные группы через <details>." },
    tabs: { title: "Табы", description: "Ряд ссылок, активная — подчёркнута." },
    pills: { title: "Пилюли", description: "Ряд ссылок, активная — закрашена." },
  },
};

const itemFields = {
  label: { type: "string", required: true },
  href: { type: "string" },
  active: { type: "boolean" },
  badge: { type: "string" },
  children: { type: "array" },
};

function validateItems(items, path, errors) {
  if (!Array.isArray(items)) {
    errors.push({ path, message: `${path}: ожидается массив пунктов` });
    return;
  }
  items.forEach((item, index) => {
    const at = `${path}[${index}]`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push({ path: at, message: `${at}: пункт должен быть объектом` });
      return;
    }
    for (const [name, spec] of Object.entries(itemFields)) {
      const value = item[name];
      if (blank(value)) {
        if (spec.required) errors.push({ path: `${at}.${name}`, message: `${at}.${name}: обязательное поле` });
        continue;
      }
      if (spec.type === "array") {
        validateItems(value, `${at}.${name}`, errors);
        continue;
      }
      if (spec.type === "boolean" && typeof value !== "boolean") {
        errors.push({ path: `${at}.${name}`, message: `${at}.${name}: ожидается boolean` });
      }
      if (spec.type === "string" && typeof value !== "string") {
        errors.push({ path: `${at}.${name}`, message: `${at}.${name}: ожидается string` });
      }
    }
    for (const key of Object.keys(item)) {
      if (!(key in itemFields)) {
        errors.push({ path: `${at}.${key}`, message: `${at}.${key}: неизвестное поле пункта меню` });
      }
    }
  });
}

export function validateNav(nav) {
  const errors = [];
  if (!nav || typeof nav !== "object" || Array.isArray(nav)) {
    return [{ path: "nav", message: "nav: ожидается объект" }];
  }
  if (!blank(nav.placement) && !PLACEMENTS.includes(nav.placement)) {
    errors.push({
      path: "nav.placement",
      message: `nav.placement: допустимо ${PLACEMENTS.join(", ")}, получено «${nav.placement}»`,
    });
  }
  if (nav.brand !== undefined && nav.brand !== null) {
    if (typeof nav.brand !== "object" || Array.isArray(nav.brand)) {
      errors.push({ path: "nav.brand", message: "nav.brand: ожидается объект" });
    } else if (blank(nav.brand.label)) {
      errors.push({ path: "nav.brand.label", message: "nav.brand.label: обязательное поле" });
    }
  }
  const menu = nav.menu;
  if (!menu || typeof menu !== "object" || Array.isArray(menu)) {
    errors.push({ path: "nav.menu", message: "nav.menu: ожидается объект" });
    return errors;
  }
  if (menu.mode === undefined) {
    errors.push({ path: "nav.menu.mode", message: "nav.menu.mode: обязательное поле" });
  } else if (!MENU_MODES.includes(menu.mode)) {
    errors.push({
      path: "nav.menu.mode",
      message: `nav.menu.mode: допустимо ${MENU_MODES.join(", ")}, получено «${menu.mode}»`,
    });
  }
  validateItems(menu.items, "nav.menu.items", errors);
  if (Array.isArray(menu.items) && menu.items.length === 0) {
    errors.push({ path: "nav.menu.items", message: "nav.menu.items: нужен хотя бы один пункт" });
  }
  if (Array.isArray(nav.actions)) {
    nav.actions.forEach((action, index) => {
      const at = `nav.actions[${index}]`;
      if (!action || typeof action !== "object") {
        errors.push({ path: at, message: `${at}: действие должно быть объектом` });
        return;
      }
      if (blank(action.label)) errors.push({ path: `${at}.label`, message: `${at}.label: обязательное поле` });
      if (blank(action.href)) errors.push({ path: `${at}.href`, message: `${at}.href: обязательное поле` });
    });
  }
  for (const key of Object.keys(nav)) {
    if (!["placement", "brand", "menu", "actions"].includes(key)) {
      errors.push({ path: `nav.${key}`, message: `nav.${key}: неизвестное поле` });
    }
  }
  return errors;
}

const linkClass = (active, extra = "") =>
  `menu__link${active ? " is-current" : ""}${extra ? ` ${extra}` : ""}`;

function renderMenuLink(item) {
  const activeAttr = item.active ? ` aria-current="page"` : "";
  const badge = blank(item.badge) ? "" : `<span class="menu__badge">${escapeHtml(item.badge)}</span>`;
  return `<a class="${linkClass(item.active)}" href="${escapeHtml(blank(item.href) ? "#" : item.href)}"${activeAttr}>${escapeHtml(asText(item.label))}${badge}</a>`;
}

function renderTreeItems(items) {
  return `<ul class="menu__list">${items
    .map((item) => {
      if (Array.isArray(item.children) && item.children.length > 0) {
        const summary = `<summary><span class="menu__link menu__link--group">${escapeHtml(asText(item.label))}</span></summary>`;
        return `<li class="menu__item menu__item--group"><details class="menu__group">${summary}${renderTreeItems(item.children)}</details></li>`;
      }
      return `<li class="menu__item">${renderMenuLink(item)}</li>`;
    })
    .join("\n")}</ul>`;
}

function renderTree(menu) {
  return `<nav class="menu menu--tree" aria-label="${escapeHtml(asText(menu.label) || "Меню")}">${renderTreeItems(asArray(menu.items))}</nav>`;
}

const asArray = (value) => (Array.isArray(value) ? value : []);
const asItems = (menu) => asArray(menu.items);

function renderTabs(menu) {
  const items = asItems(menu)
    .map(
      (item) =>
        `<a class="menu__tab${item.active ? " is-current" : ""}" href="${escapeHtml(blank(item.href) ? "#" : item.href)}"${item.active ? ` aria-current="page"` : ""}>${escapeHtml(asText(item.label))}</a>`,
    )
    .join("\n");
  return `<nav class="menu menu--tabs" aria-label="${escapeHtml(asText(menu.label) || "Меню")}">${items}</nav>`;
}

function renderPills(menu) {
  const items = asItems(menu)
    .map(
      (item) =>
        `<a class="menu__pill${item.active ? " is-current" : ""}" href="${escapeHtml(blank(item.href) ? "#" : item.href)}"${item.active ? ` aria-current="page"` : ""}>${escapeHtml(asText(item.label))}${blank(item.badge) ? "" : `<span class="menu__badge">${escapeHtml(item.badge)}</span>`}</a>`,
    )
    .join("\n");
  return `<nav class="menu menu--pills" aria-label="${escapeHtml(asText(menu.label) || "Меню")}">${items}</nav>`;
}

const renderMenu = (menu) => {
  switch (menu?.mode) {
    case "tree":
      return renderTree(menu);
    case "tabs":
      return renderTabs(menu);
    case "pills":
      return renderPills(menu);
    default:
      return `<nav class="menu" aria-label="${escapeHtml(asText(menu?.label) || "Меню")}">${asItems(menu).map(renderMenuLink).join("\n")}</nav>`;
  }
};

function renderActions(actions) {
  if (!Array.isArray(actions) || actions.length === 0) return "";
  const items = actions
    .map(
      (action) =>
        `<a class="hdr__action" href="${escapeHtml(asText(action.href))}">${escapeHtml(asText(action.label))}</a>`,
    )
    .join("\n");
  return `<div class="hdr__actions">${items}</div>`;
}

export function renderHeader(nav = {}) {
  const placement = PLACEMENTS.includes(nav.placement) ? nav.placement : "topbar";
  const brand = nav.brand;
  const brandHtml = !brand || blank(brand.label)
    ? ""
    : `<a class="hdr__brand" href="${escapeHtml(brand.href ? brand.href : "#")}">${escapeHtml(asText(brand.label))}${blank(brand.badge) ? "" : `<span class="hdr__badge">${escapeHtml(brand.badge)}</span>`}</a>`;
  const drawer = placement === "sidebar" || placement === "floating";
  const toggle = drawer
    ? `<button class="hdr__toggle" type="button" aria-expanded="false" aria-controls="nav-panel">Меню</button>`
    : "";
  const menuHtml = renderMenu(nav.menu || {});
  const menu = drawer ? menuHtml.replace("<nav ", '<nav id="nav-panel" ') : menuHtml;
  const brandLine = brandHtml ? `  ${brandHtml}\n` : "";
  const toggleLine = toggle ? `  ${toggle}\n` : "";
  return `<header class="hdr hdr--${placement}" data-nav>
${brandLine}${toggleLine}  ${menu}
  ${renderActions(nav.actions)}
</header>`;
}

export const NAV_EXAMPLES = {
  brand: { label: "Кит", href: "index.html", badge: "v0.4" },
  tree: {
    items: [
      { label: "Обзор", href: "#overview", active: true },
      { label: "Разделы", children: [{ label: "Блоки", href: "#blocks" }, { label: "Лейауты", href: "#layouts" }] },
      { label: "Решения", children: [{ label: "Принято", href: "#done" }, { label: "Открыто", href: "#open" }] },
      { label: "Настройки", href: "#settings" },
    ],
  },
  tabs: {
    items: [
      { label: "Обзор", href: "#overview", active: true },
      { label: "Блоки", href: "#blocks" },
      { label: "Лейауты", href: "#layouts" },
      { label: "Решения", href: "#decisions" },
    ],
  },
  pills: {
    items: [
      { label: "Обзор", href: "#overview", active: true },
      { label: "Блоки", href: "#blocks" },
      { label: "Лейауты", href: "#layouts" },
      { label: "Решения", href: "#decisions" },
    ],
  },
  actions: [
    { label: "Реестр блоков", href: "../catalog/index.html" },
    { label: "Лейауты", href: "../layouts/index.html" },
    { label: "Итерации", href: "../../../../docs/iterations/dashboard.html?v=0.9" },
  ],
};