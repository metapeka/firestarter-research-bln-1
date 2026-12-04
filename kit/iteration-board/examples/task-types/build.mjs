#!/usr/bin/env node
/**
 * Фаза 5. Типы задач: feature и research собираются одним шаблоном `detail`.
 *
 *   node kit/iteration-board/examples/task-types/build.mjs
 *   node kit/iteration-board/examples/task-types/build.mjs --check
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { TEMPLATES, renderTemplate } from "../../src/templates/registry.mjs";
import { renderBlocks } from "../../src/blocks/registry.mjs";
import { renderLayout } from "../../src/layouts/registry.mjs";
import { renderMarkdown } from "../../src/markdown.mjs";
import { renderShell } from "../../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const check = process.argv.includes("--check");

const header = {
  placement: "topbar",
  brand: { label: "Кит", href: "index.html", badge: "v0.4" },
  menu: {
    mode: "tabs",
    label: "Типы задач",
    items: [
      { label: "Типы задач", href: "index.html", active: true },
      { label: "Фича", href: "feature.html" },
      { label: "Исследование", href: "research.html" },
    ],
  },
  actions: [{ label: "Шаблоны", href: "../templates/index.html" }],
};

const feature = {
  title: "Фича: фильтр по типу в реестре итераций",
  eyebrow: "задача · feature",
  lead: "Задача разработки фичи собирается шаблоном `detail` так же, как исследование: тип — это данные, разметку даёт кит.",
  badges: ["active"],
  meta: [
    ["Тип", "feature"],
    ["Фаза", "5"],
  ],
  type: "feature",
  items: [
    { text: "Спроектировать `type` в схеме шаблона `detail`", status: "done" },
    { text: "Собрать пример feature-итерации", status: "active" },
    { text: "Прогнать тесты и гейты", status: "planned" },
  ],
  sections: [
    {
      title: "Гипотеза",
      body: "Тип задачи — свойство итерации, а не каркас страницы: два разных типа собираются одним шаблоном без правок ядра.",
    },
    {
      title: "Scope",
      body: "Входит: поле `type`, секции типов, два примера. Не входит: новые блоки, CSS, отдельные шаблоны под каждый тип.",
    },
    {
      title: "Доказательства",
      body: "Feature (эта страница) и research (`research.html`) собраны шаблоном `detail`: одинаковый каркас, разные данные.",
    },
    {
      title: "Решение",
      body: "Cекции рендерятся блоком `tabs`, чек-лист — блоком `checklist`. Движок блоков и лейаутов не менялся.",
    },
  ],
  aside: [
    { label: "Исследование", href: "research.html" },
    { label: "Шаблон detail", href: "../templates/detail.html" },
  ],
  asideNote: "Откройте research.html: тот же шаблон, другой тип задачи.",
};

const research = {
  title: "Исследование: как считают готовность этапа",
  eyebrow: "задача · research",
  lead: "Исследовательская итерация собирается тем же шаблоном `detail`, что и разработка фичи: разница только в данных.",
  badges: ["done"],
  meta: [
    ["Тип", "research"],
    ["Фаза", "5"],
  ],
  type: "research",
  items: [
    { text: "Собрать связку «чек-лист → статус → готовность»", status: "done" },
    { text: "Зафиксировать: `[—]` не ломает `done`", status: "done" },
    { text: "Записать в ROUNDS и ROADMAP", status: "active" },
  ],
  sections: [
    {
      title: "Гипотеза",
      body: "Готовность этапа считается по закрытым пунктам чек-листа; снятый пункт не мешает `done`.",
    },
    {
      title: "Scope",
      body: "Входит: поведение статусов, `.table-scroll` для таблиц, контракт `board roadmap`. Не входит: правки движка.",
    },
    {
      title: "Доказательства",
      body: "Оба типа — фича и исследование — рендерятся шаблоном `detail` без изменений в блоках и лейаутах.",
    },
    {
      title: "Решение",
      body: "Контракт остаётся один: `board roadmap`. Markdown-рендер и сборка — сторона потребителя, кит отдаёт тему и схему.",
    },
  ],
  aside: [
    { label: "Фича", href: "feature.html" },
    { label: "Обзор", href: "index.html" },
  ],
  asideNote: "Тип задачи выводится в шапке как значок.",
};

const indexBlocks = [
  {
    type: "detail-header",
    eyebrow: "фаза 5",
    title: "Типы задач",
    lead: "`type: design | feature | research | ops` в схеме. Один шаблон `detail` собирает два типа — `feature.html` и `research.html` — без правок движка.",
    badges: [{ label: "done", status: "done" }],
    meta: [{ label: "Шаблон", value: "detail" }],
    links: [
      { label: "Фича", href: "feature.html" },
      { label: "Исследование", href: "research.html" },
    ],
  },
  {
    type: "cards",
    title: "Гейт фазы 5",
    items: [
      {
        number: "f",
        title: "Feature",
        text: "Итерация разработки фичи, тип `feature`.",
        href: "feature.html",
        status: "active",
        meta: ["detail"],
      },
      {
        number: "r",
        title: "Research",
        text: "Исследовательская итерация, тип `research`.",
        href: "research.html",
        status: "done",
        meta: ["detail"],
      },
      {
        number: "0",
        title: "Один шаблон",
        text: "Оба собраны `detail` без правок блоков и лейаутов.",
        status: "done",
        meta: ["гейт"],
      },
    ],
  },
  {
    type: "footer",
    note: "Собрано шаблоном кита. Руками не править.",
    links: [{ label: "Обзор", href: "index.html" }],
    command: "node kit/iteration-board/examples/task-types/build.mjs",
  },
];

const pages = {
  index: {
    title: "Типы задач",
    body: renderLayout("document", {
      header,
      content: renderBlocks(indexBlocks, { markdown: renderMarkdown }),
    }),
  },
  feature: { title: "Фича", body: renderTemplate("detail", feature, { markdown: renderMarkdown }) },
  research: { title: "Исследование", body: renderTemplate("detail", research, { markdown: renderMarkdown }) },
};

const outputs = Object.entries(pages).map(([name, page]) => ({
  name,
  path: join(here, `${name}.html`),
  html:
    "<!-- generated by iteration-board-kit; edit examples/task-types/build.mjs, not this file -->\n" +
    renderShell({
      pageTitle: name === "index" ? "Типы задач — kit" : `${page.title} — тип задачи`,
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
      console.error(`Устарело: ${output.name}.html`);
      stale += 1;
    }
  }
  if (stale > 0) {
    console.error("Запусти: node kit/iteration-board/examples/task-types/build.mjs");
    process.exit(1);
  }
  console.log(`Типы задач актуальны: ${outputs.length} страниц`);
} else {
  for (const output of outputs) writeFileSync(output.path, output.html);
  console.log(`Типы задач собраны: ${outputs.length} страниц → ${here}`);
}