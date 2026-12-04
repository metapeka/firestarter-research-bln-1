#!/usr/bin/env node
/**
 * Вики интеграций: registry -> index.html.
 *
 *   node kit/iteration-board/examples/integrations/build.mjs
 *   node kit/iteration-board/examples/integrations/build.mjs --check
 *
 * data.json — единственный источник реестра. Страница только раскладывает
 * записи по блокам; CSS и разметку даёт кит.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderBlocks, validateBlocks } from "../../src/blocks/registry.mjs";
import { renderLayout } from "../../src/layouts/registry.mjs";
import { renderMarkdown } from "../../src/markdown.mjs";
import { renderShell } from "../../src/shell.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = join(here, "data.json");
const outPath = join(here, "index.html");
const check = process.argv.includes("--check");

const data = JSON.parse(readFileSync(dataPath, "utf8"));
const entries = Array.isArray(data.entries) ? data.entries : [];

const REQUIRED = [
  "id",
  "title",
  "source",
  "sourceUrl",
  "license",
  "layer",
  "status",
  "date",
  "what",
  "before",
  "after",
  "files",
  "disable",
  "remove",
  "risk",
];
const STATUS = new Set(["active", "planned", "disabled", "rejected"]);
const LAYERS = new Set(["tokens", "checks", "docs", "behavior"]);
const LAYER_LABEL = {
  tokens: "токены",
  checks: "проверки",
  docs: "документы",
  behavior: "поведение",
};
const STATUS_LABEL = {
  active: "в ките",
  planned: "план",
  disabled: "выключено",
  rejected: "снято",
};

const errors = [];
const ids = new Set();

entries.forEach((entry, index) => {
  for (const key of REQUIRED) {
    const value = entry?.[key];
    const empty =
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "") ||
      (Array.isArray(value) && value.length === 0);
    if (empty) errors.push(`entries[${index}].${key}: обязательное поле пустое`);
  }
  if (entry?.id) {
    if (ids.has(entry.id)) errors.push(`entries[${index}].id: повтор ${entry.id}`);
    ids.add(entry.id);
  }
  if (entry?.status && !STATUS.has(entry.status)) {
    errors.push(`entries[${index}].status: неизвестный статус ${entry.status}`);
  }
  if (entry?.layer && !LAYERS.has(entry.layer)) {
    errors.push(`entries[${index}].layer: неизвестный слой ${entry.layer}`);
  }
  if (entry?.sourceUrl && !/^https:\/\/github\.com\//.test(entry.sourceUrl)) {
    errors.push(`entries[${index}].sourceUrl: ожидается ссылка на GitHub`);
  }
  if (entry?.date && !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
    errors.push(`entries[${index}].date: ожидается YYYY-MM-DD`);
  }
});

if (entries.length === 0) errors.push("entries: реестр пуст");
if (errors.length > 0) {
  console.error("Реестр интеграций не прошёл проверку:");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const active = entries.filter((entry) => entry.status === "active").length;
const planned = entries.filter((entry) => entry.status === "planned").length;
const disabled = entries.filter((entry) => entry.status === "disabled").length;
const layers = new Set(entries.map((entry) => entry.layer)).size;
const plain = (value) => String(value).replaceAll("`", "");
const cardStatus = (status) =>
  status === "active" ? "done" : status === "planned" ? "planned" : "rejected";

const cards = entries.map((entry) => ({
  number: entry.id,
  title: entry.title,
  text: `${entry.what}\n\n**Стало:** ${entry.after}\n\n**Файлы:** ${entry.files.join(", ")}`,
  status: cardStatus(entry.status),
  meta: [entry.source, LAYER_LABEL[entry.layer], entry.license, entry.date],
}));

const stats = [
  { value: entries.length, label: "записей" },
  { value: active, label: "в ките" },
  { value: planned, label: "в плане" },
  { value: layers, label: "слоя" },
  { value: "0", label: "новых зависимостей" },
];
if (disabled > 0) stats.splice(3, 0, { value: disabled, label: "выключено" });

const blocks = [
  {
    type: "detail-header",
    eyebrow: "состав кита · реестр",
    title: data.title,
    lead: "Кит собран из частей. Здесь видно, что взято, откуда, когда, что было до и что стало после. У каждой записи есть путь отключения и удаления.",
    badges: [
      { label: "реестр" },
      { label: `${entries.length} записей` },
    ],
    meta: [
      { label: "Обновлено", value: data.updated },
      { label: "В ките", value: String(active) },
      { label: "В плане", value: String(planned) },
      { label: "Слоёв", value: String(layers) },
    ],
    links: [
      { label: "Реестр JSON", href: "data.json" },
      { label: "Процесс", href: "../../../../docs/iteration-system/INTEGRATIONS.md" },
      { label: "Roadmap", href: "../../../../docs/iteration-system/ROADMAP.md" },
      { label: "Исследование", href: "../../../../docs/research/uichemy-design-skills/README.md" },
    ],
  },
  {
    type: "stats",
    label: "Сводка интеграций",
    items: stats,
  },
  {
    type: "callout",
    tone: "warn",
    title: "Правило реестра",
    text: data.rule,
  },
  {
    type: "table",
    title: "Реестр",
    columns: [
      { key: "id", label: "ID" },
      { key: "title", label: "Интеграция" },
      { key: "source", label: "Источник" },
      { key: "layer", label: "Слой" },
      { key: "status", label: "Статус" },
      { key: "date", label: "Дата" },
    ],
    rows: entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      source: entry.source,
      layer: LAYER_LABEL[entry.layer],
      status: STATUS_LABEL[entry.status] ?? entry.status,
      date: entry.date,
    })),
  },
  {
    type: "cards",
    title: planned > 0 ? "Что взято и что в плане" : "Что взято",
    items: cards,
  },
  {
    type: "table",
    title: "Было → стало",
    columns: [
      { key: "id", label: "ID" },
      { key: "before", label: "Было" },
      { key: "after", label: "Стало" },
    ],
    rows: entries.map((entry) => ({
      id: entry.id,
      before: plain(entry.before),
      after: plain(entry.after),
    })),
  },
  {
    type: "table",
    title: "Отключить и выпилить",
    columns: [
      { key: "id", label: "ID" },
      { key: "disable", label: "Отключить" },
      { key: "remove", label: "Выпилить" },
    ],
    rows: entries.map((entry) => ({
      id: entry.id,
      disable: plain(entry.disable),
      remove: plain(entry.remove),
    })),
  },
  {
    type: "checklist",
    title: "Как укладываем новую интеграцию",
    showProgress: true,
    items: [
      { text: "Источник проверен: репозиторий, лицензия, звёзды, дата", status: "done", note: "1" },
      { text: "Артефакт выбран: файл, скрипт или правило, не весь репозиторий", status: "done", note: "2" },
      { text: "Решение D-xxx: что берём, что нет, почему", status: "planned", note: "3" },
      { text: "Изоляция: своя папка или файл, без правок ядра", status: "planned", note: "4" },
      { text: "Минимальная реализация: без новых runtime-зависимостей", status: "planned", note: "5" },
      { text: "Проверка: --check, тест, 1440/390, a11y", status: "planned", note: "6" },
      { text: "Запись: реестр, ROUNDS, документация", status: "planned", note: "7" },
      { text: "Приёмка владельцем: статус active", status: "planned", note: "8" },
    ],
  },
  {
    type: "checklist",
    title: "Как выпиливаем",
    items: [
      { text: "Убрать импорт или подключение интеграции", status: "planned" },
      { text: "Удалить файлы интеграции", status: "planned" },
      { text: "Удалить строку из data.json", status: "planned" },
      { text: "Удалить или обновить тест", status: "planned" },
      { text: "Прогнать bash tools/ci.sh", status: "planned" },
      { text: "Записать в ROUNDS: дата, причина, что осталось", status: "planned" },
      { text: "Историю не стирать: решение остаётся в decisions.md", status: "planned" },
    ],
  },
  {
    type: "callout",
    tone: "info",
    title: "Что не берём",
    text: [
      "- React-библиотеки как зависимость: shadcn, Chakra, Ant Design, MUI Base.",
      "- Flutter и WordPress: другой стек, переносятся только идеи.",
      "- Сетевые API и MCP: Tinte, daemon open-design, respira.",
      "- 87 наборов `ihlamury`: нет файла LICENSE.",
      "- Текст `han`: FSL-1.1-ALv2, копировать нельзя.",
    ].join("\n"),
  },
  {
    type: "footer",
    note: "Реестр — `data.json`. Страница собрана из него, руками не править.",
    links: [
      { label: "Каталог блоков", href: "../catalog/index.html" },
      { label: "Типы задач", href: "../task-types/index.html" },
      { label: "Roadmap", href: "../../../../docs/iteration-system/ROADMAP.md" },
    ],
    command: "node kit/iteration-board/examples/integrations/build.mjs",
  },
];

const blockErrors = validateBlocks(blocks);
if (blockErrors.length > 0) {
  console.error("Блоки вики не прошли схему:");
  for (const error of blockErrors) console.error(`- ${error.message}`);
  process.exit(1);
}

const header = {
  placement: "topbar",
  brand: { label: "Кит", href: "index.html", badge: "v0.4" },
  menu: {
    mode: "tabs",
    label: "Кит",
    items: [
      { label: "Вики интеграций", href: "index.html", active: true },
      { label: "Каталог блоков", href: "../catalog/index.html" },
      { label: "Типы задач", href: "../task-types/index.html" },
    ],
  },
  actions: [
    { label: "Roadmap", href: "../../../../docs/iteration-system/ROADMAP.md" },
  ],
};

const content = renderBlocks(blocks, { markdown: renderMarkdown });
const body = renderLayout("document", { header, content });
const next =
  "<!-- generated by iteration-board-kit; edit examples/integrations/data.json, not this file -->\n" +
  renderShell({ pageTitle: "Вики интеграций — iteration-board kit", body });

if (check) {
  let previous = "";
  try {
    previous = readFileSync(outPath, "utf8");
  } catch {
    previous = "";
  }
  if (previous !== next) {
    console.error("Вики интеграций устарела. Запусти: node kit/iteration-board/examples/integrations/build.mjs");
    process.exit(1);
  }
  console.log(`Вики интеграций актуальна: ${entries.length} записей`);
} else {
  writeFileSync(outPath, next);
  console.log(`Вики интеграций собрана: ${entries.length} записей → ${outPath}`);
}
