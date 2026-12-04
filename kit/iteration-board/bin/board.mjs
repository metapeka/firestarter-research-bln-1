#!/usr/bin/env node
/**
 * Iteration Board Kit — сборка дашборда итераций.
 *
 * Источник правды — Markdown в <root>/docs/iterations/ и <root>/docs/decisions.md.
 * dashboard.html — производная: руками не правится.
 *
 *   node kit/iteration-board/bin/board.mjs build
 *   node kit/iteration-board/bin/board.mjs check
 *   node kit/iteration-board/bin/board.mjs build --root /path/to/project
 *
 * Рендер Markdown — pandoc (gfm). Без сети, без CDN, без npm-зависимостей.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateBlocks } from "../src/blocks/registry.mjs";
import { renderFlow } from "../src/components.mjs";
import { readTheme, renderShell } from "../src/shell.mjs";
import { loadConfig, renderConfigBuild, validateConfig } from "../src/config.mjs";
import { checkLinks } from "../src/links.mjs";
import { checkA11y } from "../src/a11y.mjs";

const kitRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);

let rootArg = process.cwd();
const rootIndex = args.indexOf("--root");
if (rootIndex !== -1) {
  const value = args[rootIndex + 1];
  if (!value) {
    console.error("--root требует путь");
    process.exit(2);
  }
  rootArg = value;
  args.splice(rootIndex, 2);
}

const root = resolve(rootArg);
const command = args.find((arg) => !arg.startsWith("-"));
const check = command === "check" || args.includes("--check");

if (args.includes("--help") || args.includes("-h")) {
  console.log(`Iteration Board Kit

  build   [--root path]                 собрать дашборд итераций
  check   [--root path] [--blocks path] [--config path] [--links] [--a11y] [--out dir]
                                         проверить HTML, блоки, конфиг, ссылки или доступность
  theme   --out path [--check]          синхронизировать theme.css
  roadmap --source path [--out path] [--check]
                                         собрать роадмап-борд
  config  --config path [--out dir] [--check]
                                         собрать страницы из board.config.json
  new     <name> --config path          добавить страницу-шаблон в конфиг
  add     <block> --config path <page>  добавить блок в страницу конфига

  board check --blocks examples/page.json
      проверяет блоки по реестру: неизвестный тип и пропущенное поле — ошибка.

  board check --links --config board.config.json --out board
      проверяет локальные href: файл рядом со страницей должен существовать.

  board check --a11y --config board.config.json
      проверяет aria-связи, alt, имена, landmark и таблицы.
`);
  process.exit(0);
}

if (command && !["build", "check", "theme", "roadmap", "config", "new", "add"].includes(command)) {
  console.error(`Неизвестная команда: ${command}. Доступно: build, check, theme, roadmap, config, new, add.`);
  process.exit(2);
}

if (command === "roadmap") {
  const rest = args.filter((arg) => arg !== "roadmap");
  const result = spawnSync(process.execPath, [join(kitRoot, "bin/roadmap.mjs"), ...rest, "--root", root], {
    stdio: "inherit",
  });
  process.exit(result.status ?? 1);
}

if (command === "theme") {
  const outIndex = args.indexOf("--out");
  const outArg = outIndex !== -1 ? args[outIndex + 1] : "";
  if (!outArg) {
    console.error("theme требует --out <path>");
    process.exit(2);
  }
  const theme = readTheme();
  const hash = createHash("sha256").update(theme).digest("hex").slice(0, 16);
  const content = `/* iteration-board-kit theme v0.4 · sha256:${hash} */\n${theme}`;
  const target = resolve(root, outArg);
  if (check) {
    const previous = existsSync(target) ? readFileSync(target, "utf8") : "";
    if (previous !== content) {
      console.error(`theme устарел: ${target}. Запусти: node kit/iteration-board/bin/board.mjs theme --out ${outArg}`);
      process.exit(1);
    }
    console.log(`theme актуален: ${target}`);
  } else {
    writeFileSync(target, content);
    console.log(`theme записан: ${target}`);
  }
  process.exit(0);
}

const configIndex = args.indexOf("--config");
if (command === "config") {
  const configArg = args[configIndex + 1];
  if (!configArg) {
    console.error("--config требует путь к board.config.json");
    process.exit(2);
  }
  const configPath = resolve(root, configArg);
  let config;
  try {
    config = loadConfig(configPath);
  } catch (error) {
    console.error(`- ${error.message}`);
    process.exit(1);
  }
  const outIndex = args.indexOf("--out");
  const outDirArg = outIndex !== -1 ? args[outIndex + 1] : "";
  const outDir = outDirArg ? resolve(root, outDirArg) : dirname(configPath);
  if (!existsSync(outDir)) {
    console.error(`Нет каталога вывода: ${outDir}`);
    process.exit(2);
  }
  const outputs = (() => {
    try {
      return renderConfigBuild(config, { markdown }).map(({ name, body }) => ({
        name,
        path: join(outDir, `${name}.html`),
        html:
          "<!-- generated by iteration-board-kit; edit board.config.json, not this file -->\n" +
          renderShell({ pageTitle: `${config.title ?? "Проект"} — ${name}`, body }),
      }));
    } catch (error) {
      console.error(`Сборка конфига не удалась: ${error.message}`);
      process.exit(1);
    }
  })();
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
        console.error(`Страница устарела: ${output.name}.html`);
        stale += 1;
      }
    }
    if (stale > 0) {
      console.error("Запусти: node kit/iteration-board/bin/board.mjs config --config <path>");
      process.exit(1);
    }
    console.log(`Конфиг актуален: ${outputs.length} страниц`);
  } else {
    for (const output of outputs) writeFileSync(output.path, output.html);
    console.log(`Конфиг собран: ${outputs.length} страниц → ${outDir}`);
  }
  process.exit(0);
}

if (command === "new" || command === "add") {
  const configIndex = args.indexOf("--config");
  const configArg = configIndex !== -1 ? args[configIndex + 1] : "";
  if (!configArg) {
    console.error(`${command} требует --config <path>`);
    process.exit(2);
  }
  const configPath = resolve(root, configArg);
  let config;
  try {
    config = loadConfig(configPath);
  } catch (error) {
    console.error(`- ${error.message}`);
    process.exit(1);
  }

  if (command === "new") {
    const name = args.find((arg) => arg !== "new" && !arg.startsWith("-"));
    if (!name) {
      console.error("new требует имя страницы: board new <name> --config path");
      process.exit(2);
    }
    const templateIndex = args.indexOf("--template");
    const template = templateIndex !== -1 ? args[templateIndex + 1] : "overview";
    const { TEMPLATES: TEMPLATES_, TEMPLATE_TYPES: TEMPLATE_TYPES_ } = await import("../src/templates/registry.mjs");
    if (!TEMPLATE_TYPES_.includes(template)) {
      console.error(`Неизвестный шаблон: ${template}. Доступно: ${TEMPLATE_TYPES_.join(", ")}`);
      process.exit(2);
    }
    config.pages = config.pages || {};
    if (config.pages[name]) {
      console.error(`Страница уже есть: ${name}`);
      process.exit(1);
    }
    const example = TEMPLATES_[template]?.example;
    const data = example
      ? { ...JSON.parse(JSON.stringify(example)), title: name }
      : { title: name, eyebrow: template };
    config.pages[name] = { template, data };
    const pageTitles = Object.keys(config.pages);
    writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
    console.log(`Страница добавлена: ${name} (шаблон ${template}) → ${configPath}`);
    console.log(`Страницы в конфиге: ${pageTitles.join(", ")}`);
    process.exit(0);
  }

  const positional = args.filter((arg) => arg !== "add" && !arg.startsWith("-"));
  const block = positional[0];
  const pageName = positional[1];
  if (!block || !pageName) {
    console.error("add требует блок и страницу: board add <block> <page> --config path");
    process.exit(2);
  }
  const { BLOCKS } = await import("../src/blocks/registry.mjs");
  if (!BLOCKS[block]) {
    console.error(`Неизвестный блок: ${block}. Доступно: ${Object.keys(BLOCKS).join(", ")}`);
    process.exit(2);
  }
  config.pages = config.pages || {};
  const page = config.pages[pageName];
  if (!page) {
    console.error(`Нет страницы: ${pageName}`);
    process.exit(1);
  }
  if (page.template) {
    console.error(`Страница «${pageName}» собрана шаблоном; блоки добавляются только в страницы с blocks.`);
    process.exit(1);
  }
  page.blocks = page.blocks || [];
  page.blocks.push({ type: block });
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`Блок ${block} добавлен в ${pageName} → ${configPath}`);
  process.exit(0);
}

const blocksIndex = args.indexOf("--blocks");
const linksFlag = args.includes("--links");
const a11yFlag = args.includes("--a11y");
if ((linksFlag || a11yFlag) && command !== "check") {
  console.error("--links и --a11y работают только с командой check");
  process.exit(2);
}
if ((linksFlag || a11yFlag) && command === "check" && configIndex === -1) {
  console.error("--links и --a11y требуют --config <path>");
  process.exit(2);
}
if (command === "check" && configIndex !== -1) {
  if (blocksIndex !== -1) {
    console.error("Выберите одно: --config или --blocks");
    process.exit(2);
  }
  const configArg = args[configIndex + 1];
  if (!configArg) {
    console.error("--config требует путь к board.config.json");
    process.exit(2);
  }
  const configPath = resolve(root, configArg);
  let config;
  try {
    config = loadConfig(configPath);
  } catch (error) {
    console.error(`- ${error.message}`);
    process.exit(1);
  }
  const pageCount = Object.keys(config.pages ?? {}).length;
  console.log(`Конфиг валиден: схема, блоки и данные шаблонов — ${pageCount} страниц`);
  if (!linksFlag && !a11yFlag) process.exit(0);
  const outIndex = args.indexOf("--out");
  const outDirArg = outIndex !== -1 ? args[outIndex + 1] : "";
  const outDir = outDirArg ? resolve(root, outDirArg) : dirname(configPath);
  let pages;
  try {
    pages = renderConfigBuild(config, { markdown });
  } catch (error) {
    console.error(`Проверка не удалась: ${error.message}`);
    process.exit(1);
  }
  let failed = false;
  if (linksFlag) {
    const linkErrors = checkLinks(pages, { outDir });
    if (linkErrors.length > 0) {
      console.error(`Битые ссылки: ${linkErrors.length}`);
      for (const error of linkErrors) console.error(`- ${error.page}: ${error.href}`);
      failed = true;
    } else {
      console.log(`Ссылки целы: ${pageCount} страниц → ${outDir}`);
    }
  }
  if (a11yFlag) {
    const a11yErrors = checkA11y(pages);
    if (a11yErrors.length > 0) {
      console.error(`Доступность: ${a11yErrors.length}`);
      for (const error of a11yErrors) console.error(`- ${error.page}: ${error.message}`);
      failed = true;
    } else {
      console.log(`Доступность: 0 ошибок, ${pageCount} страниц`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (blocksIndex !== -1) {
  const blocksArg = args[blocksIndex + 1];
  if (!blocksArg) {
    console.error("--blocks требует путь к JSON");
    process.exit(2);
  }
  if (command !== "check") {
    console.error("--blocks работает только с командой check: board check --blocks <path>");
    process.exit(2);
  }
  const blocksPath = resolve(root, blocksArg);
  if (!existsSync(blocksPath)) {
    console.error(`Нет файла блоков: ${blocksPath}`);
    process.exit(2);
  }
  let data;
  try {
    data = JSON.parse(readFileSync(blocksPath, "utf8"));
  } catch (error) {
    console.error(`Не удалось прочитать ${blocksArg}: ${error.message}`);
    process.exit(2);
  }
  const blocks = Array.isArray(data) ? data : data?.blocks;
  if (!Array.isArray(blocks)) {
    console.error('Ожидается массив блоков или объект { "blocks": [...] }.');
    process.exit(2);
  }
  const errors = validateBlocks(blocks);
  if (errors.length > 0) {
    console.error(`Проверка блоков не прошла: ${blocksArg}`);
    for (const error of errors) console.error(`- ${error.message}`);
    process.exit(1);
  }
  console.log(`блоки валидны: ${blocks.length} в ${blocksArg}`);
  process.exit(0);
}

const iterationsDir = join(root, "docs/iterations");
if (!existsSync(iterationsDir)) {
  console.error(`Нет каталога данных: ${iterationsDir}`);
  process.exit(2);
}

const outPath = join(iterationsDir, "dashboard.html");

const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function markdown(text) {
  if (!text.trim()) return "";
  try {
    return execFileSync("pandoc", ["-f", "gfm", "-t", "html5", "--wrap=none"], {
      input: text,
      encoding: "utf8",
    })
      .replace(/<table>/g, '<div class="table-scroll"><table>')
      .replace(/<\/table>/g, "</table></div>");
  } catch {
    throw new Error(
      "pandoc не найден. Установи pandoc или запусти сборку там, где он есть.",
    );
  }
}

const inline = (text) =>
  markdown(text)
    .replace(/^<p>/, "")
    .replace(/<\/p>\s*$/, "")
    .trim();

const stripH1 = (html) => html.replace(/<h1[^>]*>[\s\S]*?<\/h1>\s*/, "");

const STATUS = {
  done: { mark: "[x]", label: "принята", className: "done" },
  active: { mark: "[~]", label: "в работе", className: "active" },
  planned: { mark: "[ ]", label: "запланирована", className: "planned" },
  rejected: { mark: "[—]", label: "отклонена", className: "rejected" },
};

function statusFromMark(mark) {
  if (mark === "x") return "done";
  if (mark === "~") return "active";
  if (mark === "—") return "rejected";
  return "planned";
}

function statusOf(text) {
  const match = text.match(/\*\*Статус:\*\*\s*`?\[([x~— ])\]`?/);
  return statusFromMark(match?.[1] ?? " ");
}

const stripLink = (text) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();

function fieldOf(text, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.match(new RegExp(`\\*\\*${escaped}:\\*\\*\\s*(.+)`))?.[1]?.trim() ?? "";
}

function titleOf(text, fallback) {
  const match = text.match(/^#\s+Итерация\s+(\d{3})\s+—\s+(.+)$/m);
  return match ? { number: match[1], title: match[2].trim() } : { number: fallback.slice(0, 3), title: fallback };
}

function checklistOf(text) {
  const block = text.split(/^## Чек-лист$/m)[1]?.split(/^## /m)[0] ?? "";
  const items = [...block.matchAll(/^- \[([ x~—])\]\s+(.+)$/gm)];
  return {
    done: items.filter((item) => item[1] === "x").length,
    total: items.length,
  };
}

function bodyOf(text) {
  const index = text.indexOf("\n## ");
  return index === -1 ? "" : text.slice(index + 1);
}

const iterationDirs = readdirSync(iterationsDir)
  .filter((name) => /^\d{3}-/.test(name) && statSync(join(iterationsDir, name)).isDirectory())
  .sort();

const folderIterations = iterationDirs.map((dir) => {
  const iterationText = read(join(iterationsDir, dir, "iteration.md"));
  const logText = read(join(iterationsDir, dir, "log.md"));
  const resultText = read(join(iterationsDir, dir, "result.md"));
  const meta = titleOf(iterationText, dir);
  const status = statusOf(iterationText);
  const checklist = checklistOf(iterationText);
  const score = checklist.total === 0 ? 0 : Math.round((checklist.done / checklist.total) * 100);
  const hypothesis = fieldOf(iterationText, "Гипотеза");

  return {
    dir,
    number: meta.number,
    title: meta.title,
    status,
    hypothesis,
    started: fieldOf(iterationText, "Дата начала"),
    decided: fieldOf(iterationText, "Дата решения"),
    related: fieldOf(iterationText, "Связанные решения"),
    checklist,
    score,
    body: markdown(bodyOf(iterationText)),
    log: logText ? stripH1(markdown(logText)) : "",
    result: resultText ? stripH1(markdown(resultText)) : "",
    search: `${meta.number} ${meta.title} ${hypothesis}`.toLowerCase(),
  };
});

const indexText = read(join(iterationsDir, "INDEX.md"));
const indexRows = [
  ...indexText.matchAll(
    /^\|\s*(\d{3})\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*`?\[([x~— ])\]`?\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|$/gm,
  ),
].map(([, number, title, hypothesis, mark, started, outcome]) => ({
  number,
  title: stripLink(title),
  hypothesis: hypothesis === "—" ? "" : hypothesis,
  status: statusFromMark(mark),
  started,
  outcome,
}));

const byNumber = new Map(folderIterations.map((item) => [item.number, item]));
for (const row of indexRows) {
  if (byNumber.has(row.number)) continue;
  byNumber.set(row.number, {
    dir: "",
    number: row.number,
    title: row.title,
    status: row.status,
    hypothesis: row.hypothesis,
    started: row.started,
    decided: "—",
    related: "—",
    checklist: { done: 0, total: 0 },
    score: 0,
    body: "",
    log: "",
    result: "",
    search: `${row.number} ${row.title} ${row.hypothesis}`.toLowerCase(),
  });
}

const iterations = [...byNumber.values()].sort((left, right) => left.number.localeCompare(right.number));

const problems = [];
const seen = new Set();
for (const item of iterations) {
  if (!item.number) problems.push("итерация без номера");
  if (!item.title) problems.push(`${item.number}: пустое название`);
  if (!STATUS[item.status]) problems.push(`${item.number}: неизвестный статус ${item.status}`);
  if (seen.has(item.number)) problems.push(`${item.number}: дубль номера`);
  seen.add(item.number);
}
if (problems.length > 0) {
  console.error("Проверка данных не прошла:");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

const decisionsText = read(join(root, "docs/decisions.md"));
const decisions = decisionsText ? stripH1(markdown(decisionsText)) : "";
const decisionsCount = (decisionsText.match(/^## D-\d+/gm) || []).length;

const roadmap = read(join(root, "ROADMAP.md"));
const ownerBlock = roadmap.split(/^## Решения владельца$/m)[1]?.split(/^## /m)[0] ?? "";
const ownerOpen = (ownerBlock.match(/^- \[ \]/gm) || []).length;

const baseline = read(join(iterationsDir, "000-baseline/result.md"));
const grab = (pattern) => baseline.match(pattern)?.[1]?.trim() ?? "—";
const buildGate = grab(/\|\s*Сборка\s*\|\s*([^|]+?)\s*\|/);
const snapshotGate = grab(/\|\s*Снапшоты\s*\|\s*([^|]+?)\s*\|/);
const axeGate = grab(/\|\s*Axe\s*\|\s*([^|]+?)\s*\|/);

const total = iterations.length;
const done = iterations.filter((item) => item.status === "done").length;
const active = iterations.filter((item) => item.status === "active").length;
const planned = iterations.filter((item) => item.status === "planned").length;
const checklistDone = iterations.reduce((sum, item) => sum + item.checklist.done, 0);
const checklistTotal = iterations.reduce((sum, item) => sum + item.checklist.total, 0);

const nav = iterations
  .map((item) => {
    const state = STATUS[item.status];
    return `<a class="nav__item nav__item--${state.className}" href="#i-${item.number}" data-status="${item.status}">
      <span class="nav__num">${item.number}</span>
      <span class="nav__name">${escapeHtml(item.title)}</span>
      <span class="nav__mark">${state.mark}</span>
    </a>`;
  })
  .join("\n");

const summary = `<section class="stats" aria-label="Сводка">
  <div class="stat"><b>${total}</b><span>итераций</span></div>
  <div class="stat"><b>${done}</b><span>принято</span></div>
  <div class="stat"><b>${checklistDone}<i>/${checklistTotal}</i></b><span>пунктов чек-листов</span></div>
  <div class="stat"><b>${escapeHtml(snapshotGate.split(",")[0])}</b><span>снапшоты</span></div>
  <div class="stat"><b>${decisionsCount}</b><span>решений</span></div>
  <div class="stat"><b>${ownerOpen}</b><span>открыто у владельца</span></div>
