/**
 * Iteration Board Kit — реестр шаблонов страниц.
 *
 * Фаза 3.5. Шаблон — набор блоков и данных. Страница не копирует разметку:
 * она выбирает шаблон по типу контента и отдаёт данные.
 *
 *   import { TEMPLATES, validateTemplateData, renderTemplate } from "../src/templates/registry.mjs";
 *   const errors = validateTemplateData("overview", data);
 *   const html = renderTemplate("overview", data, { markdown: renderMarkdown });
 *
 * Каждый шаблон:
 *   - title/description/status/css/layout — метаданные и каркас;
 *   - fields — схема данных (обязательные и неизвестные поля падают);
 *   - build(data) — возвращает { layout, header, blocks, aside? }.
 *
 * Шаблоны собирают страницы из блоков и навигации кита; ручного CSS нет.
 * Полный HTML отдаёт renderTemplate: он валидирует данные, собирает блоки,
 * проверяет их схемой и оборачивает лейаутом с шапкой.
 */

import { renderBlock, renderBlocks, validateBlocks } from "../blocks/registry.mjs";
import { renderHeader } from "../navigation/registry.mjs";
import { renderLayout } from "../layouts/registry.mjs";

const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");
const asText = (value) => (value === undefined || value === null ? "" : String(value));
const asArray = (value) => (Array.isArray(value) ? value : []);

const string = (description, extra = {}) => ({ type: "string", description, ...extra });
const number = (description, extra = {}) => ({ type: "number", description, ...extra });
const array = (description, extra = {}) => ({ type: "array", description, ...extra });
const enumField = (values, description, extra = {}) => ({ type: "enum", values, description, ...extra });
const markdown = (description, extra = {}) => ({ type: "markdown", description, ...extra });
const booleanField = (description, extra = {}) => ({ type: "boolean", description, ...extra });

const isMissing = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function validateValue(value, spec, path, errors) {
  const types = Array.isArray(spec.type) ? spec.type : [spec.type];
  const actual = Array.isArray(value) ? "array" : typeof value;
  const matches = types.some((type) => {
    if (type === "string" || type === "markdown" || type === "enum") return typeof value === "string";
    if (type === "number") return typeof value === "number" && Number.isFinite(value);
    if (type === "array") return Array.isArray(value);
    if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
    return typeof value === type;
  });
  if (!matches) {
    errors.push({ path, message: `${path}: ожидается ${types.join(" | ")}, получено ${actual}` });
    return;
  }
  if (spec.type === "enum" && !spec.values.includes(value)) {
    errors.push({ path, message: `${path}: допустимо ${spec.values.join(", ")}, получено «${value}»` });
  }
  if (Array.isArray(value) && spec.item) {
    value.forEach((entry, index) => {
      if (spec.item.type) validateValue(entry, spec.item, `${path}[${index}]`, errors);
      else validateObject(entry, spec.item, `${path}[${index}]`, errors);
    });
  }
  if (spec.fields && value && typeof value === "object" && !Array.isArray(value)) {
    validateObject(value, spec.fields, path, errors);
  }
}

function validateObject(value, fields, path, errors) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push({ path, message: `${path}: ожидается объект` });
    return;
  }
  for (const [name, spec] of Object.entries(fields)) {
    const entry = value[name];
    if (isMissing(entry)) {
      if (spec.required) errors.push({ path: `${path}.${name}`, message: `${path}.${name}: обязательное поле` });
      continue;
    }
    validateValue(entry, spec, `${path}.${name}`, errors);
  }
  for (const key of Object.keys(value)) {
    if (!(key in fields)) {
      errors.push({ path: `${path}.${key}`, message: `${path}.${key}: неизвестное поле шаблона` });
    }
  }
}

export function validateTemplateData(type, data) {
  const tpl = TEMPLATES[type];
  if (!tpl) {
    return [{ path: "template", message: `Неизвестный шаблон: ${type}. Доступно: ${TEMPLATE_TYPES.join(", ")}` }];
  }
  const errors = [];
  validateObject(data ?? {}, tpl.fields, "data", errors);
  return errors;
}

