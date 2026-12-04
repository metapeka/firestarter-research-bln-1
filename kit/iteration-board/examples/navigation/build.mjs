#!/usr/bin/env node
/**
 * Примеры навигации: index и четыре placement'а шапки/меню.
 *
 *   node kit/iteration-board/examples/navigation/build.mjs
 *   node kit/iteration-board/examples/navigation/build.mjs --check
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BLOCKS, renderBlock, validateBlocks } from "../../src/blocks/registry.mjs";
import { renderLayout } from "../../src/layouts/registry.mjs";
import { renderMarkdown } from "../../src/markdown.mjs";
import {
  NAV_EXAMPLES,
  NAVIGATION,
  PLACEMENTS,
  renderHeader,
  validateNav,
} from "../../src/navigation/registry.mjs";
import { renderShell } from "../../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const check = process.argv.includes("--check");

const block = (data) => renderBlock(data, { markdown: renderMarkdown });

const pageNav = (placement, mode, overrides = {}) => ({
  placement,
  brand: { ...NAV_EXAMPLES.brand },
  menu: { mode, label: NAVIGATION.menuModes[mode].title, items: NAV_EXAMPLES[mode].items },
  actions: NAV_EXAMPLES.actions,
  ...overrides,
});

const header = (title, lead, meta) => ({
  type: "detail-header",
  eyebrow: "навигация",
  title,
  lead,
  badges: [{ label: "stable", status: "done" }],
  meta: [{ label: "Placement", value: meta }],
  links: [
    { label: "Все варианты", href: "index.html" },
    { label: "Каталог блоков", href: "../catalog/index.html" },
    { label: "Лейауты", href: "../layouts/index.html" },
  ],
});

const sample = {
  stats: block(BLOCKS.stats.example),
  cards: block({
    ...BLOCKS.cards.example,
    items: BLOCKS.cards.example.items.slice(0, 2),
  }),
  callout: block(BLOCKS.callout.example),
  table: block(BLOCKS.table.example),
};

const placementCards = {
  type: "cards",
  title: "Четыре варианта шапки",
  items: PLACEMENTS.map((placement, index) => {
    const entry = NAVIGATION.placements[placement];
    return {
      number: String(index + 1).padStart(2, "0"),
      title: placement,
      text: entry.description,
      href: `${placement}.html`,
      status: "done",
      meta: entry.css,
    };
  }),
};

const menuTable = {
  type: "table",
  title: "Меню в трёх режимах",
  columns: [
    { key: "mode", label: "Режим" },
    { key: "title", label: "Название" },
    { key: "description", label: "Описание" },
  ],
  rows: Object.entries(NAVIGATION.menuModes).map(([mode, entry]) => ({
    mode,
    title: entry.title,
    description: entry.description,
  })),
};

const customBlocks = [header("Навигация", "Шапка и меню кита.", "index"), placementCards, menuTable];
const blockErrors = validateBlocks(customBlocks);
if (blockErrors.length > 0) {
  console.error("Проверка блоков примеров навигации не прошла:");
  for (const error of blockErrors) console.error(`- ${error.message}`);
  process.exit(1);
}

const pages = {
  index: {
    title: "Навигация",
    body: renderLayout("document", {
      content: [
        block(header("Навигация", "Шапка, меню и сайдбар кита. Разметка и CSS — в ките, страница задаёт только конфиг.", "index")),
        block({
          type: "callout",
          tone: "info",
          title: "Как смотреть",
          text: "Откройте вариант, чтобы увидеть его в полном размере. Сожмите окно до 390 px: меню сайдбара и плавающей шапки станет drawer.",
        }),
        block(placementCards),
        block(menuTable),
        block({
          type: "timeline",
          title: "Фаза 3.4",
          events: [
            { date: "2026-11-30", title: "Реестр навигации", status: "done" },
            { date: "2026-11-30", title: "CSS и клавиатура", status: "done" },
            { date: "2026-11-30", title: "Примеры и тесты", status: "active" },
          ],
        }),
      ].join("\n"),
    }),
  },

  sidebar: {
    title: "Сайдбар",
    body: renderLayout("board", {
      header: pageNav("sidebar", "tree"),
      content: [
        block(header("Сайдбар", "Вертикальная колонка: бренд, дерево, действия. На 1100 px и уже — drawer.", "sidebar")),
        sample.stats,
        sample.cards,
        sample.table,
        sample.callout,
      ].join("\n"),
    }),
  },

  topbar: {
    title: "Шапка",
    body: renderLayout("document", {
      header: pageNav("topbar", "tabs"),
      content: [
        block(header("Шапка", "Горизонтальная полоса: бренд слева, меню табами и действия справа.", "topbar")),
        sample.stats,
        sample.callout,
        sample.table,
      ].join("\n"),
    }),
  },

  floating: {
    title: "Плавающая",
    body: renderLayout("document", {
      header: pageNav("floating", "pills"),
      content: [
        block(header("Плавающая", "Полоса-панель над контентом: пилюли. На узком экране — drawer.", "floating")),
        sample.stats,
        sample.cards,
        sample.callout,
      ].join("\n"),
    }),
  },

  compact: {
    title: "Компактная",
    body: renderLayout("document", {
      header: pageNav("compact", "pills"),
      content: [
        block(header("Компактная", "Одна строка: бренд и пилюли. Для страниц без сайдбара и длинной шапки.", "compact")),
        sample.stats,
        sample.table,
        sample.callout,
      ].join("\n"),
    }),
  },
};

const pageNavErrors = PLACEMENTS.flatMap((placement) =>
  validateNav(pageNav(placement, placement === "sidebar" ? "tree" : "tabs")),
);
if (pageNavErrors.length > 0) {
  console.error("Проверка навигации примеров не прошла:");
  for (const error of pageNavErrors) console.error(`- ${error.message}`);
  process.exit(1);
}

const outputs = Object.entries(pages).map(([name, page]) => ({
  name,
  path: join(here, `${name}.html`),
  html:
    "<!-- generated by iteration-board-kit; edit examples/navigation/build.mjs, not this file -->\n" +
    renderShell({
      pageTitle: name === "index" ? "Навигация — kit" : `${page.title} — навигация`,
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
      console.error(`Навигация устарела: ${output.name}.html`);
      stale += 1;
    }
  }
  if (stale > 0) {
    console.error("Запусти: node kit/iteration-board/examples/navigation/build.mjs");
    process.exit(1);
  }
  console.log(`Навигация актуальна: ${outputs.length} страниц`);
} else {
  for (const output of outputs) writeFileSync(output.path, output.html);
  console.log(`Навигация собрана: ${outputs.length} страниц → ${here}`);
}