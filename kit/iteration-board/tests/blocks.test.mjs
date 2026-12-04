import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  BLOCKS,
  BLOCK_TYPES,
  renderBlock,
  renderBlocks,
  validateBlocks,
} from "../src/blocks/registry.mjs";

const kitRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = join(kitRoot, "..", "..");
const boardBin = join(kitRoot, "bin/board.mjs");

const REQUIRED = [
  "stats",
  "cards",
  "table",
  "checklist",
  "timeline",
  "callout",
  "tabs",
  "filters",
  "detail-header",
  "aside",
  "graph",
  "footer",
];

test("реестр содержит обязательные блоки в заданном порядке", () => {
  assert.deepEqual(BLOCK_TYPES, REQUIRED);
});

test("у каждого блока есть поля, пример, пустое состояние и рендер", () => {
  for (const type of REQUIRED) {
    const definition = BLOCKS[type];
    assert.equal(definition.type, type);
    assert.equal(definition.status, "stable");
    assert.ok(definition.title, `${type}: нет названия`);
    assert.ok(definition.description, `${type}: нет описания`);
    assert.ok(definition.fields && Object.keys(definition.fields).length > 0, `${type}: нет полей`);
    assert.ok(Array.isArray(definition.css) && definition.css.length > 0, `${type}: нет CSS-классов`);
    assert.equal(typeof definition.render, "function", `${type}: нет рендера`);
    assert.ok(definition.empty, `${type}: нет пустого состояния`);
    assert.ok(definition.example && typeof definition.example === "object", `${type}: нет примера`);
    assert.ok(
      definition.emptyExample && typeof definition.emptyExample === "object",
      `${type}: нет примера пустого состояния`,
    );
  }
});

test("примеры проходят схему без ошибок", () => {
  for (const type of REQUIRED) {
    const errors = validateBlocks([BLOCKS[type].example]);
    assert.deepEqual(
      errors,
      [],
      `${type}: ${errors.map((error) => error.message).join("; ")}`,
    );
  }
});

test("каждый пример рендерится своим корневым классом", () => {
  for (const type of REQUIRED) {
    const definition = BLOCKS[type];
    const html = renderBlock(definition.example, { markdown: (text) => `<p>${text}</p>` });
    assert.ok(html.length > 0, `${type}: пустой HTML`);
    assert.ok(!html.includes("undefined"), `${type}: в HTML попал undefined`);
    const rootClass = definition.css[0].slice(1);
    assert.ok(html.includes(rootClass), `${type}: нет класса ${rootClass}`);
  }
});

test("пустые примеры дают состояние .empty", () => {
  for (const type of REQUIRED) {
    const html = renderBlock(BLOCKS[type].emptyExample, {});
    assert.match(html, /class="empty"/, `${type}: нет пустого состояния`);
  }
});

test("рендер использует переданный markdown", () => {
  const html = renderBlock(BLOCKS.callout.example, {
    markdown: (text) => `<p class="md">${text}</p>`,
  });
  assert.match(html, /class="md"/);
});

test("неизвестный блок — ошибка", () => {
  const errors = validateBlocks([{ type: "mystery" }]);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /неизвестный блок/);
});

test("пропущенное обязательное поле — ошибка", () => {
  const errors = validateBlocks([{ type: "stats" }]);
  assert.ok(
    errors.some((error) => error.path === "blocks[0].items" && /обязательное поле/.test(error.message)),
    JSON.stringify(errors),
  );
});

test("неизвестное поле блока — ошибка", () => {
  const errors = validateBlocks([{ type: "stats", items: [], colour: "red" }]);
  assert.ok(
    errors.some((error) => error.path === "blocks[0].colour" && /неизвестное поле/.test(error.message)),
    JSON.stringify(errors),
  );
});

test("значение вне перечня — ошибка", () => {
  const errors = validateBlocks([{ type: "callout", tone: "loud", text: "текст" }]);
  assert.ok(errors.some((error) => /допустимо/.test(error.message)), JSON.stringify(errors));
});

test("строка таблицы должна совпадать с колонками", () => {
  const errors = validateBlocks([
    {
      type: "table",
      columns: [{ key: "gate", label: "Гейт" }],
      rows: [{ title: "сборка" }],
    },
  ]);
  assert.ok(errors.some((error) => /колонки «gate»/.test(error.message)), JSON.stringify(errors));
  assert.ok(errors.some((error) => /лишнее поле/.test(error.message)), JSON.stringify(errors));
});

test("compact-таблица получает класс, обычная — нет", () => {
  const compact = renderBlock({ ...BLOCKS.table.example, compact: true }, {});
  assert.match(compact, /class="table table--compact"/);
  const normal = renderBlock(BLOCKS.table.example, {});
  assert.doesNotMatch(normal, /table--compact/);
});

test("повтор id блоков — ошибка", () => {
  const errors = validateBlocks([
    { type: "callout", id: "same", text: "один" },
    { type: "callout", id: "same", text: "два" },
  ]);
  assert.ok(errors.some((error) => /повтор id/.test(error.message)), JSON.stringify(errors));
});

test("на входе блоков ожидается массив", () => {
  assert.equal(validateBlocks(null).length, 1);
  assert.equal(validateBlocks([null])[0].path, "blocks[0]");
});

test("renderBlocks сохраняет порядок и передаёт индекс", () => {
  const html = renderBlocks([
    { type: "callout", text: "первый" },
    {
      type: "tabs",
      items: [
        { label: "A", content: "1" },
        { label: "B", content: "2" },
      ],
    },
  ]);
  assert.ok(html.indexOf("callout") < html.indexOf("tabs"));
  assert.match(html, /id="tabs-1-tab-0"/);
});

function runBlocks(payload) {
  const dir = mkdtempSync(join(tmpdir(), "ib-blocks-"));
  const file = join(dir, "page.json");
  writeFileSync(file, JSON.stringify(payload));
  try {
    return spawnSync(process.execPath, [boardBin, "check", "--blocks", file], {
      encoding: "utf8",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("board check --blocks падает на неизвестном блоке", () => {
  const result = runBlocks({ blocks: [{ type: "mystery" }] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /неизвестный блок/);
});

test("board check --blocks падает на пропущенном поле", () => {
  const result = runBlocks({ blocks: [{ type: "stats" }] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /обязательное поле/);
});

test("board check --blocks пропускает валидную страницу", () => {
  const result = runBlocks({ blocks: [BLOCKS.stats.example] });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /блоки валидны/);
});

test("BLOCKS.md описывает каждый блок, поле и пустое состояние", () => {
  const docs = readFileSync(join(projectRoot, "docs/iteration-system/BLOCKS.md"), "utf8");
  assert.ok(docs.includes("`id`"), "нет общего поля id");
  for (const type of REQUIRED) {
    const definition = BLOCKS[type];
    assert.ok(docs.includes(`### ${type}`), `нет раздела ${type}`);
    assert.ok(docs.includes(definition.empty), `${type}: нет пустого состояния`);
    for (const field of Object.keys(definition.fields)) {
      assert.ok(docs.includes(`\`${field}\``), `${type}: нет поля ${field}`);
    }
  }
});