const STATUS_LABEL = {
  done: "сделано",
  active: "в работе",
  partial: "частично",
  planned: "план",
  rejected: "снято",
};

const badge = (status) => ({ label: STATUS_LABEL[status] ?? status, status });
const metaPair = (pair) => ({ label: String(pair[0]), value: String(pair[1]) });

const COMMON = {
  title: string("Заголовок страницы.", { required: true }),
  eyebrow: string("Надзаголовок."),
  lead: string("Лид."),
  badges: array("Статусы страницы.", { item: { type: "string" } }),
  meta: array("Пары «метка — значение».", {
    item: { type: "array", minItems: 2, maxItems: 2 },
  }),
};

const STATUSES = Object.keys(STATUS_LABEL);

/** Тип задачи фазы 5. Характеризует характер итерации, не каркас страницы. */
const TASK_TYPES = ["design", "feature", "research", "ops"];
const TASK_LABEL = {
  design: "дизайн",
  feature: "фича",
  research: "исследование",
  ops: "операционка",
};

const headerFor = (data, placement = "topbar", menuItems = null) => ({
  placement,
  brand: { label: "Кит", href: "index.html", badge: "v0.4" },
  menu: {
    mode: placement === "sidebar" ? "tree" : "tabs",
    label: "Разделы",
    items: menuItems ?? [
      { label: "Обзор", href: "index.html" },
      { label: "Список", href: "list.html" },
      { label: "Деталь", href: "detail.html" },
      { label: "Роадмап", href: "roadmap.html" },
      { label: "Итерации", href: "iterations.html" },
      { label: "Помощь", href: "help.html" },
      { label: "Настройки", href: "settings.html" },
    ],
  },
  actions: [
    { label: "Блоки", href: "../catalog/index.html" },
    { label: "Лейауты", href: "../layouts/index.html" },
    { label: "Навигация", href: "../navigation/index.html" },
  ],
});

const pageHeader = (data) => ({
  type: "detail-header",
  eyebrow: data.eyebrow ?? data.tpl,
  title: data.title,
  lead: data.lead,
  badges: (data.badges || []).map(badge),
  meta: (data.meta || []).map(metaPair),
});

const pageFooter = () => ({
  type: "footer",
  note: "Собрано шаблоном кита. Руками не править.",
  links: [{ label: "Обзор", href: "index.html" }],
  command: "node kit/iteration-board/examples/templates/build.mjs",
});

/** Подсчёт статусов: { done, active, partial, planned, rejected, total }. */
function statusCounts(items, key = "status") {
  const counts = { done: 0, active: 0, partial: 0, planned: 0, rejected: 0, total: items.length };
  for (const item of items) {
    const status = STATUS_LABEL[item?.[key]] ? item[key] : "planned";
    counts[status] += 1;
  }
  return counts;
}

/* ---- Блоки шаблонов ---- */

const statsFrom = (data) => ({
  type: "stats",
  label: `Сводка · ${data.title}`,
  items: data.highlights,
});

const cardsFromSections = (data) => ({
  type: "cards",
  title: data.sectionsTitle ?? "Разделы",
  items: (data.sections || []).map((section) => ({
    number: section.number,
    title: section.title,
    text: section.text,
    href: section.href,
    status: section.status,
    meta: section.meta,
  })),
});

const cardsFromItems = (data) => ({
  type: "cards",
  title: data.itemsTitle ?? "Элементы",
  items: (data.items || []).map((item) => ({
    number: item.number ?? item.id,
    title: item.title,
    text: item.text,
    href: item.href,
    status: item.status,
    meta: item.meta,
  })),
});

const filtersFrom = (items) => {
  const counts = statusCounts(items);
  const options = [{ value: "all", label: "Все", count: counts.total, active: true }];
  for (const status of ["done", "active", "partial", "planned", "rejected"]) {
    if (counts[status] > 0) options.push({ value: status, label: STATUS_LABEL[status], count: counts[status] });
  }
  return {
    type: "filters",
    label: "Фильтры",
    options,
    search: { label: "Поиск", placeholder: "название, номер" },
  };
};

