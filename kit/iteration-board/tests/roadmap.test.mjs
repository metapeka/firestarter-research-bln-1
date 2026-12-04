import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { parseRoadmap, renderRoadmap } from "../src/roadmap.mjs";

const SAMPLE = `# Roadmap

**Где мы сейчас:** первая строка,
вторая строка.

**Легенда:** [x] сделано · [~] частично · [ ] не сделано · [—] снято.

## Этапы

### 0. База — [x]
- [x] a
- [x] b

### 1. Работа — [~]
- [x] c
- [ ] d

### 2. Приёмка — [ ]
- [ ] e

## Ресурсы

текст.
`;

test("parses phases, statuses, lead and extras", () => {
  const board = parseRoadmap(SAMPLE, { source: "ROADMAP.md" });

  assert.equal(board.title, "Roadmap");
  assert.match(board.lead, /вторая строка/);
  assert.equal(board.phases.length, 3);
  assert.equal(board.phases[0].status, "done");
  assert.equal(board.phases[1].status, "partial");
  assert.equal(board.phases[2].status, "planned");
  assert.deepEqual(board.phases[1].checklist, { done: 1, total: 2 });
  assert.equal(board.extras.length, 1);
  assert.equal(board.extras[0].title, "Ресурсы");
  assert.equal(board.errors.length, 0);
});

test("returns an error when there are no phases", () => {
  const board = parseRoadmap("# Empty\n\nтекст", { source: "empty.md" });

  assert.equal(board.phases.length, 0);
  assert.equal(board.errors.length, 1);
});

const SAMPLE_H2 = `# Roadmap

> Куда движется проект.

## Рамки

- статический сайт.

## Этап 0. База доверия

**Цель:** читатель видит дату проверки.

- [x] a
- [x] b

**Готово, когда:** даты есть.

## Этап 1. Каталог сервисов

**Цель:** добавлять сервисы данными.

- [x] c
- [ ] d

## Метрики

| Метрика | Цель |
|---|---|
| a | 1 |
`;

test("parses phases from ## Этап N headings", () => {
  const board = parseRoadmap(SAMPLE_H2, { source: "ROADMAP.md" });

  assert.equal(board.phases.length, 2);
  assert.equal(board.phases[0].number, "0");
  assert.equal(board.phases[0].title, "База доверия");
  assert.equal(board.phases[0].status, "done");
  assert.equal(board.phases[0].hypothesis, "читатель видит дату проверки.");
  assert.doesNotMatch(board.phases[0].body, /Цель:/);
  assert.match(board.phases[0].body, /Готово, когда/);
  assert.equal(board.phases[1].number, "1");
  assert.equal(board.phases[1].title, "Каталог сервисов");
  assert.equal(board.phases[1].status, "partial");
  assert.deepEqual(board.phases[1].checklist, { done: 1, total: 2 });
  assert.deepEqual(board.extras.map((extra) => extra.title), ["Рамки", "Метрики"]);
  assert.equal(board.errors.length, 0);
});

const SAMPLE_FLAT = `# Roadmap

## Конвейер

- [x] a (T1)
- [x] b (T2)

## Полка

- [x] c
- [ ] d

## Не делаем

- без чекбоксов.
`;

test("parses flat ## sections with checklists as phases", () => {
  const board = parseRoadmap(SAMPLE_FLAT, { source: "ROADMAP.md" });

  assert.equal(board.phases.length, 2);
  assert.equal(board.phases[0].number, "1");
  assert.equal(board.phases[0].title, "Конвейер");
  assert.equal(board.phases[0].status, "done");
  assert.deepEqual(board.phases[0].checklist, { done: 2, total: 2 });
  assert.equal(board.phases[1].title, "Полка");
  assert.equal(board.phases[1].status, "partial");
  assert.deepEqual(board.phases[1].checklist, { done: 1, total: 2 });
  assert.deepEqual(board.extras.map((extra) => extra.title), ["Не делаем"]);
  assert.equal(board.errors.length, 0);
});

const SAMPLE_NAV = `# Roadmap

## Навигация

- [Обзор](index.html)
- [Статус](status.html)

## Этап 0. База — [x]

- [x] a
`;

test("parses ## Навигация as links, not an extra panel", () => {
  const board = parseRoadmap(SAMPLE_NAV, { source: "ROADMAP.md" });

  assert.deepEqual(board.nav, [
    { label: "Обзор", href: "index.html" },
    { label: "Статус", href: "status.html" },
  ]);
  assert.deepEqual(board.extras, []);
  assert.equal(board.errors.length, 0);
});

test("renders nav under the hero", () => {
  const board = parseRoadmap(SAMPLE_NAV, { source: "ROADMAP.md" });
  const html = renderRoadmap(board, { source: "ROADMAP.md", command: "board roadmap" });

  assert.match(html, /<nav class="roadmap-nav" aria-label="Страницы">/);
  assert.match(html, /href="index.html">Обзор/);
  assert.doesNotMatch(html, /panel__title">Навигация/);
});

test("--check rejects a missing local nav link", () => {
  const root = mkdtempSync(join(tmpdir(), "ib-roadmap-"));
  const bin = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "roadmap.mjs");
  const run = (args) =>
    spawnSync(process.execPath, [bin, ...args], { cwd: root, encoding: "utf8" });

  try {
    writeFileSync(join(root, "ROADMAP.md"), SAMPLE_NAV);
    const build = run(["--source", "ROADMAP.md", "--out", "out.html"]);
    assert.equal(build.status, 0, build.stderr);

    const missing = run(["--source", "ROADMAP.md", "--out", "out.html", "--check"]);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /Навигация: нет файла index.html/);

    writeFileSync(join(root, "index.html"), "");
    writeFileSync(join(root, "status.html"), "");
    const ok = run(["--source", "ROADMAP.md", "--out", "out.html", "--check"]);
    assert.equal(ok.status, 0, ok.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