</section>
<div class="filters">
  <button type="button" class="filter is-active" data-filter="all">Все <span>${total}</span></button>
  <button type="button" class="filter" data-filter="done">Принято <span>${done}</span></button>
  <button type="button" class="filter" data-filter="active">В работе <span>${active}</span></button>
  <button type="button" class="filter" data-filter="planned">План <span>${planned}</span></button>
  <label class="search"><span>Поиск</span><input id="search" type="search" placeholder="номер, название, гипотеза"></label>
  <button type="button" class="filter filter--ghost" id="expand">Раскрыть журналы</button>
</div>`;

const flow = `${renderFlow()}
<div class="gates" aria-label="Гейты">
  <div class="gate"><span>Сборка</span><b>${escapeHtml(buildGate)}</b></div>
  <div class="gate"><span>Снапшоты</span><b>${escapeHtml(snapshotGate)}</b></div>
  <div class="gate"><span>Axe</span><b>${escapeHtml(axeGate)}</b></div>
</div>`;

const sections = iterations
  .map((item) => {
    const state = STATUS[item.status];
    const foldLog = item.log
      ? `<details class="fold"><summary>Журнал</summary><div class="prose">${item.log}</div></details>`
      : "";
    const foldResult = item.result
      ? `<details class="fold" open><summary>Итог</summary><div class="prose">${item.result}</div></details>`
      : "";
    return `<article class="iteration iteration--${state.className}" id="i-${item.number}" data-status="${item.status}" data-search="${escapeHtml(item.search)}">
  <header class="iteration__head">
    <span class="iteration__num">${item.number}</span>
    <div class="iteration__titles">
      <h2>${escapeHtml(item.title)}</h2>
      ${item.hypothesis ? `<p class="iteration__hypo">${inline(item.hypothesis)}</p>` : ""}
    </div>
    <span class="badge badge--${state.className}">${state.mark} ${state.label}</span>
  </header>
  <div class="iteration__meta">
    <span><b>Начало</b> ${escapeHtml(item.started || "—")}</span>
    <span><b>Решение</b> ${escapeHtml(item.decided || "—")}</span>
    <span><b>Чек-лист</b> ${item.checklist.done}/${item.checklist.total}</span>
    <span><b>Связано</b> ${escapeHtml(item.related || "—")}</span>
  </div>
  <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${item.score}" aria-label="Готовность чек-листа">
    <span style="width:${item.score}%"></span>
  </div>
  ${item.body ? `<div class="prose">${item.body}</div>` : `<p class="iteration__empty">Бриф появится перед стартом итерации.</p>`}
  ${foldLog}
  ${foldResult}
