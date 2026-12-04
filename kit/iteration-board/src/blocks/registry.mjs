/**
 * Iteration Board Kit — реестр блоков.
 *
 * Блок — это описание: поля, пример, пустое состояние и рендер.
 * Страница проекта задаёт только тип блока и данные; разметку и CSS
 * даёт кит. Неизвестный тип и пропущенное обязательное поле — ошибка.
 *
 *   import { validateBlocks, renderBlocks } from "../src/blocks/registry.mjs";
 *   const errors = validateBlocks(page.blocks);
 *   const html = renderBlocks(page.blocks, { markdown });
 *
 * markdown — необязательная функция (text) => html. Без неё текст
 * выводится абзацем с экранированием.
 */

const STATUS = {
  done: { mark: "[x]", label: "сделано", className: "done" },
  active: { mark: "[~]", label: "в работе", className: "active" },
  partial: { mark: "[~]", label: "частично", className: "partial" },
  planned: { mark: "[ ]", label: "план", className: "planned" },
  rejected: { mark: "[—]", label: "снято", className: "rejected" },
};

const STATUS_VALUES = Object.keys(STATUS);

export const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const asArray = (value) => (Array.isArray(value) ? value : []);
const asText = (value) => (value === undefined || value === null ? "" : String(value));
const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

const md = (context, value) =>
  typeof context?.markdown === "function"
    ? context.markdown(asText(value))
    : `<p>${escapeHtml(asText(value))}</p>`;

const emptyPanel = (message) => `<div class="empty">${escapeHtml(message)}</div>`;

const idAttr = (block) =>
  typeof block.id === "string" && block.id.trim() ? ` id="${escapeHtml(block.id)}"` : "";

const blockTitle = (block) =>
  blank(block.title) ? "" : `<h2 class="block__title">${escapeHtml(block.title)}</h2>`;

const badge = (status) => {
  const state = STATUS[status];
  if (!state) return "";
  return `<span class="badge badge--${state.className}">${state.mark} ${state.label}</span>`;
};

const plainBadge = (label) => `<span class="badge badge--plain">${escapeHtml(label)}</span>`;

const safeId = (value) => asText(value).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");

const COMMON_FIELDS = {
  id: { type: "string", description: "Якорь блока и префикс для внутренних id." },
};

const string = (description, extra = {}) => ({ type: "string", description, ...extra });
const markdown = (description, extra = {}) => ({ type: "markdown", description, ...extra });
const number = (description, extra = {}) => ({ type: "number", description, ...extra });
const array = (description, extra = {}) => ({ type: "array", description, ...extra });
const enumField = (values, description, extra = {}) => ({
  type: "enum",
  values,
  description,
  ...extra,
});

