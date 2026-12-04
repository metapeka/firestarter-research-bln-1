#!/usr/bin/env node
/**
 * Каталог блоков: registry -> index.html.
 *
 *   node kit/iteration-board/examples/catalog/build.mjs
 *   node kit/iteration-board/examples/catalog/build.mjs --check
 *
 * Каждый блок — отдельная секция: название, назначение, пример,
 * пустое состояние и варианты. Данные берутся из реестра.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BLOCKS,
  BLOCK_TYPES,
  escapeHtml,
  renderBlock,
  validateBlocks,
} from "../../src/blocks/registry.mjs";
import { renderLayout } from "../../src/layouts/registry.mjs";
import { renderMarkdown } from "../../src/markdown.mjs";
import { renderShell } from "../../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, "index.html");
const check = process.argv.includes("--check");

const cardsExample = {
  ...BLOCKS.cards.example,
  items: BLOCKS.cards.example.items.map(({ href, ...item }) => item),
};

const detailHeaderExample = {
  ...BLOCKS["detail-header"].example,
  links: [
    { label: "К таблице", href: "#block-table" },
    { label: "К карточкам", href: "#block-cards" },
  ],
};

const asideExample = {
  ...BLOCKS.aside.example,
  items: [
    { label: "Таблица", href: "#block-table", status: "done" },
    { label: "Карточки", href: "#block-cards" },
    { label: "График", href: "#block-graph", status: "active" },
  ],
};

const footerExample = {
  ...BLOCKS.footer.example,
  links: [{ label: "К таблице", href: "#block-table" }],
};

const filterExample = {
  type: "filters",
  id: "catalog-filters",
  label: "Фильтры карточек",
  options: [
    { value: "all", label: "Все", count: 3, active: true },
    { value: "done", label: "Готово", count: 2 },
    { value: "active", label: "В работе", count: 1 },
  ],
  search: { label: "Поиск", placeholder: "название карточки" },
  scope: "#catalog-filter-demo",
};

const filterCards = {
  type: "cards",
  title: "Карточки для фильтра",
  items: [
    { number: "01", title: "Таблица", text: "Колонки и строки.", status: "done", meta: ["stable"] },
    { number: "02", title: "Карточки", text: "Сетка карточек.", status: "done", meta: ["stable"] },
    { number: "03", title: "Табы", text: "Панели с переключением.", status: "active", meta: ["3.2"] },
  ],
};

const examples = {
  cards: cardsExample,
  "detail-header": detailHeaderExample,
  aside: asideExample,
  footer: footerExample,
  filters: filterExample,
};

const WIDE = new Set(["stats", "cards", "table", "graph", "tabs", "filters", "detail-header"]);

const VARIANTS = {
  stats: [],
  cards: [
    {
      label: "Одна карточка",
      block: { type: "cards", title: "Одна карточка", items: [cardsExample.items[0]] },
    },
  ],
  table: [
    {
      label: "Две колонки",
      block: {
        type: "table",
        title: "Короткая таблица",
        columns: BLOCKS.table.example.columns.slice(0, 2),
        rows: BLOCKS.table.example.rows.map(({ gate, command }) => ({ gate, command })),
      },
    },
    {
      label: "Числовая колонка",
      block: {
        type: "table",
        title: "Числа",
        columns: [
          { key: "gate", label: "Гейт" },
          { key: "count", label: "Пунктов", numeric: true },
        ],
        rows: [
          { gate: "Сборка", count: 12 },
          { gate: "Тесты", count: 18 },
        ],
      },
    },
  ],
  checklist: [
    {
      label: "Без прогресса",
      block: { ...BLOCKS.checklist.example, showProgress: false },
    },
  ],
  timeline: [
    {
      label: "Одно событие",
      block: { ...BLOCKS.timeline.example, events: [BLOCKS.timeline.example.events[0]] },
    },
  ],
  callout: [
    { label: "info", block: { type: "callout", tone: "info", title: "Справка", text: "Обычная заметка." } },
    { label: "success", block: { type: "callout", tone: "success", title: "Готово", text: "Проверка пройдена." } },
    { label: "danger", block: { type: "callout", tone: "danger", title: "Риск", text: "Так делать нельзя." } },
  ],
  tabs: [
    {
      label: "Две панели",
      block: {
        type: "tabs",
        id: "catalog-tabs-two",
        label: "Две панели",
        items: [
          { label: "Первая", content: "Текст первой панели." },
          { label: "Вторая", content: "Текст второй панели." },
        ],
      },
    },
  ],
  "detail-header": [
    {
      label: "Минимальная шапка",
      block: { type: "detail-header", title: "Только заголовок" },
    },
    {
      label: "С метаданными",
      block: { ...detailHeaderExample, badges: [], links: [] },
    },
  ],
  aside: [
    {
      label: "Только заметка",
      block: { type: "aside", note: "Заметка без ссылок." },
    },
  ],
  graph: [
    {
      label: "Абсолютные значения",
      block: {
        type: "graph",
        title: "Счётчики",
        max: 10,
        bars: [
          { label: "Сборки", value: 8 },
          { label: "Тесты", value: 10 },
        ],
      },
    },
  ],
  footer: [
    {
      label: "Минимальный подвал",
      block: { type: "footer", note: "Только текст." },
    },
  ],
};

const checks = [];
for (const type of BLOCK_TYPES) {
  checks.push([`${type} / пример`, examples[type] ?? BLOCKS[type].example]);
  for (const variant of VARIANTS[type] ?? []) {
    checks.push([`${type} / ${variant.label}`, variant.block]);
  }
}
checks.push(["filters / карточки", filterCards]);

const errors = checks.flatMap(([label, block]) =>
  validateBlocks([block]).map((error) => `${label}: ${error.message}`),
);
if (errors.length > 0) {
  console.error("Проверка каталога не прошла:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const filterDemo = `<div class="catalog-filter">${renderBlock(filterExample, { markdown: renderMarkdown })}<div id="catalog-filter-demo">${renderBlock(filterCards, { markdown: renderMarkdown })}</div></div>`;

const intro = renderBlock(
  {
    type: "callout",
    tone: "info",
    title: "Что уже есть",
    text: "В каталоге — 12 контентных блоков. Хедер, меню, сайдбар и бургер-меню появятся в фазе 3.4: в реестре их пока нет.",
  },
  { markdown: renderMarkdown },
);

const navGroups = [
  {
    title: "Блоки",
    links: BLOCK_TYPES.map((type, index) => ({
      label: `${String(index + 1).padStart(2, "0")} · ${type}`,
      href: `#block-${type}`,
    })),
  },
  {
    title: "Ссылки",
    links: [
      { label: "К итерациям", href: "../../../../docs/iterations/dashboard.html?v=0.9" },
      { label: "Демо-страница", href: "../kitchen-sink/index.html?v=0.9" },
    ],
  },
];

const sections = BLOCK_TYPES.map((type, index) => {
  const definition = BLOCKS[type];
  const example = examples[type] ?? definition.example;
  const exampleHtml = type === "filters" ? filterDemo : renderBlock(example, { markdown: renderMarkdown });
  const emptyHtml = renderBlock(definition.emptyExample, { markdown: renderMarkdown });
  const variants = (VARIANTS[type] ?? [])
    .map(
      (variant) =>
        `<figure class="catalog-variant"><figcaption class="catalog-specimen__title">${escapeHtml(variant.label)}</figcaption><div class="catalog-canvas">${renderBlock(variant.block, { markdown: renderMarkdown })}</div></figure>`,
    )
    .join("\n");
  const emptyNote =
    type === "detail-header"
      ? `<p class="catalog-note">Пустая шапка невалидна по схеме: заголовок обязателен. Показан только рендер.</p>`
      : "";
  const filterNote =
    type === "filters"
      ? `<p class="catalog-note">Живой пример: фильтр действует на карточки внутри блока.</p>`
      : "";
  const wide = WIDE.has(type) ? " catalog-grid--wide" : "";
  const wideVariants = WIDE.has(type) ? " catalog-variants--wide" : "";

  return `<section class="catalog-block" id="block-${type}">
  <header class="catalog-block__head">
    <div>
      <p class="eyebrow">блок ${String(index + 1).padStart(2, "0")} · ${definition.status}</p>
      <h2 class="catalog-block__title">${type}</h2>
      <p class="catalog-block__lead">${definition.description}</p>
    </div>
    <div class="catalog-block__meta">
      <span><b>CSS</b> ${definition.css.map((entry) => `<code>${entry}</code>`).join(" ")}</span>
      <span><b>Поля</b> ${Object.keys(definition.fields).map((field) => `<code>${field}</code>`).join(", ")}</span>
    </div>
  </header>
  <div class="catalog-grid${wide}">
    <figure class="catalog-specimen">
      <figcaption class="catalog-specimen__title">Пример</figcaption>
      <div class="catalog-canvas">${exampleHtml}</div>
      ${filterNote}
    </figure>
    <figure class="catalog-specimen">
      <figcaption class="catalog-specimen__title">Пустое состояние</figcaption>
      <div class="catalog-canvas">${emptyHtml}</div>
      ${emptyNote}
    </figure>
  </div>
  ${variants ? `<div class="catalog-variants${wideVariants}">${variants}</div>` : ""}
</section>`;
}).join("\n");

const hero = `<header class="hero">
  <p class="eyebrow">iteration-board kit · v0.4</p>
  <h1>Каталог блоков</h1>
  <p class="hero__lead">Двенадцать блоков кита: пример, пустое состояние и варианты. Каждый блок показан отдельно, без ручного CSS.</p>
  <div class="hero__meta">
    <span>Источник: <code>src/blocks/registry.mjs</code></span>
    <span>Сборка: <code>node kit/iteration-board/examples/catalog/build.mjs</code></span>
    <span><a class="link" href="../../../../docs/iterations/dashboard.html?v=0.9">К итерациям</a></span>
    <span><a class="link" href="../kitchen-sink/index.html?v=0.9">Демо-страница</a></span>
  </div>
</header>`;

const mainContent = `${intro}
${sections}
<footer class="footer">
  <span>Сгенерировано из реестра блоков. Руками не править.</span>
  <span><code>node kit/iteration-board/examples/catalog/build.mjs --check</code></span>
</footer>`;

const body = `${hero}
${renderLayout("board", {
  nav: { label: "Блоки каталога", groups: navGroups },
  content: mainContent,
})}`;

const next =
  "<!-- generated by iteration-board-kit; edit registry, not this file -->\n" +
  renderShell({ pageTitle: "Каталог блоков — iteration-board kit", body });

if (check) {
  let previous = "";
  try {
    previous = readFileSync(outPath, "utf8");
  } catch {
    previous = "";
  }
  if (previous !== next) {
    console.error("Каталог устарел. Запусти: node kit/iteration-board/examples/catalog/build.mjs");
    process.exit(1);
  }
  console.log("Каталог актуален");
} else {
  writeFileSync(outPath, next);
  console.log(`Каталог собран: ${BLOCK_TYPES.length} блоков → ${outPath}`);
}
