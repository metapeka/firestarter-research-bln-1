#!/usr/bin/env node
/**
 * Примеры лейаутов: index, board, document, dashboard, detail.
 *
 *   node kit/iteration-board/examples/layouts/build.mjs
 *   node kit/iteration-board/examples/layouts/build.mjs --check
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BLOCKS,
  renderBlock,
  validateBlocks,
} from "../../src/blocks/registry.mjs";
import { LAYOUTS, LAYOUT_TYPES, renderLayout } from "../../src/layouts/registry.mjs";
import { renderMarkdown } from "../../src/markdown.mjs";
import { renderShell } from "../../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const check = process.argv.includes("--check");

const block = (data) => renderBlock(data, { markdown: renderMarkdown });

const cards = {
  ...BLOCKS.cards.example,
  items: BLOCKS.cards.example.items.map(({ href, ...item }) => item),
};

const dashboardCards = {
  ...cards,
  title: "Панели",
  items: cards.items.slice(0, 2),
};

const aside = {
  type: "aside",
  title: "Контекст",
  items: [
    { label: "К лейаутам", href: "index.html", status: "done" },
    { label: "Каталог блоков", href: "../catalog/index.html" },
    { label: "Демо-страница", href: "../kitchen-sink/index.html", status: "active" },
  ],
  note: "Правая колонка: ссылки и короткая заметка.",
};

const header = (title, lead, slot) => ({
  type: "detail-header",
  eyebrow: `лейаут · ${slot}`,
  title,
  lead,
  badges: [{ label: "stable", status: "done" }],
  meta: [{ label: "Каркас", value: slot }],
  links: [
    { label: "Все лейауты", href: "index.html" },
    { label: "Каталог блоков", href: "../catalog/index.html" },
    { label: "К итерациям", href: "../../../../docs/iterations/dashboard.html?v=0.9" },
  ],
});

const indexCards = {
  type: "cards",
  title: "Четыре каркаса",
  items: [
    {
      number: "01",
      title: "board",
      text: "Сайдбар и контент.",
      href: "board.html",
      status: "done",
      meta: [".layout--board"],
    },
    {
      number: "02",
      title: "document",
      text: "Одна колонка.",
      href: "document.html",
      status: "done",
      meta: [".layout--document"],
    },
    {
      number: "03",
      title: "dashboard",
      text: "Верхнее меню и сетка.",
      href: "dashboard.html",
      status: "done",
      meta: [".layout--dashboard"],
    },
    {
      number: "04",
      title: "detail",
      text: "Контент и правая колонка.",
      href: "detail.html",
      status: "done",
      meta: [".layout--detail"],
    },
  ],
};

const layoutTable = {
  type: "table",
  title: "Слоты",
  columns: [
    { key: "layout", label: "Лейаут" },
    { key: "slots", label: "Слоты" },
    { key: "css", label: "CSS" },
  ],
  rows: LAYOUT_TYPES.map((type) => ({
    layout: type,
    slots: LAYOUTS[type].slots.join(", "),
    css: LAYOUTS[type].css.join(" "),
  })),
};

const customBlocks = [
  cards,
  dashboardCards,
  aside,
  indexCards,
  layoutTable,
  header("Лейауты", "Четыре каркаса страниц.", "index"),
];
const errors = validateBlocks(customBlocks);
if (errors.length > 0) {
  console.error("Проверка примеров лейаутов не прошла:");
  for (const error of errors) console.error(`- ${error.message}`);
  process.exit(1);
}

const sample = {
  stats: block(BLOCKS.stats.example),
  cards: block(cards),
  table: block(BLOCKS.table.example),
  callout: block(BLOCKS.callout.example),
  checklist: block({ ...BLOCKS.checklist.example, showProgress: false }),
  graph: block(BLOCKS.graph.example),
  aside: block(aside),
};

const pageHeader = (title, lead, slot) => block(header(title, lead, slot));

const pages = {
  index: {
    title: "Лейауты",
    body: renderLayout("document", {
      content: [
        pageHeader(
          "Лейауты",
          "Четыре каркаса страниц: board, document, dashboard, detail. Содержимое — те же блоки.",
          "index",
        ),
        block({
          type: "callout",
          tone: "info",
          title: "Как смотреть",
          text: "Откройте каркас, чтобы увидеть его в полном размере. Каждый пример собран из блоков кита.",
        }),
        block(indexCards),
        block(layoutTable),
      ].join("\n"),
    }),
  },

  board: {
    title: "Борд",
    body: renderLayout("board", {
      nav: {
        label: "Лейауты",
        groups: [
          {
            title: "Лейауты",
            links: [
              { label: "board", href: "board.html", active: true },
              { label: "document", href: "document.html" },
              { label: "dashboard", href: "dashboard.html" },
              { label: "detail", href: "detail.html" },
            ],
          },
          {
            title: "Ссылки",
            links: [
              { label: "Индекс", href: "index.html" },
              { label: "Каталог блоков", href: "../catalog/index.html" },
            ],
          },
        ],
      },
      content: [
        pageHeader("Борд", "Сайдбар с навигацией и основная колонка.", "board"),
        sample.stats,
        sample.cards,
        sample.table,
        sample.callout,
      ].join("\n"),
    }),
  },

  document: {
    title: "Документ",
    body: renderLayout("document", {
      content: [
        pageHeader("Документ", "Одна колонка без сайдбара.", "document"),
        sample.stats,
        sample.callout,
        sample.table,
      ].join("\n"),
    }),
  },

  dashboard: {
    title: "Дашборд",
    body: renderLayout("dashboard", {
      topbar: {
        title: "Дашборд",
        label: "Меню дашборда",
        links: [
          { label: "board", href: "board.html" },
          { label: "document", href: "document.html" },
          { label: "dashboard", href: "dashboard.html" },
          { label: "detail", href: "detail.html" },
          { label: "Индекс", href: "index.html" },
          { label: "К итерациям", href: "../../../../docs/iterations/dashboard.html?v=0.9" },
        ],
      },
      content: [
        block(dashboardCards),
        sample.callout,
        sample.checklist,
        sample.graph,
      ].join("\n"),
    }),
  },

  detail: {
    title: "Деталь",
    body: renderLayout("detail", {
      content: [
        pageHeader("Деталь", "Контент и правая колонка.", "detail"),
        sample.table,
        sample.callout,
      ].join("\n"),
      aside: sample.aside,
      asideLabel: "Связанное",
    }),
  },
};

const outputs = Object.entries(pages).map(([name, page]) => ({
  name,
  path: join(here, `${name}.html`),
  html:
    "<!-- generated by iteration-board-kit; edit examples/layouts/build.mjs, not this file -->\n" +
    renderShell({
      pageTitle: name === "index" ? "Лейауты — kit" : `${page.title} — лейауты`,
      body: page.body,
    }),
}));

if (check) {
  let stale = 0;
  for (const output of outputs) {
    let previous = "";
    try {
      previous = readFileSync(output.path, "utf8");
    } catch {
      previous = "";
    }
    if (previous !== output.html) {
      console.error(`Лейаут устарел: ${output.name}.html`);
      stale += 1;
    }
  }
  if (stale > 0) {
    console.error("Запусти: node kit/iteration-board/examples/layouts/build.mjs");
    process.exit(1);
  }
  console.log(`Лейауты актуальны: ${outputs.length} страниц`);
} else {
  for (const output of outputs) writeFileSync(output.path, output.html);
  console.log(`Лейауты собраны: ${outputs.length} страниц → ${here}`);
}