const checklistFrom = (items) => ({
  type: "checklist",
  title: "Чек-лист",
  showProgress: true,
  items: items.map((item) => ({
    text: item.text ?? item.title,
    status: item.status,
    note: item.note,
  })),
});

const tableFrom = (data) => ({
  type: "table",
  title: data.tableTitle ?? "Таблица",
  columns: data.table.columns,
  rows: data.table.rows,
});

const calloutFrom = (data) => ({
  type: "callout",
  tone: data.noteTone ?? "info",
  title: data.noteTitle,
  text: data.note,
});

const timelineFrom = (events) => ({
  type: "timeline",
  title: "Хронология",
  events: events.map((event) => ({
    date: event.date,
    title: event.title,
    text: event.text,
    status: event.status,
  })),
});

const graphFrom = (phases) => ({
  type: "graph",
  title: "Готовность этапов",
  max: 100,
  unit: "%",
  bars: phases.map((phase) => {
    const counts = statusCounts(phase.items);
    const value = counts.total === 0 ? 0 : Math.round((counts.done / counts.total) * 100);
    return { label: phase.title, value, note: `${counts.done}/${counts.total}` };
  }),
});

const asideFrom = (data) => ({
  type: "aside",
  title: data.asideTitle ?? "Связанное",
  items: data.aside || [],
  note: data.asideNote,
});

const tabsFrom = (sections) => ({
  type: "tabs",
  label: "Разделы",
  items: (sections || []).map((section) => ({
    label: section.title,
    content: section.body,
  })),
});

/* ---- Шаблоны ---- */

