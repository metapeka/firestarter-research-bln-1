/**
 * Iteration Board Kit — конфиг страницы (фаза 3.6).
 *
 * `board.config.json` описывает страницу через лейаут, навигацию и шаблоны:
 *
 *   {
 *     "title": "Проект",
 *     "layout": "document",
 *     "header": { "placement": "topbar", "brand": {...}, "menu": {...} },
 *     "pages": {
 *       "index": {
 *         "template": "overview",
 *         "data": { "title": "Обзор", "highlights": [...] }
 *       },
 *       "list": { "blocks": [...] }
 *     }
 *   }
 *
 * loadConfig читает файл и валидирует схему; renderConfigPage собирает
 * одну страницу; renderConfigBuild собирает все страницы.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { validateBlocks, renderBlocks } from "./blocks/registry.mjs";
import { validateNav, renderHeader } from "./navigation/registry.mjs";
import { LAYOUTS, renderLayout } from "./layouts/registry.mjs";
import {
  TEMPLATES,
  TEMPLATE_TYPES,
  renderTemplate,
  validateTemplateData,
} from "./templates/registry.mjs";

const here = dirname(fileURLToPath(import.meta.url));

const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");
const asArray = (value) => (Array.isArray(value) ? value : []);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export const CONFIG_FIELDS = {
  title: "Заголовок проекта.",
  layout: "Каркас по умолчанию для страниц.",
  header: "Общая шапка (конфиг навигации).",
  menu: "Алиас header.menu: { mode, items }.",
  theme: "Имя темы (справочно; тема одна — theme.css).",
  pages: "Страницы: имя → { template|blocks, data }.",
  data: "Общие данные для шаблонов страниц.",
};

function unknownFields(value, allowed, path, errors) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      errors.push({ path: `${path}.${key}`, message: `${path}.${key}: неизвестное поле конфига` });
    }
  }
}

function validatePage(page, pageName, context, errors) {
  const path = `pages.${pageName}`;
  if (!isObject(page)) {
    errors.push({ path, message: `${path}: страница должна быть объектом` });
    return;
  }
  unknownFields(page, ["template", "blocks", "data", "layout", "title", "header"], path, errors);
  if (page.template !== undefined && page.blocks !== undefined) {
    errors.push({ path, message: `${path}: заданы и template, и blocks — выберите одно` });
  }
  if (page.template !== undefined) {
    if (!TEMPLATES[page.template]) {
      errors.push({
        path: `${path}.template`,
        message: `${path}.template: неизвестный шаблон «${page.template}». Доступно: ${TEMPLATE_TYPES.join(", ")}`,
      });
    }
    if (!isObject(page.data) && !blank(page.data)) {
      errors.push({ path: `${path}.data`, message: `${path}.data: ожидается объект данных` });
    }
  }
  if (page.blocks !== undefined) {
    if (!Array.isArray(page.blocks)) {
      errors.push({ path: `${path}.blocks`, message: `${path}.blocks: ожидается массив блоков` });
    } else {
      const blockErrors = validateBlocks(page.blocks);
      for (const error of blockErrors) errors.push({ path: `${path}.blocks`, message: error.message });
    }
  }
}

export function validateConfig(config) {
  const errors = [];
  if (!isObject(config)) {
    return [{ path: "config", message: "config: ожидается объект конфига" }];
  }
  unknownFields(
    config,
    ["title", "layout", "header", "menu", "theme", "pages", "data"],
    "config",
    errors,
  );
  if (config.layout !== undefined && !LAYOUTS[config.layout]) {
    errors.push({
      path: "config.layout",
      message: `config.layout: неизвестный лейаут «${config.layout}». Доступно: ${Object.keys(LAYOUTS).join(", ")}`,
    });
  }
  if (config.header !== undefined) {
    if (!isObject(config.header)) {
      errors.push({ path: "config.header", message: "config.header: ожидается объект" });
    } else {
      const navErrors = validateNav({ ...config.header, menu: config.header.menu ?? config.menu ?? {} });
      for (const error of navErrors) errors.push({ path: `config.header.${error.path.slice(4)}`, message: error.message });
    }
  } else if (config.menu !== undefined) {
    const navErrors = validateNav({ menu: config.menu });
    for (const error of navErrors) errors.push({ path: `config.menu.${error.path.replace("nav.menu", "menu")}`, message: error.message });
  }
  if (config.pages !== undefined) {
    if (!isObject(config.pages)) {
      errors.push({ path: "config.pages", message: "config.pages: ожидается объект { имя: страница }" });
    } else {
      for (const [name, page] of Object.entries(config.pages)) validatePage(page, name, config, errors);
    }
  }
  return errors;
}

/**
 * Глубокая проверка конфига: схема конфига, блоки страниц и данные шаблонов.
 * Не рендерит HTML и не требует pandoc — годится для CI потребителя.
 */
export function validateConfigDeep(config) {
  const errors = validateConfig(config);
  if (!isObject(config) || !isObject(config.pages)) return errors;
  for (const [name, page] of Object.entries(config.pages)) {
    if (!isObject(page) || !page.template || !TEMPLATES[page.template]) continue;
    const data = { ...(config.data || {}), ...(page.data || {}) };
    for (const error of validateTemplateData(page.template, data)) {
      errors.push({
        path: `pages.${name}.data`,
        message: error.message.replace(/^data/, `pages.${name}.data`),
      });
    }
  }
  return errors;
}

const mergedHeader = (config) => {
  const header = config.header ? { ...config.header } : {};
  if (!header.menu && config.menu) header.menu = config.menu;
  return header;
};

export function loadConfig(path) {
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    throw new Error(`Не удалось прочитать конфиг ${path}: ${error.message}`);
  }
  let config;
  try {
    config = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Конфиг ${path} не является валидным JSON: ${error.message}`);
  }
  const errors = validateConfigDeep(config);
  if (errors.length > 0) {
    const detail = errors.map((error) => `- ${error.message}`).join("\n");
    throw new Error(`Конфиг ${path} невалиден:\n${detail}`);
  }
  return config;
}

export function renderConfigPage(name, page, config, context = {}) {
  const mergedData = { ...(config.data || {}), ...(page.data || {}) };
  if (!page.title && mergedData.title) {
    // title страницы может прийти из шаблона; оставляем как есть.
  }
  const header = page.header || mergedHeader(config);
  if (page.template) {
    return renderTemplate(page.template, mergedData, {
      markdown: context.markdown,
      ...(header && Object.keys(header).length ? { header } : {}),
    });
  }
  if (page.blocks) {
    const layout = page.layout || config.layout || "document";
    const slots = { content: renderBlocks(page.blocks, { markdown: context.markdown }) };
    if (header && Object.keys(header).length) slots.header = header;
    return renderLayout(layout, slots);
  }
  throw new Error(`Страница «${name}»: нужен template или blocks`);
}

export function renderConfigBuild(config, context = {}) {
  const pages = isObject(config.pages) ? config.pages : {};
  return Object.entries(pages).map(([name, page]) => ({
    name,
    body: renderConfigPage(name, page, config, context),
  }));
}

export function configPageOutputs(config, outDir = ".", context = {}) {
  return renderConfigBuild(config, context).map(({ name, body }) => ({
    name,
    path: join(outDir, `${name}.html`),
    html: body,
  }));
}