</article>`;
  })
  .join("\n");

const exampleLink = (label, directory) => {
  const file = join(kitRoot, "examples", directory, "index.html");
  if (!existsSync(file)) return "";
  const href = `${relative(dirname(outPath), file).split("\\").join("/")}?v=0.9`;
  return `<a class="nav__link" href="${href}">${label}</a>`;
};
const catalogLink = exampleLink("Каталог блоков", "catalog");
const layoutsLink = exampleLink("Лейауты", "layouts");
const demoLink = exampleLink("Демо-страница", "kitchen-sink");

const body = `
    <header class="hero">
      <p class="eyebrow">rksh-design-system</p>
      <h1>Итерации дизайн-системы</h1>
      <p class="hero__lead">Один круг — одна гипотеза, один артефакт, одно записанное решение.</p>
      <div class="hero__meta">
        <span>Источник: <code>docs/iterations/</code></span>
        <span>Сборка: <code>node kit/iteration-board/bin/board.mjs build</code></span>
      </div>
    </header>

    <div class="layout">
      <aside class="nav" aria-label="Итерации">
        <div class="nav__title">Реестр</div>
        ${nav}
        <div class="nav__title">Документы</div>
        <a class="nav__link" href="#flow">Цикл итерации</a>
        <a class="nav__link" href="#decisions">Журнал решений</a>
        ${catalogLink}
        ${layoutsLink}
        ${demoLink}
      </aside>

      <main id="main">
        ${summary}

        <section id="flow" class="panel">
          <h2 class="panel__title">Как идёт круг</h2>
          ${flow}
        </section>

        ${sections}

        <section id="decisions" class="panel">
          <h2 class="panel__title">Журнал решений</h2>
          <div class="prose">${decisions}</div>
        </section>

        <footer class="footer">
          <span>Сгенерировано из Markdown. Руками не править.</span>
          <span><code>node kit/iteration-board/bin/board.mjs check</code></span>
        </footer>
      </main>
    </div>`;

const next =
  "<!-- generated by iteration-board-kit; edit Markdown, not this file -->\n" +
  renderShell({ pageTitle: "Итерации — rksh-design-system", body });

if (check) {
  const previous = read(outPath);
  if (previous !== next) {
    console.error("dashboard.html устарел. Запусти: node kit/iteration-board/bin/board.mjs build");
    process.exit(1);
  }
  console.log("dashboard.html актуален");
} else {
  writeFileSync(outPath, next);
  console.log(`dashboard.html собран: ${iterations.length} итераций, ${Math.round(next.length / 1024)} КБ`);
}