export const TEMPLATES = {
  overview: {
    type: "overview",
    title: "Обзор",
    description: "Верхнее меню, статистика, разделы и ссылки.",
    status: "stable",
    css: [".layout--dashboard", ".hdr", ".stats", ".cards"],
    layout: "dashboard",
    fields: {
      ...COMMON,
      highlights: array("Показатели сводки.", {
        item: {
          value: { type: ["string", "number"], required: true },
          sub: string("Хвост мелким шрифтом."),
          label: string("Подпись.", { required: true }),
        },
      }),
      sections: array("Карточки разделов.", {
        item: {
          number: string("Номер."),
          title: string("Название.", { required: true }),
          text: string("Описание."),
          href: string("Ссылка."),
          status: enumField(STATUSES, "Статус."),
          meta: array("Метаданные.", { item: { type: "string" } }),
        },
      }),
      note: string("Заметка-врезка."),
      noteTone: enumField(["info", "warn", "success", "danger"], "Тон врезки."),
      noteTitle: string("Заголовок врезки."),
    },
    example: {
      title: "Обзор проекта",
      eyebrow: "overview",
      lead: "Главная страница из шаблона: статистика, разделы и врезка.",
      badges: ["done"],
      meta: [["Шаблон", "overview"]],
      highlights: [
        { value: "12", label: "блоков" },
        { value: "7", label: "шаблонов" },
      ],
      sections: [
        { number: "01", title: "Блоки", text: "Реестр и схемы.", href: "../catalog/index.html", status: "done" },
        { number: "02", title: "Лейауты", text: "Четыре каркаса.", href: "../layouts/index.html", status: "done" },
      ],
      note: "Страница собирается из данных шаблона, CSS в ней нет.",
    },
    build(data) {
      const blocks = [pageHeader(data)];
      if (data.highlights?.length) blocks.push(statsFrom(data));
      if (data.sections?.length) blocks.push(cardsFromSections(data));
      if (!blank(data.note)) blocks.push(calloutFrom(data));
      blocks.push(pageFooter());
      return { layout: "dashboard", header: headerFor(data, "topbar"), blocks };
    },
  },

  list: {
    type: "list",
    title: "Список",
    description: "Сайдбар, фильтры и карточки элементов.",
    status: "stable",
    css: [".layout--board", ".hdr--sidebar", ".cards", ".filters"],
    layout: "board",
    fields: {
      ...COMMON,
      items: array("Элементы списка.", {
        required: true,
        item: {
          id: string("Номер или ключ."),
          number: string("Номер."),
          title: string("Название.", { required: true }),
          text: string("Описание."),
          href: string("Ссылка."),
          status: enumField(STATUSES, "Статус."),
          meta: array("Метаданные.", { item: { type: "string" } }),
        },
      }),
      showFilters: booleanField("Показать фильтры по статусу."),
      itemsTitle: string("Заголовок карточек."),
    },
    example: {
      title: "Список",
      eyebrow: "list",
      lead: "Элементы списка с фильтрами по статусу в сайдбаре.",
      badges: ["active"],
      meta: [["Шаблон", "list"]],
      showFilters: true,
      items: [
        { id: "01", number: "01", title: "Реестр блоков", status: "done", meta: ["3.1"] },
        { id: "02", number: "02", title: "Лейауты", status: "done", meta: ["3.3"] },
        { id: "03", number: "03", title: "Навигация", status: "active", meta: ["3.4"] },
      ],
    },
    build(data) {
      const blocks = [pageHeader(data)];
      if (data.showFilters && data.items?.length) blocks.push(filtersFrom(data.items));
      if (data.items?.length) blocks.push(cardsFromItems(data));
      blocks.push(pageFooter());
      return { layout: "board", header: headerFor(data, "sidebar"), blocks };
    },
  },

  detail: {
    type: "detail",
    title: "Деталь",
    description: "Контент, чек-лист, таблица и правая колонка.",
    status: "stable",
    css: [".layout--detail", ".checklist", ".table"],
    layout: "detail",
    fields: {
      ...COMMON,
      type: enumField(TASK_TYPES, "Тип задачи: дизайн, фича, исследование, операционка."),
      items: array("Пункты чек-листа.", {
        item: {
          text: string("Текст.", { required: true }),
          status: enumField(STATUSES, "Статус."),
          note: string("Пометка."),
        },
      }),
      sections: array("Секции типа задачи (гипотеза, scope, доказательства, решение).", {
        item: {
          title: string("Название секции.", { required: true }),
          body: markdown("Содержимое.", { required: true }),
        },
      }),
      table: string("Таблица."),
      note: string("Врезка."),
      noteTone: enumField(["info", "warn", "success", "danger"], "Тон врезки."),
      aside: array("Ссылки справа.", {
        item: {
          label: string("Текст.", { required: true }),
          href: string("Адрес.", { required: true }),
          status: enumField(STATUSES, "Статус."),
        },
      }),
      asideTitle: string("Заголовок колонки."),
      asideNote: string("Заметка под ссылками."),
    },
    example: {
      title: "Деталь",
      eyebrow: "detail",
      lead: "Страница деталей: чек-лист, секции типа, врезка и правая колонка.",
      badges: ["partial"],
      meta: [["Шаблон", "detail"]],
      type: "feature",
      items: [
        { text: "Реестр блоков", status: "done", note: "3.1" },
        { text: "Шаблоны страниц", status: "active", note: "3.5" },
      ],
      sections: [
        {
          title: "Гипотеза",
          body: "Тип задачи — данные уровня итерации: шаблон `detail` собирает и фичу, и исследование без правок ядра.",
        },
        { title: "Scope", body: "Входит: `type` и `sections`. Не входит: новые блоки и CSS." },
        {
          title: "Доказательства",
          body: "Feature и research собираются одним шаблоном `detail` — два примера в `examples/task-types/`.",
        },
        { title: "Решение", body: "Тип живёт в контракте итерации, секции ложатся на блок `tabs`." },
      ],
      note: "Контент собирается из данных шаблона.",
      aside: [{ label: "Обзор", href: "index.html", status: "done" }],
    },
    build(data) {
      const header = pageHeader(data);
      if (data.type) {
        header.badges = header.badges.concat({ label: TASK_LABEL[data.type] ?? data.type, status: null });
      }
      const blocks = [header];
      if (data.items?.length) blocks.push(checklistFrom(data.items));
      if (data.sections?.length) blocks.push(tabsFrom(data.sections));
      if (!blank(data.note)) blocks.push(calloutFrom(data));
      blocks.push(pageFooter());
      const aside = data.aside?.length ? asideFrom(data) : null;
      return { layout: "detail", header: headerFor(data, "topbar"), blocks, aside };
    },
  },

  roadmap: {
    type: "roadmap",
    title: "Роадмап",
    description: "Этапы с чек-листами и график готовности.",
    status: "stable",
    css: [".layout--document", ".checklist", ".graph"],
    layout: "document",
    fields: {
      ...COMMON,
      showGraph: booleanField("Показать график готовности."),
      phases: array("Этапы.", {
        required: true,
        item: {
          number: string("Номер этапа."),
          title: string("Название.", { required: true }),
          note: string("Пометка этапа."),
          items: array("Пункты этапа.", {
            item: {
              text: string("Текст.", { required: true }),
              status: enumField(STATUSES, "Статус."),
              note: string("Пометка."),
            },
          }),
        },
      }),
    },
    example: {
      title: "Роадмап",
      eyebrow: "roadmap",
      lead: "Этапы с чек-листами: каждый пункт — статус, каждый этап — готовность.",
      badges: ["active"],
      meta: [["Шаблон", "roadmap"]],
      showGraph: true,
      phases: [
        {
          number: "0",
          title: "Процесс",
          note: "эталон",
          items: [
            { text: "Бриф и журнал", status: "done" },
            { text: "Дашборд", status: "done" },
          ],
        },
        {
          number: "1",
          title: "Кит",
          items: [
            { text: "Тема и оболочка", status: "done" },
            { text: "CLI и валидация", status: "done" },
          ],
        },
      ],
    },
    build(data) {
      const blocks = [pageHeader(data)];
      if (data.showGraph && data.phases?.length) blocks.push(graphFrom(data.phases));
      for (const phase of data.phases || []) {
        blocks.push({
          type: "checklist",
          title: `${phase.number ? `${phase.number}. ` : ""}${phase.title}`,
          showProgress: true,
          items: (phase.items || []).map((item) => ({
            text: item.text,
            status: item.status,
            note: item.note,
          })),
        });
      }
      blocks.push(pageFooter());
      return { layout: "document", header: headerFor(data, "topbar"), blocks };
    },
  },

  iterations: {
    type: "iterations",
    title: "Итерации",
    description: "Сводка, карточки итераций и хронология.",
    status: "stable",
    css: [".layout--board", ".stats", ".cards", ".timeline"],
    layout: "board",
    fields: {
      ...COMMON,
      iterations: array("Итерации.", {
        required: true,
        item: {
          number: string("Номер."),
          title: string("Название.", { required: true }),
          text: string("Описание."),
          href: string("Ссылка."),
          status: enumField(STATUSES, "Статус."),
          meta: array("Метаданные.", { item: { type: "string" } }),
        },
      }),
      events: array("События хронологии.", {
        item: {
          date: string("Дата.", { required: true }),
          title: string("Название.", { required: true }),
          text: string("Подробности."),
          status: enumField(STATUSES, "Статус."),
        },
      }),
    },
    example: {
      title: "Итерации",
      eyebrow: "iterations",
      lead: "Реестр итераций: сводка, карточки и хронология.",
      badges: ["done"],
      meta: [["Шаблон", "iterations"]],
      iterations: [
        { number: "001", title: "Токены", text: "Шкалы и семантика.", href: "#", status: "planned" },
        { number: "002", title: "Витрина", text: "Варианты шапки и меню.", href: "#", status: "planned" },
      ],
      events: [
        { date: "2026-11-30", title: "Кит v0.4", status: "done" },
        { date: "2026-11-30", title: "Шаблоны", status: "active" },
      ],
    },
    build(data) {
      const blocks = [pageHeader(data)];
      if (data.iterations?.length) {
        const counts = statusCounts(data.iterations);
        blocks.push({
          type: "stats",
          label: "Сводка итераций",
          items: [
            { value: String(counts.total), label: "итераций" },
            { value: String(counts.done), label: "принято" },
            { value: String(counts.active), label: "в работе" },
            { value: String(counts.planned), label: "план" },
          ],
        });
        blocks.push(cardsFromItems({ ...data, items: data.iterations, itemsTitle: "Итерации" }));
      }
      if (data.events?.length) blocks.push(timelineFrom(data.events));
      blocks.push(pageFooter());
      return { layout: "board", header: headerFor(data, "sidebar"), blocks };
    },
  },

  help: {
    type: "help",
    title: "Помощь",
    description: "Разделы-панели табов и врезка.",
    status: "stable",
    css: [".layout--document", ".tabs"],
    layout: "document",
    fields: {
      ...COMMON,
      sections: array("Разделы помощи.", {
        required: true,
        item: {
          title: string("Название раздела.", { required: true }),
          body: markdown("Содержимое.", { required: true }),
        },
      }),
      note: string("Врезка."),
    },
    example: {
      title: "Помощь",
      eyebrow: "help",
      lead: "Разделы-панели табов: содержание, команды, контракт.",
      badges: ["done"],
      meta: [["Шаблон", "help"]],
      note: "Без JS все панели видны.",
      sections: [
        { title: "Контракт", body: "Страница — данные, разметку даёт кит." },
        { title: "Команды", body: "`build` и `--check` собирают страницы." },
      ],
    },
    build(data) {
      const blocks = [pageHeader(data)];
      if (data.sections?.length) blocks.push(tabsFrom(data.sections));
      if (!blank(data.note)) blocks.push(calloutFrom(data));
      blocks.push(pageFooter());
      return { layout: "document", header: headerFor(data, "topbar"), blocks };
    },
  },

  settings: {
    type: "settings",
    title: "Настройки",
    description: "Опции таблицей и предупреждение.",
    status: "stable",
    css: [".layout--document", ".table"],
    layout: "document",
    fields: {
      ...COMMON,
      options: array("Опции.", {
        required: true,
        item: {
          label: string("Название.", { required: true }),
          value: string("Значение.", { required: true }),
          note: string("Пояснение."),
        },
      }),
      warn: string("Предупреждение."),
    },
    example: {
      title: "Настройки",
      eyebrow: "settings",
      lead: "Опции таблицей и предупреждение тона warn.",
      badges: ["done"],
      meta: [["Шаблон", "settings"]],
      warn: "Значения управляют сборкой — правьте осознанно.",
      options: [
        { label: "Тема", value: "paper" },
        { label: "Печать", value: "вкл", note: "скрывает сайдбар" },
      ],
    },
    build(data) {
      const blocks = [pageHeader(data)];
      blocks.push({
        type: "table",
        title: "Опции",
        columns: [
          { key: "label", label: "Опция" },
          { key: "value", label: "Значение" },
          { key: "note", label: "Пояснение" },
        ],
        rows: data.options.map((option) => ({ label: option.label, value: option.value, note: option.note ?? "" })),
      });
      if (!blank(data.warn)) blocks.push(calloutFrom({ ...data, note: data.warn, noteTone: "warn" }));
      blocks.push(pageFooter());
      return { layout: "document", header: headerFor(data, "topbar"), blocks };
    },
  },
};

export const TEMPLATE_TYPES = Object.keys(TEMPLATES);

export function renderTemplate(type, data = {}, context = {}) {
  const tpl = TEMPLATES[type];
  if (!tpl) {
    throw new Error(`Неизвестный шаблон: ${type}. Доступно: ${TEMPLATE_TYPES.join(", ")}`);
  }
  const errors = validateTemplateData(type, data);
  if (errors.length > 0) {
    const detail = errors.map((error) => `- ${error.message}`).join("\n");
    throw new Error(`Данные шаблона «${type}» невалидны:\n${detail}`);
  }
  const built = tpl.build(data);
  const blockErrors = validateBlocks(built.blocks);
  if (blockErrors.length > 0) {
    const detail = blockErrors.map((error) => `- ${error.message}`).join("\n");
    throw new Error(`Шаблон «${type}» собрал невалидные блоки:\n${detail}`);
  }
  const content = renderBlocks(built.blocks, { markdown: typeof context.markdown === "function" ? context.markdown : undefined });
  const slots = { header: context.header ?? built.header, content };
  if (built.aside) {
    slots.aside = renderBlock(built.aside, { markdown: typeof context.markdown === "function" ? context.markdown : undefined });
  }
  return renderLayout(built.layout, slots);
}