export const BLOCKS = {
  stats: {
    type: "stats",
    title: "Статистика",
    description: "Ряд чисел с подписями: итоги, счётчики, готовность.",
    status: "stable",
    css: [".stats", ".stat"],
    empty: "Нет данных для сводки.",
    fields: {
      label: string("Подпись группы для скринридера."),
      items: array("Показатели.", {
        required: true,
        item: {
          value: { type: ["string", "number"], required: true, description: "Число или короткая строка." },
          sub: string("Хвост мелким шрифтом: «/24»."),
          label: string("Подпись под числом.", { required: true }),
        },
      }),
    },
    example: {
      type: "stats",
      label: "Сводка итераций",
      items: [
        { value: "6", label: "итераций" },
        { value: "2", label: "принято" },
        { value: "18", sub: "/40", label: "пунктов чек-листов" },
        { value: "24/24", label: "снапшоты" },
        { value: "8", label: "решений" },
        { value: "3", label: "открыто у владельца" },
      ],
    },
    emptyExample: { type: "stats", items: [] },
    render(block) {
      const items = asArray(block.items);
      if (items.length === 0) return emptyPanel("Нет данных для сводки.");
      const label = blank(block.label) ? "Сводка" : escapeHtml(block.label);
      const cells = items
        .map(
          (item) =>
            `<div class="stat"><b>${escapeHtml(asText(item.value))}${blank(item.sub) ? "" : `<i>${escapeHtml(item.sub)}</i>`}</b><span>${escapeHtml(asText(item.label))}</span></div>`,
        )
        .join("\n");
      return `<section class="stats"${idAttr(block)} aria-label="${label}">\n${cells}\n</section>`;
    },
  },

  cards: {
    type: "cards",
    title: "Карточки",
    description: "Сетка карточек: итерации, разделы, ссылки с коротким описанием.",
    status: "stable",
    css: [".cards", ".card"],
    empty: "Карточек пока нет.",
    fields: {
      title: string("Заголовок группы."),
      items: array("Карточки.", {
        required: true,
        item: {
          number: string("Короткий номер или метка."),
          title: string("Название карточки.", { required: true }),
          text: markdown("Описание."),
          href: string("Ссылка с заголовка."),
          status: enumField(STATUS_VALUES, "Статус карточки."),
          meta: array("Метаданные в подвале карточки.", {
            item: { type: "string", description: "Строка метаданных." },
          }),
        },
      }),
    },
    example: {
      type: "cards",
      title: "Итерации",
      items: [
        {
          number: "000",
          title: "Базовая точка",
          text: "Вид зафиксирован: 67 страниц, 24 снапшота.",
          href: "#i-000",
          status: "done",
          meta: ["2026-11-29", "эталон"],
        },
        {
          number: "001",
          title: "Токены",
          text: "Вынос токенов не меняет ни одного пикселя.",
          href: "#i-001",
          status: "active",
          meta: ["в работе"],
        },
        {
          number: "002",
          title: "Витрина",
          text: "Витрина собирается из настоящего кода.",
          status: "planned",
          meta: ["после токенов"],
        },
      ],
    },
    emptyExample: { type: "cards", items: [] },
    render(block, context) {
      const items = asArray(block.items);
      if (items.length === 0) return emptyPanel("Карточек пока нет.");
      const cards = items
        .map((item) => {
          const state = STATUS[item.status];
          const cls = state ? ` card--${state.className}` : "";
          const title = blank(item.href)
            ? escapeHtml(asText(item.title))
            : `<a href="${escapeHtml(item.href)}">${escapeHtml(asText(item.title))}</a>`;
          const meta = asArray(item.meta)
            .filter((entry) => !blank(entry))
            .map((entry) => `<span>${escapeHtml(entry)}</span>`)
            .join("");
          const statusAttr = state ? ` data-status="${escapeHtml(item.status)}"` : "";
          return `<article class="card${cls}"${statusAttr}>
  <div class="card__top"><span class="card__num">${escapeHtml(asText(item.number))}</span>${state ? badge(item.status) : ""}</div>
  <h3 class="card__title">${title}</h3>
  ${blank(item.text) ? "" : `<div class="card__text">${md(context, item.text)}</div>`}
  ${meta ? `<div class="card__meta">${meta}</div>` : ""}
</article>`;
        })
        .join("\n");
      return `<section class="cards-block"${idAttr(block)} aria-label="${escapeHtml(asText(block.title) || "Карточки")}">\n${blockTitle(block)}<div class="cards">\n${cards}\n</div>\n</section>`;
    },
  },

  table: {
    type: "table",
    title: "Таблица",
    description: "Таблица с колонками и строками; прокручивается по горизонтали.",
    status: "stable",
    css: [".table", ".table-scroll"],
    empty: "Строк пока нет.",
    fields: {
      title: string("Заголовок таблицы."),
      compact: { type: "boolean", description: "На узком экране сжимать до ширины контейнера вместо прокрутки." },
      columns: array("Колонки.", {
        required: true,
        minItems: 1,
        item: {
          key: string("Ключ в строке.", { required: true }),
          label: string("Заголовок колонки.", { required: true }),
          numeric: { type: "boolean", description: "Числовая колонка: выравнивание вправо." },
        },
      }),
      rows: array("Строки. Ключи должны совпадать с колонками.", {
        required: true,
        validate(rows, path, errors, block) {
          const keys = asArray(block.columns)
            .map((column) => column?.key)
            .filter((key) => typeof key === "string" && key);
          if (keys.length === 0) return;
          rows.forEach((row, index) => {
            if (!row || typeof row !== "object" || Array.isArray(row)) {
              errors.push({ path: `${path}[${index}]`, message: `${path}[${index}]: ожидается объект строки` });
              return;
            }
            for (const key of keys) {
              if (!(key in row)) {
                errors.push({
                  path: `${path}[${index}].${key}`,
                  message: `${path}[${index}].${key}: нет значения для колонки «${key}»`,
                });
              }
            }
            for (const key of Object.keys(row)) {
              if (!keys.includes(key)) {
                errors.push({
                  path: `${path}[${index}].${key}`,
                  message: `${path}[${index}].${key}: лишнее поле, колонки «${key}» нет`,
                });
              }
            }
            for (const [key, cell] of Object.entries(row)) {
              if (!blank(cell) && typeof cell !== "string" && typeof cell !== "number") {
                errors.push({
                  path: `${path}[${index}].${key}`,
                  message: `${path}[${index}].${key}: ячейка должна быть строкой или числом`,
                });
              }
            }
          });
        },
      }),
    },
    example: {
      type: "table",
      title: "Гейты",
      columns: [
        { key: "gate", label: "Гейт" },
        { key: "command", label: "Команда" },
        { key: "state", label: "Статус" },
      ],
      rows: [
        { gate: "Сборка", command: "board build", state: "[x]" },
        { gate: "Проверка", command: "board check", state: "[x]" },
        { gate: "Тема", command: "board theme --check", state: "[~]" },
      ],
    },
    emptyExample: {
      type: "table",
      columns: [{ key: "gate", label: "Гейт" }],
      rows: [],
    },
    render(block) {
      const columns = asArray(block.columns);
      if (columns.length === 0) return emptyPanel("Колонки не заданы.");
      const head = columns
        .map(
          (column) =>
            `<th${column.numeric ? ' class="num"' : ""} scope="col">${escapeHtml(asText(column.label))}</th>`,
        )
        .join("");
      const rows = asArray(block.rows);
      if (rows.length === 0) return emptyPanel("Строк пока нет.");
      const body = rows
        .map((row) => {
          const cells = columns
            .map((column) => {
              const value = row?.[column.key];
              return `<td${column.numeric ? ' class="num"' : ""}>${blank(value) ? "—" : escapeHtml(value)}</td>`;
            })
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("\n");
      const label = escapeHtml(blank(block.title) ? "Таблица" : block.title);
      return `<section class="table-block"${idAttr(block)}>${blockTitle(block)}<div class="table-scroll"><table class="table${block.compact ? " table--compact" : ""}" aria-label="${label}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></section>`;
    },
  },

  checklist: {
    type: "checklist",
    title: "Чек-лист",
    description: "Пункты со статусами и необязательной полосой готовности.",
    status: "stable",
    css: [".checklist", ".checklist__item"],
    empty: "Пунктов нет.",
    fields: {
      title: string("Заголовок блока."),
      showProgress: { type: "boolean", description: "Показать полосу готовности." },
      items: array("Пункты.", {
        required: true,
        item: {
          text: string("Текст пункта.", { required: true }),
          status: enumField(STATUS_VALUES, "Статус пункта."),
          note: string("Короткая пометка справа."),
        },
      }),
    },
    example: {
      type: "checklist",
      title: "Чек-лист итерации",
      showProgress: true,
      items: [
        { text: "Реестр блоков и схема", status: "done", note: "3.1" },
        { text: "Витрина kitchen-sink", status: "active", note: "3.2" },
        { text: "Лейауты", status: "planned", note: "3.3" },
        { text: "Ручной CSS в страницах", status: "rejected", note: "запрещён" },
      ],
    },
    emptyExample: { type: "checklist", items: [] },
    render(block) {
      const items = asArray(block.items);
      if (items.length === 0) return emptyPanel("Пунктов нет.");
      const done = items.filter((item) => (item.status ?? "planned") === "done").length;
      const score = Math.round((done / items.length) * 100);
      const progress = block.showProgress
        ? `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${score}" aria-label="Готовность чек-листа"><span style="width:${score}%"></span></div>`
        : "";
      const rows = items
        .map((item) => {
          const status = STATUS[item.status] ? item.status : "planned";
          const state = STATUS[status];
          return `<li class="checklist__item checklist__item--${state.className}"><span class="checklist__mark">${state.mark}</span><span class="checklist__text">${escapeHtml(asText(item.text))}</span><span class="checklist__note">${escapeHtml(asText(item.note))}</span></li>`;
        })
        .join("\n");
      return `<section class="checklist-block"${idAttr(block)}>${blockTitle(block)}${progress}<ul class="checklist">\n${rows}\n</ul></section>`;
    },
  },

  timeline: {
    type: "timeline",
    title: "Хронология",
    description: "События по датам: журнал, этапы, история решений.",
    status: "stable",
    css: [".timeline", ".timeline__item"],
    empty: "Событий пока нет.",
    fields: {
      title: string("Заголовок блока."),
      events: array("События.", {
        required: true,
        item: {
          date: string("Дата или метка времени.", { required: true }),
          title: string("Короткое название.", { required: true }),
          text: markdown("Подробности."),
          status: enumField(STATUS_VALUES, "Статус события."),
        },
      }),
    },
    example: {
      type: "timeline",
      title: "Журнал",
      events: [
        { date: "2026-11-29", title: "Базовая точка", text: "67 страниц, 24/24 снапшота.", status: "done" },
        { date: "2026-11-30", title: "Кит v0.3", text: "Тема, роадмап-борд и валидация.", status: "done" },
        { date: "2026-11-30", title: "Конструктор", text: "Реестр блоков и витрина.", status: "active" },
      ],
    },
    emptyExample: { type: "timeline", events: [] },
    render(block, context) {
      const events = asArray(block.events);
      if (events.length === 0) return emptyPanel("Событий пока нет.");
      const rows = events
        .map((event) => {
          const state = STATUS[event.status];
          const cls = state ? ` timeline__item--${state.className}` : "";
          return `<li class="timeline__item${cls}"><span class="timeline__date">${escapeHtml(asText(event.date))}</span><div class="timeline__body"><h3 class="timeline__title">${escapeHtml(asText(event.title))}</h3>${blank(event.text) ? "" : `<div class="prose">${md(context, event.text)}</div>`}</div></li>`;
        })
        .join("\n");
      return `<section class="timeline-block"${idAttr(block)}>${blockTitle(block)}<ol class="timeline">\n${rows}\n</ol></section>`;
    },
  },

  callout: {
    type: "callout",
    title: "Врезка",
    description: "Заметка с тоном: важно, предупреждение, успех, риск.",
    status: "stable",
    css: [".callout", ".callout--warn"],
    empty: "Текст врезки не задан.",
    fields: {
      tone: enumField(["info", "warn", "success", "danger"], "Тон врезки."),
      title: string("Заголовок врезки."),
      text: markdown("Текст врезки."),
    },
    example: {
      type: "callout",
      tone: "warn",
      title: "Граница кита",
      text: "Страница проекта задаёт только блоки и данные. CSS живёт в `theme.css`.",
    },
    emptyExample: { type: "callout", tone: "info" },
    render(block, context) {
      if (blank(block.text) && blank(block.title)) return emptyPanel("Текст врезки не задан.");
      const tone = ["info", "warn", "success", "danger"].includes(block.tone) ? block.tone : "info";
      return `<aside class="callout callout--${tone}"${idAttr(block)} role="note">${blank(block.title) ? "" : `<b class="callout__title">${escapeHtml(block.title)}</b>`}${blank(block.text) ? "" : `<div class="callout__text">${md(context, block.text)}</div>`}</aside>`;
    },
  },

  tabs: {
    type: "tabs",
    title: "Табы",
    description: "Несколько панелей с переключением; без JS видны все.",
    status: "stable",
    css: [".tabs", ".tabs__tab"],
    empty: "Панелей нет.",
    fields: {
      label: string("Подпись группы табов."),
      items: array("Панели.", {
        required: true,
        item: {
          label: string("Название таба.", { required: true }),
          content: markdown("Содержимое панели.", { required: true }),
        },
      }),
    },
    example: {
      type: "tabs",
      id: "tabs-example",
      label: "Слои страницы",
      items: [
        { label: "Данные", content: "Проект хранит Markdown, JSON и конфиг страницы." },
        { label: "Блоки", content: "Разметку блока даёт реестр кита, а не страница проекта." },
        { label: "Тема", content: "Палитра, типографика и компоненты — в `theme.css`." },
      ],
    },
    emptyExample: { type: "tabs", items: [] },
    render(block, context = {}) {
      const items = asArray(block.items);
      if (items.length === 0) return emptyPanel("Панелей нет.");
      const base = safeId(block.id || `tabs-${context.index ?? 0}`) || "tabs";
      const buttons = items
        .map((item, index) => {
          const active = index === 0;
          return `<button type="button" class="tabs__tab${active ? " is-active" : ""}" id="${base}-tab-${index}" role="tab" aria-selected="${active}" aria-controls="${base}-panel-${index}" tabindex="${active ? 0 : -1}">${escapeHtml(asText(item.label))}</button>`;
        })
        .join("\n");
      const panels = items
        .map(
          (item, index) =>
            `<div class="tabs__panel" id="${base}-panel-${index}" role="tabpanel" aria-labelledby="${base}-tab-${index}">${md(context, item.content)}</div>`,
        )
        .join("\n");
      return `<div class="tabs"${idAttr(block)} data-tabs><div class="tabs__bar" role="tablist" aria-label="${escapeHtml(asText(block.label) || "Табы")}">\n${buttons}\n</div><div class="tabs__panels">\n${panels}\n</div></div>`;
    },
  },

  filters: {
    type: "filters",
    title: "Фильтры",
    description: "Кнопки статусов, поиск и дополнительное действие. Один блок на страницу.",
    status: "stable",
    css: [".filters", ".filter", ".search"],
    empty: "Фильтров нет.",
    fields: {
      label: string("Подпись группы для скринридера."),
      options: array("Кнопки фильтра.", {
        item: {
          value: string("Значение data-filter.", { required: true }),
          label: string("Текст кнопки.", { required: true }),
          count: number("Счётчик справа."),
          active: { type: "boolean", description: "Кнопка выбрана по умолчанию." },
        },
      }),
      search: {
        type: "object",
        description: "Поле поиска.",
        fields: {
          label: string("Подпись поля."),
          placeholder: string("Плейсхолдер."),
        },
      },
      expand: string("Кнопка раскрытия, например «Раскрыть журналы»."),
      scope: string("CSS-селектор контейнера, в котором фильтр ищет карточки."),
    },
    example: {
      type: "filters",
      label: "Фильтры итераций",
      options: [
        { value: "all", label: "Все", count: 6, active: true },
        { value: "done", label: "Принято", count: 2 },
        { value: "active", label: "В работе", count: 1 },
        { value: "planned", label: "План", count: 3 },
      ],
      search: { label: "Поиск", placeholder: "номер, название, гипотеза" },
      expand: "Раскрыть журналы",
    },
    emptyExample: { type: "filters", options: [] },
    render(block) {
      const options = asArray(block.options);
      const search = block.search && typeof block.search === "object" ? block.search : null;
      if (options.length === 0 && !search && blank(block.expand)) return emptyPanel("Фильтров нет.");
      const buttons = options
        .map(
          (option) =>
            `<button type="button" class="filter${option.active ? " is-active" : ""}" data-filter="${escapeHtml(asText(option.value))}">${escapeHtml(asText(option.label))}${option.count === undefined ? "" : ` <span>${escapeHtml(asText(option.count))}</span>`}</button>`,
        )
        .join("\n");
      const searchField = search
        ? `<label class="search"><span>${escapeHtml(asText(search.label) || "Поиск")}</span><input data-board-search type="search" placeholder="${escapeHtml(asText(search.placeholder))}"></label>`
        : "";
      const expand = blank(block.expand)
        ? ""
        : `<button type="button" class="filter filter--ghost" data-board-expand>${escapeHtml(block.expand)}</button>`;
      const scope = blank(block.scope) ? "" : ` data-board-scope="${escapeHtml(block.scope)}"`;
      return `<div class="filters"${idAttr(block)}${scope} role="group" aria-label="${escapeHtml(asText(block.label) || "Фильтры")}">\n${buttons}\n${searchField}\n${expand}\n</div>`;
    },
  },

  "detail-header": {
    type: "detail-header",
    title: "Шапка страницы",
    description: "Заголовок страницы, статусы, метаданные и ссылки.",
    status: "stable",
    css: [".detail-head", ".detail-head__meta"],
    empty: "Шапка не задана: нет заголовка.",
    fields: {
      eyebrow: string("Надзаголовок."),
      title: string("Заголовок страницы.", { required: true }),
      lead: markdown("Лид."),
      badges: array("Значки статуса.", {
        item: {
          label: string("Текст значка.", { required: true }),
          status: enumField(STATUS_VALUES, "Статус: если задан, значок цветной."),
        },
      }),
      meta: array("Пары «метка — значение».", {
        item: {
          label: string("Метка.", { required: true }),
          value: string("Значение.", { required: true }),
        },
      }),
      links: array("Ссылки под заголовком.", {
        item: {
          label: string("Текст ссылки.", { required: true }),
          href: string("Адрес.", { required: true }),
        },
      }),
    },
    example: {
      type: "detail-header",
      eyebrow: "итерация 000",
      title: "Базовая точка",
      lead: "Вид зафиксирован до первой правки: 67 страниц и 24 снапшота.",
      badges: [{ label: "принято", status: "done" }],
      meta: [
        { label: "Начало", value: "2026-11-29" },
        { label: "Решение", value: "2026-11-29" },
        { label: "Чек-лист", value: "5/5" },
      ],
      links: [{ label: "Открыть итерацию", href: "#i-000" }],
    },
    emptyExample: { type: "detail-header", title: "" },
    render(block, context) {
      if (blank(block.title)) return emptyPanel("Шапка не задана: нет заголовка.");
      const badges = asArray(block.badges)
        .map((item) => (item.status ? badge(item.status) : plainBadge(item.label)))
        .join(" ");
      const meta = asArray(block.meta)
        .map(
          (item) =>
            `<span><b>${escapeHtml(asText(item.label))}</b> ${escapeHtml(asText(item.value))}</span>`,
        )
        .join("");
      const links = asArray(block.links)
        .map(
          (item) =>
            `<a class="link" href="${escapeHtml(item.href)}">${escapeHtml(asText(item.label))}</a>`,
        )
        .join("");
      return `<header class="detail-head"${idAttr(block)}>
  ${blank(block.eyebrow) ? "" : `<p class="eyebrow">${escapeHtml(block.eyebrow)}</p>`}
  <div class="detail-head__row"><h1>${escapeHtml(block.title)}</h1>${badges ? `<div class="detail-head__badges">${badges}</div>` : ""}</div>
  ${blank(block.lead) ? "" : `<div class="detail-head__lead">${md(context, block.lead)}</div>`}
  ${meta ? `<div class="detail-head__meta">${meta}</div>` : ""}
  ${links ? `<div class="detail-head__links">${links}</div>` : ""}
</header>`;
    },
  },

  aside: {
    type: "aside",
    title: "Правая колонка",
    description: "Боковая карточка: навигация, заметка, связанные ссылки.",
    status: "stable",
    css: [".aside", ".aside__item"],
    empty: "Боковая колонка не задана.",
    fields: {
      title: string("Заголовок колонки."),
      items: array("Ссылки колонки.", {
        item: {
          label: string("Текст ссылки.", { required: true }),
          href: string("Адрес.", { required: true }),
          status: enumField(STATUS_VALUES, "Статус ссылки."),
        },
      }),
      note: markdown("Заметка под ссылками."),
    },
    example: {
      type: "aside",
      title: "Связанное",
      items: [
        { label: "Реестр итераций", href: "#i-000", status: "done" },
        { label: "Журнал решений", href: "#decisions" },
        { label: "Роадмап кита", href: "#roadmap", status: "active" },
      ],
      note: "Данные для блока берутся из Markdown, а не пишутся в HTML.",
    },
    emptyExample: { type: "aside" },
    render(block, context) {
      const items = asArray(block.items);
      if (items.length === 0 && blank(block.note)) return emptyPanel("Боковая колонка не задана.");
      const links = items
        .map((item) => {
          const state = STATUS[item.status];
          return `<a class="aside__item" href="${escapeHtml(item.href)}"><span class="aside__mark">${state ? state.mark : "·"}</span><span>${escapeHtml(asText(item.label))}</span></a>`;
        })
        .join("\n");
      return `<aside class="aside"${idAttr(block)} aria-label="${escapeHtml(asText(block.title) || "Дополнительно")}">
  ${blank(block.title) ? "" : `<div class="aside__title">${escapeHtml(block.title)}</div>`}
  ${links}
  ${blank(block.note) ? "" : `<div class="aside__note">${md(context, block.note)}</div>`}
</aside>`;
    },
  },

  graph: {
    type: "graph",
    title: "График",
    description: "Горизонтальные полосы: готовность, распределение, счётчики.",
    status: "stable",
    css: [".graph", ".graph__row"],
    empty: "Данных для графика нет.",
    fields: {
      title: string("Заголовок графика."),
      max: number("Максимум шкалы. По умолчанию — больший столбец."),
      unit: string("Единица после значения, например «%»."),
      bars: array("Столбцы.", {
        required: true,
        item: {
          label: string("Подпись столбца.", { required: true }),
          value: number("Значение.", { required: true }),
          note: string("Пояснение справа."),
        },
      }),
    },
    example: {
      type: "graph",
      title: "Готовность этапов",
      max: 100,
      unit: "%",
      bars: [
        { label: "0. Процесс", value: 100 },
        { label: "1. Кит", value: 100 },
        { label: "2. Второй кейс", value: 100 },
        { label: "3. Конструктор", value: 40, note: "3.1–3.2" },
        { label: "4. yandex-ops", value: 0 },
        { label: "5–7. Типы, защита, вынос", value: 0 },
      ],
    },
    emptyExample: { type: "graph", bars: [] },
    render(block) {
      const bars = asArray(block.bars);
      if (bars.length === 0) return emptyPanel("Данных для графика нет.");
      const values = bars.map((bar) => (Number.isFinite(bar.value) ? bar.value : 0));
      const max =
        Number.isFinite(block.max) && block.max > 0 ? block.max : Math.max(...values, 1);
      const unit = asText(block.unit);
      const rows = bars
        .map((bar) => {
          const value = Number.isFinite(bar.value) ? bar.value : 0;
          const width = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
          return `<div class="graph__row"><span class="graph__label">${escapeHtml(asText(bar.label))}</span><span class="graph__track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${escapeHtml(asText(bar.label))}"><span class="graph__fill" style="width:${width}%"></span></span><b class="graph__value">${escapeHtml(`${value}${unit}`)}${blank(bar.note) ? "" : `<small>${escapeHtml(bar.note)}</small>`}</b></div>`;
        })
        .join("\n");
      return `<figure class="graph"${idAttr(block)}>${blank(block.title) ? "" : `<figcaption class="graph__title">${escapeHtml(block.title)}</figcaption>`}<div class="graph__rows">\n${rows}\n</div></figure>`;
    },
  },

  footer: {
    type: "footer",
    title: "Подвал",
    description: "Строка внизу страницы: источник, ссылки, команда сборки.",
    status: "stable",
    css: [".footer", ".footer__links"],
    empty: "Подвал не задан.",
    fields: {
      note: string("Текст слева."),
      links: array("Ссылки.", {
        item: {
          label: string("Текст ссылки.", { required: true }),
          href: string("Адрес.", { required: true }),
        },
      }),
      command: string("Команда справа, выводится как код."),
    },
    example: {
      type: "footer",
      note: "Сгенерировано из Markdown. Руками не править.",
      links: [{ label: "Реестр блоков", href: "#blocks" }],
      command: "node kit/iteration-board/bin/board.mjs check",
    },
    emptyExample: { type: "footer" },
    render(block) {
      const links = asArray(block.links);
      if (blank(block.note) && links.length === 0 && blank(block.command)) {
        return emptyPanel("Подвал не задан.");
      }
      const linksHtml = links
        .map((item) => `<a class="link" href="${escapeHtml(item.href)}">${escapeHtml(asText(item.label))}</a>`)
        .join("");
      return `<footer class="footer"${idAttr(block)}>${blank(block.note) ? "" : `<span class="footer__note">${escapeHtml(block.note)}</span>`}${linksHtml ? `<nav class="footer__links" aria-label="Ссылки подвала">${linksHtml}</nav>` : ""}${blank(block.command) ? "" : `<span class="footer__command"><code>${escapeHtml(block.command)}</code></span>`}</footer>`;
    },
  },
};

export const BLOCK_TYPES = Object.keys(BLOCKS);

const isMissing = (value) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function validateValue(value, spec, path, errors, block) {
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
    errors.push({
      path,
      message: `${path}: допустимо ${spec.values.join(", ")}, получено «${value}»`,
    });
  }
  if (Array.isArray(value)) {
    if (Number.isInteger(spec.minItems) && value.length < spec.minItems) {
      errors.push({ path, message: `${path}: нужно минимум ${spec.minItems} элемент(а)` });
    }
    if (spec.item) {
      value.forEach((entry, index) => {
        if (spec.item.type) {
          validateValue(entry, spec.item, `${path}[${index}]`, errors, block);
        } else {
          validateObject(entry, spec.item, `${path}[${index}]`, errors);
        }
      });
    }
  }
  if (spec.fields && value && typeof value === "object" && !Array.isArray(value)) {
    validateObject(value, spec.fields, path, errors);
  }
  if (typeof spec.validate === "function") spec.validate(value, path, errors, block);
}

function validateObject(value, fields, path, errors) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    errors.push({ path, message: `${path}: ожидается объект` });
    return;
  }
  for (const [name, spec] of Object.entries(fields)) {
    const entry = value[name];
    if (isMissing(entry)) {
      if (spec.required) {
        errors.push({ path: `${path}.${name}`, message: `${path}.${name}: обязательное поле` });
      }
      continue;
    }
    validateValue(entry, spec, `${path}.${name}`, errors, value);
  }
  for (const key of Object.keys(value)) {
    if (!(key in fields)) {
      errors.push({ path: `${path}.${key}`, message: `${path}.${key}: неизвестное поле` });
    }
  }
}

export function validateBlock(block, index = 0, seenIds = new Set()) {
  const errors = [];
  const path = `blocks[${index}]`;
  if (!block || typeof block !== "object" || Array.isArray(block)) {
    return [{ path, message: `${path}: блок должен быть объектом` }];
  }
  if (typeof block.type !== "string" || block.type.trim() === "") {
    return [{ path, message: `${path}: не задан type блока` }];
  }
  const definition = BLOCKS[block.type];
  if (!definition) {
    return [
      {
        path,
        message: `${path}: неизвестный блок «${block.type}». Доступно: ${BLOCK_TYPES.join(", ")}`,
      },
    ];
  }
  const fields = { ...COMMON_FIELDS, ...definition.fields };
  for (const [name, spec] of Object.entries(fields)) {
    const value = block[name];
    if (isMissing(value)) {
      if (spec.required) {
        errors.push({ path: `${path}.${name}`, message: `${path}.${name}: обязательное поле блока «${block.type}»` });
      }
      continue;
    }
    validateValue(value, spec, `${path}.${name}`, errors, block);
  }
  for (const key of Object.keys(block)) {
    if (key === "type") continue;
    if (!(key in fields)) {
      errors.push({
        path: `${path}.${key}`,
        message: `${path}.${key}: неизвестное поле блока «${block.type}»`,
      });
    }
  }
  if (typeof block.id === "string" && block.id.trim()) {
    if (seenIds.has(block.id)) {
      errors.push({ path: `${path}.id`, message: `${path}.id: повтор id «${block.id}»` });
    }
    seenIds.add(block.id);
  }
  return errors;
}

export function validateBlocks(blocks) {
  if (!Array.isArray(blocks)) {
    return [{ path: "blocks", message: "blocks: ожидается массив блоков" }];
  }
  const seenIds = new Set();
  return blocks.flatMap((block, index) => validateBlock(block, index, seenIds));
}

export function renderBlock(block, context = {}) {
  const definition = BLOCKS[block?.type];
  if (!definition) return emptyPanel(`Неизвестный блок: ${block?.type ?? "без type"}`);
  return definition.render(block, { index: 0, ...context });
}

export function renderBlocks(blocks, context = {}) {
  return asArray(blocks)
    .map((block, index) => {
      const definition = BLOCKS[block?.type];
      if (!definition) return emptyPanel(`Неизвестный блок: ${block?.type ?? "без type"}`);
      return definition.render(block, { ...context, index });
    })
    .join("\n");
}
